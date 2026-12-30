// Сундуки обрабатывает Hardcore Torches. Добыча настенных и напольных
// факелов использует одну таблицу для каждого вида.
ServerEvents.blockLootTables(event => {
  event.addSimpleBlock('minecraft:torch', 'hardcore_torches:unlit_torch')
  event.addSimpleBlock('minecraft:soul_torch', 'hardcore_torches:unlit_soul_torch')
})

ServerEvents.recipes(event => {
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

  // У этих светильников уровень света 15 без расхода топлива.
  // Обратные рецепты оставляем для находок и старых миров.
  event.remove({ output: /^decorative_blocks:(soul_)?(chandelier|brazier)$/ })
  event.remove({ output: /^mcwbridges:bridge_(torch|lantern)$/ })
})
