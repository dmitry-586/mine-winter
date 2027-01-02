ServerEvents.tags('item', event => {
  // Карту можно вшить в книгу, даже если на поверхности нет пчёл и слизней.
  event.add('map_atlases:sticky_crafting_items', '#notreepunching:string')
})

ServerEvents.recipes(event => {
  // Родные рецепты улучшения переносят содержимое. Железо требует медной основы.
  event.remove({ mod: 'sophisticatedbackpacks', not: { id: /^sophisticatedbackpacks:(backpack|backpack_dye|copper_backpack|iron_backpack_from_copper)$/ } })

  // Оставляем компактную палатку и спальники. Три шерсти в ряд уже заняты простынёй.
  event.remove({ mod: 'simplytents', not: { id: 'simplytents:tent' } })
  event.remove({ mod: 'comforts', not: { id: /^comforts:sleeping_bag_to_/ } })
  event.shaped('comforts:sleeping_bag_white', ['S S', 'WWW'], {
    S: '#notreepunching:string', W: '#minecraft:wool'
  }).id('whiteout:sleeping_bag')

  // В безлюдном лесу не нужны овцы. Не открываем обратный крафт шерсти в паутину.
  event.shaped('comforts:sleeping_bag_white', ['SSS', 'FFF', 'SSS'], {
    S: 'notreepunching:plant_string', F: 'notreepunching:plant_fiber'
  }).id('whiteout:field_bag')

  event.shapeless('minecraft:paper', ['notreepunching:plant_fiber', 'notreepunching:plant_fiber',
    'notreepunching:plant_fiber', 'minecraft:snowball']).id('whiteout:fiber_paper')

  // Для полозьев нужны два железных самородка, для обвязки годится растительная нить.
  event.forEachRecipe({ id: /^snowyspirit:sled_/ }, recipe => {
    const sled = recipe.getOriginalRecipeResult().id
    const planks = 'minecraft:' + sled.split(':sled_')[1] + '_planks'
    event.shaped(sled, ['PPS', 'STS', 'I I'], {
      P: planks, S: 'minecraft:stick', T: '#notreepunching:string', I: 'minecraft:iron_nugget'
    }).id(recipe.getId())
  })
})

// Сеть хранит координаты, а не ссылки на чанки. Дальность линии и охват мачты
// считаем по горизонтали. Прямая связь, как у раций, учитывает и высоту.
const engineerPos = Java.loadClass('net.minecraft.core.BlockPos')
const engineerRadio = Java.loadClass('net.tonicarter.walkietalkies.item.Data')
const engineerListeners = Java.loadClass('net.tonicarter.walkietalkies.core.Radios')
const engineerAir = Java.loadClass('net.tonicarter.walkietalkies.core.ServerConfig')

function engineerCoords(at) {
  return ' · X ' + Math.floor(at.x) + ' Y ' + Math.floor(at.y) + ' Z ' + Math.floor(at.z)
}

function engineerDistance(a, b) {
  let x = a.x - b.x, z = a.z - b.z
  return Math.sqrt(x*x + z*z)
}

function engineerNodes(p) {
  let root = p.server.persistentData
  let saved = root.getCompound('WhiteoutBeacons')
  let nodes = []
  let stale = []
  saved.getAllKeys().forEach(key => {
    let xyz = String(key).split(',').map(Number)
    let pos = new engineerPos(xyz[0], xyz[1], xyz[2])
    if (p.level.isLoaded(pos) && p.level.getBlock(pos).id !== 'kubejs:engineer_beacon') stale.push(key)
    else nodes.push({key: String(key), x: xyz[0], y: xyz[1], z: xyz[2], radius: saved.getInt(key)})
  })
  stale.forEach(key => saved.remove(key))
  return nodes
}

function engineerConnected(nodes, starts) {
  let queue = starts.slice()
  for (let i = 0; i < queue.length; i++) {
    nodes.forEach(node => {
      if (!queue.includes(node) && engineerDistance(queue[i], node) <= 600) queue.push(node)
    })
  }
  return queue
}

