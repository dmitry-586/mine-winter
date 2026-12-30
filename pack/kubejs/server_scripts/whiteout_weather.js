// Время в игровых секундах. Состояние общее для мира и переживает перезапуск.
const winterSky = {
  clear:    { min: 300, max: 540, cold: 0, wind: 0, name: 'Прояснение' },
  frost:    { min: 150, max: 240, cold: 11, wind: 0, name: 'Резкое похолодание' },
  light:    { min: 150, max: 300, cold: 1, wind: 0, name: 'Небольшой снег' },
  snow:     { min: 150, max: 270, cold: 3, wind: 2, name: 'Снегопад' },
  warning:  { min: 90, max: 90, cold: 5, wind: 4, name: 'Ветер усиливается' },
  blizzard: { min: 120, max: 210, cold: 7, wind: 7, name: 'Метель' },
  whiteout: { min: 80, max: 130, cold: 12, wind: 10, name: 'WHITEOUT' },
  easing:   { min: 90, max: 150, cold: 2, wind: 1, name: 'Буря стихает' }
}

function nextSky(phase, gale) {
  switch (phase) {
    case 'clear': return Math.random() < 0.22 ? 'frost' : 'light'
    case 'frost': return 'light'
    case 'light': return Math.random() < 0.8 ? 'snow' : 'clear'
    case 'snow': return Math.random() < 0.58 ? 'warning' : 'easing'
    case 'warning': return 'blizzard'
    case 'blizzard': return gale ? 'whiteout' : 'easing'
    case 'whiteout': return 'easing'
    default: return 'clear'
  }
}

const WinterRadio = Java.loadClass('net.tonicarter.walkietalkies.core.ServerConfig')
const FrontTemp = Java.loadClass('com.momosoftworks.coldsweat.api.util.Temperature')
const FrontWorld = Java.loadClass('com.momosoftworks.coldsweat.api.util.Temperature$Trait').WORLD
const FrontModifier = Java.loadClass('com.momosoftworks.coldsweat.api.temperature.modifier.SimpleTempModifier')
const FrontAdd = Java.loadClass('com.momosoftworks.coldsweat.api.temperature.modifier.SimpleTempModifier$Operation').ADD
const FrontLast = Java.loadClass('com.momosoftworks.coldsweat.api.util.placement.Placement').LAST

// Отдельный модификатор мира сохраняет расчёт одежды, воды и тепла от еды.
function applyFront(player, degrees) {
  let current = null
  FrontTemp.getModifiers(player, FrontWorld).forEach(mod => {
    if (mod.getNBT().getBoolean('WhiteoutFront')) current = mod
  })
  let amount = -degrees / 25
  if (current) {
    // Остаточное тепло не должно перегревать игрока у второго огня.
    if (amount > 0) amount = Math.min(amount, Math.max(0, 24 / 25 - current.getLastInput(FrontWorld)))
    if (current.getTemperature() !== amount) current.setTemperature(amount)
    if (degrees !== 0 && current.getTicksExisted() >= 40) {
      current.setTicksExisted(0)
      current.markDirty()
    }
  } else if (degrees !== 0) {
    let frontEffect = new FrontModifier(amount, FrontAdd)
    frontEffect.getNBT().putBoolean('WhiteoutFront', true)
    frontEffect.expires(80)
    FrontTemp.addModifier(player, frontEffect, FrontWorld, FrontLast)
  }
}

// Направление сохраняется на весь снегопад. Достаточно стены высотой два блока.
const winterWinds = [
  { x: 0, z: -1, from: 'с севера' }, { x: 1, z: 0, from: 'с востока' },
  { x: 0, z: 1, from: 'с юга' }, { x: -1, z: 0, from: 'с запада' }
]

function blocksWind(block) {
  if (block.hasTag('minecraft:doors')) return block.properties.get('open') === 'false'
  return block.blockState.isSolidRender(block.level, block.pos) ||
    block.hasTag('forge:glass') || block.hasTag('forge:glass_panes')
}

