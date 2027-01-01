// Участок отсчитывается от места добычи, без границ чанков и загрузки карты.
// Храним недавние уловы и добычу команды отдельно для рыбы и дичи.
const WinterMark = Java.loadClass('net.minecraft.nbt.CompoundTag')
global.winterGame = ['naturalist:deer', 'naturalist:boar', 'naturalist:duck']
const winterFish = Java.loadClass('net.minecraft.world.entity.animal.AbstractFish')

function grounds(entity, fishing, record, survey) {
  const level = entity.level
  const root = level.server.persistentData
  const key = fishing ? 'WhiteoutFishing' : 'WhiteoutHunting'
  const marks = root.getList(key, 10)
  const radius = fishing ? 96 : 160
  const recovery = fishing ? 48000 : 72000
  let pressure = 0
  const feeders = fishing ? null : root.getCompound('WhiteoutFeeders')
  for (let i = marks.size() - 1; i >= 0; i--) {
    let point = marks.getCompound(i)
    let age = level.time - point.getLong('Time')
    // Начисляем прошедшее время только один раз, даже при пересечении кормушек.
    let boosted = 0
    if (feeders && !feeders.isEmpty()) {
      let last = Math.max(point.getLong('Checked'), point.getLong('Time'))
      feeders.getAllKeys().forEach(id => {
        let f = feeders.getCompound(id)
        let x = point.getInt('X') - f.getInt('X')
        let z = point.getInt('Z') - f.getInt('Z')
        if (x*x + z*z > 160*160) return
        let end = f.getLong('End')
        boosted = Math.max(boosted, Math.min(end, level.time) - Math.max(end - 24000, last))
      })
      point.putLong('Checked', level.time)
      point.putLong('Bonus', point.getLong('Bonus') + 2 * boosted)
    }
    age += point.getLong('Bonus')
    if (age >= recovery) {
      marks.remove(i)
      continue
    }
    let dx = entity.x - point.getInt('X')
    let dz = entity.z - point.getInt('Z')
    if (dx * dx + dz * dz <= radius * radius) {
      pressure += 1 - age / recovery
      if (survey) survey.left = Math.max(survey.left, recovery - age)
    }
  }
  if (record) {
    let point = new WinterMark()
    point.putInt('X', entity.blockPosition().x)
    point.putInt('Z', entity.blockPosition().z)
    point.putLong('Time', level.time)
    marks.add(point)
    root.put(key, marks)
  }
  return pressure
}

global.surveyGrounds = (point, fishing, survey) => grounds(point, fishing, false, survey)

// Существующая дичь и её трофеи остаются. Ограничиваем только пополнение.
ForgeEvents.onEvent('net.minecraftforge.event.entity.living.MobSpawnEvent$FinalizeSpawn', event => {
  if (event.isSpawnCancelled() || String(event.spawnType) !== 'NATURAL') return
  const mob = event.entity
  const fishing = mob instanceof winterFish
  if (!fishing && !global.winterGame.includes(mob.type)) return
  if (String(mob.level.dimension) !== 'minecraft:overworld') return
  const pressure = grounds(mob, fishing, false)
  const scarce = !fishing && global.winterDay(mob.level.server) >= 15
  const chance = (scarce ? 0.65 : 1) * Math.pow(fishing ? 0.6 : scarce ? 0.28 : 0.45, pressure)
  if (Math.random() >= chance) event.setSpawnCancelled(true)
})

ForgeEvents.onEvent('net.minecraftforge.event.entity.living.LivingDeathEvent', event => {
  const mob = event.entity
  if (mob.level.isClientSide() || String(mob.level.dimension) !== 'minecraft:overworld') return
  const fish = mob instanceof winterFish
  if (!fish && !global.winterGame.includes(mob.type) && !mob.persistentData.getBoolean('WhiteoutRabbit')) return
  const killer = event.source.actual
  if (killer && killer.isPlayer() && !killer.isCreative() && !mob.isBaby()) {
    grounds(mob, fish, true)
    if (!fish) global.winterGoal(killer, 'game')
  }
})

// И у обычной удочки, и у Aquaculture учитывается поплавок. Мусор и сокровища остаются.
ForgeEvents.onEvent('net.minecraftforge.event.entity.player.ItemFishedEvent', event => {
  const player = event.entity
  if (player.isCreative() || String(player.level.dimension) !== 'minecraft:overworld') return
  const hook = event.getHookEntity()
  let fish = false
  event.drops.forEach(stack => {
    if (stack.hasTag('minecraft:fishes') || stack.hasTag('forge:raw_fishes')) fish = true
  })
  if (!fish) return
  const bite = player.server.persistentData.getCompound('WhiteoutWeather').getBoolean('Bite')
  const pressure = grounds(hook, true, false) - (bite ? 2 : 0)
  if (pressure > 3 && Math.random() > Math.pow(0.35, pressure - 3)) {
    event.setCanceled(true)
    player.setStatusMessage('Клёв стих. Попробуй дальше по берегу или вернись через пару дней.')
    return
  }
  grounds(hook, true, true)
  global.winterGoal(player, 'fish')
})
