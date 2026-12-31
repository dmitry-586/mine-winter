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
  const expert = Number(player.data.whiteoutRank) === 6
  const demand = role === 'whiteout:ascetic' ? (expert ? 0.6 : player.data.whiteoutRank >= 3 ? 0.7 : 0.85) : role === 'whiteout:porter' ? 1.15 :
    role === 'whiteout:keeper' && !expert ? 1.1 : 1
  const rate = 4 * demand / (20 * seconds)

  // Учитываем списание при переходе через 4. Расход от голода уже попал
  // в счётчик мода, поэтому при беге не прибавляем его второй раз.
  let base = previous == null ? current : previous
  if (current < base - 2) base = Math.max(0, base - 4)
  const next = player.hasEffect('minecraft:nausea') ? current + rate : base + rate
  water.setExhaustion(next)
  player.data.whiteoutExhaustion = water.getExhaustion()
})

// Cold Sweat записывает и Purity, и Temperature. Проверка полного NBT
// не принимала набранную воду. Три рецепта костра тоже попали в печь.
ServerEvents.recipes(event => {
  const skin = 'cold_sweat:filled_waterskin'
  event.remove({ id: /^cold_sweat:compat\/thirst\/waterskin_/ })
  function purify(levels, purity) {
    event.custom({
      type: 'minecraft:smelting',
      ingredient: levels.map(level => ({ type: 'forge:partial_nbt', item: skin, nbt: { Purity: level } })),
      result: { item: skin, nbt: { Purity: purity } }, cookingtime: 200, experience: 0.35
    }).id('whiteout:waterskin_' + purity)
  }
  purify([-1, 0], 2)
  purify([1, 2], 3)

  // За минуту на костре вода полностью очищается. Температуру задаёт Cold Sweat.
  event.custom({
    type: 'minecraft:campfire_cooking', ingredient: { item: skin },
    result: { item: skin, nbt: { Purity: 3 } }, cookingtime: 1200, experience: 0
  }).id('cold_sweat:waterskin_campfire')
})