function winterExposure(player, direction) {
  const feet = player.level.getBlock(player.blockPosition())
  // Полотно пропускает часть ветра даже при закрытой крыше.
  for (let height = 1; height <= 3; height++) {
    let id = player.level.getBlock(player.blockPosition().above(height)).id
    if (id === 'simplytents:tent' || id === 'simplytents:tent_roof_block') return 0.4
  }
  const roof = !feet.up.canSeeSky
  for (let i = 1; i <= (roof ? 16 : 5); i++) {
    let wall = feet.offset(direction.x * i, 0, direction.z * i)
    if (blocksWind(wall) && blocksWind(wall.up)) return roof ? 0 : 0.2
  }
  return roof ? 0.65 : 1
}

ServerEvents.tick(event => {
  const server = event.server
  const level = server.overworld()
  const now = level.time
  if (now % 20 !== 0) return
  const root = server.persistentData
  const state = root.getCompound('WhiteoutWeather')
  let phase = state.getString('Phase')
  if (!winterSky[phase] || now >= state.getLong('End')) {
    let previous = winterSky[phase] || winterSky.clear
    phase = nextSky(phase, state.getBoolean('Gale'))
    if (phase === 'light') state.putInt('Direction', Math.floor(Math.random() * 4))
    if (phase === 'warning') state.putBoolean('Gale', Math.random() < 0.32)
    let sky = winterSky[phase]
    let duration = sky.min + Math.floor(Math.random() * (sky.max - sky.min + 1))
    state.putString('Phase', phase)
    state.putLong('Start', now)
    state.putLong('End', now + duration * 20)
    state.putInt('From', previous.cold)
    state.putInt('FromWind', previous.wind)
    root.put('WhiteoutWeather', state)
  }
  const sky = winterSky[phase]
  const snow = phase !== 'clear' && phase !== 'frost'
  const storm = phase === 'blizzard' || phase === 'whiteout'
  // Один радиус для голоса по рации и /radio. Затухание считает сам мод.
  WinterRadio.range = phase === 'whiteout' ? 350 : storm ? 800 : 1500
  if (level.isRaining() !== snow || level.isThundering() !== storm) {
    level.setWeatherParameters(0, 24000, snow, storm)
  }
  const elapsed = now - state.getLong('Start')
  const left = Math.ceil((state.getLong('End') - now) / 20)
  const blend = Math.min(1, elapsed / 600)
  const cold = Math.round((state.getInt('From') * (1 - blend) + sky.cold * blend) * 10) / 10
  const direction = winterWinds[state.getInt('Direction')]
  const wind = state.getInt('FromWind') * (1 - blend) + sky.wind * blend
  level.players.forEach(player => {
    if (player.data.winterPhase !== phase || (phase === 'blizzard' && left === 30 && state.getBoolean('Gale'))) {
      player.data.winterPhase = phase
      if (phase === 'warning') player.tell('§eМетель через ' + left + ' с. Найди укрытие и запасись топливом.')
      else if (phase === 'blizzard' && state.getBoolean('Gale')) player.tell('§cWHITEOUT через ' + left + ' с. Видимость упадёт до нескольких блоков.')
      else player.setStatusMessage(sky.name + (storm ? '  •  Рация до ' + WinterRadio.range + ' м' : ''))
    }
    let exposure = wind > 0 ? winterExposure(player, direction) : 1
    let forecast = phase + '/' + exposure
    if (player.data.winterForecast !== forecast || now % 200 === 0) {
      player.sendData('whiteout_weather', { phase: phase, exposure: exposure })
      player.data.winterForecast = forecast
    }
    if (!player.isCreative() && !player.isSpectator()) {
      let extra = Math.round(wind * exposure * 10) / 10
      if (wind >= 3 && (player.data.windCover !== exposure || elapsed % 600 === 0)) {
        player.setStatusMessage(exposure === 0 ? 'Укрытие защищает от ветра' :
          'Ветер ' + direction.from + '  −' + extra + ' °C')
      }
      player.data.windCover = wind >= 3 ? exposure : -1
      applyFront(player, cold + extra - houseHeat(player, now))
    }
  })
})
