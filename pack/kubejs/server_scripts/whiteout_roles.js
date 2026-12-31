const WinterClass = Java.loadClass('net.trashelemental.starting_classes.capability.PlayerClassHelper')
const WinterModifier = Java.loadClass('net.minecraft.world.entity.ai.attributes.AttributeModifier')
const WinterOperation = Java.loadClass('net.minecraft.world.entity.ai.attributes.AttributeModifier$Operation')
const WinterUuid = Java.loadClass('java.util.UUID')
const carrySlots = Java.loadClass('nuparu.tinyinv.init.ModAttributes').SLOTS.get()
const coldDamping = Java.loadClass('com.momosoftworks.coldsweat.util.registries.ModAttributes').COLD_DAMPENING
const winterRanks = ['I', 'II', 'III', 'IV', 'V', 'VI']
const winterJourneys = { cache: 'Найди тайник', heater: 'Собери грелку' }
const winterGoals = {
  axe: 'Сделай топор',
  camp: 'Собери костёр',
  drink: 'Выпей кипяток',
  aid: 'Бинт или пластырь',
  rest: 'Поспи в укрытии',
  fish: 'Поймай рыбу',
  game: 'Добудь дичь',
  bag: 'Сшей рюкзак'
}

// Записываем только сделанные дела в данные игрока этого мира. Уровень вычисляется из них.
function winterRecord(player, role) {
  const done = player.persistentData.getCompound('WhiteoutSkills')
  const goals = Object.assign({}, winterGoals, global.winterRoles[role].goals, winterJourneys)
  const count = Object.keys(goals).filter(id => done.getBoolean(id)).length
  const trade = Object.keys(global.winterRoles[role].goals).filter(id => done.getBoolean(id)).length
  const journey = done.getBoolean('cache') || done.getBoolean('heater')
  // Первые три уровня совместимы со старыми мирами.
  let rank = count >= 7 ? 3 : count >= 3 ? 2 : 1
  if (count >= 9 && trade >= 2) rank = 4
  if (count >= 11 && trade >= 3 && journey) rank = done.getInt('Practice') >= 3 ? 6 : 5
  return { done: done, goals: goals, count: count, rank: rank, trade: trade, journey: journey }
}

const winterCarry = new WinterModifier(WinterUuid.fromString('fcfb1af1-27f0-472c-bbc1-99ef06d68027'),
  'WHITEOUT carry', 6, WinterOperation.ADDITION)
const winterPack = new WinterModifier(WinterUuid.fromString('7111aa6d-2f72-49ab-ab44-d5484c86f710'),
  'WHITEOUT porter', 3, WinterOperation.ADDITION)
const winterCold = new WinterModifier(WinterUuid.fromString('95366742-b40d-4551-afe1-0e61e879bf61'),
  'WHITEOUT cold', 0.15, WinterOperation.ADDITION)

const expertCarry = new WinterModifier(WinterUuid.fromString('2aa47b10-8d46-4803-bc7b-8f72f573bdd3'),
  'WHITEOUT expedition pack', 3, WinterOperation.ADDITION)
const expertCold = new WinterModifier(WinterUuid.fromString('1142c28f-9119-489b-9625-955405ae4b29'),
  'WHITEOUT winter coat', 0.10, WinterOperation.ADDITION)

function applyRoleBonus(player, attribute, modifier, active) {
  const stat = player.getAttribute(attribute)
  if (active && !stat.hasModifier(modifier)) stat.addTransientModifier(modifier)
  if (!active && stat.hasModifier(modifier)) stat.removeModifier(modifier.getId())
}

