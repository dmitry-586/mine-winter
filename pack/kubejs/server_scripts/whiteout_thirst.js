const Thirst = Java.loadClass('cn.mlus.thirst.foundation.common.capability.ModCapabilities')
const Hydration = Java.loadClass('cn.mlus.thirst.api.ThirstHelper')

// При отрицательной температуре тела Cold Sweat множитель может стать отрицательным.
ServerEvents.loaded(() => Hydration.shouldUseColdSweatCaps(false))

PlayerEvents.tick(event => {
  const player = event.player
  if (player.isCreative() || player.isSpectator() || !player.isAlive() || player.level.getDifficulty().getId() === 0) return
  const water = player.getCapability(Thirst.PLAYER_THIRST).orElse(null)
  if (!water || !water.getShouldTickThirst()) return

  // Оставляем небольшой запас после питья. За каждые 4 единицы накопленного
  // расхода Thirst сам снимает 1 единицу воды и обрабатывает обезвоживание.
  if (water.getQuenched() > 1) water.setQuenched(1)
  const current = water.getExhaustion()
  const previous = player.data.whiteoutExhaustion
  const working = player.isMiningBlock() || player.swinging || player.isSwimming()
  const seconds = player.isSprinting() ? 30 : working ? 52 : 100
  const role = player.data.whiteoutRole
  const demand = role === 'whiteout:ascetic' ? (player.data.whiteoutRank >= 3 ? 0.7 : 0.85) : role === 'whiteout:porter' ? 1.15 :
    role === 'whiteout:keeper' ? 1.1 : 1
  const rate = 4 * demand / (20 * seconds)

  // Учитываем списание при переходе через 4. Расход от голода уже попал
  // в счётчик мода, поэтому при беге не прибавляем его второй раз.
  let base = previous == null ? current : previous
  if (current < base - 2) base = Math.max(0, base - 4)
  const next = player.hasEffect('minecraft:nausea') ? current + rate : base + rate
  water.setExhaustion(next)
  player.data.whiteoutExhaustion = water.getExhaustion()
})
