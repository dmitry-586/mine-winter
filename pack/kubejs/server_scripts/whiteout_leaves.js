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
BlockEvents.rightClicked(event => {
  const { player, item, block } = event
  if (String(event.hand) !== 'MAIN_HAND' || !item.isEmpty() || !player.isShiftKeyDown() ||
      !/^dynamictrees:.*_branch$/.test(block.id) ||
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

// На голом льду нет ни живых стволов, ни земли. Оставляем минуту на
// разведку, а затем подсказываем, где искать аварийный запас по дневнику.
function winterReserveAvailable(player) {
  if (!player.data.whiteoutRole || !player.isAlive() || player.isCreative() || player.isSpectator() ||
      String(player.level.dimension) !== 'minecraft:overworld' || !player.mayBuild()) return false
  const data = player.persistentData
  if (data.getBoolean('WhiteoutReserveTaken')) return false
  const skills = data.getCompound('WhiteoutSkills')
  if (skills.getBoolean('axe') || skills.getBoolean('camp')) return false
  const left = data.getLong('WhiteoutArrivalUntil') - player.server.overworld().time
  return global.winterDay(player.server) === 1 ? player.age >= 1200 : left > 0 && left <= 2400
}

PlayerEvents.tick(event => {
  const player = event.player
  if (player.age % 100 !== 0 || player.data.reserveHint || !winterReserveAvailable(player)) return
  player.data.reserveHint = true
  const limit = global.winterDay(player.server) === 1 ? 'до конца первых суток' : 'до конца адаптации'
  player.tell('§eНет деревьев? Shift + ПКМ дневником по снегу, льду или земле. Запас доступен ' +
    limit + ', пока не сделал топор или костёр.')
})

BlockEvents.rightClicked(event => {
  const { player, item, block } = event
  if (item.id !== 'minecraft:written_book' || String(event.hand) !== 'MAIN_HAND' || !player.isShiftKeyDown() ||
      !item.nbt || item.nbt.getString('author') !== 'WHITEOUT' || item.nbt.getString('title') !== 'Полевой дневник') return
  if (!block.hasTag('minecraft:snow') && !block.hasTag('minecraft:ice') && !block.hasTag('minecraft:dirt') &&
      block.id !== 'primalwinter:snowy_dirt' && block.id !== 'primalwinter:snowy_coarse_dirt') return
  if (!winterReserveAvailable(player)) return
  const data = player.persistentData
  const day = global.winterDay(player.server)
  // 3 палки на нож и топор, ещё 1 + 6 из бревна на костёр и розжиг.
  // Остальные брёвна идут на сам костёр, топливо и доски для миски.
  data.putBoolean('WhiteoutReserveTaken', true)
  player.give(data.getInt('WhiteoutTwigDay') === day ? 'minecraft:stick' : '4x minecraft:stick')
  data.putInt('WhiteoutTwigDay', day)
  player.give('minecraft:flint')
  player.give('4x minecraft:spruce_log')
  player.tell('§eРаздели кремень в сетке на 2 осколка. Сделай нож и топор. Одно бревно пусти на палки, одно на доски, два оставь для огня.')
  event.cancel()
})
