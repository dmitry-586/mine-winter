const stoveNames = ['Обычная плавка', 'Обогрев', 'Жар', 'Летняя топка', 'Две топки']
const stoveSides = { north: [0, -1], east: [1, 0], south: [0, 1], west: [-1, 0] }
const stoveSlots = Java.loadClass('nuparu.tinyinv.world.inventory.SlotUtils')
const stoveRooms = new Map()
const stoveBeds = new Map()

function stoveDisplayTime(block, ticks) {
  const data = block.entity.persistentData
  const mode = data.getInt('StoveMode')
  const tier = data.getInt('StoveTier')
  if (mode === 1 && (tier < 3 || block.entity.getItem(0).isEmpty())) return ticks * (tier < 2 ? 1.5 : 1.8)
  return mode === 2 || mode === 4 ? ticks / 2 : ticks
}

function keeper(player) {
  return player.data.whiteoutRole === 'whiteout:keeper' && player.data.whiteoutRank >= 1
}

function stoveChoice(player, rank, side) {
  return player.data.whiteoutRank >= rank && Number(player.data['whiteoutPick' + rank]) === side
}

// Сначала проверяем всю стоимость. Вещи из недоступных ячеек не затрагиваем.
function stoveCost(player, cost, hint) {
  if (player.isCreative()) return true
  const used = []
  for (let i = 0; i < 36; i++) {
    let stack = player.inventory.getItem(i)
    if (stack.isEmpty() || stoveSlots.shouldRemoveSlot(player, i)) continue
    for (let id of Object.keys(cost)) {
      if (!cost[id] || !(id[0] === '#' ? stack.hasTag(id.slice(1)) : stack.id === id)) continue
      let take = Math.min(stack.count, cost[id])
      used.push([stack, take])
      cost[id] -= take
      break
    }
  }
  if (Object.values(cost).some(n => n > 0)) {
    player.setStatusMessage(hint)
    return false
  }
  used.forEach(pair => pair[0].shrink(pair[1]))
  return true
}

function stovePos(block) {
  return block.x + ',' + block.y + ',' + block.z
}

function stovePoint(level, key) {
  const xyz = String(key).split(',')
  const pos = new FeedPos(Number(xyz[0]), Number(xyz[1]), Number(xyz[2]))
  return level.isLoaded(pos) ? level.getBlock(pos) : null
}

function trackHeater(player, block, type) {
  const root = player.server.persistentData
  const list = root.getCompound('WhiteoutMasonry')
  list.putString(stovePos(block), type)
  root.put('WhiteoutMasonry', list)
}

function stoveSide(block, sign) {
  const vector = stoveSides[String(block.properties.get('facing'))]
  return block.offset(-vector[1] * sign, 0, vector[0] * sign)
}

function stampStove(block, tier) {
  block.entity.persistentData.putInt('StoveTier', tier)
  block.set('minecraft:furnace', {
    facing: String(block.properties.get('facing')), lit: String(block.properties.get('lit')), stove: String(tier)
  })
}

