// First Aid New 1.3.8 считает повторный пакет тегов после /reload первым входом.
// Дать штатному обработчику NORMAL заново собрать таблицы урона на удалённом клиенте.
const aidBus = Java.loadClass('net.minecraftforge.common.MinecraftForge').EVENT_BUS
const aidPriority = Java.loadClass('net.minecraftforge.eventbus.api.EventPriority')
const aidTags = Java.loadClass('net.minecraftforge.event.TagsUpdatedEvent')
const aidMod = Java.loadClass('ichttt.mods.firstaid.FirstAid')
let aidRefresh = null

aidBus.addListener(aidPriority.HIGH, false, aidTags, event => {
  if (event.shouldUpdateStaticData() && String(event.getUpdateCause()) === 'CLIENT_PACKET_RECEIVED' && aidMod.isSynced) {
    aidRefresh = event
    aidMod.isSynced = false
  }
})
aidBus.addListener(aidPriority.LOW, false, aidTags, event => {
  if (aidRefresh === event) {
    aidMod.isSynced = true
    aidRefresh = null
  }
})
