// У Aquaculture выход филе рассчитывается динамически при крафте.
StartupEvents.postInit(() => {
  const fish = Java.loadClass('com.teammetallurgy.aquaculture.api.AquacultureAPI').FISH_DATA
  fish.getFish().forEach(item => {
    if (fish.getFilletAmount(item, 0) > 2) fish.addFilletAmount(item, 2)
  })
})

ItemEvents.modification(event => {
  function nutrition(id, hunger, saturation) {
    event.modify(id, item => {
      item.setFoodProperties(food => food.hunger(hunger).saturation(saturation))
    })
  }
  nutrition('farmersdelight:fried_egg', 2, 0.25)
  nutrition('naturalist:cooked_egg', 2, 0.25)
  nutrition('farmersdelight:bone_broth', 4, 0.5)
})

const winterCrops = [
  'minecraft:wheat', 'minecraft:carrots', 'minecraft:potatoes', 'minecraft:beetroots',
  'minecraft:pumpkin_stem', 'minecraft:melon_stem', 'farmersdelight:cabbages',
  'farmersdelight:onions', 'farmersdelight:budding_tomatoes', 'farmersdelight:tomatoes',
  'farmersdelight:rice', 'farmersdelight:rice_panicles'
]
const cropHeaters = ['hardcore_torches:hardcore_campfire', 'minecraft:furnace', 'minecraft:smoker', 'minecraft:blast_furnace']
// В Rhino const внутри цикла сохраняет первый блок на всех итерациях.
function glassRoof(base) {
  for (let h = 2; h <= 6; h++) {
    let roof = base.offset(0, h, 0)
    if (roof.id === 'minecraft:glass' || roof.hasTag('forge:glass')) return true
  }
  return false
}

function frozenCrop(event) {
  const level = event.level
  if (level.isClientSide() || String(level.dimension) !== 'minecraft:overworld') return false
  const crop = level.getBlock(event.pos)
  if (!winterCrops.includes(crop.id)) return false
  // Для верхней части риса ищем тепло у основания растения.
  const base = crop.id === 'farmersdelight:rice_panicles' ? crop.down : crop
  if (!glassRoof(base)) return true
  for (let x = -3; x <= 3; x++) {
    for (let z = -3; z <= 3; z++) {
      let heater = base.offset(x, 0, z)
      if (cropHeaters.includes(heater.id) && String(heater.properties.get('lit')) === 'true') return false
    }
  }
  return true
}

const growthDenied = Java.loadClass('net.minecraftforge.eventbus.api.Event$Result').DENY
ForgeEvents.onEvent('net.minecraftforge.event.level.BlockEvent$CropGrowEvent$Pre', event => {
  if (frozenCrop(event)) event.setResult(growthDenied)
})
ForgeEvents.onEvent('net.minecraftforge.event.entity.player.BonemealEvent', event => {
  if (!frozenCrop(event)) return
  event.setCanceled(true)
  if (event.entity) event.entity.setStatusMessage('Для роста нужны стеклянная крыша и огонь рядом с грядкой.')
})
