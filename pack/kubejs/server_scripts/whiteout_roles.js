const WinterClass = Java.loadClass('net.trashelemental.starting_classes.capability.PlayerClassHelper')
const WinterModifier = Java.loadClass('net.minecraft.world.entity.ai.attributes.AttributeModifier')
const WinterOperation = Java.loadClass('net.minecraft.world.entity.ai.attributes.AttributeModifier$Operation')
const WinterUuid = Java.loadClass('java.util.UUID')
const carrySlots = Java.loadClass('nuparu.tinyinv.init.ModAttributes').SLOTS.get()
const coldDamping = Java.loadClass('com.momosoftworks.coldsweat.util.registries.ModAttributes').COLD_DAMPENING
const roleNames = {
  'whiteout:forester': 'Лесник', 'whiteout:porter': 'Силач',
  'whiteout:ascetic': 'Аскет', 'whiteout:keeper': 'Завхоз'
}
const winterCarry = new WinterModifier(WinterUuid.fromString('fcfb1af1-27f0-472c-bbc1-99ef06d68027'),
  'WHITEOUT carry', 6, WinterOperation.ADDITION)
const winterCold = new WinterModifier(WinterUuid.fromString('95366742-b40d-4551-afe1-0e61e879bf61'),
  'WHITEOUT cold', 0.15, WinterOperation.ADDITION)

function applyRoleBonus(player, attribute, modifier, active) {
  const stat = player.getAttribute(attribute)
  if (active && !stat.hasModifier(modifier)) stat.addTransientModifier(modifier)
  if (!active && stat.hasModifier(modifier)) stat.removeModifier(modifier.getId())
}

// Starting Classes сохраняет выбор в мире. При входе синхронизируем его и для расчёта скорости на клиенте.
function syncRole(player) {
  if (!player.isAlive() || player.isSpectator()) return
  const role = String(WinterClass.getSelectedClass(player))
  if (!role) {
    // При первом входе предупреждение First Aid иногда заменяет окно выбора.
    if (player.age > 0 && player.age % 60 === 0) player.sendData('whiteout_pick_role', {})
    return
  }
  if (!roleNames[role] || player.data.whiteoutRole === role) return
  applyRoleBonus(player, carrySlots, winterCarry, role === 'whiteout:porter')
  applyRoleBonus(player, coldDamping, winterCold, role === 'whiteout:forester')
  player.sendData('whiteout_role', { role: role })
  player.data.whiteoutRole = role
  player.tell('§7WHITEOUT • Твой персонаж — §f' + roleNames[role])
}

// У вернувшегося Силача ячейки должны открыться до первой проверки инвентаря TinyInv.
PlayerEvents.loggedIn(event => syncRole(event.player))
PlayerEvents.respawned(event => syncRole(event.player))
PlayerEvents.tick(event => {
  if (event.player.age % 10 === 0) syncRole(event.player)
})

ItemEvents.crafted('firstaid:bandage', event => {
  const player = event.player
  if (player.data.whiteoutRole === 'whiteout:ascetic' && !player.isCreative()) player.give('firstaid:plaster')
})

// Возвращаем только реально списанную единицу. Сломанную кирку не восстанавливаем.
BlockEvents.broken(event => {
  const player = event.player
  if (player.data.whiteoutRole !== 'whiteout:keeper' || player.isCreative() || Math.random() >= 0.2) return
  const pick = player.mainHandItem
  if ((!pick.hasTag('minecraft:pickaxes') && pick.id !== 'notreepunching:flint_pickaxe') || !event.block.hasTag('minecraft:mineable/pickaxe')) return
  const wear = pick.damageValue
  player.server.scheduleInTicks(1, () => {
    if (!pick.isEmpty() && pick.damageValue === wear + 1) pick.damageValue = wear
  })
})
