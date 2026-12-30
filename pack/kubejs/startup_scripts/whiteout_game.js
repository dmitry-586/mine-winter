StartupEvents.registry('item', event => {
  event.create('deer_carcass').displayName('Туша оленя').maxStackSize(1)
  event.create('boar_carcass').displayName('Туша кабана').maxStackSize(1)
  event.create('duck_carcass').displayName('Тушка утки').maxStackSize(1)
})