// Starting Classes сохраняет выбор в мире. При входе синхронизируем его и для расчёта скорости на клиенте.
function syncRole(player) {
  if (!player.isAlive() || player.isSpectator()) return
  const role = String(WinterClass.getSelectedClass(player))
  if (!role) {
    // При первом входе предупреждение First Aid иногда заменяет окно выбора.
    if (player.age > 0 && player.age % 60 === 0) player.sendData('whiteout_pick_role', {})
    return
  }
  if (!global.winterRoles[role]) return
  const data = player.persistentData
  if (!data.getBoolean('WhiteoutSettled')) {
    // Только первый выбор. Не обновляем сроки у старых персонажей.
    if (!data.getBoolean('WhiteoutRoleHint') && !data.contains('WhiteoutArrivalUntil') &&
        global.winterDay(player.server) >= 2) {
      data.putLong('WhiteoutArrivalUntil', player.server.overworld().time + 3600)
      player.tell('§bТри минуты на освоение. Ищи своих и огонь. Вода и рыхлый снег опасны сразу.')
    }
    data.putBoolean('WhiteoutSettled', true)
  }
  const record = winterRecord(player, role)
  const rank = record.rank
  player.data.whiteoutCount = record.count
  applyRoleBonus(player, carrySlots, winterPack, role === 'whiteout:porter' && rank >= 2)
  applyRoleBonus(player, carrySlots, winterCarry, role === 'whiteout:porter')
  applyRoleBonus(player, coldDamping, winterCold, role === 'whiteout:forester')
  applyRoleBonus(player, carrySlots, expertCarry, role === 'whiteout:porter' && rank === 6)
  applyRoleBonus(player, coldDamping, expertCold, role === 'whiteout:forester' && rank === 6)
  const path = rank >= 4 ? player.persistentData.getInt('WhiteoutPath') : 0
  player.data.whiteoutPath = path
  player.sendData('whiteout_role', { role: role, rank: rank, path: path })
  player.data.whiteoutRank = rank
  if (!player.data.whiteoutRole && !player.persistentData.getBoolean('WhiteoutRoleHint')) {
    player.server.scheduleInTicks(30, () => {
      player.tell('§b/role §7— навыки · /camp — дом · /guide — дневник')
      if (global.winterDay(player.server) === 1) player.tell('§eПервые 3 палки · Shift + ПКМ пустой рукой по живому стволу')
      player.persistentData.putBoolean('WhiteoutRoleHint', true)
    })
  }
  player.data.whiteoutRole = role
}

// У вернувшегося Силача ячейки должны открыться до первой проверки инвентаря TinyInv.
PlayerEvents.loggedIn(event => syncRole(event.player))
PlayerEvents.respawned(event => syncRole(event.player))
PlayerEvents.tick(event => {
  if (!event.player.data.whiteoutRole && event.player.age % 10 === 0) syncRole(event.player)
})

global.winterGoal = (player, id) => {
  const role = player.data.whiteoutRole
  if (!global.winterRoles[role] || player.isCreative() || player.isSpectator()) return
  recordSupplies(player, id)
  const done = player.persistentData.getCompound('WhiteoutSkills')
  const skill = global.winterRoles[role]
  if (Number(player.data.whiteoutRank) === 5 && skill.practice.includes(id)) {
    const day = global.winterDay(player.server)
    if (day > done.getInt('PracticeDay')) {
      const total = done.getInt('Practice') + 1
      done.putInt('Practice', total)
      done.putInt('PracticeDay', day)
      player.persistentData.put('WhiteoutSkills', done)
      if (total === 3) syncRole(player)
      player.tell(total === 3 ? '§6' + skill.name + ' VI · ' + skill.sixth : '§bПрактика ' + total + '/3 · продолжи завтра')
    }
  }
  if (done.getBoolean(id)) return
  const record = winterRecord(player, role)
  if (!record.goals[id]) return
  record.done.putBoolean(id, true)
  player.persistentData.put('WhiteoutSkills', record.done)
  if (id === 'axe') player.tell('§eТопор рядом с бревном — 6 палок, над ним — 2 доски.')
  if (id === 'camp') player.tell('§eПоставь костёр, добавь бревно правой кнопкой и зажги розжигом.')
  const count = record.count + 1
  player.data.whiteoutCount = count
  const rank = winterRecord(player, role).rank
  if (rank > record.rank) {
    syncRole(player)
    const bonus = rank >= 4 ? winterRanks[rank - 1] + (player.data.whiteoutPath ? '  Навык усилен' : '  Выбери путь') : rank === 2 ? 'II  §f' + skill.second : 'III  §f' + skill.third
    player.tell('§6' + skill.name + ' · ' + bonus + '  §b/role')
  }
  player.setStatusMessage('§a✓ ' + record.goals[id] + '  §f' + count + '/14  §b/role')
}

