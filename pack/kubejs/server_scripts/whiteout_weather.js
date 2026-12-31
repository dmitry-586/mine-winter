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

// Один календарь на сохранение. В старом мире отсчёт начинается с установки.
// Игровые тики идут и во сне Somnia, перевод часов командой их не меняет.
const winterStages = [
  { name: 'Первые морозы', clear: 1, storm: 1, risk: 0.58, gale: 0.32 },
  { name: 'Затяжные метели', clear: 0.7, storm: 2, risk: 0.82, gale: 0.55 },
  { name: 'Скудная охота', clear: 0.85, storm: 1.35, risk: 0.62, gale: 0.4 },
  { name: 'Глубокий мороз', clear: 0.75, storm: 1.7, risk: 0.75, gale: 0.5 }
]

function winterAge(server) {
  const root = server.persistentData
  const now = server.overworld().time
  if (!root.contains('WhiteoutWinterStart')) root.putLong('WhiteoutWinterStart', now)
  return Math.max(0, now - root.getLong('WhiteoutWinterStart'))
}

global.winterDay = server => 1 + Math.floor(winterAge(server) / 24000)

// Общие первые двое суток. Замедляем набор температуры, не подменяя
// показания термометра, тепло одежды и восстановление у огня.
const FrontRate = Java.loadClass('com.momosoftworks.coldsweat.api.util.Temperature$Trait').RATE
const FrontMultiply = Java.loadClass('com.momosoftworks.coldsweat.api.temperature.modifier.SimpleTempModifier$Operation').MULTIPLY

function easeStart(player, age) {
  // Опоздавшему даём три минуты добраться до группы. Срок идёт по
  // часам мира даже вне игры, повторный вход и смерть его не продлевают.
  const left = age < 48000 ? 0 : player.persistentData.getLong('WhiteoutArrivalUntil') - player.server.overworld().time
  if (age >= 48000 && left <= 0) return
  const factor = left > 0 ? 1 - 0.8 * left / 3600 : age < 9600 ? 0.1 : 0.1 + 0.9 * (age - 9600) / 38400
  let current = null
  FrontTemp.getModifiers(player, FrontRate).forEach(mod => {
    if (mod.getNBT().getBoolean('WhiteoutStart')) current = mod
  })
  if (!current) {
    current = new FrontModifier(factor, FrontMultiply)
    current.getNBT().putBoolean('WhiteoutStart', true)
    current.expires(80)
    FrontTemp.addModifier(player, current, FrontRate, FrontLast)
  } else {
    current.setTicksExisted(0)
    if (current.getTemperature() !== factor) current.setTemperature(factor)
  }
}

