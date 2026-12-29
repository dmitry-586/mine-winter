StartupEvents.registry('item', event => {
  event.create('deer_carcass').displayName('Туша оленя').texture('butchersdelight:block/deadsheepicon').maxStackSize(1)
  event.create('boar_carcass').displayName('Туша кабана').texture('butchersdelight:block/deadpigicon').maxStackSize(1)
  event.create('duck_carcass').displayName('Тушка утки').texture('butchersdelight:block/dead_chickenicon').maxStackSize(1)
})
