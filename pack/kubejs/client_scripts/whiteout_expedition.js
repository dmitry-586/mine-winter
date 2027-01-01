ItemEvents.tooltip(event => {
  event.add('kubejs:heater_coil', 'Деталь грелки · переплавь лишнюю в медь.')
  event.add('kubejs:heater_relay', 'Деталь грелки · разбери лишнее на красную пыль.')
  event.add('kubejs:heater_case', 'Деталь грелки · переплавь лишний в железо.')
  event.add('kubejs:field_heater', 'Для заправки добавь любой уголь в сетке.')
  event.add('kubejs:charged_heater', ['ПКМ в воздухе — тепло на 90 секунд.', 'Потом заправь углём.'])
})
