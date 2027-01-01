ItemEvents.tooltip(event => {
  event.addAdvanced('kubejs:hot_brick', (stack, advanced, lines) => {
    if (!Client.level || !stack.nbt) return
    const left = Math.ceil((stack.nbt.getLong('Until') - Client.level.time) / 20)
    lines.add(1, Text.gray(left > 0 ? 'Ещё ' + Math.floor(left / 60) + ' мин ' + left % 60 + ' с' : 'Остыл'))
  })
})
