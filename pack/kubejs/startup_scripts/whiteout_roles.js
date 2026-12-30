// priority: 10
// Одни и те же описания для выбора персонажа и полевого дневника.
global.winterRoles = {
  'whiteout:forester': {
    name: 'Лесник', job: 'Рубка и охота', icon: 'minecraft:iron_axe',
    pros: ['Рубит на 25% быстрее', 'Стрелы по дичи +20%', 'Медленнее мёрзнет'],
    cons: ['Кирка медленнее на 15%'],
    second: 'Стрелы по дичи +35%', third: 'Рубка +40%',
    goals: { bow: 'Сделай лук', rod: 'Сделай удочку' }
  },
  'whiteout:porter': {
    name: 'Силач', job: 'Груз и защита', icon: 'sophisticatedbackpacks:backpack',
    pros: ['24 места вместо 18', 'Урон вблизи +15%'],
    cons: ['Еда +25%', 'Вода +15%'],
    second: '27 мест для вещей', third: 'Урон вблизи +25%',
    goals: { shield: 'Сделай щит', sled: 'Собери сани' }
  },
  'whiteout:ascetic': {
    name: 'Аскет', job: 'Еда и лечение', icon: 'firstaid:bandage',
    pros: ['Еда −25%, вода −15%', 'Пластырь к 4 бинтам'],
    cons: ['Урон вблизи −10%', 'Топор и кирка −15%'],
    second: '2 пластыря к бинтам', third: 'Расход воды −30%',
    goals: { tea: 'Выпей настой из ягод', pot: 'Сделай котелок' }
  },
  'whiteout:keeper': {
    name: 'Завхоз', job: 'Добыча руды', icon: 'minecraft:iron_pickaxe',
    pros: ['Кирка быстрее на 25%', 'Экономия кирки 20%'],
    cons: ['Урон вблизи −10%', 'Вода +10%'],
    second: 'Экономия кирки 35%', third: 'Скорость кирки +40%',
    goals: { tools: 'Скуй кирку из железа', heat: 'Собери бойлер' }
  }
}

// Множитель действует на уже рассчитанную скорость. Запрет No Tree Punching остаётся в силе.
ForgeEvents.onEvent('net.minecraftforge.event.entity.player.PlayerEvent$BreakSpeed', event => {
  const player = event.entity
  const role = player.data.whiteoutRole
  if (!role || player.isCreative() || player.isSpectator() || event.newSpeed <= 0) return
  const tool = player.mainHandItem
  const block = event.state
  if ((tool.hasTag('minecraft:pickaxes') || tool.id === 'notreepunching:flint_pickaxe') && tool.isCorrectToolForDrops(block)) {
    if (role === 'whiteout:keeper') event.newSpeed *= player.data.whiteoutRank >= 3 ? 1.4 : 1.25
    if (role === 'whiteout:forester' || role === 'whiteout:ascetic') event.newSpeed *= 0.85
  }
  if ((tool.hasTag('minecraft:axes') || tool.id === 'notreepunching:flint_axe') && /^dynamictrees:.*_branch$/.test(block.block.id)) {
    if (role === 'whiteout:forester') event.newSpeed *= player.data.whiteoutRank >= 3 ? 1.4 : 1.25
    if (role === 'whiteout:ascetic') event.newSpeed *= 0.85
  }
})

const roleDamage = Java.loadClass('net.minecraft.world.damagesource.DamageTypes')
ForgeEvents.onEvent('net.minecraftforge.event.entity.living.LivingHurtEvent', event => {
  const player = event.source.actual
  if (!player || !player.isPlayer() || event.entity.isPlayer() || player.isCreative() || player.isSpectator()) return
  const role = player.data.whiteoutRole
  if (event.source.is(roleDamage.PLAYER_ATTACK)) {
    if (role === 'whiteout:porter') event.amount *= player.data.whiteoutRank >= 3 ? 1.25 : 1.15
    if (role === 'whiteout:keeper' || role === 'whiteout:ascetic') event.amount *= 0.9
  }
  if (role === 'whiteout:forester' && event.source.is(roleDamage.ARROW) && global.winterGame.includes(event.entity.type)) {
    event.amount *= player.data.whiteoutRank >= 2 ? 1.35 : 1.2
  }
})
