ItemEvents.tooltip(event => {
  event.add(['kubejs:heater_coil', 'kubejs:heater_relay', 'kubejs:heater_case'],
    'Деталь грелки из бочек на лесных вышках.')
  event.add('kubejs:field_heater', 'Для заправки добавь любой уголь в сетке.')
  event.add('kubejs:charged_heater', ['ПКМ в воздухе — тепло на 90 секунд.', 'Потом заправь углём.'])
})
