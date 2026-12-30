const RescueAid = Java.loadClass('ichttt.mods.firstaid.common.util.CommonUtils')
const RescueResult = Java.loadClass('net.minecraft.world.InteractionResult')

// Бинт в руке выбирает эвакуацию. Само лечение и таймер остаются у First Aid.
ForgeEvents.onEvent('net.minecraftforge.event.entity.player.PlayerInteractEvent$EntityInteract', event => {
  const sled = event.target
  if (sled.type !== 'snowyspirit:sled' || event.itemStack.id !== 'firstaid:bandage') return
  const driver = event.entity
  event.setCancellationResult(RescueResult.SUCCESS)
  event.setCanceled(true)
  if (driver.level.isClientSide() || driver.isPassenger() || driver.isSpectator()) return
  if (sled.hasChest() || sled.controllingPassenger) {
    driver.setStatusMessage('Для эвакуации нужны свободные сани без сундука.')
    return
  }
  let patient = null
  let nearest = 9
  driver.level.players.forEach(other => {
    const distance = other.distanceToSqr(sled)
    if (other === driver || !other.isAlive() || other.isSpectator() || other.isPassenger() || distance > nearest || !driver.hasLineOfSight(other)) return
    const model = RescueAid.getDamageModel(other)
    if (model && model.canBeRescued()) {
      patient = other
      nearest = distance
    }
  })
  if (!patient) {
    driver.setStatusMessage('Подведи сани к раненому на расстояние до трёх блоков.')
    return
  }
  if (!driver.startRiding(sled)) return
  if (!patient.startRiding(sled)) {
    driver.stopRiding()
    driver.setStatusMessage('Не получилось посадить раненого. Проверь второе место.')
    return
  }
  driver.setStatusMessage('Раненый в санях. Таймер не остановлен, успей оказать помощь.')
})
