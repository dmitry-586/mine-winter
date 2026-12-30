// Множитель действует на уже рассчитанную скорость. Запрет No Tree Punching остаётся в силе.
ForgeEvents.onEvent('net.minecraftforge.event.entity.player.PlayerEvent$BreakSpeed', event => {
  const player = event.entity
  const role = player.data.whiteoutRole
  if (!role || player.isCreative() || player.isSpectator() || event.newSpeed <= 0) return
  const tool = player.mainHandItem
  const block = event.state
  if ((tool.hasTag('minecraft:pickaxes') || tool.id === 'notreepunching:flint_pickaxe') && tool.isCorrectToolForDrops(block)) {
    if (role === 'whiteout:keeper') event.newSpeed *= 1.25
    if (role === 'whiteout:forester' || role === 'whiteout:ascetic') event.newSpeed *= 0.85
  }
  if ((tool.hasTag('minecraft:axes') || tool.id === 'notreepunching:flint_axe') && /^dynamictrees:.*_branch$/.test(block.block.id)) {
    if (role === 'whiteout:forester') event.newSpeed *= 1.25
    if (role === 'whiteout:ascetic') event.newSpeed *= 0.85
  }
})

const roleDamage = Java.loadClass('net.minecraft.world.damagesource.DamageTypes')
ForgeEvents.onEvent('net.minecraftforge.event.entity.living.LivingHurtEvent', event => {
  const player = event.source.actual
  if (!player || !player.isPlayer() || event.entity.isPlayer() || player.isCreative() || player.isSpectator()) return
  const role = player.data.whiteoutRole
  if (event.source.is(roleDamage.PLAYER_ATTACK)) {
    if (role === 'whiteout:porter') event.amount *= 1.15
    if (role === 'whiteout:keeper' || role === 'whiteout:ascetic') event.amount *= 0.9
  }
  if (role === 'whiteout:forester' && event.source.is(roleDamage.ARROW) && global.winterGame.includes(event.entity.type)) {
    event.amount *= 1.2
  }
})
