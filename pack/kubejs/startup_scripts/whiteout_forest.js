StartupEvents.registry('item', event => {
  event.create('forest_lure').displayName('Лесная приманка').maxStackSize(8)
    .tooltip('§6Лесник · IV · Лесная приманка')
    .tooltip('На снегу действует 3 минуты. Отойди на 8 блоков.')
    .tooltip('ПКМ пустой рукой по месту установки · снять')
})

const forestResult = Java.loadClass('net.minecraft.world.InteractionResult')
ForgeEvents.onEvent('net.minecraftforge.event.entity.player.PlayerInteractEvent$EntityInteract', event => {
  const wolf = event.target
  if (wolf.type !== 'minecraft:wolf' || wolf.level.isClientSide() || event.entity.isSpectator()) return
  if (!wolf.persistentData.getBoolean('WhiteoutAlpha')) {
    // Обычным приручённым волкам тоже подходят куски мяса из модов.
    if (!wolf.isOwnedBy(event.entity) || wolf.getHealth() >= wolf.getMaxHealth() ||
        !event.itemStack.hasTag('whiteout:dog_meat')) return
  }
  if (global.forestWolf(event.entity, wolf, event.itemStack, String(event.hand) === 'OFF_HAND')) {
    event.setCancellationResult(forestResult.SUCCESS)
    event.setCanceled(true)
  }
})

// На клиенте доступно синхронизированное имя. Никаких изменений размеров хитбокса.
function winterWolfScale() {
  const winterWolfContents = Java.loadClass('net.minecraft.network.chat.contents.TranslatableContents')
  ForgeEvents.onEvent('net.minecraftforge.client.event.RenderLivingEvent$Pre', event => {
    let wolf = event.entity
    if (wolf.type !== 'minecraft:wolf' || !wolf.hasCustomName()) return
    const name = wolf.getCustomName()
    const content = name.getContents()
    if ((content instanceof winterWolfContents && content.getKey() === 'whiteout.wolf') ||
        name.getString().startsWith('◆ ')) event.poseStack.scale(1.3, 1.3, 1.3)
  })
}
if (Platform.isClientEnvironment()) winterWolfScale()
