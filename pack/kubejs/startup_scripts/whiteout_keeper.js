StartupEvents.registry('item', event => {
  event.create('stove_key').displayName('Печной ключ').maxStackSize(1)
    .parentModel('minecraft:item/handheld')
    .tooltip('§6Завхоз · ПКМ по печи меняет режим')
    .tooltip('Shift + ПКМ · улучшить печь')
    .tooltip('Уйти в обычный режим · Shift + ПКМ пустой рукой')
  event.create('hot_brick').displayName('Горячий кирпич').maxStackSize(1)
    .tooltip('§6До 4 минут · согревает тело до нормы')
    .tooltip('Передача другому игроку не продлевает нагрев')
})

// Старые миры содержат эту облицовку. При загрузке печи её заменяет рабочая плита.
StartupEvents.registry('block', event => {
  const prop = Java.loadClass('net.minecraft.world.level.block.state.properties.BlockStateProperties')
  const variants = {}
  ;['north', 'east', 'south', 'west'].forEach((face, i) => {
    variants['facing=' + face + ',powered=false'] = { model: 'kubejs:block/stove_hob', y: 90 * i }
    variants['facing=' + face + ',powered=true'] = { model: 'kubejs:block/stove_oven', y: 90 * i }
  })
  const hob = event.create('stove_hob').displayName('Плита русской печи').stoneSoundType()
    .property(prop.HORIZONTAL_FACING).property(prop.POWERED).hardness(3.5).resistance(6)
    .noItem().noDrops().tagBlock('minecraft:mineable/pickaxe').model('kubejs:block/stove_hob')
  hob.blockstateJson = { variants: variants }
})

// Room Climate различает шерсть и стекло по материалу в имени блока.
StartupEvents.registry('block', event => {
  event.create('wool_shutter').displayName('Утеплённые ставни').woodSoundType()
    .hardness(1.5).textureAll('minecraft:block/spruce_trapdoor').noItem().noDrops()
  event.create('glass_shutter').displayName('Окно со ставнями').glassSoundType()
    .hardness(0.5).textureAll('minecraft:block/glass').opaque(false).defaultCutout().noItem().noDrops()
})
