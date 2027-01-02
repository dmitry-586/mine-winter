// У Macaw’s в тегах стекла только мозаика. Ставни и решётки оставляем целыми.
ServerEvents.tags('block', event => {
  event.add('forge:glass_panes', ['#mcwwindows:windows', '#mcwwindows:windows_two',
    '#mcwwindows:windows_four', /^mcwwindows:.*_pane_window$/])
})

// В кармане максимум одна находка. Гибель от солнца и автоматические ловушки
// без участия игрока не дают припасов.
ServerEvents.highPriorityData(event => {
  function item(name, weight) {
    return { type: 'minecraft:item', name: name, weight: weight }
  }
  function worn(name, weight) {
    const entry = item('minecraft:leather_' + name, weight)
    entry.functions = [{ function: 'minecraft:set_damage', damage: { type: 'minecraft:uniform', min: 0.1, max: 0.35 } }]
    return entry
  }
  function remains(mob, entries) {
    event.addJson('minecraft:loot_tables/entities/' + mob, {
      type: 'minecraft:entity',
      pools: [{ rolls: 1, conditions: [{ condition: 'minecraft:killed_by_player' }], entries: entries }]
    })
  }
  remains('zombie', [
    { type: 'minecraft:empty', weight: 25 }, item('minecraft:string', 25), item('minecraft:leather', 15),
    item('hardcore_torches:unlit_torch', 12), item('minecraft:iron_nugget', 10),
    item('firstaid:bandage', 5), item('minecraft:coal', 5),
    worn('boots', 1), worn('leggings', 1), worn('chestplate', 1)
  ])
  const bones = [{ type: 'minecraft:empty', weight: 45 }, item('minecraft:bone', 35), item('minecraft:arrow', 20)]
  remains('skeleton', bones)
  remains('stray', bones)
  remains('spider', [{ type: 'minecraft:empty', weight: 35 }, item('minecraft:string', 55), item('minecraft:spider_eye', 10)])

  event.addJson('whiteout:loot_tables/chests/lost_pack', {
    type: 'minecraft:chest',
    pools: [{ rolls: 2, entries: [item('minecraft:string', 3), item('minecraft:charcoal', 3),
      item('firstaid:plaster', 2), item('hardcore_torches:unlit_torch', 2)] }]
  })
})

// ZBD при каждом входе существа в мир добавляет взлом и ставит дальность 6.
// Убираем взлом после обработчиков Forge, в том числе при загрузке чанка.
const RaidBreak = Java.loadClass('de.zombies_break_doors.ZBDEvents$BreakBarrierGoal')
const RaidRange = Java.loadClass('net.minecraft.world.entity.ai.attributes.Attributes').FOLLOW_RANGE
const RaidSpawn = Java.loadClass('net.minecraft.world.level.GameRules').RULE_DOMOBSPAWNING
EntityEvents.spawned('minecraft:zombie', event => {
  const mob = event.entity
  if (!mob.persistentData.contains('WhiteoutRaid')) return
  mob.level.server.scheduleInTicks(1, () => {
    mob.setCanBreakDoors(false)
    mob.goalSelector.removeAllGoals(goal => goal instanceof RaidBreak)
    mob.getAttribute(RaidRange).setBaseValue(36)
  })
})

function raidDefender(p) {
  if (!p.isAlive() || p.isCreative() || p.isSpectator() || !p.data.whiteoutRole ||
      p.persistentData.getLong('WhiteoutArrivalUntil') > p.level.time) return false
  const injuries = RestAid.getDamageModel(p)
  return !injuries || !injuries.isUnconscious()
}

// Только открытый грунт в загруженных чанках. Не подселяем в дом, на
// деревянную крышу, к выходу из шахты под землёй или прямо за спину разведчику.
function raidWave(level, center, team, raid, second) {
  const nearby = level.getEntitiesOfClass(RestMonster, new lureBox(center).inflate(40, 16, 40))
  const limit = Math.min(10 - nearby.size(), raid.getInt('Size'))
  const border = level.getWorldBorder()
  const angle = raid.getDouble('Angle') + (second ? 3.141592653589793 : 0)
  let count = 0
  let spots = []
  for (let i = 0; i < 32 && count < limit; i++) {
    let a = angle + (Math.random() - 0.5) * 1.5
    let r = 21 + Math.random() * 7
    let x = Math.floor(center.x + r * Math.cos(a))
    let z = Math.floor(center.z + r * Math.sin(a))
    if (!level.isLoaded(new forestPos(x, center.y, z))) continue
    let y = level.getHeight(winterRoof, x, z)
    if (Math.abs(y - center.y) > 7) continue
    let ground = level.getBlock(x, y - 1, z)
    if (ground.id === 'minecraft:snow') ground = ground.down
    if (!ground.hasTag('minecraft:dirt') && !ground.hasTag('minecraft:sand') &&
        !ground.hasTag('minecraft:base_stone_overworld') && !ground.hasTag('minecraft:ice') &&
        ground.id !== 'minecraft:snow_block' && ground.id !== 'minecraft:gravel' &&
        !/^primalwinter:snowy_(dirt|coarse_dirt|stone|sand|red_sand|gravel|mud)$/.test(ground.id)) continue
    let feet = ground.up.id === 'minecraft:snow' ? ground.up.up : ground.up
    if (feet.id !== 'minecraft:air' || feet.up.id !== 'minecraft:air' || !feet.canSeeSky ||
        x < border.getMinX() || x + 1 > border.getMaxX() || z < border.getMinZ() || z + 1 > border.getMaxZ()) continue
    let close = false
    level.players.forEach(p => { if (forestDistance(p, feet) < 14 * 14) close = true })
    if (close || spots.some(pos => forestDistance(pos, feet) < 4)) continue
    let zombie = level.createEntity('minecraft:zombie')
    zombie.setPosition(x + 0.5, feet.y, z + 0.5)
    if (!level.noCollision(zombie, zombie.getBoundingBox())) continue
    zombie.persistentData.putLong('WhiteoutRaid', raid.getLong('Start'))
    if (!level.addFreshEntity(zombie)) continue
    zombie.setCustomName(Text.of('Идущий по следу'))
    let target = team[0]
    team.forEach(p => { if (p.distanceToSqr(zombie) < target.distanceToSqr(zombie)) target = p })
    zombie.setTarget(target)
    spots.push(feet)
    count++
  }
  return count
}

