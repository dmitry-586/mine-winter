const CampHooks = Java.loadClass('net.minecraftforge.common.ForgeHooks')
const CampConfig = Java.loadClass('com.github.wolfiewaffle.hardcore_torches.config.Config')

ServerEvents.recipes(event => {
  event.remove({ output: 'notreepunching:fire_starter' })
  event.remove({ output: 'minecraft:campfire' })
  event.remove({ id: 'hardcore_torches:campfire' })
  event.shapeless('hardcore_torches:unlit_campfire', [
    '#minecraft:logs', 'minecraft:stick', 'minecraft:stick', 'notreepunching:plant_fiber'
  ]).id('hardcore_torches:campfire')
  event.replaceInput({ id: 'hardcore_torches:fire_starter' }, 'minecraft:string', '#notreepunching:string')
  event.replaceInput({ id: 'firstaid:bandage' }, 'minecraft:string', '#notreepunching:string')

  event.shapeless('firstaid:plaster', [
    'minecraft:paper', 'notreepunching:plant_string', 'notreepunching:plant_string'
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

// Обычный ПКМ подкладывает ровно один предмет. Shift + ПКМ оставляет возможность строить.
BlockEvents.rightClicked('hardcore_torches:hardcore_campfire', event => {
  const { player, item, block } = event
  if (player.isShiftKeyDown() || player.isSpectator()) return
  const fire = block.entity
  if (!fire) return
  const fuel = fire.getFuel()
  const seconds = Math.floor(fuel / 20)
  if (item.isEmpty()) {
    player.setStatusMessage('Топливо на ' + Math.floor(seconds / 60) + ' мин ' + seconds % 60 + ' с')
    return
  }
  if (!item.hasTag('minecraft:logs') && !item.hasTag('minecraft:coals') && item.id !== 'minecraft:stick') return
  const amount = CampHooks.getBurnTime(item, null) * CampConfig.campfireFuelFactor.get()
  if (amount <= 0) return
  if (fuel + amount > CampConfig.campfireMaxFuel.get()) {
    player.setStatusMessage('Не хватает места для этой порции топлива.')
  } else {
    fire.setFuel(fuel + amount)
    fire.setChanged()
    if (!player.isCreative()) item.shrink(1)
    player.setStatusMessage('Запас топлива на ' + Math.floor((fuel + amount) / 20) + ' с')
  }
  event.cancel()
})

// У заснеженных вариантов Primal Winter нет разрешений обычной земли и гравия.
ServerEvents.tags('block', event => {
  const ground = ['primalwinter:snowy_dirt', 'primalwinter:snowy_coarse_dirt', 'primalwinter:snowy_gravel', 'primalwinter:snowy_sand']
  event.add('notreepunching:always_breakable', ground.concat(['minecraft:ice']))
  event.add('notreepunching:always_drops', ground)
})

// Старт в снежном лесу. Все рецепты помещаются в личную сетку.
ServerEvents.recipes(event => {
  // Decorative Blocks занимал все четыре клетки земли и забирал результат.
  event.remove({ id: 'decorative_blocks:rocky_dirt' })
  event.shapeless('decorative_blocks:rocky_dirt', [
    'minecraft:dirt', 'minecraft:dirt', 'minecraft:dirt', 'minecraft:gravel'
  ]).id('decorative_blocks:rocky_dirt')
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
