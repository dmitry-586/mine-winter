const forestParticles = Java.loadClass('net.minecraft.core.particles.ParticleTypes')
const forestNBT = Java.loadClass('net.minecraft.nbt.CompoundTag')
const forestPos = Java.loadClass('net.minecraft.core.BlockPos')
const forestMob = Java.loadClass('net.minecraft.world.entity.Mob')
const forestGoal = Java.loadClass('whiteout.TrailGoal')
const forestUUID = Java.loadClass('java.util.UUID')

function forestSkill(p, rank, pick) {
  return p.data.whiteoutRole === 'whiteout:forester' && Number(p.data.whiteoutRank) >= rank &&
    (!pick || Number(p.data['whiteoutPick' + rank]) === pick) && !p.isSpectator() && p.isAlive()
}

function forestPoint(pos) {
  const point = new forestNBT()
  point.putInt('X', pos.x)
  point.putInt('Y', pos.y)
  point.putInt('Z', pos.z)
  return point
}

function forestBlock(tag) {
  return new forestPos(tag.getInt('X'), tag.getInt('Y'), tag.getInt('Z'))
}

function forestDistance(a, b) {
  return Math.pow(a.x - b.x, 2) + Math.pow(a.y - b.y, 2) + Math.pow(a.z - b.z, 2)
}

function forestDirection(a, b) {
  return ['→ восток', '↘ юго-восток', '↓ юг', '↙ юго-запад', '← запад', '↖ северо-запад', '↑ север', '↗ северо-восток'][
    (Math.round(Math.atan2(b.z - a.z, b.x - a.x) * 4 / 3.141592653589793) + 8) % 8]
}

function forestStudy(p, fishing) {
  const survey = { left: 0 }
  let best = global.surveyGrounds(p, fishing, survey)
  const step = fishing ? 100 : 170
  let target = null
  for (let side of [[1,0], [0,1], [-1,0], [0,-1]]) {
    let point = { level: p.level, x: p.x + step * side[0], z: p.z + step * side[1] }
    let pressure = global.surveyGrounds(point, fishing, null)
    if (pressure < best) {
      best = pressure
      target = point
    }
  }
  const bite = fishing && p.server.persistentData.getCompound('WhiteoutWeather').getBoolean('Bite')
  const where = target ? ' · ' + forestDirection(p, target) + ', ' + step + ' м' : ''
  p.setStatusMessage((fishing ? bite ? 'Хороший клёв' : 'Рыба' : 'Дичь') +
    (survey.left ? ' · до полного восстановления ≤ ' + Math.ceil(survey.left / 1200) + ' мин' : ' · свежий участок') + where)
}

ServerEvents.recipes(event => {
  event.shapeless('kubejs:forest_lure', [Ingredient.of(['minecraft:potato', 'minecraft:carrot', 'minecraft:sweet_berries']),
    'notreepunching:plant_fiber']).id('whiteout:forest_lure')
})

const forestCuts = {
  'kubejs:duck_carcass': ['naturalist:duck', 1],
  'kubejs:deer_carcass': ['naturalist:venison', 2],
  'kubejs:boar_carcass': ['minecraft:porkchop', 2]
}
ItemEvents.crafted(event => {
  const p = event.player
  if (!forestSkill(p, 1) || p.isCreative()) return
  const result = event.item
  if (result.hasTag('minecraft:planks') && forestSkill(p, 3, 2) &&
      event.inventory.count('#minecraft:logs') && (event.inventory.count('#minecraft:axes') || event.inventory.count('notreepunching:flint_axe'))) {
    p.give(Item.of(result.id))
    return
  }
  if (!['naturalist:duck', 'naturalist:venison', 'minecraft:porkchop'].includes(result.id)) return
  for (let carcass of Object.keys(forestCuts)) {
    let cut = forestCuts[carcass]
    if (cut[0] !== result.id || !event.inventory.count(carcass)) continue
    if (forestSkill(p, 3, 1)) {
      if (cut[1] === 2) p.give(Item.of(cut[0]))
      p.give(Item.of('minecraft:bone'))
    }
    global.winterXP(p, 'fieldCut', 5, 80)
    return
  }
})

BlockEvents.rightClicked('farmersdelight:cutting_board', event => {
  const { player, item, block } = event
  if (!forestSkill(player, 1) || !item.hasTag('forge:tools/knives') || player.isShiftKeyDown()) return
  const board = block.entity
  const cut = board && forestCuts[board.getStoredItem().id]
  if (!cut || !board.processStoredItemUsingTool(item, player)) return
  if (forestSkill(player, 9, 1)) {
    player.give(Item.of(cut[0], cut[1]))
    player.give(Item.of(player.offHandItem.id === 'minecraft:bowl' ? 'naturalist:fat' :
      cut[1] === 1 ? 'minecraft:feather' : 'minecraft:leather'))
  }
  global.winterXP(player, 'fieldCut', 5, 80)
  event.cancel()
})

