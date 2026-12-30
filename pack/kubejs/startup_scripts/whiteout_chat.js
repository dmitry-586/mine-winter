// Обычная речь слышна в пределах голоса. Для дальней связи остаётся /radio.
ForgeEvents.onEvent('net.minecraftforge.event.ServerChatEvent', event => {
  const speaker = event.player
  const line = Text.of('<' + event.username + '> ').append(event.message)
  event.setCanceled(true)
  speaker.level.players.forEach(listener => {
    if (listener.distanceToSqr(speaker) <= 32 * 32) listener.tell(line)
  })
})
