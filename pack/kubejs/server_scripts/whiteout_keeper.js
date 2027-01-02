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

function keeperMilestones() {
  return [
    ['home', 'Обжитой дом', 'Прогрей закрытую комнату печью с заслонкой до +12 °C запаса по /camp.', 100],
    ['kitchen', 'Рыбный обед', 'Забери из печи костный бульон, ягодный настой и жареную треску, лосося или филе.', 110],
    ['garden', 'Урожай под снегом', 'Собери 3 вида зрелых культур под стеклом с обогревом.', 120],
    ['hob', 'Русская печь', 'С V уровня пристрой плиту к кирпичной печи печным ключом.', 120],
    ['outpost', 'Второй дом', 'Прогрей ещё одну закрытую комнату до +12 °C. Между печами с заслонкой нужно от 32 м по горизонтали.', 130],
    ['stoveWatch', 'Вахта у огня', 'В метель или WHITEOUT продержи минуту +16 °C запаса в одной закрытой комнате у горящей печи.', 140]
  ]
}

function keeperSurvival(player) {
  return keeper(player) && player.isAlive() && !player.isCreative() && !player.isSpectator() && player.mayBuild()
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

// Переход старой плиты на отдельный инвентарь без замены уже работающей топки.
function stoveHob(block, data, stone) {
  const hob = stoveSide(block, data.getInt('HobSide'))
  if (hob.id === 'minecraft:furnace') {
    if (!hob.entity || !hob.entity.persistentData.contains('HobX') ||
        hob.entity.persistentData.getInt('HobX') !== block.x || hob.entity.persistentData.getInt('HobZ') !== block.z) return null
  } else if (hob.id !== 'kubejs:stove_hob') return null
  const tier = stone ? '6' : '5'
  if (String(hob.properties.get('stove')) !== tier) {
    hob.set('minecraft:furnace', { facing: String(block.properties.get('facing')), stove: tier,
      lit: String(hob.properties.get('lit')) === 'true' ? 'true' : 'false' })
    const plate = block.level.getBlock(hob.pos).entity
    plate.setCustomName(Text.of('Плита русской печи'))
    plate.persistentData.putInt('HobX', block.x)
    plate.persistentData.putInt('HobZ', block.z)
    plate.setChanged()
  }
  return block.level.getBlock(hob.pos)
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
    if (extension.id !== 'minecraft:air' || !['minecraft:air', 'cold_sweat:smokestack'].includes(block.up.id) || extension.up.id !== 'minecraft:air') return 'Освободи место над печью и сбоку'
    if (!stoveCost(player, { 'minecraft:brick': 12, 'minecraft:iron_ingot': 2 }, 'Нужно 12 кирпичей и 2 слитка железа')) return
    extension.set('kubejs:stove_hob', { facing: String(block.properties.get('facing')), powered: 'false' })
    data.putInt('HobSide', sign)
    stoveHob(block, data, false)
    stampStove(block, 3)
    if (keeperSurvival(player)) global.winterMilestone(player, 'keeper', 'hob')
    return 'Русская печь · готовь отдельно на соседней плите'
  }
  const hob = stoveHob(block, data, tier === 4)
  if (!hob) return 'Плита повреждена · разбери печь'
  if (!data.getBoolean('Mass')) {
    if (rank < 7) return 'Запас тепла · с VII уровня'
    if (!stoveCost(player, { 'minecraft:brick': 8 }, 'Для запаса нужно 8 кирпичей')) return
    data.putBoolean('Mass', true)
    return 'Кирпичная кладка · до двух минут тепла'
  }
  if (tier === 3 && rank >= 10 && Number(player.data.whiteoutPick10) > 0) {
    if (!stoveCost(player, { 'minecraft:stone': 8 }, 'Для облицовки нужно 8 камней')) return
    stoveHob(block, data, true)
    data.putBoolean('Garden', stoveChoice(player, 10, 2))
    stampStove(block, 4)
    return 'Каменная печь · ' + (data.getBoolean('Garden') ? 'зимний сад' : 'до восьми минут тепла')
  }
  return 'В кладке тепла на ' + data.getInt('StoredHeat') + ' с'
}

