// Карточка появляется по Shift. Состояние комнаты уже посчитано погодой.
const campTraits = Java.loadClass('com.momosoftworks.coldsweat.api.util.Temperature$Trait')
function fuelTime(block) {
  if (!block.entity || String(block.properties.get('lit')) !== 'true') return ''
  let ticks = 0
  if (block.id === 'hardcore_torches:hardcore_campfire') ticks = block.entity.getFuel()
  else if (block.id === 'hardcore_torches:stove') ticks = block.entityData.getInt('Fuel')
  else if (closedStoves.includes(block.id)) ticks = block.entityData.getInt('BurnTime')
  else return ''
  const seconds = Math.ceil(ticks / 20)
  return 'Топливо  ' + Math.floor(seconds / 60) + 'м ' + seconds % 60 + 'с'
}

function campStatus(player) {
  const feet = player.level.getBlock(player.blockPosition())
  const room = player.data.shelter
  const current = RestTemperature.get(player, campTraits.BODY)
  const temp = Math.round(RestTemperature.get(player, campTraits.WORLD) * 25)
  const speed = player.data.previousBody == null ? 0 : current - player.data.previousBody
  const trend = speed < -0.8 ? 'Быстро мёрзнешь' : speed < -0.005 ? 'Остываешь' : speed > 0.005 && current <= 0 ? 'Согреваешься' : 'Стабильно'
  const wind = player.data.campWind || 0
  const air = room && room.sealed ? 'Дом  +' + Math.round(room.stored) + ' °C' :
    wind > 0 ? 'Ветер  −' + Math.round(wind * 10) / 10 + ' °C' : 'Ветра нет'
  const role = player.data.whiteoutRole
  const skill = global.winterRoles[role]
  const progress = skill ? skill.name + ' ' + winterRanks[player.data.whiteoutRank - 1] + '  ·  ' + player.data.whiteoutCount + '/14' : ''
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
  if (player.isShiftKeyDown() && !player.isSleeping()) {
    const lines = campStatus(player)
    const key = lines.join('\n')
    if (key !== player.data.lastStatus || player.age % 100 < 20) {
      player.sendData('whiteout_card', {lines: key})
      player.data.lastStatus = key
    }
  } else player.data.lastStatus = ''
  player.data.previousBody = RestTemperature.get(player, campTraits.BODY)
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
    player.tell('§6День ' + global.winterDay(player.server) + '   §fКомфорт ' + Math.round(comfort) + ' · для сна нужно 40')
    player.tell('§b' + campStatus(player).join('   '))
    if (room && room.sealed) {
      player.tell('§aЗакрыто   §fУтепление +' + Math.round(room.passive) + ' °C · запас тепла +' + Math.round(room.stored) + ' °C')
    } else if (player.level.getBlock(player.blockPosition()).up.canSeeSky) {
      player.tell('§eНад головой открытое небо. Нужна крыша.')
    } else {
      const holes = draftDirections(player)
      player.tell(holes ? '§eПроверь проёмы · ' + holes : '§eНет замкнутой комнаты. Проверь дверь, стены и крышу.')
    }
    const root = player.server.persistentData
    if (root.contains('WhiteoutWintered')) {
      player.tell('§6Зимовка состоялась · день ' + root.getInt('WhiteoutWintered'))
    } else {
      player.tell('§7С 22-го дня переживи минуту белой мглы в закрытом доме. Утепление от +4, запас от +20 °C.  §f' + root.getInt('WhiteoutHold') + '/60')
    }
    return 1
  }))
})
