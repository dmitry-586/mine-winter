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
  // В поле нож теряет прочность. Полный выход для скота даёт крюк, для дичи — доска.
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
  butcher('kubejs:deer_carcass', 'naturalist:venison', 1, 2)
  butcher('kubejs:boar_carcass', 'minecraft:porkchop', 1, 2)
  butcher('kubejs:duck_carcass', 'naturalist:duck', 1, 1)
})
