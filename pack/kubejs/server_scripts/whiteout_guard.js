const ShieldVec = Java.loadClass('net.minecraft.world.phys.Vec3')
const shieldType = 'capshield:captain_america_shield'
const ShieldThrow = Java.loadClass('com.capshield.network.ThrowShieldPacket')
const GuardChannel = Java.loadClass('com.capshield.network.ModNetwork').CHANNEL
const GuardPose = Java.loadClass('com.capshield.network.ShieldPosePacket')
const GuardTracking = Java.loadClass('net.minecraftforge.network.PacketDistributor').TRACKING_ENTITY
const ShieldHand = Java.loadClass('net.minecraft.world.InteractionHand')
const ShieldMob = Java.loadClass('net.minecraft.world.entity.monster.Monster')
const ShieldFx = Java.loadClass('net.minecraft.core.particles.ParticleTypes')
const ShieldAid = Java.loadClass('ichttt.mods.firstaid.common.util.CommonUtils')
ServerEvents.recipes(e => e.remove({ mod: 'capshield' }))

function guardReady(p, key) {
  const wait = p.persistentData.getLong(key) - p.level.time
  if (wait > 0) p.setStatusMessage('Ещё ' + Math.ceil(wait / 20) + ' с')
  return wait <= 0
}

global.guardStun = (mob, ticks) => {
  mob.potionEffects.add('minecraft:slowness', ticks, 8)
  mob.potionEffects.add('minecraft:weakness', ticks, 10)
  mob.level.sendParticles(ShieldFx.CRIT, mob.x, mob.getEyeY(), mob.z, 7, 0.2, 0.1, 0.2, 0)
}

function guardNearby(origin, radius, apply) {
  origin.level.getEntitiesOfClass(ShieldMob, origin.boundingBox.inflate(radius)).forEach(mob => {
    if (mob.isAlive() && mob.distanceToSqr(origin) <= radius * radius && mob.hasLineOfSight(origin)) apply(mob)
  })
}

function guardHand(p) {
  if (p.mainHandItem.id === shieldType) return ShieldHand.MAIN_HAND
  if (p.offHandItem.id === shieldType) return ShieldHand.OFF_HAND
  return null
}

// Use CapShield's existing tracking packet only at the two edges of a charge.
// The owner already animates locally from the key, without a network round trip.
function guardWindup(p, charge) {
  if (!charge && !p.data.guardCharge) return
  p.data.guardCharge = charge
  GuardChannel.send(GuardTracking.with(() => p), new GuardPose(p.id, !!charge))
}

PlayerEvents.loggedOut(e => guardWindup(e.player, false))

