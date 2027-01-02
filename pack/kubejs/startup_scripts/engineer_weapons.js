// Материалы в атласе слева направо — сталь, дерево, латунь, краска.
function engineerWeaponModel(shotgun) {
  const elements = []
  function part(material, x, y, z, width, height, depth) {
    let faces = {}
    let u = material * 4
    for (let side of ['north', 'south', 'west', 'east', 'up', 'down']) {
      faces[side] = { texture: '#body', uv: [u, 0, u + 4, 16] }
    }
    elements.push({ from: [x,y,z], to: [x + width,y + height,z + depth], faces: faces })
  }
  if (shotgun) {
    part(1, -3, 5, 6.5, 5, 4, 3)
    part(0, -3.5, 5, 6.5, 0.5, 4, 3)
    part(1, 2, 6, 7, 3, 3, 2)
    part(0, 5, 7, 6, 4, 3, 4)
    part(2, 6, 6, 7.5, 0.5, 1, 1)
    part(1, 9, 7, 6.5, 6, 1.5, 3)
    for (let z of [6.25, 8.25]) part(0, 9, 8.5, z, 11, 1.5, 1.5)
    part(2, 14, 6.75, 6, 0.5, 3.5, 4)
    part(2, 19, 10, 7.5, 0.5, 0.5, 1)
  } else {
    part(1, 3, 3, 7, 2.5, 5, 2)
    part(0, 2.5, 2, 6.5, 4, 1, 3)
    part(3, 2, 8, 6, 8, 4, 4)
    part(0, 1, 8.5, 6.5, 1, 3, 3)
    part(2, 3, 7.75, 5.75, 1, 4.5, 4.5)
    part(0, 10, 9, 7, 5, 2, 2)
    part(2, 12, 8.75, 6.75, 1, 2.5, 2.5)
    part(0, 9, 4, 7, 2.5, 5, 2)
    part(3, 8.5, 3, 6.5, 3.5, 1, 3)
    part(2, 6, 7, 7.5, 1, 1, 1)
  }
  const size = shotgun ? 0.67 : 0.95
  const hand = { rotation: [0,90,0], translation: [0,1,-2], scale: [0.8,0.8,0.8] }
  const left = { rotation: [0,-90,0], translation: [0,1,-2], scale: [0.8,0.8,0.8] }
  return {
    textures: { body: 'kubejs:item/engineer_weapons', particle: '#body' }, elements: elements,
    display: {
      gui: { rotation: [12,-15,28], scale: [size,size,size] },
      firstperson_righthand: hand, thirdperson_righthand: hand,
      firstperson_lefthand: left, thirdperson_lefthand: left,
      ground: { scale: [0.5,0.5,0.5], translation: [0,2,0] }
    }
  }
}

StartupEvents.registry('item', event => {
  event.create('engineer_nails').displayName('Гвозди для гвоздемёта')
  event.create('engineer_shot').displayName('Дробовой патрон')
  event.create('engineer_nailgun').displayName('Самодельный гвоздемёт').maxStackSize(1)
    .tooltip('§7ПКМ · выстрел гвоздём из инвентаря').modelJson(engineerWeaponModel(false))
  event.create('engineer_shotgun').displayName('Самодельная двустволка').maxStackSize(1)
    .tooltip('§7Shift + ПКМ · зарядить до двух патронов')
    .tooltip('§7ПКМ · выстрел из одного ствола').modelJson(engineerWeaponModel(true))
})

// Удар второй дробины в период неуязвимости разворачивает ванильную
// стрелу к стрелку. Дробь и гвозди заканчивают полёт при первом контакте.
const engineerImpact = Java.loadClass('net.minecraftforge.event.entity.ProjectileImpactEvent$ImpactResult')
const engineerTarget = Java.loadClass('net.minecraft.world.phys.EntityHitResult')
ForgeEvents.onEvent('net.minecraftforge.event.entity.ProjectileImpactEvent', e => {
  const shot = e.getProjectile()
  if (shot.level.isClientSide() || shot.type !== 'minecraft:arrow' ||
      !shot.persistentData.getBoolean('WhiteoutRound')) return
  const hit = e.getRayTraceResult()
  if (!(hit instanceof engineerTarget) || hit.getEntity() === shot.getOwner() || shot.persistentData.getBoolean('WhiteoutSpent')) {
    e.setImpactResult(engineerImpact.STOP_AT_CURRENT_NO_DAMAGE)
    return
  }
  shot.persistentData.putBoolean('WhiteoutSpent', true)
  shot.level.server.scheduleInTicks(1, () => {
    if (!shot.isRemoved()) shot.discard()
  })
})
