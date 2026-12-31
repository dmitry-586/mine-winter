const CampFuel = Java.loadClass('whiteout.CampFuel')
const CampConfig = Java.loadClass('com.github.wolfiewaffle.hardcore_torches.config.Config')

ServerEvents.recipes(event => {
  event.remove({ output: 'notreepunching:fire_starter' })
  event.remove({ output: 'minecraft:campfire' })
  event.remove({ id: 'hardcore_torches:campfire' })
  event.shapeless('hardcore_torches:unlit_campfire', [
    '#minecraft:logs', 'minecraft:stick', 'minecraft:stick', 'notreepunching:plant_fiber'
  ]).id('hardcore_torches:campfire')
  // Для обвязки годится любая нить. Шерсть по-прежнему требует обычной.
  const bindings = [
    'hardcore_torches:fire_starter', 'hardcore_torches:oil_can', 'cold_sweat:waterskin',
    'firstaid:bandage', 'firstaid:plaster', 'naturalist:whistle'
  ]
  bindings.forEach(id => event.replaceInput({ id: id }, 'minecraft:string', '#notreepunching:string'))

  event.shapeless('firstaid:plaster', [
    'minecraft:paper', '#notreepunching:string', '#notreepunching:string'
  ]).id('whiteout:field_plaster')

  // Одинарная миска для первого привала. На верстаке выгоднее делать сразу четыре.
  event.custom({
    type: 'notreepunching:tool_damaging_shapeless',
    recipe: {
      type: 'minecraft:crafting_shapeless',
      ingredients: [{ tag: 'minecraft:planks' }, { tag: 'notreepunching:knives' }],
      result: { item: 'minecraft:bowl' }
    }
  }).id('whiteout:carve_bowl')

  event.shapeless('kubejs:snow_bowl', ['minecraft:bowl', 'minecraft:snowball'])
  event.campfireCooking('kubejs:boiled_water', 'kubejs:snow_bowl').cookingTime(300)
  event.smelting('kubejs:boiled_water', 'kubejs:snow_bowl').cookingTime(300)
})

function campTime(ticks) {
  const seconds = Math.ceil(ticks / 20)
  return Math.floor(seconds / 60) + ' мин ' + seconds % 60 + ' с'
}

// ПКМ кладёт одну порцию. Shift + ПКМ оставляет возможность строить.
function refuelCamp(event) {
  const { player, item, block } = event
  if (player.isShiftKeyDown() || player.isSpectator() || !block.entity) return
  const stove = block.id === 'hardcore_torches:stove'
  const fuel = stove ? block.entityData.getInt('Fuel') : block.entity.getFuel()
  if (item.isEmpty()) {
    if (!stove) player.setStatusMessage('Топливо на ' + campTime(fuel))
    return
  }
  if (!item.hasTag('minecraft:logs') && !item.hasTag('minecraft:planks') &&
      !item.hasTag('minecraft:coals') && item.id !== 'minecraft:stick') return
  const amount = CampFuel.ticks(item)
  if (amount <= 0) return
  if (fuel + amount > CampConfig.campfireMaxFuel.get()) {
    player.setStatusMessage('Порция не помещается · осталось ' + campTime(fuel))
  } else {
    if (stove) block.entity.addFuel(amount)
    else block.entity.setFuel(fuel + amount)
    block.entity.setChanged()
    if (!player.isCreative()) item.shrink(1)
    player.setStatusMessage('Топливо на ' + campTime(fuel + amount))
  }
  event.cancel()
}
BlockEvents.rightClicked('hardcore_torches:hardcore_campfire', refuelCamp)
BlockEvents.rightClicked('hardcore_torches:stove', refuelCamp)

// У заснеженных вариантов Primal Winter нет разрешений обычной земли и гравия.
ServerEvents.tags('block', event => {
  const ground = ['primalwinter:snowy_dirt', 'primalwinter:snowy_coarse_dirt', 'primalwinter:snowy_gravel', 'primalwinter:snowy_sand']
  event.add('notreepunching:always_breakable', ground.concat(['minecraft:ice']))
  event.add('notreepunching:always_drops', ground)
})

// Старт в снежном лесу. Все рецепты помещаются в личную сетку.
ServerEvents.recipes(event => {
  event.shaped('4x minecraft:stick', ['P', 'P'], { P: '#minecraft:planks' }).id('whiteout:sticks')
  // В том числе rocky_dirt, занимавший все четыре клетки земли.
  global.winterDecor.forEach(pattern => event.remove({ output: pattern }))
  event.shapeless('2x notreepunching:flint_shard', Array(4).fill(Ingredient.of(['minecraft:dirt', 'minecraft:coarse_dirt']))).id('whiteout:sift_dirt')
  event.shapeless('2x notreepunching:flint_shard', ['minecraft:flint']).id('whiteout:split_flint')
  event.custom({
    type: 'notreepunching:tool_damaging_shapeless',
    recipe: {
      type: 'minecraft:crafting_shapeless',
      ingredients: [{ item: 'minecraft:stick' }, { tag: 'notreepunching:knives' }],
      result: { item: 'notreepunching:plant_fiber', count: 3 }
    }
  }).id('whiteout:strip_bark')
})