function improveStove(player, block, data, tier) {
  const rank = Number(player.data.whiteoutRank)
  if (tier === 1) {
    if (rank < 2) return 'Кирпичная печь · со II уровня'
    if (!stoveCost(player, { 'minecraft:brick': 8 }, 'Нужно 8 кирпичей')) return
    stampStove(block, 2)
    return 'Кирпичная печь · обогрев в 1,8 раза дольше'
  }
  if (tier === 2) {
    if (rank < 5) return 'Русская печь · с V уровня'
    let side = stoveSide(block, 1)
    let sign = side.id === 'minecraft:air' && side.up.id === 'minecraft:air' ? 1 : -1
    let extension = stoveSide(block, sign)
    if (extension.id !== 'minecraft:air' || block.up.id !== 'minecraft:air' || extension.up.id !== 'minecraft:air') return 'Освободи место над печью и сбоку'
    if (!stoveCost(player, { 'minecraft:brick': 12, 'minecraft:iron_ingot': 2 }, 'Нужно 12 кирпичей и 2 слитка железа')) return
    extension.set('kubejs:stove_hob', { facing: String(block.properties.get('facing')), powered: 'false' })
    data.putInt('HobSide', sign)
    stampStove(block, 3)
    return 'Русская печь · обе половины открывают одну топку'
  }
  const hob = stoveSide(block, data.getInt('HobSide'))
  if (hob.id !== 'kubejs:stove_hob') return 'Плита повреждена · разбери печь'
  if (!data.getBoolean('Mass')) {
    if (rank < 7) return 'Запас тепла · с VII уровня'
    if (!stoveCost(player, { 'minecraft:brick': 8 }, 'Для запаса нужно 8 кирпичей')) return
    data.putBoolean('Mass', true)
    return 'Кирпичная кладка · до двух минут тепла'
  }
  if (tier === 3 && rank >= 10 && Number(player.data.whiteoutPick10) > 0) {
    if (!stoveCost(player, { 'minecraft:stone': 8 }, 'Для облицовки нужно 8 камней')) return
    hob.set('kubejs:stove_hob', { facing: String(block.properties.get('facing')), powered: 'true' })
    data.putBoolean('Garden', stoveChoice(player, 10, 2))
    stampStove(block, 4)
    return 'Каменная печь · ' + (data.getBoolean('Garden') ? 'зимний сад' : 'до восьми минут тепла')
  }
  return 'В кладке тепла на ' + data.getInt('StoredHeat') + ' с'
}

function turnStove(player, block, data) {
  const tier = data.getInt('StoveTier')
  if (!tier) {
    stampStove(block, 1)
    trackHeater(player, block, 'stove')
    if (!player.isCreative() && !player.persistentData.getBoolean('WhiteoutFirstStove')) {
      player.persistentData.putBoolean('WhiteoutFirstStove', true)
      global.winterXP(player, 'keeperFirst', 10, 0)
    }
  }
  if (stoveChoice(player, 3, 2)) data.putBoolean('Beds', true)
  if (stoveChoice(player, 6, 1)) data.putBoolean('Floor', true)
  if (player.isShiftKeyDown() && tier) {
    if (stoveChoice(player, 3, 1) && player.offHandItem.id === 'minecraft:brick') {
      if (String(block.properties.get('lit')) !== 'true') return 'Сначала разожги огонь'
      if (!stoveCost(player, { '#minecraft:planks': 8 }, 'Для нагрева нужно 8 досок')) return
      if (!player.isCreative()) player.offHandItem.shrink(1)
      player.give(Item.of('kubejs:hot_brick', { Until: player.level.time + 4800 }))
      return 'Кирпич согреет на четыре минуты'
    }
    return improveStove(player, block, data, tier)
  }
  let mode = (data.getInt('StoveMode') + 1) % (tier >= 3 && stoveChoice(player, 9, 1) ? 5 : 3)
  if (mode === 4 && String(block.properties.get('lit')) !== 'true' && block.entity.getItem(1).isEmpty()) return 'Сначала положи топливо в печь'
  data.putInt('StoveMode', mode)
  return stoveNames[mode] + (data.getBoolean('Mass') ? ' · запас ' + data.getInt('StoredHeat') + ' с' : '')
}

function clickStove(event, block) {
  const { player, item } = event
  const data = block.entity.persistentData
  if (item.id === 'kubejs:stove_key') {
    let message = keeper(player) ? turnStove(player, block, data) : 'Ключом пользуется Завхоз'
    if (message) player.setStatusMessage(message)
  } else if (item.isEmpty() && player.isShiftKeyDown() && data.getInt('StoveMode')) {
    data.putInt('StoveMode', 0)
    player.setStatusMessage('Обычная плавка')
  } else if (event.block.id === 'kubejs:stove_hob') {
    player.openMenu(block.entity)
  } else return
  block.entity.setChanged()
  event.cancel()
}

