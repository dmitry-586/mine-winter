// priority: 10
// Одни и те же описания для выбора персонажа и полевого дневника.
global.winterRoles = {
  'whiteout:forester': {
    practice: ['tree', 'hunt'], sixth: 'Холод +25% защиты',
    name: 'Лесник', job: 'Рубка и охота', icon: 'minecraft:iron_axe',
    pros: ['Рубит на 25% быстрее', 'Стрелы по дичи +20%', 'Медленнее мёрзнет'],
    cons: ['Кирка медленнее на 15%'],
    second: 'Стрелы по дичи +35%', third: 'Рубка +40%',
    goals: { bow: 'Сделай лук', rod: 'Сделай удочку', tree: 'Сруби дерево', hunt: 'Добудь дичь луком' },
    paths: ['Лесоруб', 'Охотник'], perks: [['Рубка +55%', 'Рубка +70%'], ['Стрелы по дичи +50%', 'Стрелы по дичи +70%']]
  },
  'whiteout:porter': {
    practice: ['guard', 'sled'], sixth: '30 мест для вещей',
    name: 'Силач', job: 'Груз и защита', icon: 'sophisticatedbackpacks:backpack',
    pros: ['24 места вместо 18', 'Урон вблизи +15%'],
    cons: ['Еда +25%', 'Вода +15%'],
    second: '27 мест для вещей', third: 'Урон вблизи +25%',
    goals: { shield: 'Сделай щит', sled: 'Собери сани', guard: 'Убей зомби', cargo: 'Медный рюкзак' },
    paths: ['Защитник', 'Носильщик'], perks: [['Урон вблизи +35%', 'Урон вблизи +45%'], ['Еда +10%', 'Еда без штрафа']]
  },
  'whiteout:ascetic': {
    practice: ['soup', 'bandage'], sixth: 'Расход воды −40%',
    name: 'Аскет', job: 'Еда и лечение', icon: 'firstaid:bandage',
    pros: ['Еда −25%, вода −15%', 'Пластырь к 4 бинтам'],
    cons: ['Урон вблизи −10%', 'Топор и кирка −15%'],
    second: '2 пластыря к бинтам', third: 'Расход воды −30%',
    goals: { tea: 'Выпей настой из ягод', pot: 'Сделай котелок', soup: 'Съешь горячий суп', bandage: 'Сделай бинты' },
    paths: ['Лекарь', 'Повар'], perks: [['3 пластыря к бинтам', '4 пластыря к бинтам'], ['Еда −37,5%', 'Еда −50%']]
  },
  'whiteout:keeper': {
    practice: ['iron', 'stove'], sixth: 'Вода без штрафа',
    name: 'Завхоз', job: 'Добыча руды', icon: 'minecraft:iron_pickaxe',
    pros: ['Кирка быстрее на 25%', 'Экономия кирки 20%'],
    cons: ['Урон вблизи −10%', 'Вода +10%'],
    second: 'Экономия кирки 35%', third: 'Скорость кирки +40%',
    goals: { tools: 'Скуй кирку из железа', heat: 'Собери бойлер', iron: 'Добудь руду железа', stove: 'Походная печь' },
    paths: ['Шахтёр', 'Механик'], perks: [['Копка киркой +55%', 'Копка киркой +70%'], ['Экономия кирки 45%', 'Экономия кирки 55%']]
  }
}

// Множитель действует на уже рассчитанную скорость. Запрет No Tree Punching остаётся в силе.
ForgeEvents.onEvent('net.minecraftforge.event.entity.player.PlayerEvent$BreakSpeed', event => {
  const player = event.entity
  const role = player.data.whiteoutRole
  const branch = Number(player.data.whiteoutPath)
  const master = Number(player.data.whiteoutRank) >= 5
  if (!role || player.isCreative() || player.isSpectator() || event.newSpeed <= 0) return
  const tool = player.mainHandItem
  const block = event.state
  if ((tool.hasTag('minecraft:pickaxes') || tool.id === 'notreepunching:flint_pickaxe') && tool.isCorrectToolForDrops(block)) {
    if (role === 'whiteout:keeper') event.newSpeed *= branch === 1 ? (master ? 1.7 : 1.55) : player.data.whiteoutRank >= 3 ? 1.4 : 1.25
    if (role === 'whiteout:forester' || role === 'whiteout:ascetic') event.newSpeed *= 0.85
  }
  if ((tool.hasTag('minecraft:axes') || tool.id === 'notreepunching:flint_axe') && /^dynamictrees:.*_branch$/.test(block.block.id)) {
    if (role === 'whiteout:forester') event.newSpeed *= branch === 1 ? (master ? 1.7 : 1.55) : player.data.whiteoutRank >= 3 ? 1.4 : 1.25
    if (role === 'whiteout:ascetic') event.newSpeed *= 0.85
  }
})

const roleDamage = Java.loadClass('net.minecraft.world.damagesource.DamageTypes')
ForgeEvents.onEvent('net.minecraftforge.event.entity.living.LivingHurtEvent', event => {
  const player = event.source.actual
  if (!player || !player.isPlayer() || event.entity.isPlayer() || player.isCreative() || player.isSpectator()) return
  const role = player.data.whiteoutRole
  const branch = Number(player.data.whiteoutPath)
  const master = Number(player.data.whiteoutRank) >= 5
  if (event.source.is(roleDamage.PLAYER_ATTACK)) {
    if (role === 'whiteout:porter') event.amount *= branch === 1 ? (master ? 1.45 : 1.35) : player.data.whiteoutRank >= 3 ? 1.25 : 1.15
    if (role === 'whiteout:keeper' || role === 'whiteout:ascetic') event.amount *= 0.9
  }
  if (role === 'whiteout:forester' && event.source.is(roleDamage.ARROW) && global.winterGame.includes(event.entity.type)) {
    event.amount *= branch === 2 ? (master ? 1.7 : 1.5) : player.data.whiteoutRank >= 2 ? 1.35 : 1.2
  }
})
