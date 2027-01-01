const GearSlots = Java.loadClass('nuparu.tinyinv.world.inventory.SlotUtils')
ServerEvents.recipes(event => {
  event.remove({mod: 'tacz'})
  event.shapeless(Item.of('tacz:ammo', 4, { AmmoId: 'tacz:45_70' }),
    ['minecraft:copper_ingot', 'minecraft:paper', 'minecraft:flint', 'minecraft:charcoal'])
    .id('whiteout:cartridge')
})

// Личные вещи можно носить и оставлять в сундуке независимо от роли.
// При полном инвентаре не бросаем инструмент в снег и не отмечаем выдачу.
function winterEquipment(player, request) {
  const skill = global.winterRoles[player.data.whiteoutRole]
  if (!skill || player.data.whiteoutRank < skill.unlock || player.isSpectator() || !player.isAlive()) return false
  const data = player.persistentData
  const key = 'WhiteoutGearDay'
  const replacement = data.contains(key)
  if (replacement && !request) return false
  const day = global.winterDay(player.server)
  if (player.data.guardFlight) {
    if (request) player.tell('§7Дождись возвращения щита.')
    return false
  }
  let free = -1
  for (let i = -1; i < 36; i++) {
    if (i >= 0 && GearSlots.shouldRemoveSlot(player, i)) continue
    let slot = i < 0 ? player.offHandItem : player.inventory.getItem(i)
    if (slot.id === skill.item) {
      if (!replacement) data.putInt(key, day)
      if (request) player.tell('§7Снаряжение уже в инвентаре.')
      return false
    }
    if (free < 0 && slot.isEmpty()) free = i
  }
  if (free < 0) {
    player.tell('§eОсвободи ячейку и забери снаряжение через /role.')
    return false
  }
  if (replacement) {
    if (data.getInt(key) >= day) {
      player.tell('§7Замена доступна со следующего дня зимовки.')
      return false
    }
    let ingots = []
    let cost = 3
    for (let i = 0; i < 36 && cost > 0; i++) {
      let slot = player.inventory.getItem(i)
      if (slot.id !== 'minecraft:iron_ingot' || GearSlots.shouldRemoveSlot(player, i)) continue
      let amount = Math.min(cost, slot.count)
      ingots.push([slot, amount])
      cost -= amount
    }
    if (cost > 0) {
      player.tell('§7Для замены нужно 3 железных слитка.')
      return false
    }
    ingots.forEach(pair => pair[0].shrink(pair[1]))
  }
  player.inventory.setItem(free, Item.of(skill.item, skill.tag))
  player.inventory.setChanged()
  data.putInt(key, day)
  player.tell('§6' + skill.tool + ' §7· ' + skill.use)
  return true
}
