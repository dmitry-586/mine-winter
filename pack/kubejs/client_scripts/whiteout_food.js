JEIEvents.hideItems(event => {
  event.hide('butchersdelight:roaster')
  event.hide('farmersdelight:stove')
  event.hide('farmersdelight:flint_knife')
})

ItemEvents.tooltip(event => {
  event.add('notreepunching:flint_knife', 'Разделывает рыбу и туши в сетке и на доске.')
  event.add('#whiteout:whole_fish', 'Жарь целиком на костре, в печи или коптильне.')
  event.add('minecraft:pufferfish', 'Ядовит. Для жарки не подходит.')
  event.add('aquaculture:goldfish', 'В сетке крафта даёт кусочек золота.')
  event.add('aquaculture:jellyfish', 'Переплавь в печи, чтобы получить слизь.')
  event.add('farmersdelight:cooking_pot', 'Поставь над горящим костром. Добавь ингредиенты и пустую миску.')
})

ItemEvents.tooltip(event => {
  function hint(items, text) {
    items.forEach(item => event.add(item, text))
  }
  hint(['kubejs:deer_carcass', 'kubejs:boar_carcass'], 'Нож → 1 мясо. Крюк мясника и нож → 2 мяса и кость.')
  event.add('kubejs:duck_carcass', 'Разделай ножом. На доске получишь и кость.')
  hint(['butchersdelight:dead_cow', 'butchersdelight:deadpig', 'butchersdelight:deadsheep', 'butchersdelight:deadgoat'],
    'Туша и нож в сетке крафта дают 2 мяса. Для полной разделки подвесь на крюк.')
  event.add('kubejs:snow_bowl', 'Добавь кость для бульона или ягоды для настоя.')
  Object.keys(global.mealHeat).forEach(id => {
    event.add(id, 'Восстанавливает 4 ед. воды и согревает ' + global.mealHeat[id] + ' с.')
  })
  hint(global.rawGame, 'Риск получить голод на 30 с при употреблении сырым — 25%.')
  hint(['minecraft:sweet_berries', 'minecraft:wheat_seeds', 'minecraft:carrot', 'minecraft:potato', 'minecraft:beetroot_seeds',
    'minecraft:melon_seeds', 'minecraft:pumpkin_seeds', 'farmersdelight:cabbage_seeds',
    'farmersdelight:onion', 'farmersdelight:tomato_seeds', 'farmersdelight:rice'],
    ['Стекло на 2–6 блоков выше. Подведи отопление или поставь огонь',
      'на уровне грядки в пределах 3 блоков без перегородки.'])
  event.add('#forge:tools/knives', [
    'Shift + ПКМ по земле под снегом. За 6 блоков найдёшь картофель.',
    'До двух клубней в сутки. Нож теряет прочность.'
  ])
})
