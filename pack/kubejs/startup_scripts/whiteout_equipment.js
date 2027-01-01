// Проверяем навык и при взводе, и при передаче уже заряженного оружия.
function winterAllowed(player, stack) {
  return player && player.isPlayer() && stack && stack.nbt &&
    stack.nbt.getString('GunId') === 'tacz:springfield1873' &&
    player.data.whiteoutRole === 'whiteout:forester' && player.data.whiteoutRank >= 2
}
ForgeEvents.onEvent('com.tacz.guns.api.event.common.GunShootEvent', event => {
  if (!winterAllowed(event.getShooter(), event.getGunItemStack())) event.setCanceled(true)
})
ForgeEvents.onEvent('com.tacz.guns.api.event.common.GunReloadEvent', event => {
  if (!winterAllowed(event.getEntity(), event.getGunItemStack())) event.setCanceled(true)
})
ForgeEvents.onEvent('com.tacz.guns.api.event.common.EntityHurtByGunEvent$Pre', event => {
  const target = event.getHurtEntity()
  const shooter = event.getAttacker()
  if (target.isPlayer() || target.type === 'minecraft:wolf' || !shooter || !shooter.isPlayer() ||
      shooter.data.whiteoutRole !== 'whiteout:forester' || !(shooter.data.whiteoutRank >= 2)) {
    event.setBaseAmount(0)
    event.setHeadshotMultiplier(0)
  }
})

// У старых профилей Oculus тоже слушает R. Гасим только совпавшее нажатие
// с оружием в руке. Переназначения и options.txt остаются у игрока.
function winterItemKeys() {
  const game = Java.loadClass('net.minecraft.client.Minecraft')
  const keys = {}
  ForgeEvents.onEvent('net.minecraftforge.client.event.ClientPlayerNetworkEvent$LoggingIn', () => {
    for (let k of game.getInstance().options.keyMappings) keys[k.name] = k
  })
  function prefer(action, other, event) {
    const key = keys[action], conflict = keys[other]
    if (key && conflict && key.matches(event.key, event.scanCode) && conflict.matches(event.key, event.scanCode)) {
      conflict.consumeClick()
    }
  }
  const bus = Java.loadClass('net.minecraftforge.common.MinecraftForge').EVENT_BUS
  const keyEvent = Java.loadClass('net.minecraftforge.client.event.InputEvent$Key')
  const priority = Java.loadClass('net.minecraftforge.eventbus.api.EventPriority')
  bus.addListener(priority.HIGHEST, false, keyEvent, event => {
    if (Number(event.action) !== 1) return
    const client = game.getInstance()
    const p = client.player
    if (!p || client.screen) return
    if (p.mainHandItem.id === 'tacz:modern_kinetic_gun') {
      prefer('key.tacz.reload.desc', 'iris.keybind.reload', event)
    }
    if (p.mainHandItem.id === 'capshield:captain_america_shield' || p.offHandItem.id === 'capshield:captain_america_shield') {
      prefer('key.whiteout.shield', 'key.sophisticatedbackpacks.toggle_upgrade_2', event)
    }
  })
}
if (Platform.isClientEnvironment()) winterItemKeys()
