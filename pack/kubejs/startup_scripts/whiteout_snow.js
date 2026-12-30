const SnowWaterCaps = Java.loadClass('cn.mlus.thirst.foundation.common.capability.ModCapabilities')

StartupEvents.registry('item', event => {
  event.create('snow_bowl')
    .displayName('Миска со снегом')
    .tooltip('Костёр или печь · 15 с до кипения.')

  event.create('boiled_water')
    .displayName('Кипячёная вода')
    .maxStackSize(1)
    .tooltip('Вода +5 · пустая миска останется.')
    .useAnimation('drink')
    .useDuration(() => 32)
    .use((level, player, hand) => true)
    .finishUsing((stack, level, player) => {
      if (!level.isClientSide()) {
        const water = player.getCapability(SnowWaterCaps.PLAYER_THIRST).orElse(null)
        if (!water || water.getThirst() >= 20) return stack
        water.drink(player, 5, 1)
        global.winterGoal(player, 'drink')
      }
      return player.isCreative() ? stack : Item.of('minecraft:bowl')
    })
})

StartupEvents.registry('item', event => {
  event.create('broth_base').displayName('Основа для бульона')
    .tooltip('Готовь на костре 30 секунд.')
  event.create('berry_mix').displayName('Ягоды со снегом')
    .tooltip('Нагрей на костре за 15 секунд.')
  event.create('berry_tea').displayName('Горячий ягодный настой')
    .maxStackSize(1)
    .useAnimation('drink').useDuration(() => 32).use(() => true)
    .finishUsing((stack, level, player) => {
      if (!level.isClientSide()) {
        const water = player.getCapability(SnowWaterCaps.PLAYER_THIRST).orElse(null)
        if (water) {
          water.drink(player, 4, 1)
          global.winterGoal(player, 'tea')
        }
      }
      return player.isCreative() ? stack : Item.of('minecraft:bowl')
    })
})
