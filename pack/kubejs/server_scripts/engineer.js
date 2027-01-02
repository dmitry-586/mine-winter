function engineerMilestones() {
  return [
    ['bench', 'Первые запчасти', 'Собери ремкомплекты на станке.', 100],
    ['restore', 'Вторая жизнь', 'Почини вещь, потерявшую хотя бы половину прочности.', 110],
    ['mast', 'Первый эфир', 'Включи путевой маяк монтажным ключом.', 110],
    ['line', 'Перегон', 'Включи маяк в 256–600 м от другого активного маяка.', 120],
    ['survey', 'Обход линии', 'Введи /route с атласом у двух связанных маяков в 256 м друг от друга или дальше. Подойди на 16 м.', 140],
    ['storm', 'Сквозь пургу', 'В метель или WHITEOUT передай /relay у маяка с соседом в 256–600 м или через сеть за пределы прямой связи.', 140]
  ]
}

function engineerRank(p) {
  return p.data.whiteoutRole === 'whiteout:engineer' ? Number(p.data.whiteoutRank) : 0
}

function engineerSkill(p, rank, side) {
  return engineerRank(p) >= rank && Number(p.data['whiteoutPick' + rank]) === side
}

function engineerActive(p) {
  return !p.isSpectator() && p.isAlive() && String(p.level.dimension) === 'minecraft:overworld'
}

ServerEvents.recipes(event => {
  event.shaped('kubejs:engineer_bench', [' C ', ' W ', 'PPP'], {
    C: 'minecraft:copper_ingot', W: 'minecraft:crafting_table', P: '#minecraft:planks'
  }).id('whiteout:engineer_bench')
})

const engineerSlots = Java.loadClass('nuparu.tinyinv.world.inventory.SlotUtils')
const engineerParts = {
  iron_nugget: 'самородок железа', iron_ingot: 'железо', copper_ingot: 'медь', redstone: 'красная пыль',
  stick: 'палка', paper: 'бумага', charcoal: 'древесный уголь', flint: 'кремень'
}

function engineerPlans(p) {
  let press = engineerSkill(p, 6, 2)
  return [
    ['kit', 1, 'Ремкомплект', engineerSkill(p, 4, 2) ? 3 : 2, {iron_nugget: 3, paper: 1}],
    ['flare', 1, 'Сигнальный огонь', 2, {stick: 2, charcoal: 1, paper: 1}],
    ['beacon', 2, 'Путевой маяк', 1, {copper_ingot: engineerSkill(p, 8, 2) ? 1 : 2, redstone: 1, stick: 2}],
    ['nailgun', 3, 'Гвоздемёт', 1, {iron_ingot: 3, copper_ingot: 2, stick: 2}],
    ['nails', 3, 'Гвозди', press ? 18 : 12, {iron_ingot: 1}],
    ['radio', 5, 'Рация', 1, {copper_ingot: 2, iron_ingot: 1, redstone: 2}],
    ['shotgun', 7, 'Двустволка', 1, {iron_ingot: 6, copper_ingot: 2, stick: 2}],
    ['shot', 7, 'Дробь', press ? 6 : 4, {iron_nugget: 4, flint: 1, charcoal: 1, paper: 1}]
  ]
}

BlockEvents.rightClicked('kubejs:engineer_bench', event => {
  let p = event.player
  if (String(event.hand) !== 'MAIN_HAND' || !engineerActive(p)) return
  if (!engineerRank(p) || event.item.id !== 'kubejs:engineer_wrench') {
    p.setStatusMessage('Нужен Инженер с монтажным ключом')
    return
  }
  p.data.engineerBench = event.block.pos.immutable()
  p.tell('§6Станок · нажми на изделие. Материалы положи в инвентарь.')
  engineerPlans(p).forEach(plan => {
    let cost = Object.keys(plan[4]).map(id => plan[4][id] + '× ' + engineerParts[id]).join(', ')
    let name = plan[2] + ' ×' + plan[3]
    if (engineerRank(p) < plan[1]) p.tell('§8' + name + ' · ур. ' + plan[1])
    else p.tell(Text.of('§b[' + name + '] §7' + cost).clickRunCommand('/assemble ' + plan[0]))
  })
  event.cancel()
})