function engineerSpan(nodes, base) {
  return nodes.some(n => engineerDistance(n, base) >= 256 && engineerDistance(n, base) <= 600)
}

BlockEvents.rightClicked('kubejs:engineer_beacon', event => {
  let p = event.player
  if (String(event.hand) !== 'MAIN_HAND' || !engineerActive(p) || event.item.id !== 'kubejs:engineer_wrench') return
  if (engineerRank(p) < 2 || !p.mayBuild()) {
    p.tell('§eДля настройки маяка нужен Инженер II уровня.')
    return
  }
  let b = event.block
  let nodes = engineerNodes(p)
  let key = [b.x, b.y, b.z].join(',')
  let old = nodes.find(n => n.key === key)
  let radius = engineerSkill(p, 10, 1) ? 350 : engineerSkill(p, 6, 1) ? 160 : 96
  if (old && old.radius >= radius) {
    p.tell('§bМаяк работает · охват ' + old.radius + ' м · в сети ' + engineerConnected(nodes, [old]).length)
    return
  }
  if (!old && (nodes.length >= 32 || nodes.some(n => engineerDistance(n, b) < 64))) {
    p.tell('§eМинимум 64 м между маяками. Всего можно включить 32. Разбери лишние киркой.')
    return
  }
  let root = p.server.persistentData
  let saved = root.getCompound('WhiteoutBeacons')
  saved.putInt(key, radius)
  root.put('WhiteoutBeacons', saved)
  p.tell('§bМаяк включён · охват ' + radius + ' м · /route с атласом · /relay с рацией')
  if (!old) {
    global.winterMilestone(p, 'engineer', 'mast')
    if (engineerSpan(nodes, b)) global.winterMilestone(p, 'engineer', 'line')
  }
  event.cancel()
})

// Удаляем запись после фактического разрушения. Отменённая добыча сохраняет связь.
BlockEvents.broken('kubejs:engineer_beacon', event => {
  if (String(event.level.dimension) !== 'minecraft:overworld') return
  let pos = event.block.pos.immutable()
  let server = event.server
  server.scheduleInTicks(1, () => {
    let level = server.overworld()
    if (level.isLoaded(pos) && level.getBlock(pos).id !== 'kubejs:engineer_beacon')
      server.persistentData.getCompound('WhiteoutBeacons').remove([pos.x, pos.y, pos.z].join(','))
  })
})

function engineerChannel(p) {
  for (let radio of [p.mainHandItem, p.offHandItem]) {
    if (radio.id === 'walkietalkies:walkie_talkie' && engineerRadio.on(radio)) return engineerRadio.freq(radio)
  }
  return null
}

const engineerAtlas = Java.loadClass('pepjebs.mapatlases.item.MapAtlasItem')
const engineerMapKey = Java.loadClass('pepjebs.mapatlases.map_collection.MapKey')
const engineerWorld = Java.loadClass('net.minecraft.world.level.Level').OVERWORLD

