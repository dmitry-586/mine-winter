StartupEvents.registry('item', event => {
  function part(id, name) {
    return event.create(id).displayName(name)
  }
  part('heater_coil', 'Нагревательная спираль')
  part('heater_relay', 'Реле термостата')
  part('heater_case', 'Теплоизолированный корпус')
  part('field_heater', 'Походная грелка').maxStackSize(1)
  part('charged_heater', 'Походная грелка с топливом').maxStackSize(1)
})