function stoveUser(event) {
  return String(event.hand) === 'MAIN_HAND' && !event.player.isSpectator() && event.player.mayBuild() &&
    String(event.level.dimension) === 'minecraft:overworld'
}

BlockEvents.rightClicked('minecraft:furnace', event => {
  if (stoveUser(event) && event.block.entity) clickStove(event, event.block)
})

function hobParent(hob) {
  for (let sign of [1, -1]) {
    let parent = stoveSide(hob, sign)
    if (parent.id === 'minecraft:furnace' && parent.entity && parent.entity.persistentData.getInt('StoveTier') >= 3 &&
        stoveSide(parent, parent.entity.persistentData.getInt('HobSide')).pos.equals(hob.pos)) return parent
  }
  return null
}

BlockEvents.rightClicked('kubejs:stove_hob', event => {
  if (!stoveUser(event)) return
  const parent = hobParent(event.block)
  if (parent) clickStove(event, parent)
})

BlockEvents.broken('kubejs:stove_hob', event => {
  const parent = hobParent(event.block)
  if (parent) {
    event.player.setStatusMessage('Разбери печь с той стороны, где топка')
    event.cancel()
  }
})
BlockEvents.broken('minecraft:furnace', event => {
  const block = event.block
  if (!block.entity || block.entity.persistentData.getInt('StoveTier') < 3) return
  const hob = stoveSide(block, block.entity.persistentData.getInt('HobSide'))
  if (hob.id === 'kubejs:stove_hob') hob.set('minecraft:air')
})

function warmBrick(player) {
  if (player.inventory.countItem(Item.of('kubejs:hot_brick').item) === 0 && !player.data.carriedHeat) return
  let active = false
  for (let i = 0; i < player.inventory.getContainerSize(); i++) {
    let item = player.inventory.getItem(i)
    if (item.id !== 'kubejs:hot_brick') continue
    if (item.nbt && item.nbt.getLong('Until') > player.level.time) active = true
    else player.inventory.setItem(i, Item.of('minecraft:brick'))
  }
  player.data.carriedHeat = active
  let current = null
  FrontTemp.getModifiers(player, FrontRate).forEach(mod => {
    if (mod.getNBT().getBoolean('HotBrick')) current = mod
  })
  let factor = active && FrontTemp.get(player, FrontWorld) <= 0 ? 2 / 3 : 1
  if (current) {
    current.setTemperature(factor)
    if (active) current.setTicksExisted(0)
  } else if (active) {
    current = new FrontModifier(factor, FrontMultiply)
    current.getNBT().putBoolean('HotBrick', true)
    current.expires(40)
    FrontTemp.addModifier(player, current, FrontRate, FrontLast)
  }
}

function stoveKey(event) {
  return event.item.id === 'kubejs:stove_key' && stoveUser(event) && keeper(event.player)
}

BlockEvents.rightClicked('minecraft:barrel', event => {
  if (!stoveKey(event) || !stoveChoice(event.player, 4, 1)) return
  const top = event.block.up
  if (top.id !== 'minecraft:furnace' || !top.entity || top.entity.persistentData.getInt('StoveTier') < 2) return
  const data = top.entity.persistentData
  const reserve = data.getInt('Reserve')
  const amount = reserve === 0 ? 4 : reserve === 4 ? 8 : reserve === 8 ? 16 : 0
  data.putInt('Reserve', amount)
  top.entity.setChanged()
  event.player.setStatusMessage(amount ? 'Оставить в бочке · ' + amount + ' угля' : 'Подача из бочки отключена')
  event.cancel()
})

