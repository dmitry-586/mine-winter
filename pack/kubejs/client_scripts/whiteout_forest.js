ItemEvents.tooltip(event => {
  event.add('naturalist:whistle', ['§6Лесник · с V уровня', 'ПКМ · отправить вожака за добычей',
    'Shift + ПКМ · вернуть пса', '/dog · команды стаи'])
})
NetworkEvents.dataReceived('whiteout_skis', event => {
  if (event.data.getBoolean('active')) event.player.addTag('WhiteoutSkis')
  else event.player.removeTag('WhiteoutSkis')
})
