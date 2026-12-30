const SleepFatigue = Java.loadClass('dev.su5ed.somnia.capability.CapabilityFatigue')

// Somnia останавливает ускорение, как только встал первый игрок.
// При общем сне ставим остальным уже истёкший будильник (0). В Somnia -1 отключает его.
ForgeEvents.onEvent('net.minecraftforge.event.entity.player.PlayerWakeUpEvent', event => {
  const player = event.entity
  const level = player.level
  if (level.isClientSide() || !player.isSleeping()) return
  const group = level.players
  if (group.length < 2) return
  for (let i = 0; i < group.length; i++) {
    if (group[i].isAlive() && !group[i].isSpectator() && !group[i].isSleeping()) return
  }
  group.forEach(other => {
    if (other !== player && other.isSleeping()) {
      const fatigue = other.getCapability(SleepFatigue.INSTANCE).orElse(null)
      if (fatigue) fatigue.setWakeTime(0)
    }
  })
})
