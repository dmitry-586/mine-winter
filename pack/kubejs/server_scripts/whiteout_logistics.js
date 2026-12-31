ServerEvents.tags('item', event => {
  // Карту можно вшить в книгу, даже если на поверхности нет пчёл и слизней.
  event.add('map_atlases:sticky_crafting_items', '#notreepunching:string')
})

ServerEvents.recipes(event => {
  // Родные рецепты улучшения переносят содержимое. Железо требует медной основы.
  event.remove({ mod: 'sophisticatedbackpacks', not: { id: /^sophisticatedbackpacks:(backpack|backpack_dye|copper_backpack|iron_backpack_from_copper)$/ } })

  // Оставляем компактную палатку и спальники. Три шерсти в ряд уже заняты простынёй.
  event.remove({ mod: 'simplytents', not: { id: 'simplytents:tent' } })
  event.remove({ mod: 'comforts', not: { id: /^comforts:sleeping_bag_to_/ } })
  event.shaped('comforts:sleeping_bag_white', ['S S', 'WWW'], {
    S: '#notreepunching:string', W: '#minecraft:wool'
  }).id('whiteout:sleeping_bag')

  // В безлюдном лесу не нужны овцы. Не открываем обратный крафт шерсти в паутину.
  event.shaped('comforts:sleeping_bag_white', ['SSS', 'FFF', 'SSS'], {
    S: 'notreepunching:plant_string', F: 'notreepunching:plant_fiber'
  }).id('whiteout:field_bag')

  event.shapeless('minecraft:paper', ['notreepunching:plant_fiber', 'notreepunching:plant_fiber',
    'notreepunching:plant_fiber', 'minecraft:snowball']).id('whiteout:fiber_paper')

  // Для полозьев нужны два железных самородка, для обвязки годится растительная нить.
  event.forEachRecipe({ id: /^snowyspirit:sled_/ }, recipe => {
    const sled = recipe.getOriginalRecipeResult().id
    const planks = 'minecraft:' + sled.split(':sled_')[1] + '_planks'
    event.shaped(sled, ['PPS', 'STS', 'I I'], {
      P: planks, S: 'minecraft:stick', T: '#notreepunching:string', I: 'minecraft:iron_nugget'
    }).id(recipe.getId())
  })
})