// Одна тревога на мир. Из собравшихся выбираем самую большую группу.
// Размер и направление фиксируются при предупреждении, центр за бегущим не движется.
function winterRaid(level, day, phase, direction) {
  const root = level.server.persistentData
  const hour = level.getDayTime() % 24000
  const now = level.time
  if (day < 4 || hour < 13500 || hour >= 23000 || level.getDifficulty().getId() === 0 ||
      !level.getGameRules().getBoolean(RaidSpawn)) {
    if (root.contains('WhiteoutRaid')) root.remove('WhiteoutRaid')
    return
  }
  if (!root.contains('WhiteoutRaid')) {
    if (hour > 18500 || day < root.getInt('WhiteoutNextRaid') ||
        !['light', 'snow', 'warning', 'blizzard', 'whiteout'].includes(phase)) return
    let ready = []
    level.players.forEach(p => {
      if (raidDefender(p) && Math.abs(level.getHeight(winterRoof, p.blockPosition().x, p.blockPosition().z) - p.y) <= 8) ready.push(p)
    })
    let team = []
    ready.forEach(p => {
      let group = [p].concat(ready.filter(other => other !== p && p.distanceToSqr(other) <= 24 * 24))
      if (group.length > team.length) team = group
    })
    if (!team.length) return
    let raid = forestPoint(team[0].blockPosition())
    let storm = phase === 'blizzard' || phase === 'whiteout'
    let size = 2 + Math.min(2, team.length - 1) + (day >= 15 ? 1 : 0) + (storm ? 1 : 0)
    raid.putLong('Start', now)
    raid.putDouble('Angle', Math.atan2(direction.z, direction.x))
    raid.putInt('Size', size)
    raid.putBoolean('Double', day >= 8)
    root.put('WhiteoutRaid', raid)
    root.putInt('WhiteoutNextRaid', day + (day >= 15 ? 2 : 3))
    team.forEach(p => {
      if (p.isSleeping()) p.stopSleepInBed(true, true)
      p.tell('§6Шаги в снегу ' + direction.from + ' · через 30 с ' +
        (day >= 8 ? 'две волны с разных сторон' : 'одна волна') +
        '. За 3 мин убейте зомби «Идущий по следу» · цель на всех ' + size + '.')
    })
    return
  }
  const raid = root.getCompound('WhiteoutRaid')
  const elapsed = now - raid.getLong('Start')
  if (elapsed >= 3600) {
    root.remove('WhiteoutRaid')
    return
  }
  const doubleWave = raid.getBoolean('Double')
  const second = raid.getBoolean('First')
  if (elapsed < (second ? 1500 : 600) || (second && (!doubleWave || raid.getBoolean('Second')))) return
  raid.putBoolean(second ? 'Second' : 'First', true)
  const center = forestBlock(raid)
  const team = []
  level.players.forEach(p => {
    if (raidDefender(p) && forestDistance(p, center) <= 24 * 24) team.push(p)
  })
  if (!team.length) return
  const count = raidWave(level, center, team, raid, second)
  if (count && !raid.contains('Goal')) raid.putInt('Goal', count)
  team.forEach(p => p.tell((count ? '§cЗомби на подходе · ' + count : '§7Следы теряются') +
    (!second && doubleWave ? ' · через 45 с жди с другой стороны' : '')))
}

EntityEvents.death('minecraft:zombie', event => {
  const mob = event.entity
  const p = event.source.actual
  if (!mob.persistentData.contains('WhiteoutRaid') || !p || !p.isPlayer() || !raidDefender(p)) return
  const raid = p.server.persistentData.getCompound('WhiteoutRaid')
  if (raid.getLong('Start') !== mob.persistentData.getLong('WhiteoutRaid') || raid.getBoolean('Paid')) return
  const kills = raid.getInt('Kills') + 1
  raid.putInt('Kills', kills)
  const goal = raid.getInt('Goal')
  if (kills >= goal) {
    raid.putBoolean('Paid', true)
    p.give('firstaid:bandage')
    p.give('2x minecraft:coal')
  }
  p.level.players.forEach(other => {
    if (other.distanceToSqr(p) <= 48 * 48) other.tell(kills >= goal ?
      '§aОборона · ' + p.username + ' забрал бинт и 2 угля для лагеря.' :
      '§eОборона · ' + kills + '/' + goal)
  })
})
