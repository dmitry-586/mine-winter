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

// Общие первые трое суток. Замедляем набор температуры, не подменяя
// показания термометра, тепло одежды и восстановление у огня.
const FrontRate = Java.loadClass('com.momosoftworks.coldsweat.api.util.Temperature$Trait').RATE
const FrontMultiply = Java.loadClass('com.momosoftworks.coldsweat.api.temperature.modifier.SimpleTempModifier$Operation').MULTIPLY

function easeStart(player, age) {
  // Опоздавшему даём три минуты добраться до группы. Срок идёт по
  // часам мира даже вне игры, повторный вход и смерть его не продлевают.
  const choosing = !player.data.whiteoutRole && !player.persistentData.getBoolean('WhiteoutSettled')
  const left = player.persistentData.getLong('WhiteoutArrivalUntil') - player.server.overworld().time
  if (!choosing && age >= 72000 && left <= 0) return
  const season = Math.min(1, 0.1 + 0.9 * Math.max(0, age - 12000) / 60000)
  // Две минуты на сбор, за последнюю минуту плавно возвращается полный холод.
  const arrival = left <= 0 ? 1 : 0.05 + 0.95 * Math.pow(Math.max(0, 1 - left / 1200), 2)
  const factor = choosing ? 0 : Math.min(season, arrival)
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

function nextSky(phase, gale, stage, roll) {
  switch (phase) {
    case 'clear': return roll < 0.22 ? 'frost' : 'light'
    case 'frost': return 'light'
    case 'light': return roll < 0.8 ? 'snow' : 'clear'
    case 'snow': return roll < stage.risk ? 'warning' : 'easing'
    case 'warning': return 'blizzard'
    case 'blizzard': return gale ? 'whiteout' : 'easing'
    case 'whiteout': return 'easing'
    default: return 'clear'
  }
}

// У каждого фронта свой жребий. Прогноз смотрит вперёд тем же расчётом,
// не расходуя случайные числа мира и не меняя сохранённую погоду.
const SkyRandom = Java.loadClass('java.util.Random')
function skyAt(seed, tick, day, phase, gale, watch) {
  const stage = winterStages[Math.min(3, Math.floor((day - 1) / 7))]
  const random = new SkyRandom(seed + tick * 7919)
  if (watch) {
    if (phase !== 'whiteout' && phase !== 'blizzard') phase = 'warning'
  } else phase = nextSky(phase, gale, stage, random.nextDouble())
  if (day === 1 && (phase === 'frost' || phase === 'warning')) phase = phase === 'frost' ? 'light' : 'easing'
  if (watch || phase === 'warning') gale = watch || (day >= 3 && random.nextDouble() < stage.gale)
  const sky = winterSky[phase]
  let seconds = sky.min + random.nextInt(sky.max - sky.min + 1)
  if (phase === 'clear') seconds = Math.round(seconds * stage.clear)
  if (phase === 'blizzard' || phase === 'whiteout') seconds = Math.round(seconds * stage.storm)
  const bite = day >= 8 && phase === 'clear' && random.nextDouble() < 0.3
  return { phase: phase, gale: gale, bite: bite, end: tick + seconds * 20 }
}

function campForecast(server) {
  const root = server.persistentData
  const state = root.getCompound('WhiteoutWeather')
  const now = server.overworld().time
  const origin = root.getLong('WhiteoutWinterStart')
  let front = { phase: state.getString('Phase'), gale: state.getBoolean('Gale'), end: state.getLong('End') }
  if (!winterSky[front.phase] || !state.contains('Seed')) return 'Уточняем прогноз'
  let watch = origin + (Math.max(30, global.winterDay(server)) - 1) * 24000 + 6000
  watch = Math.ceil(watch / 20) * 20
  if (watch <= now) watch += 24000
  if (root.contains('WhiteoutFinal')) watch = Infinity
  let alerts = []
  let storm = false
  let bite = state.getBoolean('Bite')
  if (front.end < now) return 'Уточняем прогноз'
  while (Math.min(front.end, watch) <= now + 24000) {
    let tick = Math.min(front.end, watch)
    let day = 1 + Math.floor((tick - origin) / 24000)
    front = skyAt(state.getInt('Seed'), tick, day, front.phase, front.gale, tick === watch)
    if (tick === watch) watch += 24000
    let eta = ' через ' + Math.max(1, Math.ceil((tick - now) / 1200)) + ' мин'
    if (!storm && front.phase === 'blizzard') {
      alerts.push((front.gale ? 'метель с белой мглой' : 'метель') + eta)
      storm = true
    } else if (!storm && front.phase === 'whiteout') {
      alerts.push('белая мгла' + eta)
      storm = true
    }
    if (!bite && front.bite) {
      alerts.push('хороший клёв' + eta)
      bite = true
    }
  }
  if (!storm) alerts.push('новых бурь не ожидается')
  return 'Прогноз на сутки · ' + alerts.join(' · ')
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
    let base = current.getLastInput(FrontWorld)
    let room = player.data.shelter
    // В прогретой комнате воздух общий. Близость к печи всё ещё даёт
    // несколько градусов. В просторном зале тот же огонь прогреет лишь часть.
    if (room && room.sealed && room.stored > 8) {
      let mix = Math.min(1, (room.stored - 8) / (room.onFloor ? 6 : 12))
      let floor = (12 + Math.min(6, room.passive)) / 25
      amount += Math.max(0, floor - base - amount) * mix
    }
    if (amount > 0) amount = Math.min(amount, Math.max(0, 24 / 25 - base))
    if (current.getTemperature() !== amount) current.setTemperature(amount)
    if ((degrees !== 0 || amount !== 0) && current.getTicksExisted() >= 40) {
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
  // У финала есть предсказуемое окно каждый день, без мгновенной метели при обновлении.
  const watch = day >= 30 && !root.contains('WhiteoutFinal') && root.getInt('WhiteoutWatchDay') !== day &&
    age % 24000 >= 6000 && age % 24000 < 6020
  if (!state.contains('Seed')) {
    state.putInt('Seed', Math.floor(Math.random() * 2147483647))
    root.put('WhiteoutWeather', state)
  }
  if (!winterSky[phase] || now >= state.getLong('End') || watch) {
    let previous = winterSky[phase] || winterSky.clear
    let plan = skyAt(state.getInt('Seed'), now, day, phase, state.getBoolean('Gale'), watch)
    phase = plan.phase
    if (watch) root.putInt('WhiteoutWatchDay', day)
    if (phase === 'light') state.putInt('Direction', Math.floor(Math.random() * 4))
    state.putBoolean('Gale', plan.gale)
    state.putBoolean('Bite', plan.bite)
    state.putString('Phase', phase)
    state.putLong('Start', now)
    state.putLong('End', plan.end)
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
  winterRaid(level, day, phase, direction)
  const trial = day >= 22 && phase === 'whiteout'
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
    if (!survival && !player.isSpectator()) houseHeat(player, now)
    if (survival) {
      easeStart(player, age)
      extra -= stoveShelter(player, extra)
      warmBrick(player)
      applyFront(player, cold + extra + seasonal - houseHeat(player, now))
      sendCampStatus(player, extra)
      if (trial && !occupied && safeResident(player)) occupied = true
    }

    // Не тратим предупреждение во сне. После пробуждения показываем текущую погоду.
    if (player.isSleeping()) return
    if (survival && day === 1 && age >= 12000 && age < 12020) {
      player.tell('§eК вечеру холодает. Разожги костёр и запасись дровами.')
    }
    const changed = player.data.winterPhase !== phase
    const newDay = player.data.winterDay !== day
    const gale = phase === 'blizzard' && state.getBoolean('Gale')
    if (changed && state.getBoolean('Bite')) player.tell('§bРыба у льда · до конца прояснения клёв лучше даже на знакомой лунке.')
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
    if (newDay && survival) {
      for (let chapter of campChapters) {
        if (day === chapter.day) player.tell('§6Дело лагеря · ' + chapter.title + ' · ' + Object.values(chapter.goals).join(' и ') + ' · /camp')
      }
    }
    if (newDay && survival && day === 23) player.tell('§bГотовьте лагерь к 30-му дню. Общие дела — /camp')
    if (watch && survival) player.tell('§6Последняя вахта · надвигается белая мгла. Проверь лагерь · /camp')
    if (changed || !strong || newDay) player.data.windCover = sheltered
    player.data.windCandidate = sheltered
    player.data.winterDay = day
    player.data.winterPhase = phase
  })
  // Старый результат остаётся в мире. Последняя вахта — отдельная цель.
  const final = day >= 30 && suppliesReady(root)
  const target = final ? 90 : 60
  const key = final ? 'WhiteoutFinalHold' : 'WhiteoutHold'
  if (final) root.remove('WhiteoutHold')
  if (occupied && !root.contains(final ? 'WhiteoutFinal' : 'WhiteoutWintered')) {
    let seconds = root.getInt(key) + 1
    if (seconds >= target) {
      if (!root.contains('WhiteoutWintered')) root.putInt('WhiteoutWintered', day)
      if (final) root.putInt('WhiteoutFinal', day)
      root.remove(key)
      server.tell('§6День ' + day + (final ? ' · Последняя вахта пройдена! Лагерь пережил зиму.' :
        ' · Дом выдержал белую мглу. Зимовка состоялась! Готовьтесь к последней вахте · /camp'))
    } else root.putInt(key, seconds)
  } else if (root.contains(key)) root.remove(key)
})

