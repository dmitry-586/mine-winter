// Сундуки обрабатывает Hardcore Torches. Добыча настенных и напольных
// факелов использует одну таблицу для каждого вида.
ServerEvents.blockLootTables(event => {
  event.addSimpleBlock('minecraft:torch', 'hardcore_torches:unlit_torch')
  event.addSimpleBlock('minecraft:soul_torch', 'hardcore_torches:unlit_soul_torch')
})

ServerEvents.recipes(event => {
  ['torch', 'soul_torch'].forEach(type => {
    const vanilla = 'minecraft:' + type
    const timed = 'hardcore_torches:lit_' + type
    event.replaceOutput({}, vanilla, timed)
    event.replaceInput({}, vanilla, timed)
  })
})
