// Старые миры могут содержать игроков в других измерениях. Возврат домой открыт.
ForgeEvents.onEvent('net.minecraftforge.event.level.BlockEvent$PortalSpawnEvent', event => {
  if (String(event.level.dimension) === 'minecraft:overworld') event.setCanceled(true)
})

ForgeEvents.onEvent('net.minecraftforge.event.entity.EntityTravelToDimensionEvent', event => {
  const target = String(event.dimension.location())
  if (target === 'minecraft:the_nether' || target === 'minecraft:the_end') event.setCanceled(true)
})

for (const kind of ['EnderPearl', 'ChorusFruit']) {
  ForgeEvents.onEvent('net.minecraftforge.event.entity.EntityTeleportEvent$' + kind, event => {
    if (!event.entity.isCreative() && !event.entity.isSpectator()) event.setCanceled(true)
  })
}

// Сохранённых существ не трогаем. Условия естественного появления задаёт In Control.
const winterThreats = ['minecraft:zombie', 'minecraft:stray', 'minecraft:skeleton', 'minecraft:spider']
const winterSlot = Java.loadClass('net.minecraft.world.entity.EquipmentSlot')
const winterCoats = [0x53616b, 0x585443, 0x743f33, 0x44554b]
const winterLiving = Java.loadClass('net.minecraft.world.entity.LivingEntity')
const winterEnemy = Java.loadClass('net.minecraft.world.entity.monster.Enemy')
const winterConstructs = ['minecraft:snow_golem', 'minecraft:iron_golem', 'minecraft:skeleton_horse',
  'minecraft:zombie_horse', 'minecraft:allay', 'minecraft:shulker']
ForgeEvents.onEvent('net.minecraftforge.event.entity.EntityJoinLevelEvent', event => {
  if (event.level.isClientSide() || event.loadedFromDisk()) return
  const mob = event.entity
  if (!(mob instanceof winterLiving) || !mob.type.startsWith('minecraft:')) return
  // Сначала даём Sophisticated Backpacks экипировать рюкзак. Не затираем его курткой.
  if (mob.type === 'minecraft:zombie' && mob.getItemBySlot(winterSlot.CHEST).isEmpty()) {
    const color = winterCoats[Math.floor(Math.random() * winterCoats.length)]
    mob.setItemSlot(winterSlot.CHEST, Item.of('minecraft:leather_chestplate', { display: { color: color } }))
    mob.setDropChance(winterSlot.CHEST, 0)
  }
  if (mob.type === 'minecraft:zombie' && mob.getItemBySlot(winterSlot.LEGS).isEmpty()) {
    mob.setItemSlot(winterSlot.LEGS, Item.of('minecraft:leather_leggings', { display: { color: 0x343b43 } }))
    mob.setDropChance(winterSlot.LEGS, 0)
  }
  if (winterThreats.includes(mob.type)) return
  if (mob instanceof winterEnemy || winterConstructs.includes(mob.type)) {
    event.setCanceled(true)
  }
})

ForgeEvents.onEvent('net.minecraftforge.event.entity.living.LivingUseTotemEvent', event => {
  if (event.entity.isPlayer()) event.setCanceled(true)
})

// Не даём нескольким естественным группам появиться в одной точке.
// Уже существующие противники могут сбежаться на один шум.
const winterMonster = Java.loadClass('net.minecraft.world.entity.monster.Monster')
ForgeEvents.onEvent('net.minecraftforge.event.entity.living.MobSpawnEvent$FinalizeSpawn', event => {
  if (event.isSpawnCancelled() || String(event.spawnType) !== 'NATURAL') return
  const mob = event.entity
  if (!winterThreats.includes(mob.type)) return
  // В первые сумерки у лагеря встречаются одиночки. Глубокие пещеры остаются опасны.
  const firstNight = mob.y >= 60 && global.winterDay(mob.level.server) === 1
  if (firstNight && mob.type === 'minecraft:stray') {
    event.setSpawnCancelled(true)
    return
  }
  const nearby = mob.level.getEntitiesOfClass(winterMonster, mob.boundingBox.inflate(10, 4, 10))
  if (nearby.size() >= (firstNight ? 1 : 3)) event.setSpawnCancelled(true)
})
