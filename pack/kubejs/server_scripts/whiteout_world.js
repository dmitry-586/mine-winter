// Старые чанки ссылаются на эти имена. Не назначаем им наборов для новой генерации.
const retiredSites = {
  "abandoned_cabins": [
    "abandoned_cabin",
    "regular_cabin"
  ],
  "cozy_cabins_and_cottages": [
    "cozy_acacia_loft",
    "cozy_badlandshouse",
    "cozy_badlandsnook",
    "cozy_bamboo_loft",
    "cozy_beachlighthouse",
    "cozy_birch_cabin",
    "cozy_birch_farmhouse",
    "cozy_cartagraphers_house",
    "cozy_cherry_cottage",
    "cozy_dark_oak_cabin",
    "cozy_desert_hovel",
    "cozy_desert_oasis",
    "cozy_hobbit_hole",
    "cozy_houseboat",
    "cozy_jungletreehouse",
    "cozy_mangrove_hut",
    "cozy_mountain_shack",
    "cozy_oak_cabin",
    "cozy_oak_farmhouse",
    "cozy_oak_greenhouse",
    "cozy_oak_windmill",
    "cozy_peaks_cabin",
    "cozy_red_mushroom_house",
    "cozy_spruce_cabin",
    "cozy_spruce_cabin_2",
    "cozy_spruce_greenhouse",
    "cozy_spruce_treehouse",
    "cozy_stone_lighthouse",
    "cozybadlandswoodcabin",
    "cozybrownmushroomhouse",
    "cozydesertcamp",
    "cozydesertcookery",
    "cozyicespike",
    "cozyigloo",
    "crossroadswithcartagrapher"
  ],
  "snowy_tents": [
    "snowy_tent"
  ]
}

ServerEvents.highPriorityData(event => {
  Object.keys(retiredSites).forEach(mod => {
    retiredSites[mod].forEach(name => {
      event.addJson(mod + ':worldgen/structure/' + name, {
        type: 'minecraft:igloo', biomes: [], step: 'surface_structures', spawn_overrides: {}
      })
    })
  })
})

// У Thirst 3.1.0 нет сериализатора add_loot_table. У Farmer’s Delight тот же формат.
// Отсутствующие дополнения не должны подмешивать в сундуки чужие напитки.
ServerEvents.highPriorityData(event => {
  const chests = ['shipwreck_supply', 'abandoned_mineshaft', 'simple_dungeon', 'nether_bridge', 'bastion_other']
  chests.forEach(chest => {
    for (let suffix of ['', '_fr', '_bc']) {
      event.addJson('thirst:loot_modifiers/add_loot_' + chest + suffix, {
        type: 'farmersdelight:add_loot_table',
        conditions: [{ condition: 'forge:loot_table_id', loot_table_id: 'minecraft:chests/' + chest }],
        lootTable: suffix === '_bc' ? 'minecraft:empty' : 'thirst:chests/' + chest + suffix
      })
    }
  })
})
