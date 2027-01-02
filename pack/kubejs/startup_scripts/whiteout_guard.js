const guardItemId = 'capshield:captain_america_shield'
const guardProjectile = Java.loadClass('com.capshield.entity.ThrownShieldEntity')
const guardFailure = Java.loadClass('net.minecraft.world.InteractionResult').FAIL
StartupEvents.modifyCreativeTab('capshield:main', event => event.remove(/^capshield:(potuzhny_shield|shield_guide)$/))

function shieldUser(p) {
  return p && p.isPlayer() && p.data.whiteoutRole === 'whiteout:porter' && p.data.whiteoutRank >= 2 && p.isAlive() && !p.isSpectator()
}

ForgeEvents.onEvent('net.minecraftforge.event.entity.player.PlayerInteractEvent$RightClickItem', e => {
  if (e.itemStack.id !== guardItemId) return
  const p = e.entity
  if (shieldUser(p) && !p.data.guardFlight) return
  if (!p.level.isClientSide()) p.setStatusMessage(p.data.guardFlight ? 'Щит ещё в полёте' : 'Щитом владеет Силач со II уровня')
  e.setCancellationResult(guardFailure)
  e.setCanceled(true)
})

// Мод забирает предмет до спавна и сам возвращает его при отмене.
// Загруженный с диска щит должен закончить возврат и после перезапуска.
ForgeEvents.onEvent('net.minecraftforge.event.entity.EntityJoinLevelEvent', e => {
  const shield = e.entity
  if (!(shield instanceof guardProjectile) || e.level.isClientSide() || e.loadedFromDisk()) return
  const p = shield.getOwner()
  if (!shieldUser(p) || !p.data.guardLaunch) {
    e.setCanceled(true)
    return
  }
  shield.winterReturnHit = p.data.guardLaunch === 'throw' && Number(p.data.whiteoutPick6) === 1
  p.data.guardFlight = { shield: shield, mode: p.data.guardLaunch }
})

ForgeEvents.onEvent('net.minecraftforge.event.entity.living.ShieldBlockEvent', e => {
  const p = e.entity
  if (p.level.isClientSide() || !shieldUser(p) || p.getUseItem().id !== guardItemId || e.blockedDamage <= 0) return
  const attacker = e.damageSource.immediate
  if (attacker && attacker.type === 'minecraft:zombie') {
    if (Number(p.data.whiteoutPick3) === 1 && p.getTicksUsingItem() <= 10) global.guardStun(attacker, 40)
    global.porterBlock(p)
  }
  global.winterXP(p, 'block', 2, 80)
})

// Сила удара сбрасывается до LivingHurtEvent. Запоминаем только
// полностью заряженный замах, оглушаем при реальном попадании.
ForgeEvents.onEvent('net.minecraftforge.event.entity.player.AttackEntityEvent', e => {
  const p = e.entity
  if (p.level.isClientSide() || !shieldUser(p)) return
  if (p.data.guardPassenger) {
    e.setCanceled(true)
    return
  }
  if (p.data.whiteoutRank >= 7 && e.target.type === 'minecraft:zombie' && p.getAttackStrengthScale(0.5) >= 1 &&
      (p.mainHandItem.hasTag('minecraft:axes') || p.mainHandItem.id === 'notreepunching:flint_axe')) {
    p.data.guardAxe = e.target
    p.data.guardSwing = p.age
  }
})

ForgeEvents.onEvent('net.minecraftforge.event.entity.living.LivingHurtEvent', e => {
  const source = e.source.immediate
  if (source instanceof guardProjectile) {
    if (source.isReturning()) e.amount *= 0.5
    else source.winterHit = true
    return
  }
  if (!source || !source.isPlayer() || source.data.guardAxe !== e.entity || source.data.guardSwing !== source.age) return
  source.data.guardAxe = false
  if (source.persistentData.getLong('GuardAxe') > source.level.time) return
  source.persistentData.putLong('GuardAxe', source.level.time + 160)
  global.guardStun(e.entity, 40)
})

ForgeEvents.onEvent('net.minecraftforge.event.entity.living.LivingAttackEvent', e => {
  const victim = e.entity
  if (!victim.isPlayer() || victim.level.isClientSide()) return
  const arrow = e.source.immediate
  if (!arrow || (arrow.type !== 'minecraft:arrow' && arrow.type !== 'minecraft:spectral_arrow')) return
  victim.level.players.forEach(p => {
    if (e.isCanceled() || !shieldUser(p) || Number(p.data.whiteoutPick8) !== 1 || p.distanceToSqr(victim) > 4 ||
        p.getUseItem().id !== guardItemId || !p.isBlocking() || p.getLookAngle().dot(arrow.getDeltaMovement()) >= 0) return
    if (p !== victim && (p.getLookAngle().dot(victim.position().subtract(p.position())) >= 0 || !p.hasLineOfSight(victim))) return
    e.setCanceled(true)
    arrow.discard()
    p.playSound('minecraft:item.shield.block', 0.8, 1)
    if (p !== victim) global.winterMilestone(p, 'porter', 'bulwark')
    global.winterXP(p, 'cover', 6, 80)
  })
})