function feedMasonry(block, data) {
  const reserve = data.getInt('Reserve')
  if (!reserve || !data.getInt('StoveMode') || !block.entity.getItem(1).isEmpty()) return
  const barrel = block.down
  if (barrel.id !== 'minecraft:barrel' || !barrel.entity || stoveCoal(barrel.entity, true) <= reserve) return
  const slot = stoveCoal(barrel.entity, false)
  block.entity.setItem(1, barrel.entity.removeItem(slot, 1))
  barrel.entity.setChanged()
  block.entity.setChanged()
}

BlockEvents.rightClicked(event => {
  const block = event.block
  if (!['minecraft:glass', 'kubejs:glass_shutter', 'kubejs:wool_shutter'].includes(block.id)) return
  if (!stoveKey(event) || !stoveChoice(event.player, 4, 2)) return
  if (block.id === 'minecraft:glass' && !stoveCost(event.player, { '#minecraft:planks': 1, '#minecraft:wool': 1 }, 'Нужны доска и шерсть')) return
  const open = block.id === 'kubejs:wool_shutter'
  block.set(open ? 'kubejs:glass_shutter' : 'kubejs:wool_shutter')
  event.player.setStatusMessage(open ? 'Ставни открыты' : 'Ставни закрыты')
  event.cancel()
})

BlockEvents.rightClicked('minecraft:bricks', event => {
  if (!stoveKey(event)) return
  const { player, block } = event
  // Щит отмечаем только на общей стене, вплотную к топке.
  if (stoveChoice(player, 6, 2)) {
    for (let dir of Object.values(stoveSides)) {
      let stove = block.offset(-dir[0], 0, -dir[1])
      if (stove.id !== 'minecraft:furnace' || !stove.entity || stove.entity.persistentData.getInt('StoveTier') < 3) continue
      let data = stove.entity.persistentData
      data.putString('Shield', data.getString('Shield') === stovePos(block) ? '' : stovePos(block))
      stove.entity.setChanged()
      player.setStatusMessage(data.getString('Shield') ? 'Щит отдаёт тепло за стену' : 'Щит отключён')
      event.cancel()
      return
    }
  }
  if (stoveChoice(player, 8, 1) || stoveChoice(player, 8, 2)) {
    if (global.ductHeat(block.level, block.up.pos) <= 0) {
      player.setStatusMessage('Уложи кирпичный блок под потоком тёплого воздуха')
    } else {
      trackHeater(player, block, stoveChoice(player, 8, 1) ? 'room' : 'soil')
      player.setStatusMessage('Кладка у трубы накапливает тепло')
    }
    event.cancel()
  }
})

// Считаем один раз на прибор, а не для каждого жильца. Кэш действует
// до следующей проверки. Сквозняки и границы по-прежнему определяет Room Climate.
function masonryRoom(block) {
  if (!block.level.isLoaded(block.pos)) return null
  const room = WinterRooms.analyze(block.level, block.pos)
  if (!room.tracked() || room.overflowed() || !room.enclosed() || room.openingCount() > 0) return null
  const key = roomBounds(room)
  if (!stoveRooms.has(key)) {
    let history = warmRooms.get(key)
    stoveRooms.set(key, { key: key, score: 0, floor: 0, duct: 0, hot: false, warm: history && history.heat >= 12 })
  }
  return stoveRooms.get(key)
}

function heatBed(block, radius) {
  for (let x = -radius; x <= radius; x++) {
    for (let z = -radius; z <= radius; z++) {
      let base = block.offset(x, 0, z)
      stoveBeds.set(stovePos(base), block.pos)
    }
  }
}

global.masonryHeat = base => stoveBeds.get(stovePos(base))

function heatStrip(block, data, room) {
  const beds = data.getBoolean('Beds')
  const floor = data.getBoolean('Floor')
  if (!beds && !floor) return
  for (let dir of Object.values(stoveSides)) {
    for (let i = 1; i <= 5; i++) {
      let base = block.offset(i * dir[0], 0, i * dir[1])
      if (!base.level.isLoaded(base.pos) || base.down.down.id !== 'minecraft:bricks') break
      if (beds && base.down.id === 'minecraft:farmland') stoveBeds.set(stovePos(base), base.pos)
      if (floor && room && (base.down.hasTag('minecraft:planks') || base.down.id === 'minecraft:stone')) room.floor = Math.max(room.floor, i)
    }
  }
}

