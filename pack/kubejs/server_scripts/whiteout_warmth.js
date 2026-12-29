const FoodTemp = Java.loadClass('com.momosoftworks.coldsweat.api.util.Temperature')
const FoodCore = Java.loadClass('com.momosoftworks.coldsweat.api.util.Temperature$Trait').CORE

// Раз в секунду возвращаем до 1 единицы при остывании. Еда не заменяет костёр.
PlayerEvents.tick(event => {
  const player = event.player
  const left = player.data.whiteoutWarm
  if (!left) return
  player.data.whiteoutWarm = left - 1
  if (left % 20 !== 1 || player.isCreative() || player.isSpectator()) return
  const cold = -FoodTemp.get(player, FoodCore)
  if (cold > 0) FoodTemp.add(player, FoodCore, Math.min(1, cold))
})