NetworkEvents.dataReceived('whiteout_guard', e => {
  const p = e.player
  const d = p.data
  const action = e.data.getString('action')
  const hand = guardHand(p)
  if (d.whiteoutRole !== 'whiteout:porter' || !(d.whiteoutRank >= 2) || !p.isAlive() || p.isSpectator() ||
      !hand || d.guardFlight || d.guardPassenger || ShieldAid.getDamageModel(p).isUnconscious()) return
  const now = p.level.time
  if (action === 'bash' || action === 'ram') {
    if (p.getUseItem().id !== shieldType) return
    if (action === 'bash') {
      if (d.guardBash > now) return
      d.guardBash = now + 14
      let mob = p.rayTrace(3).entity
      if (!(mob instanceof ShieldMob) || !p.hasLineOfSight(mob) || (p.getTeam() && p.getTeam() === mob.getTeam())) return
      mob.knockback(1.25, p.x - mob.x, p.z - mob.z)
      p.playSound('minecraft:item.shield.block', 0.8, 0.8)
      global.winterXP(p, 'bash', 4, 100)
    } else if (d.whiteoutRank >= 5 && p.onGround() && !p.isPassenger() && guardReady(p, 'GuardRam')) {
      d.guardRam = { start: p.position(), yaw: Math.atan2(-p.getLookAngle().x(), p.getLookAngle().z()), ticks: 0, hits: {} }
      p.persistentData.putLong('GuardRam', now + 240)
    }
    return
  }
  if (action === 'start') {
    if (!p.isUsingItem() && !d.guardCharge && guardReady(p, 'GuardThrow')) {
      guardWindup(p, { start: now, hand: hand, stack: p.getItemInHand(hand) })
    }
    return
  }
  const charge = d.guardCharge
  guardWindup(p, false)
  if (action !== 'release' || !charge || charge.hand !== hand || p.isUsingItem() ||
      charge.stack !== p.getItemInHand(hand) || now - charge.start < 6) return
  let mode = 'throw'
  if (now - charge.start >= 36) {
    if (p.isShiftKeyDown() && Number(d.whiteoutPick10) === 1 && p.getLookAngle().y() < -0.17) {
      if (guardReady(p, 'GuardCircle')) mode = 'circle'
    } else if (Number(d.whiteoutPick9) === 1 && guardReady(p, 'GuardWave')) mode = 'wave'
  }
  d.guardLaunch = mode
  try {
    if (!ShieldThrow.tryThrow(p, hand)) return
    if (mode === 'circle') p.persistentData.putLong('GuardCircle', now + 1800)
    if (mode === 'wave') p.persistentData.putLong('GuardWave', now + 480)
  } finally { d.guardLaunch = false }
})

function guardRam(p, ram) {
  const distance = ram.start.distanceTo(p.position())
  if (distance >= 4 || ram.ticks++ >= 8 || p.horizontalCollision || p.isPassenger() || p.getUseItem().id !== shieldType) {
    p.data.guardRam = false
    p.setDeltaMovement(new ShieldVec(0, p.motionY, 0))
  } else {
    let speed = Math.min(0.55, 4 - distance)
    p.setDeltaMovement(new ShieldVec(-Math.sin(ram.yaw) * speed, p.motionY, Math.cos(ram.yaw) * speed))
    guardNearby(p, 1.65, mob => {
      if (mob.type !== 'minecraft:zombie' || ram.hits[mob.id]) return
      ram.hits[mob.id] = true
      mob.knockback(1.45, p.x - mob.x, p.z - mob.z)
      global.winterXP(p, 'ram', 6, 240)
    })
  }
  p.hurtMarked = true
}

function guardFlight(p, f) {
  const s = f.shield
  if (s.isRemoved() || s.level !== p.level) {
    p.data.guardFlight = false
    p.persistentData.putLong('GuardThrow', p.level.time + 24)
    return
  }
  if (s.isReturning()) return
  if (f.orbit) {
    let elapsed = p.level.time - f.orbit
    if (elapsed >= 160 || !p.isAlive()) {
      s.recall()
      return
    }
    let a = elapsed * Math.acos(-1) / 16
    s.winterOrbit = 2
    s.setPosition(f.center.x() + Math.cos(a) * 4, f.center.y() + 0.8, f.center.z() + Math.sin(a) * 4)
    s.setDeltaMovement(new ShieldVec(-Math.sin(a) * 0.78, 0, Math.cos(a) * 0.78))
    if (elapsed % 4 === 0) guardNearby(s, 8.5, mob => {
      if (mob.type === 'minecraft:zombie' && mob.position().distanceToSqr(f.center) <= 17) {
        mob.knockback(1.3, f.center.x() - mob.x, f.center.z() - mob.z)
      }
    })
    return
  }
  if (!s.winterHit && !s.getBounceCount()) return
  if (s.winterHit) global.winterXP(p, 'throw', 6, 80)
  if (f.mode === 'circle' && s.getBounceCount() && !s.winterHit) {
    f.orbit = p.level.time
    f.center = s.position()
    s.winterOrbit = 2
    return
  }
  if (f.mode === 'wave') {
    guardNearby(s, 5, mob => {
      if (mob.type !== 'minecraft:zombie') return
      global.guardStun(mob, 60)
      mob.knockback(1, s.x - mob.x, s.z - mob.z)
    })
    p.level.sendParticles(ShieldFx.POOF, s.x, s.y, s.z, 32, 1.8, 0.15, 1.8, 0.1)
  } else if (f.mode === 'throw' && s.winterHit && Number(p.data.whiteoutPick4) === 1 && !f.ricochet) {
    let next = null
    guardNearby(s, 5, mob => {
      if (!s.hitsOn(mob) && (!p.getTeam() || p.getTeam() !== mob.getTeam()) && (!next || mob.distanceToSqr(s) < next.distanceToSqr(s))) next = mob
    })
    if (next) {
      f.ricochet = true
      s.winterHit = false
      s.setDeltaMovement(next.boundingBox.getCenter().subtract(s.center()).normalize().scale(1.2))
      return
    }
  }
  s.recall()
}