function masonryFire(block, phase) {
  const data = block.entity.persistentData
  const mode = data.getInt('StoveMode')
  const lit = String(block.properties.get('lit')) === 'true'
  const heating = lit && mode !== 3
  const front = stoveSides[String(block.properties.get('facing'))]
  const mouth = block.offset(front[0], 0, front[1])
  const room = lit || data.getInt('StoredHeat') > 0 ? masonryRoom(mouth) : null
  const garden = data.getBoolean('Garden')
  let stored = data.getInt('StoredHeat')
  if (!lit && !stored) return
  if (data.getBoolean('Mass')) {
    let cap = !garden && data.getInt('StoveTier') === 4 ? 480 : 120
    let elapsed = Math.max(0, Math.floor((block.level.time - data.getLong('HeatCheck')) / 20))
    if (room && heating && room.warm) stored = Math.min(cap, stored + Math.min(elapsed, 5))
    if (!heating) stored = Math.max(0, stored - elapsed * (phase === 'whiteout' || phase === 'frost' ? 2 : 1))
    data.putLong('HeatCheck', block.level.time)
    data.putInt('StoredHeat', stored)
    block.entity.setChanged()
  }
  const warm = heating || stored > 0
  let shield = null
  if (warm && data.getString('Shield')) {
    let wall = stovePoint(block.level, data.getString('Shield'))
    if (wall && wall.id === 'minecraft:bricks') {
      shield = wall.offset(wall.x - block.x, 0, wall.z - block.z)
      heatBed(shield, garden ? 2 : 1)
    }
  }
  if (room) {
    let power = !heating ? 0 : mode === 4 ? 1.6 : mode === 1 ? 0.8 : 1
    if (!heating && stored) power = 0.8
    room.score += 0.82 * (power * (shield ? 0.8 : 1) - (lit ? 1 : 0))
    room.hot = room.hot || warm
  }
  if (warm) {
    heatStrip(block, data, room)
    if (garden && !shield) heatBed(mouth, 2)
  }
}

const pipeReserves = new Map()
function storeDuct(block, type) {
  const vent = block.up
  const room = masonryRoom(vent)
  if (!room || room.ductSeen) return
  room.ductSeen = true
  const previous = pipeReserves.get(room.key)
  const supplied = global.ductHeat(block.level, vent.pos)
  let seconds = previous ? previous.seconds : 0
  if (supplied > 0) seconds = Math.min(120, seconds + 5)
  else if (previous) seconds = Math.max(0, seconds - (block.level.time - previous.time) / 20)
  if (seconds <= 0) return
  pipeReserves.set(room.key, { seconds: seconds, time: block.level.time })
  if (supplied > 0) return
  if (type === 'room') room.duct = 18
  else heatBed(vent, 2)
}

LevelEvents.tick('minecraft:overworld', event => {
  const level = event.level
  if (level.time % 100 !== 0) return
  stoveRooms.clear()
  stoveBeds.clear()
  pipeReserves.forEach((value, key) => {
    if (level.time - value.time > 2400) pipeReserves.delete(key)
  })
  const root = event.server.persistentData
  if (!root.contains('WhiteoutMasonry')) return
  const list = root.getCompound('WhiteoutMasonry')
  const phase = root.getCompound('WhiteoutWeather').getString('Phase')
  const stale = []
  list.getAllKeys().forEach(key => {
    let block = stovePoint(level, key)
    if (!block) return
    let type = list.getString(key)
    if (type !== 'stove') {
      if (block.id === 'minecraft:bricks') storeDuct(block, type)
      else stale.push(key)
      return
    }
    if (block.id !== 'minecraft:furnace' || !block.entity || !block.entity.persistentData.getInt('StoveTier')) {
      stale.push(key)
      return
    }
    let data = block.entity.persistentData
    feedMasonry(block, data)
    masonryFire(block, phase)
  })
  stale.forEach(key => list.remove(key))
})