const winterCrafts = {
  'hardcore_torches:stove': 'stove', 'kubejs:field_heater': 'heater',
  'sophisticatedbackpacks:copper_backpack': 'cargo',
  'notreepunching:flint_axe': 'axe', 'hardcore_torches:unlit_campfire': 'camp',
  'firstaid:plaster': 'aid', 'firstaid:bandage': 'aid', 'minecraft:iron_pickaxe': 'tools',
  'minecraft:bow': 'bow', 'minecraft:fishing_rod': 'rod', 'minecraft:shield': 'shield',
  'farmersdelight:cooking_pot': 'pot', 'sophisticatedbackpacks:backpack': 'bag', 'cold_sweat:boiler': 'heat'
}
ItemEvents.crafted(event => {
  const player = event.player
  const id = event.item.id
  let goal = winterCrafts[id]
  if (!goal && event.item.hasTag('minecraft:axes')) goal = 'axe'
  if (id.startsWith('snowyspirit:sled_')) goal = 'sled'
  if (goal) global.winterGoal(player, goal)
  if (id === 'firstaid:bandage' && player.data.whiteoutRole === 'whiteout:ascetic' && !player.isCreative()) {
    global.winterGoal(player, 'bandage')
    const bonus = Number(player.data.whiteoutPath) === 1 ? Math.min(4, player.data.whiteoutRank - 1) : player.data.whiteoutRank >= 2 ? 2 : 1
    player.give(Item.of('firstaid:plaster', bonus))
  }
})

BlockEvents.broken(event => {
  const player = event.player
  const role = player.data.whiteoutRole
  if (role === 'whiteout:forester' && /^dynamictrees:.*_branch$/.test(event.block.id) &&
      (event.player.mainHandItem.hasTag('minecraft:axes') || event.player.mainHandItem.id === 'notreepunching:flint_axe')) global.winterGoal(event.player, 'tree')
  if (role !== 'whiteout:keeper' || player.isCreative()) return
  if (event.block.hasTag('forge:ores/iron') && player.mainHandItem.isCorrectToolForDrops(event.block.blockState)) global.winterGoal(player, 'iron')
  const pick = player.mainHandItem
  if ((!pick.hasTag('minecraft:pickaxes') && pick.id !== 'notreepunching:flint_pickaxe') || !event.block.hasTag('minecraft:mineable/pickaxe')) return
  const rank = Number(player.data.whiteoutRank)
  const mechanic = Number(player.data.whiteoutPath) === 2
  const chance = mechanic ? (rank >= 5 ? 0.55 : 0.45) : rank >= 2 ? 0.35 : 0.2
  if (Math.random() >= chance) return
  // Возвращаем только реально списанную единицу. Сломанную кирку не восстанавливаем.
  const wear = pick.damageValue
  player.server.scheduleInTicks(1, () => {
    if (!pick.isEmpty() && pick.damageValue === wear + 1) pick.damageValue = wear
  })
})
EntityEvents.death('minecraft:zombie', event => {
  const player = event.source.actual
  if (player && player.isPlayer()) global.winterGoal(player, 'guard')
})