function nextSky(phase, gale, stage) {
  switch (phase) {
    case 'clear': return Math.random() < 0.22 ? 'frost' : 'light'
    case 'frost': return 'light'
    case 'light': return Math.random() < 0.8 ? 'snow' : 'clear'
    case 'snow': return Math.random() < stage.risk ? 'warning' : 'easing'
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

// Во сне Somnia делает несколько тиков мира за один тик сервера.
// Иначе между обновлениями могут истечь модификаторы укрытия и первых суток.
LevelEvents.tick('minecraft:overworld', event => {
  const level = event.level
  const now = level.time
  if (now % 20 !== 0) return
  const server = event.server
  const root = server.persistentData
  const age = winterAge(server)
  const day = 1 + Math.floor(age / 24000)
  const stage = winterStages[Math.min(3, Math.floor((day - 1) / 7))]
  // К концу третьей недели до −9 °C даже под землёй. Затем ещё до −3 °C к полуночи.
  const midnight = Math.max(0, 1 - Math.abs(level.getDayTime() % 24000 - 18000) / 6000)
  const seasonal = Math.round(Math.min(9, (day - 1) * 0.45) * 10) / 10 + (day >= 22 ? 3 * midnight : 0)
  const state = root.getCompound('WhiteoutWeather')
  let phase = state.getString('Phase')
  if (!winterSky[phase] || now >= state.getLong('End')) {
    let previous = winterSky[phase] || winterSky.clear
    phase = nextSky(phase, state.getBoolean('Gale'), stage)
    if (day === 1 && (phase === 'frost' || phase === 'warning')) phase = phase === 'frost' ? 'light' : 'easing'
    if (phase === 'light') state.putInt('Direction', Math.floor(Math.random() * 4))
    if (phase === 'warning') state.putBoolean('Gale', Math.random() < stage.gale)
    let sky = winterSky[phase]
    let duration = sky.min + Math.floor(Math.random() * (sky.max - sky.min + 1))
    if (phase === 'clear') duration = Math.round(duration * stage.clear)
    if (phase === 'blizzard' || phase === 'whiteout') duration = Math.round(duration * stage.storm)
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
  // Испытание общее. Время идёт один раз за секунду, даже если в доме вся группа.
  const trial = day >= 22 && phase === 'whiteout' && !root.contains('WhiteoutWintered')
  let occupied = false
  level.players.forEach(player => {
    let exposure = wind > 0 ? winterExposure(player, direction) : 1
    let forecast = phase + '/' + exposure
    if (player.data.winterForecast !== forecast || now % 200 === 0) {
      player.sendData('whiteout_weather', { phase: phase, exposure: exposure })
      player.data.winterForecast = forecast
    }
    const survival = !player.isCreative() && !player.isSpectator()
    let extra = Math.round(wind * exposure * 10) / 10
    if (survival) {
      easeStart(player, age)
      extra -= stoveShelter(player, extra)
      applyFront(player, cold + extra + seasonal - houseHeat(player, now))
      sendCampStatus(player, extra)
      if (trial && player.isAlive()) {
        const room = player.data.shelter
        if (room && room.sealed && room.passive >= 4 && room.stored >= 20) occupied = true
      }
    }

    // Не тратим предупреждение во сне. После пробуждения показываем текущую погоду.
    if (player.isSleeping()) return
    if (survival && day === 1 && age >= 9600 && age < 9620) {
      player.tell('§eК вечеру холодает. Разожги костёр и запасись дровами.')
    }
    const changed = player.data.winterPhase !== phase
    const newDay = player.data.winterDay !== day
    const gale = phase === 'blizzard' && state.getBoolean('Gale')
    if (changed && phase === 'warning') {
      player.tell('§eВетер крепчает. Скоро метель, ищи укрытие.')
    } else if (gale && (changed || left === 30)) {
      player.tell(left <= 30 ? '§cБелая мгла близко. Держитесь вместе.' :
        '§6Метель усилится до белой мглы. Проверьте связь.')
    }

    // Одна строка над панелью. Стволы и короткие перебежки между стенами
    // не должны вытеснять подсказки костра и лечения.
    const sheltered = exposure === 0
    const strong = wind >= 3 && survival
    if (newDay || changed) {
      const prefix = newDay ? 'День ' + day + '  •  ' + stage.name + '  ·  ' : ''
      const radio = storm ? '  •  Рация до ' + WinterRadio.range + ' м' : ''
      player.setStatusMessage(prefix + sky.name + radio)
    } else if (strong && player.data.windCover !== sheltered && player.data.windCandidate === sheltered) {
      player.setStatusMessage(sheltered ? 'Здесь нет ветра' : 'Ветер ' + direction.from + '  −' + extra + ' °C')
      player.data.windCover = sheltered
    }
    if (changed || !strong || newDay) player.data.windCover = sheltered
    player.data.windCandidate = sheltered
    player.data.winterDay = day
    player.data.winterPhase = phase
  })
  if (occupied) {
    let heldFor = root.getInt('WhiteoutHold') + 1
    if (heldFor >= 60) {
      root.putInt('WhiteoutWintered', day)
      root.remove('WhiteoutHold')
      server.tell('§6День ' + day + ' · Дом выдержал белую мглу. Зимовка состоялась!')
    } else root.putInt('WhiteoutHold', heldFor)
  } else if (root.contains('WhiteoutHold')) root.remove('WhiteoutHold')
})