ServerEvents.unloaded(() => {
  stoveRooms.clear()
  stoveBeds.clear()
  pipeReserves.clear()
})

const stoveCrops = {
  'minecraft:wheat': [7, 'minecraft:wheat_seeds'],
  'minecraft:potatoes': [7, 'minecraft:potato'],
  'minecraft:carrots': [7, 'minecraft:carrot'],
  'minecraft:beetroots': [3, 'minecraft:beetroot_seeds'],
  'farmersdelight:cabbages': [7, 'farmersdelight:cabbage_seeds'],
  'farmersdelight:onions': [7, 'farmersdelight:onion']
}

function readyCrop(block) {
  return stoveCrops[block.id] && Number(block.properties.get('age')) === stoveCrops[block.id][0]
}

BlockEvents.rightClicked(event => {
  const { player, block } = event
  if (!stoveCrops[block.id] || !stoveKey(event) || !stoveChoice(player, 9, 2)) return
  const forward = stoveSides[String(player.facing)]
  let count = 0
  for (let i = 0; i < 8; i++) {
    let crop = block.offset(i * forward[0], 0, i * forward[1])
    if (!crop.level.isLoaded(crop.pos) || !stoveCrops[crop.id]) break
    if (!readyCrop(crop) || !global.heatedCrop(crop)) continue
    let drops = crop.getDrops(player, Item.empty)
    let seed = null
    drops.forEach(stack => { if (stack.id === stoveCrops[crop.id][1]) seed = stack })
    if (!seed) continue
    seed.shrink(1)
    crop.set(crop.id, { age: '0' })
    drops.forEach(stack => {
      if (!stack.isEmpty() && !player.inventory.add(stack)) crop.popItem(stack)
    })
    count++
  }
  if (count) global.winterXP(player, 'keeperCrop', 10, 300)
  player.setStatusMessage(count ? 'Собрано и посажено · ' + count : 'Нужны зрелые грядки под стеклом в тепле')
  event.cancel()
})

BlockEvents.broken(event => {
  if (keeper(event.player) && readyCrop(event.block) && global.heatedCrop(event.block)) {
    global.winterXP(event.player, 'keeperCrop', 8, 300)
  }
})
ItemEvents.smelted(event => {
  if (!keeper(event.player)) return
  if (event.item.isEdible() || event.item.id === 'kubejs:boiled_water') global.winterXP(event.player, 'keeperCook', 8, 400)
  else if (event.item.id === 'minecraft:brick') global.winterXP(event.player, 'keeperBrick', 4, 600)
})

function keeperHeatXP(player, key, result) {
  if (!keeper(player) || player.data.whiteoutXP >= 1000 || !result.sealed || result.stored < 12) return
  const room = stoveRooms.get(key)
  if (!room || !room.hot) return
  const data = player.persistentData
  const rooms = data.getCompound('WhiteoutWarmRooms')
  if (!rooms.contains(key)) {
    rooms.putBoolean(key, true)
    data.put('WhiteoutWarmRooms', rooms)
    global.winterXP(player, 'keeperRoom', 10, 1200)
  }
  const day = global.winterDay(player.server)
  if (Number(data.getInt('KeeperStorm')) === Number(day) || result.stored < 16) return
  const weather = player.server.persistentData.getCompound('WhiteoutWeather')
  if (weather.getString('Phase') !== 'blizzard' || player.level.time - weather.getLong('Start') < 600) return
  data.putInt('KeeperStorm', day)
  global.winterXP(player, 'keeperStorm', 10, 0)
}