function engineerRoute(p) {
  if (!engineerActive(p)) return 0
  let atlas = null
  for (let i = -1; i < 36; i++) {
    let item = i < 0 ? p.offHandItem : p.inventory.getItem(i)
    if (item.id === 'map_atlases:atlas') {
      atlas = item
      break
    }
  }
  if (!atlas && !(engineerSkill(p, 8, 1) && engineerChannel(p) !== null)) {
    p.tell('§eПоложи атлас в инвентарь.')
    return 0
  }
  let nodes = engineerNodes(p).sort((a,b) => engineerDistance(p,a) - engineerDistance(p,b))
  if (!nodes.length) {
    p.tell('§7В эфире тихо. Включи первый маяк монтажным ключом.')
    return 0
  }
  let linked = engineerConnected(nodes, [nodes[0]])
  let maps = atlas && engineerAtlas.getMaps(atlas, p.level)
  let slice = atlas && engineerAtlas.getSelectedSlice(atlas, engineerWorld)
  p.tell('§bПутевые маяки · зелёным отмечена сеть ближайшего')
  nodes.forEach(n => {
    let dir = forestDirection(p, n)
    let sheet = maps && maps.select(engineerMapKey.at(maps.getScale(), n.x, n.z, slice))
    p.tell((linked.includes(n) ? '§a' : '§7') + dir + ' ' + Math.round(engineerDistance(p,n)) + ' м' +
      engineerCoords(n) + ' · охват ' + n.radius + ' м' + (atlas ? sheet ? ' · лист №' + sheet.id : ' · нет листа' : ''))
  })
  if (atlas && engineerRank(p) && !p.isCreative() && engineerDistance(p, nodes[0]) <= 16) {
    let last = global.winterProgress(p).getString('WhiteoutSurvey')
    let start = linked.find(n => n.key === last)
    if (start && engineerDistance(start, nodes[0]) >= 256) {
      global.winterMilestone(p, 'engineer', 'survey')
      global.winterXP(p, 'engineerSurvey', 8, 1200)
    }
    if (!start || engineerDistance(start, nodes[0]) >= 256) global.winterProgress(p).putString('WhiteoutSurvey', nodes[0].key)
  }
  return 1
}

function engineerRelay(p, code, label) {
  if (!engineerActive(p)) return 0
  let freq = engineerChannel(p)
  if (freq === null) {
    p.tell('§eВозьми включённую рацию в руку. Настройка частоты — Y.')
    return 0
  }
  if (p.data.engineerTransmit > p.level.time) {
    p.setStatusMessage('Подожди несколько секунд перед передачей')
    return 0
  }
  p.data.engineerTransmit = p.level.time + 100
  let nodes = engineerNodes(p)
  let nearby = nodes.filter(n => engineerDistance(p,n) <= n.radius)
  let linked = engineerConnected(nodes, nearby)
  let range = engineerAir.range * (engineerSkill(p, 3, 1) ? 1.25 : 1)
  let received = 0, relayed = 0
  if (code === 'sos') {
    p.data.winterSignal = p.level.time + 1200
    if (engineerSkill(p, 9, 1)) p.potionEffects.add('minecraft:glowing', 400, 0, false, false)
  }
  p.level.players.forEach(other => {
    if (other.uuid.equals(p.uuid) || other.isSpectator() || !engineerListeners.get(other.uuid).listens(freq)) return
    let direct = other.distanceToSqr(p) <= range * range
    if (!direct && !linked.some(n => engineerDistance(other,n) <= n.radius)) return
    if (!direct) relayed++
    received++
    other.tell((direct ? '§bРация' : '§6Маяки') + ' · ' + p.username + ' · ' + label + engineerCoords(p))
  })
  p.tell('§b' + label + ' · принято ' + received + ' · через сеть ' + relayed + ' · доступно маяков ' + linked.length)
  if (engineerRank(p)) {
    let phase = p.server.persistentData.getCompound('WhiteoutWeather').getString('Phase')
    if ((phase === 'blizzard' || phase === 'whiteout') && (relayed || nearby.some(n => engineerSpan(nodes,n))))
      global.winterMilestone(p, 'engineer', 'storm')
    if (received) global.winterXP(p, 'engineerRelay', relayed ? 8 : 3, 1200)
  }
  return 1
}

ServerEvents.commandRegistry(event => {
  event.register(event.commands.literal('route').executes(ctx => engineerRoute(ctx.source.getPlayerOrException())))
  let root = event.commands.literal('relay')
  let signals = {sos: '§cНужна помощь', camp: '§6Сбор у лагеря', safe: '§aВсё спокойно'}
  root.executes(ctx => {
    let p = ctx.source.getPlayerOrException()
    Object.keys(signals).forEach(code => p.tell(Text.of(signals[code] + ' · /relay ' + code).clickRunCommand('/relay ' + code)))
    return 1
  })
  Object.keys(signals).forEach(code => {
    root.then(event.commands.literal(code).executes(ctx => engineerRelay(ctx.source.getPlayerOrException(), code, signals[code])))
  })
  event.register(root)
})
