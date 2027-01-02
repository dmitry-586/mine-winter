const engineerAmmoSlots = Java.loadClass('nuparu.tinyinv.world.inventory.SlotUtils')
const engineerGunFx = Java.loadClass('net.minecraft.core.particles.ParticleTypes')

function engineerAmmo(p, id, amount) {
  if (p.isCreative()) return amount
  let taken = 0
  for (let i = -1; i < 36 && taken < amount; i++) {
    if (i >= 0 && engineerAmmoSlots.shouldRemoveSlot(p, i)) continue
    let stack = i < 0 ? p.offHandItem : p.inventory.getItem(i)
    if (stack.id !== id) continue
    let n = Math.min(amount - taken, stack.count)
    stack.shrink(n)
    taken += n
  }
  return taken
}

function engineerFire(event) {
  const p = event.player
  const gun = event.item
  if (event.level.isClientSide() || String(event.hand) !== 'MAIN_HAND' || !p.isAlive() ||
      p.isSpectator() || p.getCooldowns().isOnCooldown(gun.item)) return
  const shotgun = gun.id === 'kubejs:engineer_shotgun'
  if (shotgun) {
    let shells = gun.nbt ? gun.nbt.getInt('WhiteoutShells') : 0
    if (p.isShiftKeyDown()) {
      if (shells >= 2) return p.setStatusMessage('Оба ствола заряжены')
      let added = engineerAmmo(p, 'kubejs:engineer_shot', 2 - shells)
      if (!added) return p.setStatusMessage('Нужны дробовые патроны')
      let fast = p.data.whiteoutRole === 'whiteout:engineer' && Number(p.data.whiteoutPick9) === 2
      gun.getOrCreateTag().putInt('WhiteoutShells', shells + added)
      p.addItemCooldown(gun.item, fast ? 20 : 40)
      p.playSound('minecraft:item.crossbow.loading_middle', 0.9, 0.8)
      p.setStatusMessage('Двустволка · ' + (shells + added) + '/2')
      return
    }
    if (!shells) return p.setStatusMessage('Пусто · Shift + ПКМ для зарядки')
    gun.nbt.putInt('WhiteoutShells', shells - 1)
    p.setStatusMessage('Двустволка · ' + (shells - 1) + '/2')
  } else if (!engineerAmmo(p, 'kubejs:engineer_nails', 1)) {
    return p.setStatusMessage('Нужны гвозди для гвоздемёта')
  }

  p.addItemCooldown(gun.item, 12)
  // Обычная баллистика и защита щитом. Дробь расходится веером.
  const aim = p.getLookAngle()
  for (let angle of (shotgun ? [0, -7, 7] : [0])) {
    let bolt = p.level.createEntity('minecraft:arrow')
    bolt.setOwner(p)
    bolt.persistentData.putBoolean('WhiteoutRound', true)
    bolt.mergeNbt({pickup: 0, life: 1160, damage: shotgun ? 4.5 : 2})
    bolt.setPosition(p.x, p.getEyeY() - 0.1, p.z)
    let spread = angle * 0.01745329252
    bolt.shoot(aim.x() * Math.cos(spread) - aim.z() * Math.sin(spread), aim.y(),
      aim.z() * Math.cos(spread) + aim.x() * Math.sin(spread), shotgun ? 2.2 : 2.5, 0.8)
    bolt.spawn()
  }
  if (shotgun) {
    p.level.sendParticles(engineerGunFx.SMOKE, p.x + aim.x(), p.getEyeY() + aim.y(), p.z + aim.z(), 8, 0.08, 0.08, 0.08, 0.03)
    p.playSound('minecraft:entity.generic.explode', 1.2, 1.5)
  } else p.playSound('minecraft:item.crossbow.shoot', 0.65, 1.6)
}

ItemEvents.rightClicked('kubejs:engineer_nailgun', engineerFire)
ItemEvents.rightClicked('kubejs:engineer_shotgun', engineerFire)
