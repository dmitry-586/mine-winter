// Проверяем только загруженные приборы из реестра Cold Sweat.
// После снятия трубы мод удаляет из него даже работающий водогрей.
const winterSources = Java.loadClass('com.momosoftworks.coldsweat.common.event.HearthSaveDataHandler')
const winterBoiler = Java.loadClass('com.momosoftworks.coldsweat.common.blockentity.BoilerBlockEntity')
const winterHearth = Java.loadClass('com.momosoftworks.coldsweat.common.blockentity.HearthBlockEntity')
const appliances = new Map()

ServerEvents.tick(event => {
  const level = event.server.overworld()
  if (level.time % 20 !== 0) return
  event.server.players.forEach(player => {
    if (String(player.level.dimension) !== 'minecraft:overworld' || player.isCreative() || player.isSpectator()) heatLoss(player, 0)
  })
  winterSources.HEARTH_POSITIONS.forEach(entry => {
    if (String(entry.getSecond()) === 'minecraft:overworld') {
      let pos = entry.getFirst()
      appliances.set(String(pos), pos)
    }
  })
  appliances.forEach((pos, key) => {
    const source = level.isLoaded(pos) ? level.getBlockEntity(pos) : null
    if (!(source instanceof winterHearth)) {
      appliances.delete(key)
      return
    }
    // В 2.4.5 при нагреве воды без отопления штатный расход пропускается.
    if (!(source instanceof winterBoiler) || source.getHotFuel() <= 0) return
    if (source.hasSmokestack() && source.isHeatingOn()) return
    if (level.time % 40 === 0) {
      source.checkForItems()
      if (source.isUsingHotFuel()) source.drainHotFuel(1, true)
    }
  })
})

ServerEvents.recipes(event => {
  // Незаполненный центр даёт также обычную печь.
  event.remove({ id: 'cold_sweat:boiler' })
  event.shaped('cold_sweat:boiler', ['CCC', 'CIC', 'DDD'], {
    C: '#forge:cobblestone/normal', I: 'minecraft:copper_ingot',
    D: '#cold_sweat:boiler_craftable_deepslate'
  }).id('whiteout:boiler')
  event.remove({ id: 'cold_sweat:hearth' })
  event.shaped('cold_sweat:hearth', ['ITI', 'BHB', 'ICI'], {
    I: 'minecraft:iron_ingot', T: 'cold_sweat:smokestack',
    B: 'minecraft:bricks', H: 'kubejs:field_heater', C: 'cold_sweat:boiler'
  }).id('whiteout:hearth')
})

// Room Climate определяет границы, сквозняки и материал оболочки.
// Тепло хранится у комнаты. Смена игрока не ускоряет прогрев.
const WinterRooms = Java.loadClass('com.sopro.roomclimate.logic.RoomAnalyzer')
const warmRooms = new Map()
const roomClimate = Java.loadClass('com.sopro.roomclimate.config.RoomClimateConfig')
const closedStoves = ['minecraft:furnace', 'minecraft:smoker', 'minecraft:blast_furnace', 'hardcore_torches:stove']

// У старых миров свой serverconfig. Меняем только стандартные значения WHITEOUT
// в памяти, не записывая в сохранение. Прямой жар отдельно считает Cold Sweat.
ServerEvents.loaded(() => {
  const sources = roomClimate.sourceRules().heatOverrides()
  function source(id, power, previous) {
    const key = new HeatId(id)
    if (!sources.containsKey(key) || Number(sources.get(key)) === previous) sources.put(key, power)
  }
  source('hardcore_torches:hardcore_campfire', 0.05, 0.25)
  source('minecraft:campfire', 0.02, 0.25)
  source('minecraft:fire', 0.02)
  source('minecraft:magma_block', 0.02)
  source('minecraft:lava', 0.06)
  source('minecraft:lava_cauldron', 0.1)
  closedStoves.forEach(id => source(id, id === 'hardcore_torches:stove' ? 1.0 : 0.82, 0.25))
})

// У горячей стенки печи ветер уносит меньше тепла. Учитываем только
// ближайшую печь, без сложения бонусов и поисков за стенами.
function stoveShelter(player, windLoss) {
  if (windLoss <= 0) return 0
  const feet = player.level.getBlock(player.blockPosition())
  for (let block of [feet.north, feet.south, feet.west, feet.east, feet.down]) {
    if (closedStoves.includes(block.id) && String(block.properties.get('lit')) === 'true') return windLoss * 0.5
  }
  return 0
}

