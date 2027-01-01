const inventorySorter = Java.loadClass('whiteout.InventorySort')
NetworkEvents.dataReceived('whiteout_sort', event => {
  const data = event.data
  if (data.contains('menu', 99) && data.contains('slot', 99))
    inventorySorter.sort(event.player, data.getInt('menu'), data.getInt('slot'))
})
