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