PlayerEvents.tick(e => {
  const p = e.player
  const d = p.data
  if (p.level.isClientSide()) return
  const eligible = d.whiteoutRole === 'whiteout:porter' && d.whiteoutRank >= 2
  const charge = d.guardCharge
  if (charge && (!eligible || !p.isAlive() || p.isSpectator() || charge.stack !== p.getItemInHand(charge.hand) || p.isUsingItem())) {
    guardWindup(p, false)
  }
  if (!eligible) return
  if (d.guardPassenger) guardCarry(p, d.guardPassenger)
  const sled = p.vehicle
  const driving = sled && sled.type === 'snowyspirit:sled' && sled.controllingPassenger === p
  if (driving && Number(d.whiteoutPick10) === 2 && p.offHandItem.id === 'firstaid:bandage' && !p.isUsingItem()) {
    sledAid(p, sled)
  } else if (d.guardAid) d.guardAid = false
  if (driving && p.age % 20 === 0 && (sled.hasChest() || sled.persistentData.contains('WhiteoutCargo') ||
      sled.passengers.size() > 1)) {
    if (!d.guardTrip || d.guardTrip.sled !== sled) d.guardTrip = { sled: sled, start: sled.position() }
    if (d.guardTrip.start.distanceToSqr(sled.position()) >= 1024) {
      global.winterXP(p, 'freight', 8, 400)
      d.guardTrip = false
    }
  } else if (!driving && d.guardTrip) d.guardTrip = false
  if (d.guardFlight) guardFlight(p, d.guardFlight)
  if (d.guardRam) guardRam(p, d.guardRam)
  if (d.guardCharge && p.age % 5 === 0) p.potionEffects.add('minecraft:slowness', 7, 1, true, false)
})

const SledCargo = Java.loadClass('whiteout.GuardCargo')
const SledModel = Java.loadClass('ichttt.mods.firstaid.common.damagesystem.PlayerDamageModel')
const SledFirstAid = Java.loadClass('ichttt.mods.firstaid.FirstAid')

function cargoRows(tag) {
  return (tag.getBoolean('Bag') ? 1 : 0) + (tag.getBoolean('Chest') ? 3 : 0)
}

global.guardCargo = (p, sled, item) => {
  const tag = sled.persistentData.getCompound('WhiteoutCargo')
  const rows = cargoRows(tag)
  if (item.isEmpty()) {
    if (!rows) return false
    SledCargo.open(p, sled, tag, rows)
    return true
  }
  const key = item.id === 'minecraft:leather' ? 'Bag' : 'Chest'
  if (tag.getBoolean(key) || SledCargo.busy(sled)) {
    p.setStatusMessage(tag.getBoolean(key) ? 'Уже установлено' : 'Сначала закройте сумки')
    return true
  }
  tag.putBoolean(key, true)
  sled.persistentData.put('WhiteoutCargo', tag)
  global.trailGear(sled, null)
  if (!p.isCreative()) item.shrink(1)
  p.setStatusMessage('Мест для груза · ' + cargoRows(tag) * 9 + '   Shift + ПКМ пустой рукой')
  return true
}

