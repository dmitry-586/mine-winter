const MealTemperature = Java.loadClass('com.momosoftworks.coldsweat.api.util.Temperature')
const MealCore = Java.loadClass('com.momosoftworks.coldsweat.api.util.Temperature$Trait').CORE

// Сроки в секундах игрового времени. Повторная еда лишь обновляет срок.
global.mealHeat = {
  'kubejs:berry_tea': 45, 'farmersdelight:hot_cocoa': 45,
  'farmersdelight:bone_broth': 45, 'minecraft:mushroom_stew': 60,
  'minecraft:beetroot_soup': 60, 'minecraft:rabbit_stew': 90,
  'farmersdelight:chicken_soup': 60, 'farmersdelight:vegetable_soup': 60,
  'farmersdelight:noodle_soup': 60, 'farmersdelight:pumpkin_soup': 60,
  'farmersdelight:beef_stew': 90, 'farmersdelight:fish_stew': 90,
  'farmersdelight:baked_cod_stew': 90
}
global.rawGame = [
  'minecraft:beef', 'minecraft:porkchop', 'minecraft:mutton', 'minecraft:rabbit',
  'naturalist:venison', 'naturalist:duck', 'naturalist:drumstick',
  'farmersdelight:minced_beef', 'farmersdelight:mutton_chops', 'farmersdelight:bacon'
]

ForgeEvents.onEvent('net.minecraftforge.event.entity.living.LivingEntityUseItemEvent$Finish', event => {
  const player = event.entity
  if (!player.isPlayer() || player.level.isClientSide() || player.isCreative() || player.isSpectator()) return
  const id = event.item.id
  const seconds = global.mealHeat[id]
  if (seconds) {
    if (id !== 'kubejs:berry_tea' && id !== 'farmersdelight:hot_cocoa') global.winterGoal(player, 'soup')
    // Только первая порция даёт немедленное тепло. У согревшегося игрока нет перегрева.
    const left = player.data.whiteoutWarm || 0
    if (!left) {
      const amount = id === 'kubejs:berry_tea' || id === 'farmersdelight:hot_cocoa' ? 12 : 6
      const cold = -MealTemperature.get(player, MealCore)
      if (cold > 0) MealTemperature.add(player, MealCore, Math.min(cold, amount))
    }
    const ticks = Math.max(left, seconds * 20)
    player.data.whiteoutWarm = ticks
    player.setStatusMessage('Тепло от еды на ' + Math.ceil(ticks / 20) + ' с')
  }
  // У сырой курицы уже есть собственный шанс вызвать голод.
  if (global.rawGame.includes(id) && player.level.getDifficulty().getId() !== 0 && Math.random() < 0.25) {
    player.potionEffects.add('minecraft:hunger', 600, 0)
  }
})