function forestFeed(p, block, item) {
  const root = p.server.persistentData
  const feeders = root.getCompound('WhiteoutFeeders')
  const owner = String(p.uuid)
  global.surveyGrounds(p, false, null)
  if (feeders.getCompound(owner).getLong('End') > p.level.time) {
    p.setStatusMessage('Кормушка ещё работает')
    return
  }
  if (item.count < 4) {
    p.setStatusMessage('Нужны 4 корнеплода в одной руке')
    return
  }
  if (!p.isCreative()) item.shrink(4)
  const f = forestPoint(block.pos)
  f.putLong('End', p.level.time + 24000)
  feeders.put(owner, f)
  root.put('WhiteoutFeeders', feeders)
  p.setStatusMessage('Кормушка · 160 м · на одни сутки')
}

function forestMark(p, pos) {
  const marks = p.persistentData.getList('WhiteoutNotches', 10)
  let index = -1
  for (let i = 0; i < marks.size(); i++) {
    if (forestBlock(marks.getCompound(i)).equals(pos)) index = i
  }
  if (index >= 0) marks.remove(index)
  else {
    if (marks.size() === 8) marks.remove(0)
    marks.add(forestPoint(pos))
  }
  p.persistentData.put('WhiteoutNotches', marks)
  p.setStatusMessage((index >= 0 ? 'Снята зарубка' : 'Зарубка') + ' · ' + marks.size() + '/8')
}

function forestShowMarks(p) {
  const level = p.level
  const marks = p.persistentData.getList('WhiteoutNotches', 10)
  for (let i = marks.size() - 1; i >= 0; i--) {
    let pos = forestBlock(marks.getCompound(i))
    if (!level.hasChunkAt(pos)) continue
    if (!/^dynamictrees:.*_branch$/.test(level.getBlock(pos).id)) {
      marks.remove(i)
      continue
    }
    if (!level.isThundering()) continue
    let previous = i ? forestBlock(marks.getCompound(i - 1)) : null
    level.players.forEach(viewer => {
      let dist = forestDistance(viewer, pos)
      if (dist > 1024) return
      level.sendParticles(viewer, forestParticles.END_ROD, false, pos.x + 0.5, pos.y + 0.6, pos.z + 0.5,
        9, 0.45, 0.04, 0.45, 0)
      if (previous && dist < 16) viewer.setStatusMessage('Предыдущая зарубка · ' + forestDirection(pos, previous))
    })
  }
}

function forestPrey(mob) {
  return mob && mob.isAlive() && !mob.isBaby() && !mob.isLeashed() && !mob.hasCustomName() &&
    !mob.isPassenger() && !mob.isVehicle() && !mob.isPersistenceRequired()
}

function forestWalk(mob, point, speed) {
  const f = Math.min(1, 12 / Math.max(1, Math.sqrt(forestDistance(mob, point))))
  return mob.navigation.moveTo(mob.x + (point.x - mob.x) * f, mob.y + (point.y - mob.y) * f,
    mob.z + (point.z - mob.z) * f, speed)
}

// Узелок живёт в данных мира. Проверяем только загруженные места, не создавая новых животных.
function forestRemoveLure(level, lures, id) {
  const lure = lures.getCompound(id)
  const display = lure.hasUUID('Display') && level.getEntity(lure.getUUID('Display'))
  if (display && display.type === 'minecraft:item_display') display.discard()
  lures.remove(id)
}

EntityEvents.spawned('minecraft:item_display', event => {
  const display = event.entity
  if (display.persistentData.contains('WhiteoutLureEnd') && display.level.time >= display.persistentData.getLong('WhiteoutLureEnd')) event.cancel()
})

function forestLure(p, block, item) {
  const lures = p.server.persistentData.getCompound('WhiteoutLures')
  const owner = String(p.uuid)
  const lure = lures.getCompound(owner)
  if (item.isEmpty()) {
    if (!lures.contains(owner) || !forestBlock(lure).equals(block.pos)) return false
    forestRemoveLure(p.level, lures, owner)
    if (!p.isCreative()) p.give(Item.of('kubejs:forest_lure'))
    p.setStatusMessage('Приманка снята')
  } else if (!forestSkill(p, 4, 1)) p.setStatusMessage('Нужен навык «Лесная приманка»')
  else if (lures.contains(owner)) p.setStatusMessage('Уже стоит · ' + lure.getInt('X') + ', ' + lure.getInt('Z'))
  else if (!block.id.includes('snow')) p.setStatusMessage('Поставь приманку на снег')
  else {
    let point = forestPoint(block.pos)
    point.putLong('End', p.level.time + 3600)
    let display = p.level.createEntity('minecraft:item_display')
    display.mergeNbt({ item: { id: 'kubejs:forest_lure', Count: 1 }, item_display: 'ground', billboard: 'vertical' })
    let height = block.id === 'minecraft:snow' ? Number(block.properties.get('layers')) / 8 : 1
    display.setPosition(block.x + 0.5, block.y + height + 0.12, block.z + 0.5)
    display.persistentData.putLong('WhiteoutLureEnd', p.level.time + 3600)
    display.spawn()
    point.putUUID('Display', display.uuid)
    lures.put(owner, point)
    p.server.persistentData.put('WhiteoutLures', lures)
    if (!p.isCreative()) item.shrink(1)
    p.setStatusMessage('Отойди на 8 блоков · приманка действует 3 минуты')
  }
  return true
}

