ServerEvents.recipes(event => {
  event.shapeless('kubejs:field_heater', [
    'kubejs:heater_coil', 'kubejs:heater_relay', 'kubejs:heater_case'
  ]).id('whiteout:field_heater')
  event.shapeless('kubejs:charged_heater', [
    'kubejs:field_heater', '#minecraft:coals'
  ]).id('whiteout:charge_heater')
})

ItemEvents.rightClicked('kubejs:charged_heater', event => {
  const player = event.player
  if (event.level.isClientSide() || player.isSpectator()) return
  if (player.hasEffect('cold_sweat:warmth')) {
    player.setStatusMessage('Ты уже согреваешься. Топливо сохранено.')
    return
  }
  player.potionEffects.add('cold_sweat:warmth', 1800, 3, false, false)
  if (!player.isCreative()) player.setItemInHand(event.hand, Item.of('kubejs:field_heater'))
  player.setStatusMessage('Грелка работает 90 секунд. В сильную метель ищи укрытие.')
})
