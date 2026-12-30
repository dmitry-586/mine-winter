JEIEvents.hideItems(event => {
  event.hide('butchersdelight:roaster')
  event.hide('farmersdelight:flint_knife')
})

ItemEvents.tooltip(event => {
  event.add('notreepunching:flint_knife', 'Режет волокна, разделывает туши и рыбу. Подходит для разделочной доски.')
  event.add('farmersdelight:cooking_pot', 'Поставь над горящим костром. Добавь ингредиенты и пустую миску.')
})

ItemEvents.tooltip(event => {
  function hint(items, text) {
    items.forEach(item => event.add(item, text))
  }
  hint(['kubejs:deer_carcass', 'kubejs:boar_carcass'], 'Нож в сетке крафта даёт 1 мясо. На доске получишь 2 мяса и кость.')
  event.add('kubejs:duck_carcass', 'Разделай ножом. На доске дополнительно получишь кость.')
  hint(['butchersdelight:dead_cow', 'butchersdelight:deadpig', 'butchersdelight:deadsheep', 'butchersdelight:deadgoat'],
    'Туша и нож в сетке крафта дают 2 мяса. Для полной разделки подвесь на крюк.')
  event.add('kubejs:snow_bowl', 'До нагрева добавь кость для бульона или сладкие ягоды для настоя.')
  Object.keys(global.mealHeat).forEach(id => {
    event.add(id, 'Восстанавливает 4 ед. воды и согревает ' + global.mealHeat[id] + ' с.')
  })
  hint(global.rawGame, 'Риск получить голод на 30 с при употреблении сырым — 25%.')
  hint(['minecraft:sweet_berries', 'minecraft:wheat_seeds', 'minecraft:carrot', 'minecraft:potato', 'minecraft:beetroot_seeds',
    'minecraft:melon_seeds', 'minecraft:pumpkin_seeds', 'farmersdelight:cabbage_seeds',
    'farmersdelight:onion', 'farmersdelight:tomato_seeds', 'farmersdelight:rice'],
    ['Стекло на 2–6 блоков выше. Подведи отопление или поставь огонь',
      'на уровне грядки в пределах 3 блоков без перегородки.'])
})