// Это памятные дела лагеря, не дополнительные условия последней вахты.
const campChapters = [
  { day: 10, title: 'Ночлег', goals: { drink: 'выпить кипяток', rest: 'поспать' } },
  { day: 15, title: 'Промысел', goals: { hunt: 'рыба или дичь', aid: 'бинт или пластырь' } },
  { day: 20, title: 'Разведка', goals: { trail: 'бочка на маршруте или сборка грелки' } }
]

function recordCampTask(player, id) {
  const task = id === 'game' || id === 'fish' ? 'hunt' : id === 'heater' || id === 'cache' ? 'trail' : id
  const root = player.server.persistentData
  const day = global.winterDay(player.server)
  if (day < 10) return
  for (let chapter of campChapters) {
    if (day < chapter.day || !chapter.goals[task]) continue
    let goals = root.getCompound('WhiteoutChapters')
    if (goals.getBoolean(task)) break
    goals.putBoolean(task, true)
    root.put('WhiteoutChapters', goals)
    let complete = Object.keys(chapter.goals).every(key => goals.getBoolean(key))
    player.server.tell('§a' + chapter.title + ' · ' + player.username + ' · ✓ ' + chapter.goals[task] +
      (complete ? ' · Готово!' : ' · /camp'))
  }
}

const winterSupplies = { hunt: 'рыба или дичь', aid: 'бинт или пластырь', drink: 'выпить кипяток' }

function recordSupplies(player, id) {
  const task = id === 'fish' || id === 'game' ? 'hunt' : id
  if (!winterSupplies[task] || global.winterDay(player.server) < 23) return
  const root = player.server.persistentData
  const work = root.getCompound('WhiteoutSupplies')
  if (work.getBoolean(task)) return
  work.putBoolean(task, true)
  root.put('WhiteoutSupplies', work)
  player.server.tell('§b' + player.username + ' · Лагерь готовит вахту · ✓ ' + winterSupplies[task] + '  /camp')
}

function suppliesReady(root) {
  const work = root.getCompound('WhiteoutSupplies')
  return Object.keys(winterSupplies).every(id => work.getBoolean(id))
}

function safeResident(player) {
  const room = player.data.shelter
  if (!room || !room.sealed || room.passive < 4 || room.stored < 20 || !player.isAlive() || !player.data.whiteoutRole) return false
  const model = RestAid.getDamageModel(player)
  return !(model && model.isUnconscious()) && FrontTemp.get(player, FrontWorld) * 25 >= 10 &&
    FrontTemp.get(player, RestBody) > -85
}