ServerEvents.commandRegistry(event => {
  const root = event.commands.literal('role')
  ;[1, 2].forEach(path => {
    root.then(event.commands.literal(String(path)).executes(ctx => {
      const player = ctx.source.getPlayerOrException()
      const skill = global.winterRoles[player.data.whiteoutRole]
      if (!skill || player.isSpectator() || player.data.whiteoutRank < 4) {
        player.tell('Специализация доступна с IV уровня.')
        return 0
      }
      const day = global.winterDay(player.server)
      if (player.persistentData.getInt('WhiteoutPathDay') === day) {
        player.tell('Сменить путь можно со следующего дня зимовки.')
        return 0
      }
      player.persistentData.putInt('WhiteoutPath', path)
      player.persistentData.putInt('WhiteoutPathDay', day)
      syncRole(player)
      player.tell('§6' + skill.paths[path - 1] + ' · ' + skill.perks[path - 1][Math.min(1, player.data.whiteoutRank - 4)])
      return 1
    }))
  })
  event.register(root.executes(ctx => {
    const player = ctx.source.getPlayerOrException()
    const role = player.data.whiteoutRole
    const skill = global.winterRoles[role]
    if (!skill) return 0
    const record = winterRecord(player, role)
    const pages = [[], [], [], [], [], []]
    function line(page, text, color) {
      pages[page].push({text: text + '\n', color: color})
    }
    line(0, skill.name + ' · ' + winterRanks[record.rank - 1], 'dark_red')
    line(0, 'Всего дел  ' + record.count + '/14', 'dark_gray')
    const path = Number(player.data.whiteoutPath)
    line(0, path ? skill.paths[path - 1] + ' · ' + record.trade + '/4' : 'По роли  ' + record.trade + '/4', 'dark_gray')
    line(0, '\nII · 3 дела', record.rank >= 2 ? 'dark_green' : 'dark_blue')
    line(0, skill.second, 'black')
    line(0, 'III · 7 дел', record.rank >= 3 ? 'dark_green' : 'dark_blue')
    line(0, skill.third, 'black')
    line(0, '\nIV · 9 дел, 2 по роли', record.rank >= 4 ? 'dark_green' : 'dark_blue')
    line(0, 'V · 11 дел, 3 по роли и вылазка', record.rank >= 5 ? 'dark_green' : 'dark_blue')
    pages[0].push({text: 'Выбор пути →', color: 'dark_red', underlined: true, clickEvent: {action:'change_page', value:'4'}})
    function checklist(page, title, goals) {
      line(page, title, 'dark_red')
      Object.keys(goals).forEach(id => {
        let done = record.done.getBoolean(id)
        line(page, (done ? '✓ ' : '· ') + goals[id], done ? 'dark_green' : 'black')
      })
    }
    checklist(1, 'Дела на зимовку', winterGoals)
    checklist(2, skill.job, skill.goals)
    checklist(2, '\nВылазка · одно из', winterJourneys)
    pages[2].push({text: '\nVI · Практика →', color: 'dark_red', underlined: true, clickEvent: {action:'change_page', value:'6'}})
    line(3, 'Путь · с IV уровня', 'dark_red')
    skill.paths.forEach((name, i) => {
      const chosen = Number(player.data.whiteoutPath) === i + 1
      const choice = {text: (chosen ? '✓ ' : '') + name + '\n', color: chosen ? 'dark_green' : 'dark_blue'}
      if (record.rank >= 4 && !chosen) {
        choice.clickEvent = { action:'run_command', value:'/role ' + (i + 1) }
        choice.underlined = true
      }
      pages[3].push(choice)
      skill.perks[i].forEach((text, j) => line(3, winterRanks[j + 3] + ' ' + text, 'black'))
    })
    line(3, '\nНажми на путь.\nРаз в сутки.', 'dark_gray')
    line(4, 'На старте', 'dark_red')
    skill.pros.forEach(text => line(4, text, 'dark_green'))
    line(4, '\nЦена выбора', 'dark_red')
    skill.cons.forEach(text => line(4, text, 'black'))
    line(4, '\nНовые бонусы заменяют прежние.', 'dark_gray')
    line(5, 'VI · Мастер', 'dark_red')
    line(5, 'После V уровня в три разных дня выполни одно из дел:\n', 'black')
    skill.practice.forEach(id => line(5, '· ' + skill.goals[id], 'dark_blue'))
    line(5, '\nПрактика ' + record.done.getInt('Practice') + '/3', 'dark_gray')
    line(5, skill.sixth, 'dark_green')
    if (record.done.getInt('PracticeDay') === global.winterDay(player.server)) line(5, 'Сегодня зачтено', 'dark_green')
    player.sendData('whiteout_skills', { pages: pages.map(lines => JSON.stringify({text: '', extra: lines})) })
    return 1
  }))
})
