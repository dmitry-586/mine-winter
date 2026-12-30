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

// Повторный смертельный удар по уже лежащему игроку не должен давать
// новые 150 секунд. Истечение таймера обрабатывает сам First Aid.
const winterInjury = Java.loadClass('ichttt.mods.firstaid.common.util.CommonUtils')
const winterFatal = Java.loadClass('net.minecraft.world.damagesource.DamageTypes')
ForgeEvents.onEvent('net.minecraftforge.event.entity.living.LivingAttackEvent', event => {
  const player = event.entity
  if (!player.isPlayer() || player.level.isClientSide()) return
  const model = winterInjury.getDamageModel(player)
  if (model && model.isCriticalDowned() && !event.source.is(winterFatal.GENERIC_KILL) &&
      !event.source.is(winterFatal.FELL_OUT_OF_WORLD)) event.setCanceled(true)
})

// Лечение описано в дневнике. Сразу открываем экран ран по H.
const aidLogin = Java.loadClass('net.minecraftforge.event.entity.player.PlayerEvent$PlayerLoggedInEvent')
aidBus.addListener(aidPriority.HIGHEST, false, aidLogin, event => {
  const injury = winterInjury.getDamageModel(event.entity)
  if (injury) injury.hasTutorial = true
})
