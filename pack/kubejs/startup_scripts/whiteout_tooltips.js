// First Aid и Simply Tents дописывают подсказки после ItemEvents.tooltip.
const tooltipBus = Java.loadClass('net.minecraftforge.common.MinecraftForge').EVENT_BUS
const tooltipPriority = Java.loadClass('net.minecraftforge.eventbus.api.EventPriority')
const tooltipEvent = Java.loadClass('net.minecraftforge.event.entity.player.ItemTooltipEvent')
tooltipBus.addListener(tooltipPriority.LOWEST, false, tooltipEvent, event => {
  const id = event.getItemStack().id
  const tool = id === 'simplytents:tent_lock' || id === 'simplytents:tent_clamp'
  if (!tool && id !== 'firstaid:painkillers' && id !== 'firstaid:morphine') return
  const lines = event.getToolTip()
  if (lines.size() >= 3 && lines.get(1).getString() === lines.get(2).getString()) lines.remove(2)
  // Замок и зажим не имеют деревянного каркаса палатки.
  if (tool) lines.removeIf(line => line.getString().startsWith('Каркас — '))
})
