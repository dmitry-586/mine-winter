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

// Небольшие точки маршрута только в новой генерации. Карты ведут к
// другому типу стоянки, чтобы не отправлять игрока в ту же самую бочку.
ServerEvents.highPriorityData(event => {
  function stop(id, spacing, salt, next, label, part, tool) {
    const key = 'whiteout:' + id
    function variant(location, weight) {
      return { weight: weight, element: { element_type: 'minecraft:single_pool_element',
        location: location, processors: 'minecraft:empty', projection: 'rigid' } }
    }
    const camps = id === 'trail_camp' ? [variant(key, 2), variant('whiteout:fisher_camp', 1)] : [variant(key, 1)]
    event.addJson('whiteout:worldgen/template_pool/' + id, {
      name: key, fallback: 'minecraft:empty', elements: camps
    })
    event.addJson('whiteout:worldgen/structure/' + id, {
      type: 'minecraft:jigsaw', biomes: '#whiteout:temperate', step: 'surface_structures',
      spawn_overrides: {}, terrain_adaptation: 'beard_thin', start_pool: key, size: 1,
      start_height: { absolute: -1 }, project_start_to_heightmap: 'WORLD_SURFACE_WG',
      max_distance_from_center: 16, use_expansion_hack: false
    })
    event.addJson('whiteout:worldgen/structure_set/' + id, {
      structures: [{structure: key, weight: 1}],
      placement: { type: 'minecraft:random_spread', spacing: spacing, separation: Math.floor(spacing / 2), salt: salt }
    })
    event.addJson('whiteout:tags/worldgen/structure/' + id, {values: [key]})
    const supply = ['minecraft:charcoal', 'minecraft:potato', 'firstaid:plaster', 'minecraft:string', 'minecraft:leather']
    const pools = [
      { rolls: 2, entries: supply.map(name => ({type:'minecraft:item', name:name})) },
      { rolls: 1, entries: [{type:'minecraft:item', name:'kubejs:heater_' + part}] },
      { rolls: 1, conditions: [{condition:'minecraft:random_chance', chance: 0.18}],
        entries: [{type:'minecraft:item', name:tool, functions:[
          {function:'minecraft:set_damage', damage:0.35},
          {function:'minecraft:set_enchantments', enchantments:{'minecraft:unbreaking':1}}
        ]}] }
    ]
    // В редком тайнике остаются припасы для конкретной профессии.
    if (id === 'supply_cache') pools.push({
      rolls: 1, conditions: [{ condition: 'minecraft:random_chance', chance: 0.35 }],
      entries: ['tacz:ammo', 'minecraft:iron_ingot', 'firstaid:plaster', 'minecraft:leather'].map(name =>
        ({type: 'minecraft:item', name: name, functions: name === 'tacz:ammo' ? [
          {function: 'minecraft:set_count', count: 6}, {function: 'minecraft:set_nbt', tag: '{AmmoId:"tacz:45_70"}'}
        ] : [{function: 'minecraft:set_count', count: 2}]}))
    })
    if (next) pools.push({rolls:1, entries:[{type:'minecraft:item', name:'minecraft:map', functions:[
      {function:'minecraft:exploration_map', destination:'whiteout:' + next, zoom:2,
        decoration:'red_x', search_radius:5, skip_existing_chunks:false},
      {function:'minecraft:set_name', name:{text:label,italic:false}}
    ]}]})
    event.addJson('whiteout:loot_tables/chests/' + id, {type:'minecraft:chest', pools:pools})
    if (id === 'trail_camp') {
      // Та же карта и спираль. Вместо случайного топора — потрёпанная удочка.
      let fishing = pools.slice()
      fishing[2] = {rolls:1, entries:[{type:'minecraft:item', name:'minecraft:fishing_rod', functions:[
        {function:'minecraft:set_damage', damage:0.25},
        {function:'minecraft:set_enchantments', enchantments:{'minecraft:lure':1}},
        {function:'minecraft:set_name', name:{text:'Северная блесна',italic:false,color:'aqua'}}
      ]}]}
      event.addJson('whiteout:loot_tables/chests/fisher_camp', {type:'minecraft:chest', pools:fishing})
    }
  }
  stop('trail_camp', 25, 16725391, 'trapper_hut', 'Путь к охотнику', 'coil', 'minecraft:iron_axe')
  stop('trapper_hut', 36, 16725392, 'supply_cache', 'Карта тайника', 'case', 'minecraft:bow')
  stop('supply_cache', 32, 16725393, null, '', 'relay', 'minecraft:iron_pickaxe')
})

BlockEvents.rightClicked('minecraft:barrel', event => {
  const { player, block } = event
  if (player.isSpectator() || player.isShiftKeyDown() || !block.entity) return
  const trail = block.entity.persistentData.getString('WhiteoutTrail')
  if (trail === 'supply_cache') global.winterGoal(player, 'cache')
  else if (['trail_camp', 'fisher_camp', 'trapper_hut'].includes(trail)) global.winterGoal(player, 'trail')
  if (trail === 'trail_camp' || trail === 'fisher_camp') player.setStatusMessage('Ищи домик охотника · возьми карту из бочки')
  if (trail === 'trapper_hut') player.setStatusMessage('У красной метки ищи столб с красной шерстью')
})

ItemEvents.rightClicked('minecraft:filled_map', event => {
  const decorations = event.item.nbt && event.item.nbt.getList('Decorations', 10)
  if (!decorations || decorations.isEmpty()) return
  const mark = decorations.getCompound(0)
  event.player.setStatusMessage('Отметка на карте   X ' + Math.floor(mark.getDouble('x')) + '   Z ' + Math.floor(mark.getDouble('z')))
})