if (Platform.isClientEnvironment()) registerGuardHud()

function registerGuardHud() {
  const gameGuard = Java.loadClass('net.minecraft.client.Minecraft')
  ForgeEvents.onEvent('net.minecraftforge.client.event.RenderGuiEvent$Post', e => {
    let client = gameGuard.getInstance()
    let p = client.player
    if (!p || client.screen || client.options.hideGui || !(p.data.guardStart > 0)) return
    let x = Math.floor(client.window.guiScaledWidth / 2)
    let y = Math.floor(client.window.guiScaledHeight / 2) + 18
    let ticks = p.age - p.data.guardStart
    let circle = p.isShiftKeyDown() && Number(p.data.whiteoutPick10) === 1
    let heavy = circle || Number(p.data.whiteoutPick9) === 1
    let g = e.guiGraphics
    let width = heavy ? 60 : 32
    let left = x - width / 2
    g.fill(left - 1, y - 1, left + width + 1, y + 4, 0xff17222b | 0)
    g.fill(left, y, left + Math.floor(width * Math.min(1, ticks / (heavy ? 36 : 6))), y + 3, (ticks >= 6 ? 0xffe6ba82 : 0xff91a8ac) | 0)
    if (heavy) g.fill(left + 10, y - 1, left + 11, y + 4, -1)
    if (heavy && ticks >= 36) {
      let title = circle ? 'Стальной круг' : 'Ударная волна'
      g.drawWordWrap(client.font, Text.of(title), x - Math.floor(client.font.width(title) / 2), y + 7, 110, 0xe6ba82)
    }
  })
}

const guardSuccess = Java.loadClass('net.minecraft.world.InteractionResult').SUCCESS
ForgeEvents.onEvent('net.minecraftforge.event.entity.player.PlayerInteractEvent$EntityInteract', e => {
  const p = e.entity
  const target = e.target
  if (String(e.hand) !== 'MAIN_HAND' || p.isSpectator() || !p.isAlive() || p.isPassenger()) return
  const sled = target.type === 'snowyspirit:sled'
  if (!sled && !target.isPlayer()) return
  if (p.isShiftKeyDown() && sled) {
    let id = e.itemStack.id
    if (!e.itemStack.isEmpty() && !(shieldUser(p) && ((id === 'minecraft:leather' && Number(p.data.whiteoutPick8) === 2) ||
        (id === 'minecraft:chest' && Number(p.data.whiteoutPick9) === 2)))) return
    if (!p.level.isClientSide() && !global.guardCargo(p, target, e.itemStack)) return
  } else {
    if (!shieldUser(p) || Number(p.data.whiteoutPick4) !== 2 || !p.offHandItem.isEmpty()) return
    if (sled) {
      if (e.itemStack.id !== 'minecraft:stick') return
      if (!target.hasChest() && !(p.level.isClientSide() ? gearRenderer.equipped(target.getId()) : target.persistentData.contains('WhiteoutCargo'))) return
    } else if (!e.itemStack.isEmpty()) return
    if (!p.level.isClientSide() && !global.guardLift(p, target)) return
  }
  e.setCancellationResult(guardSuccess)
  e.setCanceled(true)
})

ForgeEvents.onEvent('net.minecraftforge.event.entity.EntityLeaveLevelEvent', e => {
  if (e.level.isClientSide() || e.entity.type !== 'snowyspirit:sled') return
  const reason = e.entity.getRemovalReason()
  if (reason && reason.shouldDestroy()) global.guardDrop(e.entity)
})

// Внешний вид груза нужен пассажирам и тем, кто подошёл позже.
// Передаём только тип снаряжения, содержимое остаётся на сервере.
global.trailGear = (entity, viewer) => {
  const data = entity.persistentData
  const tag = data.getCompound('WhiteoutCargo')
  const flags = (data.contains('WhiteoutBag') || tag.getBoolean('Bag') ? 1 : 0) + (tag.getBoolean('Chest') ? 2 : 0)
  if (!flags) return
  const packet = { id: entity.getId(), flags: flags }
  if (viewer) viewer.sendData('whiteout_gear', packet)
  else entity.level.players.forEach(p => p.sendData('whiteout_gear', packet))
}

ForgeEvents.onEvent('net.minecraftforge.event.entity.player.PlayerEvent$StartTracking', e => {
  if (e.target.type === 'snowyspirit:sled' || e.target.type === 'minecraft:wolf') global.trailGear(e.target, e.entity)
})

const gearRenderer = Platform.isClientEnvironment() ? Java.loadClass('whiteout.TrailGear') : null
if (gearRenderer) {
  ForgeEvents.onEvent('net.minecraftforge.client.event.RenderLevelStageEvent', e => gearRenderer.render(e))
  ForgeEvents.onEvent('net.minecraftforge.event.entity.EntityLeaveLevelEvent', e => {
    if (e.level.isClientSide() && (e.entity.type === 'snowyspirit:sled' || e.entity.type === 'minecraft:wolf')) {
      gearRenderer.update(e.entity.getId(), 0)
    }
  })
}
