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

  event.shapeless('kubejs:snow_bowl', ['minecraft:bowl', 'minecraft:snowball'])
  event.campfireCooking('kubejs:boiled_water', 'kubejs:snow_bowl').cookingTime(300)
  event.smelting('kubejs:boiled_water', 'kubejs:snow_bowl').cookingTime(300)
})

ItemEvents.crafted('hardcore_torches:unlit_campfire', event => {
  event.player.tell('Поставь костёр. Нажми ПКМ с бревном, затем зажми ПКМ с инструментом для розжига. Чтобы получить воду, нагрей миску со снегом.')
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
