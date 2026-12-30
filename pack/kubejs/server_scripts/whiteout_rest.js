const RestStamina = Java.loadClass('com.fireblaze.exhausted.capability.StaminaProvider')
const RestComfort = Java.loadClass('com.fireblaze.exhausted.comfort.ComfortCalculator')
const RestSleep = Java.loadClass('com.fireblaze.exhausted.events.PlayerSleepHandler')
const RestState = Java.loadClass('dev.su5ed.somnia.acceleration.AccelerationState')

// Somnia ускоряет тики вместо ванильного пропуска ночи, поэтому Exhausted
// не получает SleepFinishedTimeEvent. Сохраняем его предел по комфорту.
PlayerEvents.tick(event => {
  const player = event.player
  if (!player.isSleeping()) {
    if (player.data.whiteoutSleepTicks) player.data.whiteoutSleepTicks = 0
    return
  }
  if (player.isCreative() || RestState.forLevel(player.level) !== RestState.SIMULATING) return
  const ticks = (player.data.whiteoutSleepTicks || 0) + 1
  player.data.whiteoutSleepTicks = ticks
  if (ticks % 100 !== 0) return

  const stamina = player.getCapability(RestStamina.PLAYER_STAMINA).orElse(null)
  if (!stamina || stamina.getLongStamina() >= 100) return
  const comfort = RestComfort.calculateComfort(player.level, player, player.blockPosition()).comfort
  const bag = player.level.getBlock(player.blockPosition()).id.startsWith('comforts:sleeping_bag_')
  const limit = Math.min(bag ? 70 : 100, 50 + 50 * comfort / RestSleep.getMaxComfort())
  const current = stamina.getLongStamina()
  if (current < limit) stamina.setLongStamina(Math.min(current + 1, limit))
})
