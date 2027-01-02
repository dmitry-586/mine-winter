const GuardClientVec = Java.loadClass('net.minecraft.world.phys.Vec3')
const shieldAnimation = Java.loadClass('com.capshield.client.ClientShieldState')
const shieldId = 'capshield:captain_america_shield'
let throwKey = null

ClientEvents.lang('ru_ru', event => {
  event.add('item.capshield.captain_america_shield', 'Штурмовой щит')
  event.add('itemGroup.capshield', 'Экипировка Силача')
  event.add('entity.capshield.thrown_shield', 'Летящий щит')
  event.add('key.whiteout.shield', 'Бросок щита')
})
JEIEvents.hideItems(event => {
  event.hide(/^capshield:(potuzhny_shield|shield_guide)$/)
  event.allIngredients.forEach(stack => {
    if (stack.id === 'minecraft:enchanted_book' && stack.nbt && stack.nbt.toString().includes('capshield:')) event.hide(stack.strongNBT())
  })
})
ItemEvents.tooltip(event => {
  event.addAdvanced(shieldId, (stack, advanced, lines) => {
    let key = throwKey ? throwKey.getTranslatedKeyMessage().getString() : 'X'
    lines.subList(1, lines.size()).clear()
    lines.add(Text.gold('Силач · II уровень'))
    lines.add(Text.gray('ПКМ — блок, ЛКМ в блоке — толчок.'))
    lines.add(Text.gray('Зажми ' + key + ' на 0,3 с и отпусти для броска.'))
    lines.add(Text.gray('Щит вернётся сам. Повтор через 1,2 с.'))
  })
})

const clientGear = Java.loadClass('whiteout.TrailGear')
ClientEvents.loggedOut(() => clientGear.clear())
NetworkEvents.dataReceived('whiteout_gear', event => {
  clientGear.update(event.data.getInt('id'), event.data.getInt('flags'))
})

ClientEvents.tick(() => {
  const p = Client.player
  if (!p || p.data.whiteoutRole !== 'whiteout:porter' || !(p.data.whiteoutRank >= 2)) return
  if (!throwKey) {
    for (let k of Client.options.keyMappings) if (k.name === 'key.whiteout.shield') throwKey = k
  }
  if (!throwKey) return
  const d = p.data
  const free = !Client.screen && p.isAlive() && !p.isSpectator()
  const held = p.mainHandItem.id === shieldId || p.offHandItem.id === shieldId
  const ready = free && held && !p.isUsingItem()
  const pressed = throwKey.isDown()
  if (ready && pressed && !d.guardKey) {
    d.guardStart = p.age
    p.sendData('whiteout_guard', { action: 'start' })
  }
  d.guardKey = pressed
  if (d.guardStart > 0) {
    let ticks = p.age - d.guardStart
    if (!ready || !pressed) {
      p.sendData('whiteout_guard', { action: ready ? 'release' : 'cancel' })
      if (ready && ticks >= 6) shieldAnimation.onChargedThrow()
      d.guardStart = 0
      shieldAnimation.setCharge(0)
    } else {
      shieldAnimation.setCharge(Math.min(1, ticks / 6))
    }
  }
  const attack = Client.options.keyAttack.isDown()
  const sprint = Client.options.keySprint.isDown()
  if (free && p.getUseItem().id === shieldId) {
    if (attack && !d.guardAttack) {
      p.sendData('whiteout_guard', { action: 'bash' })
      shieldAnimation.startBash()
    }
    if (sprint && !d.guardSprint && d.whiteoutRank >= 5) p.sendData('whiteout_guard', { action: 'ram' })
  }
  d.guardAttack = attack
  d.guardSprint = sprint
  // Snowy Spirit рассчитывает движение на клиенте водителя. Добавляем
  // долю ускорения один раз за тик, не умножаем накопленную скорость.
  const sled = p.vehicle
  if (free && sled && sled.type === 'snowyspirit:sled' && sled.controllingPassenger === p &&
      Number(d.whiteoutPick6) === 2 && Client.options.keyUp.isDown() && sled.getCurrentStatus().onSnow() &&
      (sled.hasChest() || clientGear.equipped(sled.getId()) || sled.passengers.size() > 1)) {
    let direction = sled.getLookAngle()
    let boost = 0.012 * 0.3
    sled.setDeltaMovement(new GuardClientVec(sled.motionX + direction.x() * boost, sled.motionY, sled.motionZ + direction.z() * boost))
  }
})
