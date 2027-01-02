// Меняем только мясо. Перья, жир, кожа и рога остаются в таблицах Naturalist.
ServerEvents.entityLootTables(event => {
  const wild = { deer: 'naturalist:venison', boar: 'minecraft:porkchop', duck: 'naturalist:duck' }
  Object.keys(wild).forEach(animal => {
    event.modifyEntity('naturalist:' + animal, table => {
      const pools = JSON.parse(table.pools.toString())
      pools.forEach(pool => pool.entries.forEach(entry => {
        if (entry.name !== wild[animal]) return
        entry.name = 'kubejs:' + animal + '_carcass'
        delete entry.functions
      }))
      table.pools = JsonIO.of(pools)
    })
  })
})

ServerEvents.recipes(event => {
  // В поле нож теряет прочность. Полный выход для крупной дичи даёт крюк, для утки — доска.
  function butcher(carcass, meat, field, board) {
    event.custom({
      type: 'notreepunching:tool_damaging_shapeless',
      recipe: {
        type: 'minecraft:crafting_shapeless',
        ingredients: [{ item: carcass }, { tag: 'forge:tools/knives' }],
        result: { item: meat, count: field }
      }
    }).id('whiteout:field/' + carcass.split(':')[1])
    if (board) event.custom({
      type: 'farmersdelight:cutting',
      ingredients: [{ item: carcass }],
      tool: { tag: 'forge:tools/knives' },
      result: [{ item: meat, count: board }, { item: 'minecraft:bone' }]
    }).id('whiteout:board/' + carcass.split(':')[1])
  }
  butcher('butchersdelight:dead_cow', 'minecraft:beef', 2)
  butcher('butchersdelight:deadpig', 'minecraft:porkchop', 2)
  butcher('butchersdelight:deadsheep', 'minecraft:mutton', 2)
  butcher('butchersdelight:deadgoat', 'minecraft:mutton', 2)
  butcher('kubejs:deer_carcass', 'naturalist:venison', 1, 0)
  butcher('kubejs:boar_carcass', 'minecraft:porkchop', 1, 0)
  butcher('kubejs:duck_carcass', 'naturalist:duck', 1, 1)
})

// Вожак по свистку наносит playerAttack от имени хозяина.
const forestStrike = Java.loadClass('net.minecraft.world.damagesource.DamageTypes').PLAYER_ATTACK
EntityEvents.death(event => {
  let mob = event.entity
  if (!global.winterGame.includes(mob.type) || mob.isBaby() || !event.source.is(forestStrike)) return
  let p = event.source.actual
  if (p && p.isPlayer()) global.winterMilestone(p, 'forester', 'closeHunt')
})

const hangingGame = {
  'kubejs:deer_hanging': 'kubejs:deer_carcass',
  'kubejs:boar_hanging': 'kubejs:boar_carcass'
}

ServerEvents.blockLootTables(event => {
  Object.keys(hangingGame).forEach(id => event.addSimpleBlock(id, hangingGame[id]))
})

BlockEvents.broken('butchersdelight:hook', event => {
  const body = event.block.down
  const carcass = hangingGame[body.id]
  if (!carcass) return
  body.set('minecraft:air')
  if (!event.player.isCreative()) body.popItem(Item.of(carcass))
})

BlockEvents.rightClicked('butchersdelight:hook', event => {
  if (hangingGame[event.block.down.id]) {
    event.player.setStatusMessage('Крюк занят · нажми по туше')
    event.cancel()
    return
  }
  const { player, block, item } = event
  const body = Object.keys(hangingGame).find(id => hangingGame[id] === item.id)
  if (!body || player.isSpectator() || !player.mayBuild()) return
  if (block.down.id !== 'minecraft:air') player.setStatusMessage('Освободи место под крюком')
  else {
    block.down.set(body, { facing: String(block.properties.get('facing')) })
    if (!player.isCreative()) item.shrink(1)
    player.setStatusMessage('ПКМ ножом по туше · пустой рукой снять')
  }
  event.cancel()
})

BlockEvents.rightClicked(event => {
  const { player, block, item } = event
  const carcass = hangingGame[block.id]
  if (!carcass || player.isSpectator() || !player.mayBuild()) return
  if (item.isEmpty()) {
    block.set('minecraft:air')
    player.give(Item.of(carcass))
  } else if (item.hasTag('forge:tools/knives') && block.up.id === 'butchersdelight:hook') {
    let expert = forestSkill(player, 9, 1)
    block.set('minecraft:air')
    if (!player.isCreative()) item.hurtAndBreak(1, player, p => p.broadcastBreakEvent(event.hand))
    player.give(Item.of(forestCuts[carcass][0], expert ? 4 : 2))
    player.give(Item.of('minecraft:bone'))
    if (expert) player.give(Item.of(player.offHandItem.id === 'minecraft:bowl' ? 'naturalist:fat' : 'minecraft:leather'))
    if (forestSkill(player, 1) && !player.isCreative()) {
      let progress = global.winterProgress(player)
      progress.putBoolean(carcass, true)
      if (progress.getBoolean('kubejs:deer_carcass') && progress.getBoolean('kubejs:boar_carcass')) {
        global.winterMilestone(player, 'forester', 'gameHook')
      }
      global.winterXP(player, 'fieldCut', 5, 80)
    }
  } else player.setStatusMessage('Нужны крюк над тушей и нож')
  event.cancel()
})
