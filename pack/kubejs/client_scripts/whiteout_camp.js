JEIEvents.hideItems(event => {
  event.hide('notreepunching:fire_starter')
  event.hide('minecraft:campfire')
})

ItemEvents.tooltip(event => {
  event.addAdvanced('hardcore_torches:fire_starter', (stack, advanced, lines) => {
    lines.removeIf(line => line.getString() === 'Has a chance to fail')
    lines.add(1, Text.gray('Сначала подложи топливо. Зажми ПКМ на костре для розжига.'))
  })
  event.add('hardcore_torches:unlit_campfire', [
    'ПКМ с бревном, палкой или углём добавляет топливо.',
    'ПКМ пустой рукой показывает, на сколько его хватит.',
    'Миска + снежок → миска со снегом. Нагрей её на огне.'
  ])
  event.add('firstaid:bandage', 'Для спасения напарника держи бинт в руке и зажми Shift рядом с ним на 8 секунд.')
})
