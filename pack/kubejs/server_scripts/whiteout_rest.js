const RestMonster = Java.loadClass('net.minecraft.world.entity.monster.Monster')
const RestAid = Java.loadClass('ichttt.mods.firstaid.common.util.CommonUtils')
const RestTemperature = Java.loadClass('com.momosoftworks.coldsweat.api.util.Temperature')
const RestBody = Java.loadClass('com.momosoftworks.coldsweat.api.util.Temperature$Trait').BODY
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
  // Игрок теряет сознание и в постели. Прерываем сон до ускорения таймера.
  const injuries = RestAid.getDamageModel(player)
  if (injuries && injuries.isUnconscious()) {
    player.stopSleepInBed(true, true)
    return
  }
  if (player.isCreative()) return
  // Следим за телом, а не за воздухом у постели. Пока ждём товарищей,
  // температура тоже меняется. Будим до порога урона Cold Sweat (±100).
  const body = RestTemperature.get(player, RestBody)
  if (body <= -85 || body >= 85) {
    player.stopSleepInBed(true, true)
    player.tell(body < 0 ? '§bТы проснулся от холода. Согрейся и проверь огонь.'
      : '§6Ты проснулся от жары. Отодвинь постель от огня.')
    return
  }
  if (RestState.forLevel(player.level) !== RestState.SIMULATING) return
  // Somnia ускоряет и взлом. Останавливаем сон до первого удара.
  if (!player.level.getEntitiesOfClass(RestMonster,
      player.boundingBox.inflate(10, 4, 10), mob => mob.isAlive() && mob.getTarget() != null).isEmpty()) {
    player.stopSleepInBed(true, true)
    player.tell('§6Ты проснулся от шума. Рядом кто-то есть.')
    return
  }
  const ticks = (player.data.whiteoutSleepTicks || 0) + 1
  player.data.whiteoutSleepTicks = ticks
  if (ticks === 100) global.winterGoal(player, 'rest')
  if (ticks % 100 !== 0) return

  const stamina = player.getCapability(RestStamina.PLAYER_STAMINA).orElse(null)
  if (!stamina || stamina.getLongStamina() >= 100) return
  const comfort = RestComfort.calculateComfort(player.level, player, player.blockPosition()).comfort
  const bag = player.level.getBlock(player.blockPosition()).id.startsWith('comforts:sleeping_bag_')
  const pad = player.level.getBlock(player.blockPosition()).down.hasTag('minecraft:wool') ? 10 : 0
  const limit = Math.min(bag ? 70 + pad : 100, 50 + pad + 50 * comfort / RestSleep.getMaxComfort())
  const current = stamina.getLongStamina()
  if (current < limit) stamina.setLongStamina(Math.min(current + 1, limit))
})

// Somnia 3.3 учитывает весь список игроков уровня, даже наблюдателей.
// Временно исключаем погибших только на время сна живых. Свои отметки
// убираем при пробуждении и выходе, не затрагивая ручные настройки Somnia.
const winterSleepExceptions = Java.loadClass('dev.su5ed.somnia.SomniaCommand').OVERRIDES
const winterObservers = new Set()

function releaseObserver(id) {
  if (winterObservers.delete(String(id))) winterSleepExceptions.remove(id)
}

ServerEvents.tick(event => {
  const players = event.server.overworld().players
  if (players.size() < 2 && !winterObservers.size) return
  let sleeping = false
  players.forEach(player => {
    if (player.isAlive() && !player.isSpectator() && player.isSleeping()) sleeping = true
  })
  if (!sleeping && !winterObservers.size) return
  players.forEach(player => {
    const id = player.uuid
    if (sleeping && (player.isSpectator() || !player.isAlive())) {
      if (winterSleepExceptions.add(id)) winterObservers.add(String(id))
    } else releaseObserver(id)
  })
})

PlayerEvents.loggedOut(event => releaseObserver(event.player.uuid))
