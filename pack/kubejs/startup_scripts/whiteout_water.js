// Forge передаёт исходный предмет до замены бутылки на пустую.
const ThirstHelper = Java.loadClass('cn.mlus.thirst.api.ThirstHelper')
const WaterPurity = Java.loadClass('cn.mlus.thirst.content.purity.WaterPurity')
const ThirstCaps = Java.loadClass('cn.mlus.thirst.foundation.common.capability.ModCapabilities')

ForgeEvents.onEvent('net.minecraftforge.event.entity.living.LivingEntityUseItemEvent$Finish', event => {
  const player = event.entity
  const stack = event.item
  if (!player.isPlayer() || player.level.isClientSide()) return
  if (stack.id !== 'minecraft:potion' || !stack.nbt || stack.nbt.getString('Potion') !== 'minecraft:water') return
  // Если Thirst сам распознаёт напиток, второй раз воду не начисляем.
  if (ThirstHelper.itemRestoresThirst(stack)) return
  const thirst = player.getCapability(ThirstCaps.PLAYER_THIRST).orElse(null)
  if (thirst && WaterPurity.givePurityEffects(player, stack)) thirst.drink(player, 5, 6)
})
