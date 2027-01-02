StartupEvents.registry('item', event => {
  event.create('deer_carcass').displayName('Туша оленя').maxStackSize(1).parentModel('kubejs:block/deer_carcass')
  event.create('boar_carcass').displayName('Туша кабана').maxStackSize(1).parentModel('kubejs:block/boar_carcass')
  event.create('duck_carcass').displayName('Тушка утки').maxStackSize(1)
})

StartupEvents.registry('block', event => {
  const prop = Java.loadClass('net.minecraft.world.level.block.state.properties.BlockStateProperties')
  ;['deer', 'boar'].forEach(animal => {
    const model = 'kubejs:block/' + animal + '_hanging'
    const body = event.create(animal + '_hanging').displayName(animal === 'deer' ? 'Туша оленя' : 'Туша кабана')
      .property(prop.HORIZONTAL_FACING).hardness(0.5).opaque(false).noItem().box(3, 0, 3, 13, 16, 13).model(model)
    const variants = {}
    ;['north', 'east', 'south', 'west'].forEach((face, i) => {
      variants['facing=' + face] = { model: model, y: 90 * i }
    })
    body.blockstateJson = { variants: variants }
  })
})
