const roleMenu = Java.loadClass('net.trashelemental.starting_classes.client.ClientState')
NetworkEvents.dataReceived('whiteout_pick_role', event => {
  if (!Client.screen && !event.player.data.whiteoutRole) roleMenu.AWAITING_CLASS_SELECTION.set(true)
})

NetworkEvents.dataReceived('whiteout_role', event => {
  event.player.data.whiteoutRole = event.data.getString('role')
})

ClientEvents.lang('ru_ru', event => {
  event.add('gui.starting_classes.title', 'Персонажи WHITEOUT')
  event.add('gui.starting_classes.start', 'Выбрать навсегда')
  event.add('gui.starting_classes.error', 'Нет доступных персонажей')
  event.add('gui.starting_classes.equipment', 'Без снаряжения')
  event.add('gui.starting_classes.close', 'Закрыть')
  event.add('key.starting_classes.open_class_selection', 'Выбрать персонажа')
  event.add('key.categories.starting_classes', 'Персонажи WHITEOUT')
})