const lureBox = Java.loadClass('net.minecraft.world.phys.AABB')
ServerEvents.tick(event => {
  const level = event.server.overworld()
  if (level.time % 20) return
  const root = event.server.persistentData
  const feeders = root.getCompound('WhiteoutFeeders')
  if (!feeders.isEmpty() && level.time % 200 === 0) {
    global.surveyGrounds({level: level, x: 0, z: 0}, false, null)
    feeders.getAllKeys().toArray().forEach(id => {
      let f = feeders.getCompound(id)
      let pos = forestBlock(f)
      if (level.time >= f.getLong('End') || (level.hasChunkAt(pos) && level.getBlock(pos).id !== 'minecraft:composter')) feeders.remove(id)
    })
  }
  const lures = root.getCompound('WhiteoutLures')
  if (lures.isEmpty()) return
  lures.getAllKeys().toArray().forEach(id => {
    let lure = lures.getCompound(id)
    let pos = forestBlock(lure)
    if (level.time >= lure.getLong('End')) {
      forestRemoveLure(level, lures, id)
      return
    }
    if (!level.hasChunkAt(pos)) return
    let point = {x: pos.x + 0.5, y: pos.y + 0.8, z: pos.z + 0.5}
    if (!level.getBlock(pos).id.includes('snow')) {
      forestRemoveLure(level, lures, id)
      return
    }
    if (level.getNearestPlayer(point.x, point.y, point.z, 8, false)) return
    let prey = lure.hasUUID('Prey') ? level.getEntity(lure.getUUID('Prey')) : null
    if (!prey && level.time % 100 === 0) {
      let nearest = 4096
      level.getEntitiesOfClass(forestMob, new lureBox(pos).inflate(64, 16, 64)).forEach(mob => {
        if (!['naturalist:deer', 'naturalist:boar'].includes(mob.type) || !forestPrey(mob)) return
        let dist = forestDistance(mob, point)
        if (dist < nearest && mob.persistentData.getLong('WhiteoutDriven') < level.time) {
          prey = mob
          nearest = dist
        }
      })
      if (prey) lure.putUUID('Prey', prey.uuid)
    }
    if (!prey) return
    if (!forestPrey(prey) || prey.persistentData.getLong('WhiteoutDriven') >= level.time ||
        forestDistance(prey, point) > 4096) lure.remove('Prey')
    else if (forestDistance(prey, point) <= 7) forestRemoveLure(level, lures, id)
    else if (!prey.getLastHurtByMob()) {
      forestGoal.direct(prey, prey.goalSelector, 26)
      forestWalk(prey, point, 1.05)
    }
  })
})

BlockEvents.rightClicked(event => {
  const { player, item, block } = event
  if (String(event.hand) !== 'MAIN_HAND' || String(player.level.dimension) !== 'minecraft:overworld' || player.isSpectator()) return
  if (item.id === 'kubejs:forest_lure' || (item.isEmpty() && block.id.includes('snow') && forestSkill(player, 4, 1))) {
    if (forestLure(player, block, item)) {
      event.cancel()
      return
    }
  }
  if (!player.isShiftKeyDown() || !forestSkill(player, 2)) return
  if (item.isEmpty() && (block.id.includes('snow') || block.hasTag('minecraft:dirt') || block.hasTag('minecraft:ice'))) {
    forestStudy(player, block.hasTag('minecraft:ice') || block.down.hasTag('minecraft:ice') || block.down.id === 'minecraft:water')
  } else if (forestSkill(player, 4, 2) && /^dynamictrees:.*_branch$/.test(block.id) &&
      (item.hasTag('minecraft:axes') || item.id === 'notreepunching:flint_axe')) forestMark(player, block.pos)
  else if (forestSkill(player, 10, 1) && block.id === 'minecraft:composter' &&
      ['minecraft:carrot', 'minecraft:potato'].includes(item.id)) forestFeed(player, block, item)
  else return
  event.cancel()
})
