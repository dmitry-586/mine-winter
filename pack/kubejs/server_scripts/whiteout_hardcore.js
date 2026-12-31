// В First Aid New 1.3.8 даже ALWAYS пропускает нокаут, если за один удар
// обнулились и голова, и корпус. Оставляем одну критическую травму и
// запускаем штатный отсчёт First Aid с обычной перевязкой и потерей сознания.
const winterAid = Java.loadClass('ichttt.mods.firstaid.common.util.CommonUtils')
const winterDamage = Java.loadClass('net.minecraft.world.damagesource.DamageTypes')
EntityEvents.death('minecraft:player', event => {
  const player = event.entity
  if (player.isSpectator() || player.isCreative()) return
  if (event.source.is(winterDamage.GENERIC_KILL) || event.source.is(winterDamage.FELL_OUT_OF_WORLD)) return
  const model = winterAid.getDamageModel(player)
  if (!model || model.isCriticalConditionActive() || model.HEAD.currentHealth > 0 || model.BODY.currentHealth > 0) return
  model.BODY.currentHealth = 1
  winterAid.runWithoutSetHealthInterception(() => player.setHealth(1))
  model.handlePostDamage(player, event.source)
  if (model.canBeRescued()) {
    event.cancel()
    winterAid.syncDamageModel(player)
  }
})

// Предметы из старых сохранений остаются у владельцев.
ItemEvents.rightClicked(event => {
  if (event.item.id !== 'minecraft:ender_pearl' && event.item.id !== 'minecraft:chorus_fruit') return
  if (!event.player.isCreative() && !event.player.isSpectator()) event.cancel()
})

PlayerEvents.tick(event => {
  const player = event.player
  if (player.isFallFlying() && !player.isCreative() && !player.isSpectator()) player.stopFallFlying()
})

ServerEvents.recipes(event => {
  // Спасение требует товарища. В 1.3.8 дефибриллятор даёт самореанимацию.
  event.remove({ output: 'firstaid:defibrillator' })

  // Доступ к компаратору и наблюдателю без Незера. Из двух единиц
  // кварца можно собрать два диорита, поэтому обратный выход строго 1:1.
  event.blasting('minecraft:quartz', 'minecraft:diorite').xp(0).id('whiteout:quartz')

  // Варка зелий остаётся доступной из местных материалов. В самой стойке
  // действуют обычные рецепты, в том числе для найденных ингредиентов.
  event.shaped('minecraft:brewing_stand', [' R ', 'CCC'], {
    R: 'minecraft:lightning_rod', C: '#forge:cobblestone/normal'
  }).id('whiteout:brewing_stand')
  event.shapeless('minecraft:blaze_powder', [
    'minecraft:charcoal', 'minecraft:redstone', 'minecraft:bone_meal'
  ]).id('whiteout:brewing_fuel')
  event.shapeless('minecraft:nether_wart', [
    'minecraft:red_mushroom', 'minecraft:brown_mushroom', 'minecraft:sweet_berries'
  ]).id('whiteout:brewing_starter')
})
