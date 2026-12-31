// Сундуки обрабатывает Hardcore Torches. Добыча настенных и напольных
// факелов использует одну таблицу для каждого вида.
ServerEvents.blockLootTables(event => {
  event.addSimpleBlock('minecraft:torch', 'hardcore_torches:unlit_torch')
  event.addSimpleBlock('minecraft:soul_torch', 'hardcore_torches:unlit_soul_torch')
})

ServerEvents.recipes(event => {
  // Вода гасит факел. Тление остаётся для ткани. В теге инструментов
  // для тления нет предметов, из-за чего JEI показывал барьер.
  event.remove({ id: 'hardcore_torches:smother_torch_free_item' })
  event.remove({ id: 'hardcore_torches:smother_torch_damage_item' })
  // Горящий факел подходил одновременно для вечного и топливного фонаря.
  event.remove({ id: 'minecraft:lantern' })
  event.remove({ id: 'minecraft:soul_lantern' })
  event.replaceOutput({ id: 'mcwbridges:bridge_lantern_undo' }, 'minecraft:lantern', 'hardcore_torches:unlit_lantern')

  const torches = ['torch', 'soul_torch']
  torches.forEach(type => {
    const vanilla = 'minecraft:' + type
    const timed = 'hardcore_torches:lit_' + type
    event.replaceOutput({}, vanilla, timed)
    event.replaceInput({}, vanilla, timed)
  })
})
