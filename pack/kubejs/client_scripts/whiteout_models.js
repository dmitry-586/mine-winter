// В этих версиях модов имена моделей и записей реестра расходятся.
ClientEvents.highPriorityAssets(event => {
  // У факелов в слоте видны фитиль, дым или пламя. В мире остаются модели мода.
  const torches = ['unlit_torch', 'smoldering_torch', 'lit_torch', 'burnt_torch', 'unlit_soul_torch', 'lit_soul_torch']
  torches.forEach(id => {
    event.add('hardcore_torches:models/item/' + id, {
      parent: 'minecraft:item/generated', textures: { layer0: 'kubejs:item/' + id }
    })
  })

  event.add('decorative_blocks:models/item/blockstate_copy_item', { parent: 'decorative_blocks:item/blockstate_copy_tool' })
  event.add('simplytents:models/block/rooftent', { parent: 'simplytents:block/roof_tent' })

  // У жидкости Cold Sweat свой рендер. Для всех уровней нужна текстура частиц.
  event.add('cold_sweat:blockstates/slush', { variants: { '': { model: 'cold_sweat:block/slush' } } })
  event.add('cold_sweat:models/block/slush', { parent: 'minecraft:block/block', textures: { particle: 'cold_sweat:block/slush_still' } })

  // Старые цветные палатки всё ещё зарегистрированы для переноса сохранений.
  // Их рендером и заменой блоков занимается сам Simply Tents.
  function state(id, model) {
    event.add('simplytents:blockstates/' + id, { variants: { '': { model: 'simplytents:block/' + model } } })
  }
  function item(id, texture) {
    event.add('simplytents:models/item/' + id, {
      parent: 'minecraft:item/generated', textures: { layer0: 'simplytents:item/' + texture }
    })
  }
  const colors = ['white', 'orange', 'magenta', 'light_blue', 'yellow', 'lime_green', 'pink', 'grey',
    'light_grey', 'cyan', 'purple', 'blue', 'brown', 'green', 'red', 'black']
  colors.forEach(color => {
    const suffix = ['white', 'orange', 'magenta', 'light_blue', 'yellow', 'lime_green', 'pink', 'light_grey', 'purple', 'red'].includes(color)
    const half = suffix ? 'half_tent_' + color : color + '_half_tent'
    state(suffix ? 'tent_' + color : color + '_tent', 'tent')
    state(half, 'wall_tent')
    state(color + '_tent_roof', 'roof_tent')
    item(color + '_tenton_hand', 'rolleduptent')
    item(color === 'light_blue' ? 'light_blue_half_tent_on_hand' : half + '_on_hand', 'rolleduptent')
    item(color + '_tent_roof_on_hand', 'rooftent')
  })
  state('brown_tent_corner', 'tent')
  state('canvas_wall_dummy', 'canvas_wall')
  item('brown_tent_corner_on_han', 'rolleduptent')
})
