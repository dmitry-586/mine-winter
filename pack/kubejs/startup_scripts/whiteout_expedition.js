StartupEvents.registry('item', event => {
  function part(id, name, icon) {
    return event.create(id).displayName(name).texture('minecraft:item/' + icon)
  }
  part('heater_coil', 'Нагревательная спираль', 'copper_ingot')
  part('heater_relay', 'Реле термостата', 'repeater')
  part('heater_case', 'Теплоизолированный корпус', 'minecart')
  part('field_heater', 'Походная грелка', 'fire_charge').maxStackSize(1)
  part('charged_heater', 'Походная грелка с топливом', 'magma_cream').maxStackSize(1)
})