// В чате остаются старые ссылки. Перед списанием заново проверяем станок, навык и все стопки.
function engineerBuild(p, id) {
  let pos = p.data.engineerBench
  if (!engineerActive(p) || !pos || p.mainHandItem.id !== 'kubejs:engineer_wrench' ||
      forestDistance(p, {x: pos.x + 0.5, y: pos.y + 0.5, z: pos.z + 0.5}) > 25 ||
      p.level.getBlock(pos).id !== 'kubejs:engineer_bench') {
    p.tell('§eПодойди к станку и нажми по нему ключом.')
    return 0
  }
  let plan = engineerPlans(p).find(row => row[0] === id)
  if (engineerRank(p) < plan[1]) return 0
  let cost = plan[4]
  let take = []
  for (let i = 0; i < 36; i++) {
    if (engineerSlots.shouldRemoveSlot(p, i)) continue
    let item = p.inventory.getItem(i)
    let key = String(item.id).replace(/^minecraft:/, '')
    if (!cost[key]) continue
    let amount = Math.min(cost[key], item.count)
    take.push([item, amount])
    cost[key] -= amount
  }
  let missing = Object.keys(cost).filter(key => cost[key] > 0)
  if (missing.length && !p.isCreative()) {
    p.tell('§eНе хватает · ' + missing.map(key => cost[key] + '× ' + engineerParts[key]).join(', '))
    return 0
  }
  if (!p.isCreative()) take.forEach(pair => pair[0].shrink(pair[1]))
  p.give(Item.of(id === 'radio' ? 'walkietalkies:walkie_talkie' : 'kubejs:engineer_' + id, plan[3]))
  global.winterXP(p, 'engineerBuild', 5, 100)
  if (id === 'kit') global.winterMilestone(p, 'engineer', 'bench')
  return 1
}

ServerEvents.commandRegistry(event => {
  let root = event.commands.literal('assemble')
  engineerPlans({data: {}}).forEach(plan => {
    root.then(event.commands.literal(plan[0]).executes(ctx => engineerBuild(ctx.source.getPlayerOrException(), plan[0])))
  })
  event.register(root)
})

ItemEvents.rightClicked('kubejs:engineer_kit', event => {
  let p = event.player
  if (event.level.isClientSide() || String(event.hand) !== 'MAIN_HAND' || !engineerActive(p)) return
  let item = p.offHandItem
  if (!engineerRank(p) || !item.isDamageableItem() || !item.isDamaged()) {
    p.setStatusMessage('Инженер · возьми повреждённую вещь во вторую руку')
    return
  }
  let damage = item.getDamageValue()
  let max = item.getMaxDamage()
  let rate = engineerSkill(p, 10, 2) ? 1 : engineerSkill(p, 3, 2) ? 0.4 : 0.25
  let fixed = Math.min(damage, Math.ceil(max * rate))
  item.setDamageValue(damage - fixed)
  if (!p.isCreative()) event.item.shrink(1)
  p.inventory.setChanged()
  p.setStatusMessage('§aРемонт · +' + fixed + ' прочности')
  if (damage * 2 >= max) global.winterMilestone(p, 'engineer', 'restore')
  if (fixed * 10 >= max) global.winterXP(p, 'engineerRepair', 4, 80)
})

ItemEvents.rightClicked('kubejs:engineer_flare', event => {
  let p = event.player
  if (event.level.isClientSide() || !engineerActive(p) || p.hasEffect('minecraft:glowing')) return
  p.potionEffects.add('minecraft:glowing', engineerSkill(p, 4, 1) ? 1200 : 600, 0, false, false)
  p.data.winterSignal = p.level.time + 1200
  if (!p.isCreative()) event.item.shrink(1)
  p.level.players.forEach(other => {
    if (other.distanceToSqr(p) <= 128 * 128) other.tell('§6Сигнальный огонь · ' + p.username + engineerCoords(p))
  })
})
