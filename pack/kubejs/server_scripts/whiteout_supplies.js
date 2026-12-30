// В комнате вышки бывает больше десяти бочек. Каждая даёт максимум одну случайную находку.
ServerEvents.highPriorityData(event => {
  event.addJson('whiteout:tags/worldgen/structure/lookout', {
    values: ['watchtower_building:fresh_watchtower']
  })

  function entry(name, weight) {
    return { type: 'minecraft:item', name: name, weight: weight }
  }

  function towerLoot(table) {
    const choices = [
      { type: 'minecraft:empty', weight: 60 },
      entry('minecraft:stick', 4), entry('minecraft:charcoal', 4),
      entry('minecraft:string', 3), entry('minecraft:flint', 2),
      entry('minecraft:redstone', 1), entry('minecraft:copper_ingot', 1),
      entry('hardcore_torches:unlit_torch', 3), entry('firstaid:plaster', 3),
      entry('minecraft:potato', 2), entry('minecraft:leather', 2),
      entry('kubejs:heater_coil', 4), entry('kubejs:heater_relay', 4),
      entry('kubejs:heater_case', 4)
    ]
    if (table === 'towerloot') {
      choices.push({
        type: 'minecraft:item', name: 'minecraft:map', weight: 5,
        functions: [
          { function: 'minecraft:exploration_map', destination: 'whiteout:lookout',
            decoration: 'red_x', zoom: 2, search_radius: 10, skip_existing_chunks: false },
          { function: 'minecraft:set_name', name: { text: 'Карта лесной вышки', italic: false } }
        ]
      })
    }
    event.addJson('watchtower_building:loot_tables/chests/' + table, {
      type: 'minecraft:chest', pools: [{ rolls: 1, entries: choices }]
    })
  }

  towerLoot('towerloot')
  towerLoot('fresh_towerloot')
})