function turnStove(player, block, data) {
  const tier = data.getInt('StoveTier')
  trackHeater(player, block, 'stove')
  if (!tier) stampStove(block, 1)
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
  return stoveNames[mode] + (data.getBoolean('Floor') ? ' · пол ' + data.getInt('FloorCount') + '/64' : '') + (data.getBoolean('Mass') ? ' · запас ' + data.getInt('StoredHeat') + ' с' : '')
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
  if (!stoveUser(event) || !event.block.entity) return
  if (event.block.entity.persistentData.contains('HobX')) {
    if (event.item.id === 'kubejs:stove_key') {
      event.player.setStatusMessage('Плита · готовит от соседней топки или своего топлива')
      event.cancel()
    }
    return
  }
  clickStove(event, event.block)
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
  if (!block.entity) return
  const data = block.entity.persistentData
  if (data.contains('HobX') && hobParent(block)) {
    event.player.setStatusMessage('Разбери печь со стороны топки')
    event.cancel()
    return
  }
  if (data.getInt('StoveTier') < 3) return
  const hob = stoveHob(block, data, data.getInt('StoveTier') === 4)
  if (hob) hob.set('minecraft:air')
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
  // Один источник на игрока. Не продлеваем срок при передаче, не перегреваем.
  if (active) {
    const cold = -FoodTemp.get(player, FoodCore)
    if (cold > 0) FoodTemp.add(player, FoodCore, Math.min(3, cold))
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
    const room = masonryRoom(block.up)
    if (!(room && stoveVents.has(room.key)) && global.ductHeat(block.level, block.up.pos) <= 0) {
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
    stoveRooms.set(key, { key: key, score: 0, floor: 0, duct: 0 })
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

// Один обход раз в пять секунд. Соседи только по грани, без загрузки чанков.
// На одну топку до 64 участков. Голый кирпич под стеной служит перемычкой.
const stoveFloors = new Map()
const stoveVents = new Map()
function heatStrip(block, data, room) {
  const beds = data.getBoolean('Beds')
  const floor = data.getBoolean('Floor')
  if (!beds && !floor) return 0
  let queue = [block], seen = new Set([stovePos(block)])
  let count = 0
  for (let i = 0; i < queue.length && queue.length <= 64; i++) {
    for (let dir of Object.values(stoveSides)) {
      let base = queue[i].offset(dir[0], 0, dir[1])
      let key = stovePos(base)
      if (seen.has(key)) continue
      seen.add(key)
      if (!base.level.isLoaded(base.pos) || base.down.down.id !== 'minecraft:bricks') continue
      if (beds && base.down.id === 'minecraft:farmland') stoveBeds.set(key, block.pos)
      if (floor && (base.down.hasTag('minecraft:planks') || base.down.id === 'minecraft:stone')) {
        stoveFloors.set(key, block.pos)
        count++
      }
      queue.push(base)
      if (queue.length > 64) break
    }
  }
  if (room) room.floor = Math.max(room.floor, Math.min(5, count))
  return count
}

// Трубы Cold Sweat. Выход отдаёт тепло только в закрытое помещение.
// Идём от горловины до свободного торца, не греем сквозь заглушки.
function stovePipe(block) {
  let pipe = block.up
  let previous = block
  for (let i = 0; i < 32; i++) {
    if (!pipe.level.isLoaded(pipe.pos) || pipe.id !== 'cold_sweat:smokestack') return
    let next = null
    for (let dir of [[0,1,0],[0,-1,0],[1,0,0],[-1,0,0],[0,0,1],[0,0,-1]]) {
      let other = pipe.offset(dir[0], dir[1], dir[2])
      if (other.pos.equals(previous.pos) || !other.level.isLoaded(other.pos)) continue
      if (other.id === 'cold_sweat:smokestack') {
        if (next) return
        next = other
      }
    }
    if (!next) {
      let tip = pipe.offset(pipe.x - previous.x, pipe.y - previous.y, pipe.z - previous.z)
      if (!tip.level.isLoaded(tip.pos) || !tip.blockState.getCollisionShape(tip.level, tip.pos).isEmpty()) return
      let room = masonryRoom(tip)
      if (room) {
        room.duct = Math.max(room.duct, 30)
        stoveVents.set(room.key, true)
      }
      return
    }
    previous = pipe
    pipe = next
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
  if (!lit && !stored) {
    if (data.getInt('FloorCount')) data.putInt('FloorCount', 0)
    return
  }
  if (data.getBoolean('Mass')) {
    let cap = !garden && data.getInt('StoveTier') === 4 ? 480 : 120
    let elapsed = Math.max(0, Math.floor((block.level.time - data.getLong('HeatCheck')) / 20))
    if (heating) stored = Math.min(cap, stored + Math.min(elapsed, 5))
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
    if (heating && !room.stove) room.stove = block.pos
    room.fire = room.fire || warm
  }
  if (warm) {
    const count = heatStrip(block, data, room)
    if (count !== data.getInt('FloorCount')) data.putInt('FloorCount', count)
    if (data.getInt('StoveTier') >= 3) stovePipe(block)
    if (garden && !shield) heatBed(mouth, 2)
  }
}

const pipeReserves = new Map()
function storeDuct(block, type) {
  const vent = block.up
  const room = masonryRoom(vent)
  if (!room) return
  // Заряд общий для помещения. Каждая отмеченная грядка получает тепло
  // и при работающей трубе, и пока остывает запас после её отключения.
  if (!room.ductSeen) {
    room.ductSeen = true
    let previous = pipeReserves.get(room.key)
    let supplied = stoveVents.has(room.key) || global.ductHeat(block.level, vent.pos) > 0
    let seconds = previous ? previous.seconds : 0
    if (supplied) seconds = Math.min(120, seconds + 5)
    else if (previous) seconds = Math.max(0, seconds - (block.level.time - previous.time) / 20)
    if (seconds > 0) pipeReserves.set(room.key, { seconds: seconds, time: block.level.time, supplied: supplied })
    else pipeReserves.delete(room.key)
  }
  const reserve = pipeReserves.get(room.key)
  if (!reserve) return
  if (type === 'soil') heatBed(vent, 2)
  else if (!reserve.supplied) room.duct = 18
}

LevelEvents.tick('minecraft:overworld', event => {
  const level = event.level
  if (level.time % 100 !== 0) return
  stoveRooms.clear()
  stoveBeds.clear()
  stoveFloors.clear()
  stoveVents.clear()
  pipeReserves.forEach((value, key) => {
    if (level.time - value.time > 2400) pipeReserves.delete(key)
  })
  const root = event.server.persistentData
  if (!root.contains('WhiteoutMasonry')) return
  const list = root.getCompound('WhiteoutMasonry')
  const phase = root.getCompound('WhiteoutWeather').getString('Phase')
  const stale = []
  const ducts = []
  list.getAllKeys().forEach(key => {
    let block = stovePoint(level, key)
    if (!block) return
    let type = list.getString(key)
    if (type !== 'stove') {
      if (block.id === 'minecraft:bricks') ducts.push([block, type])
      else stale.push(key)
      return
    }
    if (block.id !== 'minecraft:furnace' || !block.entity || !block.entity.persistentData.getInt('StoveTier')) {
      stale.push(key)
      return
    }
    let data = block.entity.persistentData
    if (data.getInt('StoveTier') >= 3) stoveHob(block, data, data.getInt('StoveTier') === 4)
    feedMasonry(block, data)
    masonryFire(block, phase)
  })
  ducts.forEach(pair => storeDuct(pair[0], pair[1]))
  stale.forEach(key => list.remove(key))
})

ServerEvents.unloaded(() => {
  stoveRooms.clear()
  stoveBeds.clear()
  stoveFloors.clear()
  stoveVents.clear()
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

function keeperCollect(player, milestone, id) {
  const data = global.winterProgress(player)
  const key = 'Keeper_' + milestone
  const items = data.getCompound(key)
  if (items.contains(id)) return
  items.putBoolean(id, true)
  data.put(key, items)
  if (items.size() === 3) global.winterMilestone(player, 'keeper', milestone)
}

BlockEvents.rightClicked(event => {
  const { player, block } = event
  if (!stoveCrops[block.id] || !stoveKey(event) || !stoveChoice(player, 9, 2)) return
  const earn = keeperSurvival(player)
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
    if (earn) keeperCollect(player, 'garden', crop.id)
    drops.forEach(stack => {
      if (!stack.isEmpty() && !player.inventory.add(stack)) crop.popItem(stack)
    })
    count++
  }
  if (count && earn) global.winterXP(player, 'keeperCrop', 4, 0)
  player.setStatusMessage(count ? 'Собрано и посажено · ' + count : 'Нужны зрелые грядки под стеклом в тепле')
  event.cancel()
})

BlockEvents.broken(event => {
  const { player, block } = event
  if (keeperSurvival(player) && String(block.level.dimension) === 'minecraft:overworld' && readyCrop(block) && global.heatedCrop(block)) {
    keeperCollect(player, 'garden', block.id)
    global.winterXP(player, 'keeperCrop', 4, 0)
  }
})

const keeperDishes = {
  'farmersdelight:bone_broth': 'broth',
  'kubejs:berry_tea': 'tea',
  'minecraft:cooked_cod': 'fish',
  'minecraft:cooked_salmon': 'fish',
  'aquaculture:fish_fillet_cooked': 'fish'
}
ItemEvents.smelted(event => {
  const { player, item } = event
  if (!keeperSurvival(player)) return
  if (item.isEdible() || item.id === 'kubejs:boiled_water') global.winterXP(player, 'keeperCook', 2, 400)
  else if (item.id === 'minecraft:brick') global.winterXP(player, 'keeperBrick', 2, 600)

  if (keeperDishes[item.id]) keeperCollect(player, 'kitchen', keeperDishes[item.id])
})

function keeperHeatXP(player, key, result) {
  if (!keeperSurvival(player) || !result.sealed || result.stored < 12) return
  const room = stoveRooms.get(key)
  if (!room || !room.stove) return
  const data = global.winterProgress(player)
  const day = global.winterDay(player.server)
  if (data.getInt('KeeperStoveDay') !== day) {
    data.putInt('KeeperStoveDay', day)
    global.winterXP(player, 'keeperStove', 3, 0)
  }

  // Привязка к первой топке исключает повтор за перестройку стены.
  if (!data.contains('KeeperHome')) {
    data.putString('KeeperHome', key)
    data.putInt('KeeperX', room.stove.x)
    data.putInt('KeeperZ', room.stove.z)
    global.winterMilestone(player, 'keeper', 'home')
  } else if (data.getString('KeeperHome') !== key) {
    let dx = room.stove.x - data.getInt('KeeperX')
    let dz = room.stove.z - data.getInt('KeeperZ')
    if (dx * dx + dz * dz >= 32 * 32) global.winterMilestone(player, 'keeper', 'outpost')
  }

  if (result.stored < 16) return
  const phase = player.server.persistentData.getCompound('WhiteoutWeather').getString('Phase')
  if (phase !== 'blizzard' && phase !== 'whiteout') return
  // houseHeat вызывается раз в 20 тиков. Пропуск проверки обрывает вахту.
  const now = player.level.time
  if (data.getString('KeeperWatchRoom') !== key || now - data.getLong('KeeperWatchLast') !== 20) {
    data.putString('KeeperWatchRoom', key)
    data.putLong('KeeperWatchStart', now)
  }
  data.putLong('KeeperWatchLast', now)
  if (now - data.getLong('KeeperWatchStart') === 1200) global.winterMilestone(player, 'keeper', 'stoveWatch')
}