global.guardDrop = sled => {
  const tag = sled.persistentData.getCompound('WhiteoutCargo')
  const rows = cargoRows(tag)
  if (!rows) return
  sled.persistentData.remove('WhiteoutCargo')
  SledCargo.drop(sled, tag, rows)
  if (tag.getBoolean('Bag')) sled.block.popItem(Item.of('minecraft:leather'))
  if (tag.getBoolean('Chest')) sled.block.popItem(Item.of('minecraft:chest'))
}

// Переносим сам транспорт со штатным сундуком, без копирования
// содержимого, снятия блокировки или предмета в закрытых ячейках.
global.guardLift = (p, target) => {
  if (target.isPassenger() || p.isVehicle() || !target.isAlive() || !p.hasLineOfSight(target)) return false
  if (target.isPlayer()) {
    if (!ShieldAid.getDamageModel(target).canBeRescued()) return false
  } else if (target.controllingPassenger || target.hasPuller()) return false
  if (!target.startRiding(p, true)) return false
  p.data.guardPassenger = target
  p.setStatusMessage('Shift — опустить на землю')
  return true
}

function guardCarry(p, target) {
  const busy = target.isPlayer() ? !p.mainHandItem.isEmpty() : p.mainHandItem.id !== 'minecraft:stick'
  if (target.vehicle !== p || p.isShiftKeyDown() || busy || !p.offHandItem.isEmpty() ||
      !p.isAlive() || !target.isAlive() || (target.isPlayer() && !ShieldAid.getDamageModel(target).canBeRescued())) {
    if (target.vehicle === p) target.stopRiding()
    p.data.guardPassenger = false
    return
  }
  p.setSprinting(false)
  if (p.age % 5 === 0) p.potionEffects.add('minecraft:slowness', 7, 1, true, false)
}

function sledAid(p, sled) {
  const bandage = p.offHandItem
  const d = p.data
  let target = p
  for (let rider of sled.passengers) {
    if (rider !== p && rider.isPlayer()) target = rider
  }
  const model = ShieldAid.getDamageModel(target)
  const solo = target === p
  if (!target.isAlive() || (solo ? model.isCriticalConditionActive() : !model.canBeRescued())) {
    d.guardAid = false
    return
  }
  if (!d.guardAid || d.guardAid.target !== target || d.guardAid.sled !== sled || d.guardAid.item !== bandage) {
    let part = null
    if (solo) {
      for (let candidate of [model.HEAD, model.BODY, model.LEFT_ARM, model.RIGHT_ARM, model.LEFT_LEG, model.RIGHT_LEG, model.LEFT_FOOT, model.RIGHT_FOOT]) {
        if (candidate.activeHealer || ShieldAid.isPartVisuallyFull(candidate)) continue
        if (!part || ShieldAid.getVisibleMissingHealth(candidate) > ShieldAid.getVisibleMissingHealth(part)) part = candidate
      }
      if (!part) return
    }
    let ticks = solo ? Math.ceil(bandage.item.getApplyTime(bandage) / 50) : SledModel.getRescueDurationTicks()
    d.guardAid = { target: target, start: p.age, ticks: ticks, part: part, sled: sled, item: bandage }
    p.setStatusMessage('Перевязка в пути · ' + Math.ceil(ticks / 20) + ' с')
  }
  const aid = d.guardAid
  if (p.age - aid.start < aid.ticks) return
  d.guardAid = false
  if (solo) {
    if (aid.part.activeHealer || ShieldAid.isPartVisuallyFull(aid.part)) return
    aid.part.activeHealer = bandage.item.createNewHealer(bandage.copy())
    model.scheduleResync()
  } else if (!model.rescueFromCriticalState(target, null, SledFirstAid.rescueWakeUpEnabled)) return
  bandage.shrink(1)
  ShieldAid.syncDamageModel(target)
  p.setStatusMessage('Перевязка завершена')
}