global.ductHeat = (level, pos) => {
  // Тепло из труб доходит только до блоков на реальном пути воздуха.
  let central = 0
  appliances.forEach(origin => {
    if (Math.abs(origin.x - pos.x) > 120 || Math.abs(origin.z - pos.z) > 120 || !level.isLoaded(origin)) return
    const source = level.getBlockEntity(origin)
    if (source instanceof winterHearth && source.hasSmokestack() && source.isHeatingOn() && source.getHotFuel() > 0 &&
        source.getPathLookup().containsKey(pos)) {
      central = Math.max(central, 4.5 * source.getInsulationLevel())
    }
  })
  return central
}

function houseHeat(player, now) {
  const level = player.level
  const pos = player.blockPosition()
  const heated = player.hasEffect('cold_sweat:warmth')
  // Под открытым небом нет закрытой комнаты. При Warmth всё ещё нужен расчёт потерь из трубы.
  if (!heated && level.canSeeSky(pos)) {
    heatLoss(player, 0)
    return 0
  }
  const room = WinterRooms.analyze(level, pos)
  const central = heated ? global.ductHeat(level, pos) : 0
  const sealed = room.enclosed() && room.openingCount() === 0
  // Room Climate принимает свет через стекло за отверстия в крыше.
  let loss = 0
  if (heated && central > 0 && !sealed) {
    loss = global.glassRoof(level.getBlock(pos)) ? 5 : Math.min(16, 5 + room.openingCount() * 2)
  }
  heatLoss(player, loss)
  if (!room.tracked() || room.overflowed()) return 0
  const key = String(room.roomKey())
  const insulation = Math.max(0, Math.min(1, (room.averageInsulation() - 0.45) / 0.39))
  const size = Math.min(1, Math.sqrt(150 / room.volume()))
  const stored = warmRooms.get(key)
  const seconds = stored ? (now - stored.time) / 20 : 1
  // Пустая база остывает без фонового обхода чанков.
  let heat = stored ? stored.heat : 0
  const cooling = sealed ? 20 + 40 * insulation : 6
  if (seconds > 0) {
    heat *= Math.exp(-seconds / cooling)
    if (sealed) {
      const stove = Math.min(1, room.heatScore()) * 38 * size
      const target = Math.max(stove, central) * (0.55 + 0.45 * insulation)
      heat += Math.max(0, target - heat) * 0.1
    }
    if (heat > 0.1) warmRooms.set(key, { time: now, heat: heat })
    else warmRooms.delete(key)
  }
  // Пока действует Warmth, воздух греет сам Cold Sweat.
  // После отключения остаётся только запас тепла в закрытой комнате.
  return (sealed ? 7 * insulation * size : 0) + (heated ? 0 : heat)
}

ServerEvents.tick(event => {
  const now = event.server.overworld().time
  if (now % 1200 === 0) {
    warmRooms.forEach((entry, key) => {
      if (now - entry.time > 6000) warmRooms.delete(key)
    })
  }
})

// Warmth нормализует даже уличную температуру. Сквозняк учитываем
// после него, только для отопления, без штрафа для переносной грелки.
const HeatAttributes = Java.loadClass('net.minecraftforge.registries.ForgeRegistries')
const HeatLoss = Java.loadClass('net.minecraft.world.entity.ai.attributes.AttributeModifier')
const HeatAddition = Java.loadClass('net.minecraft.world.entity.ai.attributes.AttributeModifier$Operation').ADDITION
const heatLossId = Java.loadClass('java.util.UUID').fromString('dde62964-5be5-4dbf-844c-98fd492081bd')
const HeatId = Java.loadClass('net.minecraft.resources.ResourceLocation')
const worldHeat = HeatAttributes.ATTRIBUTES.getValue(new HeatId('cold_sweat:world_temperature'))

function heatLoss(player, degrees) {
  const temperature = player.getAttribute(worldHeat)
  if (!temperature) return
  const old = temperature.getModifier(heatLossId)
  const amount = -degrees / 25
  if (old && old.getAmount() === amount) return
  if (old) temperature.removeModifier(heatLossId)
  if (degrees > 0) temperature.addTransientModifier(new HeatLoss(heatLossId, 'whiteout.draft', amount, HeatAddition))
}
