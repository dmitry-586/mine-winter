// Меняем только шансы в исходных таблицах. Ножницы, шёлковое касание,
// количество палок и выпадение яблок продолжают работать по правилам Minecraft.
ServerEvents.blockLootTables(event => {
  function adjust(entry) {
    if (entry.children) entry.children.forEach(adjust)
    if (!entry.name || !entry.conditions) return
    const stick = entry.name === 'minecraft:stick'
    if (!stick && !entry.name.endsWith('_sapling') && !entry.name.endsWith('azalea')) return
    entry.conditions.forEach(condition => {
      if (condition.condition === 'minecraft:table_bonus' && condition.enchantment === 'minecraft:fortune') {
        condition.chances = stick ? [0.25, 0.27, 0.30, 0.33, 0.35] : [0.10, 0.12, 0.15, 0.18]
      }
    })
  }

  const trees = ['oak', 'spruce', 'birch', 'jungle', 'acacia', 'dark_oak', 'cherry',
    'mangrove', 'azalea', 'flowering_azalea']
  function adjustLeaves(table) {
    const pools = JSON.parse(table.pools.toString())
    pools.forEach(pool => pool.entries.forEach(adjust))
    table.pools = JsonIO.of(pools)
  }

  trees.forEach(tree => {
    event.modify('minecraft:' + tree + '_leaves', adjustLeaves)
    event.modify('dynamictrees:' + tree + '_leaves', adjustLeaves)
  })
  event.modify('dynamictrees:oak_undergrowth_leaves', adjustLeaves)
  event.modify('dynamictrees:jungle_undergrowth_leaves', adjustLeaves)
})

// Первая связка не требует топора и доступна даже у высокого ствола.
// Лимит на игрока, чтобы товарищам хватило одного дерева.
BlockEvents.rightClicked(/^dynamictrees:.*_branch$/, event => {
  const { player, item } = event
  if (String(event.hand) !== 'MAIN_HAND' || !item.isEmpty() || !player.isShiftKeyDown() ||
      player.isCreative() || player.isSpectator() || !player.mayBuild()) return
  const day = global.winterDay(player.server)
  if (player.persistentData.getInt('WhiteoutTwigDay') === day) {
    player.setStatusMessage('Ветки уже собраны · две доски одна над другой дают 4 палки')
  } else {
    player.persistentData.putInt('WhiteoutTwigDay', day)
    player.give('3x minecraft:stick')
    player.setStatusMessage('3 палки · из 4 блоков земли сделай осколки кремня')
  }
  event.cancel()
})
