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
  // Для обжига на костре по-прежнему нужна форма. В печь можно
  // класть комки глины напрямую, как в обычном Minecraft.
  event.smelting('minecraft:brick', 'minecraft:clay_ball').id('whiteout:brick')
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

// В roomKey() входит ещё и объём воздуха. Открытая бочка или
// поставленный стул не должны сбрасывать прогрев целой комнаты.
function roomBounds(room) {
  return String(room.min()) + '/' + String(room.max())
}

function roomHeat(pos, room, central, now, occupied) {
  const key = roomBounds(room)
  const stored = warmRooms.get(key)
  const sealed = room.enclosed() && room.openingCount() === 0
  const insulation = Math.max(0, Math.min(1, (room.averageInsulation() - 0.45) / 0.39))
  const size = Math.min(1, Math.sqrt(150 / room.volume()))
  const masonry = stoveRooms.get(key)
  const onFloor = sealed && stoveFloors.has(pos.getX() + ',' + pos.getY() + ',' + pos.getZ())
  const floor = masonry ? masonry.floor : stored ? stored.floor : 0
  const cooling = sealed ? 20 + 40 * insulation + 3 * floor : 6
  const power = Math.max(0, room.heatScore() + (masonry ? masonry.score : 0))
  const stove = Math.min(1, Math.min(1.6, power) * Math.min(1, size + floor * 0.04)) * 38
  if (masonry) central = Math.max(central, masonry.duct)
  const fire = masonry && masonry.fire ? Math.max(stove, 34 * Math.min(1, size + floor * 0.08)) : stove
  const target = sealed ? Math.max(fire, central, onFloor ? 32 : 0) * (0.72 + 0.28 * insulation) : 0
  const seconds = stored ? Math.max(0, Math.floor((now - stored.time) / 20)) : 1
  let heat = stored ? stored.heat : 0
  if (seconds > 0) {
    // Без загруженных чанков нельзя узнать, сколько горела печь.
    // Досчитываем не более одного интервала фоновой проверки.
    const steps = Math.min(5, seconds)
    heat *= Math.exp(-(seconds - steps) / cooling)
    for (let i = 0; i < steps; i++) {
      heat *= Math.exp(-1 / cooling)
      heat += Math.max(0, target - heat) * 0.1
    }
    if (heat > 0.1) warmRooms.set(key, {time: now, heat: heat, floor: floor, pos: pos, seen: occupied ? now : stored.seen})
    else warmRooms.delete(key)
  } else if (occupied && stored) stored.seen = now
  return { onFloor: onFloor, stored: heat, passive: sealed ? 7 * insulation * size : 0, sealed: sealed, large: size < 0.85, thin: insulation < 0.65 }
}

const winterRoof = Java.loadClass('net.minecraft.world.level.levelgen.Heightmap$Types').MOTION_BLOCKING_NO_LEAVES
function houseHeat(player, now) {
  const level = player.level
  const pos = player.blockPosition()
  const heated = player.hasEffect('cold_sweat:warmth')
  player.data.shelter = false
  // Под стеклом виден свет, но крыша не пропускает воздух.
  if (!heated && level.canSeeSky(pos) && level.getHeight(winterRoof, pos.x, pos.z) <= pos.y + 1) {
    heatLoss(player, 0)
    return 0
  }
  const room = WinterRooms.analyze(level, pos)
  const central = heated ? global.ductHeat(level, pos) : 0
  let loss = 0
  if (central > 0 && (!room.enclosed() || room.openingCount() > 0)) {
    loss = global.glassRoof(level.getBlock(pos)) ? 5 : Math.min(16, 5 + room.openingCount() * 2)
  }
  heatLoss(player, loss)
  if (!room.tracked() || room.overflowed()) return 0
  const result = roomHeat(pos, room, central, now, true)
  player.data.shelter = result
  keeperHeatXP(player, roomBounds(room), result)
  // Только центральное отопление уже учтено модом. Переносная грелка
  // не должна выключать запас тепла печи во всей комнате.
  return result.passive + (central > 0 ? 0 : result.stored)
}

