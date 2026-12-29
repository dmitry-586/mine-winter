const SnowWaterCaps = Java.loadClass('cn.mlus.thirst.foundation.common.capability.ModCapabilities')

StartupEvents.registry('item', event => {
  event.create('snow_bowl')
    .displayName('Миска со снегом')
    .texture('minecraft:item/bowl')
    .tooltip('Поставь на горящий костёр или в печь на 15 секунд.')

  event.create('boiled_water')
    .displayName('Кипячёная вода')
    .texture('thirst:item/wooden_water_bowl')
    .maxStackSize(1)
    .tooltip('Восстанавливает 5 единиц воды. Миску можно использовать снова.')
    .useAnimation('drink')
    .useDuration(() => 32)
    .use((level, player, hand) => true)
    .finishUsing((stack, level, player) => {
      if (!level.isClientSide()) {
        const water = player.getCapability(SnowWaterCaps.PLAYER_THIRST).orElse(null)
        if (!water || water.getThirst() >= 20) return stack
        water.drink(player, 5, 1)
      }
      return player.isCreative() ? stack : Item.of('minecraft:bowl')
    })
})

StartupEvents.registry('item', event => {
  event.create('broth_base').displayName('Основа для бульона')
    .texture('minecraft:item/bowl').tooltip('Готовь на костре 30 секунд.')
  event.create('berry_mix').displayName('Ягоды со снегом')
    .texture('minecraft:item/sweet_berries').tooltip('Нагрей на костре за 15 секунд.')
  event.create('berry_tea').displayName('Горячий ягодный настой')
    .texture('farmersdelight:item/bone_broth').maxStackSize(1)
    .useAnimation('drink').useDuration(() => 32).use(() => true)
    .finishUsing((stack, level, player) => {
      if (!level.isClientSide()) {
        const water = player.getCapability(SnowWaterCaps.PLAYER_THIRST).orElse(null)
        if (water) water.drink(player, 4, 1)
      }
      return player.isCreative() ? stack : Item.of('minecraft:bowl')
    })
})
