// Карточка появляется по Shift. Состояние комнаты уже посчитано погодой.
const campTraits = Java.loadClass('com.momosoftworks.coldsweat.api.util.Temperature$Trait')
function fuelTime(block) {
  if (!block.entity || String(block.properties.get('lit')) !== 'true') return ''
  let ticks = 0
  if (block.id === 'hardcore_torches:hardcore_campfire') ticks = block.entity.getFuel()
  else if (block.id === 'hardcore_torches:stove') ticks = block.entityData.getInt('Fuel')
  else if (closedStoves.includes(block.id)) ticks = block.entityData.getInt('BurnTime')
  else return ''
  if (block.id === 'minecraft:furnace') ticks = stoveDisplayTime(block, ticks)
  const seconds = Math.ceil(ticks / 20)
  let text = 'Огонь ' + Math.floor(seconds / 60) + 'м ' + seconds % 60 + 'с'
  if (block.id === 'hardcore_torches:stove' && block.entity.persistentData.getBoolean('AutoCoal')) {
    const coal = block.down.id === 'minecraft:barrel' ? stoveCoal(block.down.entity, true) : 0
    text += coal ? ' · уголь ×' + coal : ' · нет угля'
  }
  return text
}

function campStatus(player) {
  const feet = player.level.getBlock(player.blockPosition())
  const room = player.data.shelter
  const current = RestTemperature.get(player, campTraits.BODY)
  const temp = Math.round(RestTemperature.get(player, campTraits.WORLD) * 25)
  const speed = player.data.bodyTrend || 0
  const trend = speed < -0.8 ? 'Мёрзнешь!' : speed < -0.005 ? 'Остываешь' : speed > 0.005 && current <= 0 ? 'Согреваешься' : 'Стабильно'
  const wind = player.data.campWind || 0
  const air = room && room.sealed ? 'Дом  +' + Math.floor(room.stored) + ' °C' :
    wind > 0 ? 'Ветер  −' + Math.round(wind * 10) / 10 + ' °C' : 'Ветра нет'
  const role = player.data.whiteoutRole
  const skill = global.winterRoles[role]
  const progress = skill ? skill.name + ' ' + winterRanks[player.data.whiteoutRank - 1] + '  ·  ' + player.data.whiteoutXP + ' опыта' : ''
  const model = RestAid.getDamageModel(player)
  const critical = model && (model.HEAD.currentHealth <= 2 || model.BODY.currentHealth <= 2)
  const lines = [temp + ' °C  ·  ' + trend, air]
  if (progress) lines.push(progress)
  for (let b of [feet.north, feet.east, feet.south, feet.west, feet.down]) {
    let fuel = fuelTime(b)
    if (fuel) {
      lines.push(fuel)
      break
    }
  }
  if (critical) lines.push('Опасная рана · H')
  return lines
}

function sendCampStatus(player, wind) {
  player.data.campWind = wind
  const body = RestTemperature.get(player, campTraits.BODY)
  player.data.bodyTrend = player.data.previousBody == null ? 0 : body - player.data.previousBody
  player.data.previousBody = body
  if (player.isShiftKeyDown() && !player.isSleeping()) {
    const lines = campStatus(player)
    const key = lines.join('\n')
    if (key !== player.data.lastStatus || player.age % 100 < 20) {
      player.sendData('whiteout_card', {lines: key})
      player.data.lastStatus = key
    }
  } else player.data.lastStatus = ''
}

// При осмотре проверяем ближайшие прямые пути наружу, включая крышу.
// Не выдаём направление наугад, если щель за поворотом.
function draftDirections(player) {
  const start = player.level.getBlock(player.blockPosition())
  const leaks = []
  for (let ray of [[0, 1, 0, 'крыша'], [0, 0, -1, 'север'], [1, 0, 0, 'восток'], [0, 0, 1, 'юг'], [-1, 0, 0, 'запад']]) {
    for (let n = 1; n <= 16; n++) {
      let b = start.offset(n * ray[0], 1 + n * ray[1], n * ray[2])
      if (blocksWind(b)) break
      if (b.canSeeSky && (ray[1] || !start.up.canSeeSky)) {
        leaks.push(ray[3])
        break
      }
    }
  }
  return leaks.join(', ')
}

ServerEvents.commandRegistry(event => {
  event.register(event.commands.literal('camp').executes(ctx => {
    const player = ctx.source.getPlayerOrException()
    if (String(player.level.dimension) !== 'minecraft:overworld') return 0
    const room = player.data.shelter
    const comfort = RestComfort.calculateComfort(player.level, player, player.blockPosition()).comfort
    player.tell('§6День ' + global.winterDay(player.server) + '   §fКомфорт ' + Math.round(comfort) + ' · чем уютнее, тем больше сил вернёт сон')
    player.tell('§b' + campStatus(player).join('   '))
    if (room && room.sealed) {
      if (room.onFloor) player.tell('§6Тёплый пол · под ногами есть нагрев')
      player.tell('§aЗакрыто   §fУтепление +' + Math.floor(room.passive) + ' °C · запас тепла +' + Math.floor(room.stored) + ' °C')
      if (room.thin) player.tell('§eДоски или шерсть помогут удержать тепло.')
      else if (room.large) player.tell('§eПросторно. Добавь печь или отдели спальню.')
      else if (room.stored < 20) player.tell('§eРазожги печь и дай комнате прогреться.')
      else if (RestTemperature.get(player, campTraits.WORLD) * 25 < 10) player.tell('§eЗдесь холодно. Подойди ближе к печи.')
    } else if (player.level.getBlock(player.blockPosition()).up.canSeeSky) {
      player.tell('§eНад головой открытое небо. Нужна крыша.')
    } else {
      const holes = draftDirections(player)
      player.tell(holes ? '§eПроверь проёмы · ' + holes : '§eНет замкнутой комнаты. Проверь дверь, стены и крышу.')
    }
    const root = player.server.persistentData
    const day = global.winterDay(player.server)
    player.tell('§b' + campForecast(player.server))
    const marks = root.getCompound('WhiteoutChapters')
    for (let chapter of campChapters) {
      if (day < chapter.day) break
      let ids = Object.keys(chapter.goals)
      if (ids.every(id => marks.getBoolean(id))) continue
      player.tell('§6' + chapter.title + ' · ' + ids.map(id =>
        (marks.getBoolean(id) ? '§a✓ ' : '§7○ ') + chapter.goals[id]).join('  '))
    }
    if (root.contains('WhiteoutFinal')) {
      player.tell('§6Последняя вахта пройдена · день ' + root.getInt('WhiteoutFinal'))
      return 1
    }
    if (day >= 23) {
      let tasks = root.getCompound('WhiteoutSupplies')
      player.tell('§bВахта · ' + Object.keys(winterSupplies).map(id =>
        (tasks.getBoolean(id) ? '§a✓ ' : '§7○ ') + winterSupplies[id]).join('  '))
      if (suppliesReady(root)) player.tell('§6С 30-го дня · белая мгла в тёплом доме · ' + root.getInt('WhiteoutFinalHold') + '/90 с')
    }
    if (root.contains('WhiteoutWintered')) {
      player.tell('§6Зимовка состоялась · день ' + root.getInt('WhiteoutWintered'))
    } else if (day < 30 || !suppliesReady(root)) {
      player.tell('§7С 22-го дня · белая мгла · §f' + root.getInt('WhiteoutHold') + '/60 с')
    }
    player.tell('§7Закрытый дом · утепление +4, запас +20, воздух от +10 °C. Нужен согретый жилец.')
    return 1
  }))
})