// Раз в пять игровых секунд проверяем только недавно отапливавшиеся
// комнаты без жильцов. Загружать чанки ради отопления нельзя.
LevelEvents.tick('minecraft:overworld', event => {
  const level = event.level
  const now = level.time
  if (now % 100 !== 0) return
  warmRooms.forEach((entry, key) => {
    if (now - entry.seen <= 20) return
    if (now - entry.seen > 24000 || !level.isLoaded(entry.pos)) {
      warmRooms.delete(key)
      return
    }
    if (now - entry.time < 100) return
    const room = WinterRooms.analyze(level, entry.pos)
    if (!room.tracked() || room.overflowed() || roomBounds(room) !== key) {
      warmRooms.delete(key)
      return
    }
    roomHeat(entry.pos, room, global.ductHeat(level, entry.pos), now, false)
  })
})
ServerEvents.unloaded(() => {
  warmRooms.clear()
  appliances.clear()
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

// Сортировка и воронки меняют порядок стопок. Слот определяем заново перед расходом.
function stoveCoal(barrel, total) {
  let count = 0
  for (let i = 0; i < barrel.getContainerSize(); i++) {
    let stack = barrel.getItem(i)
    if (stack.isEmpty() || !stack.hasTag('minecraft:coals')) continue
    if (!total) return i
    count += stack.count
  }
  return total ? count : -1
}
const FeedPos = Java.loadClass('net.minecraft.core.BlockPos')
BlockEvents.rightClicked('hardcore_torches:stove', event => {
  const { player, block } = event
  if (String(event.hand) !== 'MAIN_HAND' || !player.isShiftKeyDown() || !event.item.isEmpty() ||
      player.isSpectator() || !player.mayBuild() || !block.entity) return
  if (String(player.level.dimension) !== 'minecraft:overworld') return
  const root = player.server.persistentData
  const feeds = root.getCompound('WhiteoutStoves')
  const key = block.x + ',' + block.y + ',' + block.z
  const active = !block.entity.persistentData.getBoolean('AutoCoal')
  if (active && block.down.id !== 'minecraft:barrel') return
  if (active) feeds.putBoolean(key, true)
  else feeds.remove(key)
  root.put('WhiteoutStoves', feeds)
  block.entity.persistentData.putBoolean('AutoCoal', active)
  block.entity.setChanged()
  player.setStatusMessage(active ? 'Автоподача · уголь в любой слот бочки' : 'Автоподача отключена')
  event.cancel()
})

LevelEvents.tick('minecraft:overworld', event => {
  const level = event.level
  if (level.time % 40 !== 0 || !event.server.persistentData.contains('WhiteoutStoves')) return
  const feeds = event.server.persistentData.getCompound('WhiteoutStoves')
  const stale = []
  feeds.getAllKeys().forEach(key => {
    const xyz = String(key).split(',')
    const pos = new FeedPos(Number(xyz[0]), Number(xyz[1]), Number(xyz[2]))
    if (!level.isLoaded(pos)) return
    const stove = level.getBlock(pos)
    if (stove.id !== 'hardcore_torches:stove' || !stove.entity.persistentData.getBoolean('AutoCoal')) {
      stale.push(key)
      return
    }
    if (String(stove.properties.get('lit')) !== 'true' || stove.down.id !== 'minecraft:barrel') return
    if (stove.entityData.getInt('Fuel') > 80) return
    const barrel = stove.down.entity
    const slot = stoveCoal(barrel, false)
    if (slot < 0) return
    const ticks = CampFuel.ticks(barrel.getItem(slot))
    if (ticks <= 0 || !stove.entity.canAcceptFuel(ticks)) return
    barrel.removeItem(slot, 1)
    barrel.setChanged()
    stove.entity.addFuel(ticks)
    stove.entity.setChanged()
  })
  stale.forEach(key => feeds.remove(key))
})
