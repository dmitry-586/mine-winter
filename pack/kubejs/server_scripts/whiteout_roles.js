const WinterClass = Java.loadClass('net.trashelemental.starting_classes.capability.PlayerClassHelper')
const WinterModifier = Java.loadClass('net.minecraft.world.entity.ai.attributes.AttributeModifier')
const WinterOperation = Java.loadClass('net.minecraft.world.entity.ai.attributes.AttributeModifier$Operation')
const WinterUuid = Java.loadClass('java.util.UUID')
const carrySlots = Java.loadClass('nuparu.tinyinv.init.ModAttributes').SLOTS.get()
const coldDamping = Java.loadClass('com.momosoftworks.coldsweat.util.registries.ModAttributes').COLD_DAMPENING
const winterRanks = global.winterRanks
const winterCosts = global.winterCosts
const winterForks = [3, 4, 6, 8, 9, 10]
const winterCarry = new WinterModifier(WinterUuid.fromString('fcfb1af1-27f0-472c-bbc1-99ef06d68027'),
  'WHITEOUT carry', 6, WinterOperation.ADDITION)
const winterPack = new WinterModifier(WinterUuid.fromString('7111aa6d-2f72-49ab-ab44-d5484c86f710'),
  'WHITEOUT porter', 3, WinterOperation.ADDITION)
const expertCarry = new WinterModifier(WinterUuid.fromString('2aa47b10-8d46-4803-bc7b-8f72f573bdd3'),
  'WHITEOUT expedition pack', 3, WinterOperation.ADDITION)
const winterCold = new WinterModifier(WinterUuid.fromString('95366742-b40d-4551-afe1-0e61e879bf61'),
  'WHITEOUT cold', 0.15, WinterOperation.ADDITION)

function applyRoleBonus(player, attribute, modifier, active) {
  const stat = player.getAttribute(attribute)
  if (active && !stat.hasModifier(modifier)) stat.addTransientModifier(modifier)
  if (!active && stat.hasModifier(modifier)) stat.removeModifier(modifier.getId())
}

// Сохраняем старые дела лагеря и достигнутый уровень. Новые развилки выбирает сам игрок.
function migrateWinterSkills(player, role) {
  const data = player.persistentData
  if (data.contains('WhiteoutXP')) return
  const old = data.getCompound('WhiteoutSkills')
  const common = ['axe','camp','drink','aid','rest','fish','game','bag','cache','heater']
  const trade = {
    'whiteout:forester': ['bow','rod','tree','hunt'], 'whiteout:keeper': ['tools','heat','iron','stove'],
    'whiteout:porter': ['shield','sled','guard','cargo'], 'whiteout:engineer': ['tools','cache','heater','cargo'], 'whiteout:ascetic': ['tea','bandage','soup','pot']
  }
  const work = trade[role].filter(id => old.getBoolean(id)).length
  const n = common.filter(id => old.getBoolean(id)).length + work
  let rank = n >= 7 ? 3 : n >= 3 ? 2 : 1
  if (n >= 9 && work >= 2) rank = 4
  if (n >= 11 && work >= 3 && (old.getBoolean('cache') || old.getBoolean('heater'))) rank = old.getInt('Practice') >= 3 ? 6 : 5
  if (role === 'whiteout:porter' && rank > 1) data.putInt('WhiteoutLegacySlots', rank === 6 ? 30 : 27)
  data.putInt('WhiteoutXP', Math.max(winterCosts[rank - 1], n * 10))
}

function sendRole(player, open) {
  const packet = {role: player.data.whiteoutRole, rank: player.data.whiteoutRank,
    xp: player.data.whiteoutXP, open: !!open, issued: player.persistentData.contains('WhiteoutGearDay')}
  winterForks.forEach(n => packet['pick' + n] = player.data['whiteoutPick' + n])
  player.sendData('whiteout_role', packet)
}

function syncRole(player) {
  if (!player.isAlive() || player.isSpectator()) return
  let role = String(WinterClass.getSelectedClass(player))
  const data = player.persistentData
  const saved = data.getString('WhiteoutProfession')
  if (global.winterRoles[saved] && saved !== role) {
    WinterClass.setSelectedClass(player, saved)
    role = saved
  }
  if (role === 'whiteout:ascetic') {
    migrateWinterSkills(player, role)
    WinterClass.setSelectedClass(player, '')
    role = ''
    player.tell('§eВыбери новую профессию. Накопленный опыт сохранён.')
  }
  if (!global.winterRoles[role]) {
    player.data.whiteoutRole = ''
    if (player.age % 60 === 0) player.sendData('whiteout_pick_role', {})
    return
  }
  if (!saved) data.putString('WhiteoutProfession', role)
  if (!data.getBoolean('WhiteoutSettled')) {
    if (!data.getBoolean('WhiteoutRoleHint') && !data.contains('WhiteoutArrivalUntil') && global.winterDay(player.server) >= 2) {
      data.putLong('WhiteoutArrivalUntil', player.server.overworld().time + 3600)
      player.tell('§bТри минуты на освоение. Ищи своих и огонь. Вода и рыхлый снег опасны сразу.')
    }
    data.putBoolean('WhiteoutSettled', true)
  }
  migrateWinterSkills(player, role)
  if (player.data.whiteoutRole !== role) shareSkin(player, role)
  player.data.whiteoutRole = role
  player.data.whiteoutXP = data.getInt('WhiteoutXP')
  winterForks.forEach(n => player.data['whiteoutPick' + n] = Number(data.getInt('WhiteoutPick' + n)))
  let rank = 1
  while (rank < 10 && player.data.whiteoutXP >= winterCosts[rank]) {
    if (winterForks.includes(rank + 1) && !player.data['whiteoutPick' + (rank + 1)]) break
    rank++
  }
  player.data.whiteoutRank = rank
  const porter = role === 'whiteout:porter'
  const legacy = data.getInt('WhiteoutLegacySlots')
  applyRoleBonus(player, carrySlots, winterCarry, porter)
  applyRoleBonus(player, carrySlots, winterPack, porter && (legacy >= 27 || Number(player.data.whiteoutPick3) === 2))
  applyRoleBonus(player, carrySlots, expertCarry, porter && legacy >= 30)
  applyRoleBonus(player, coldDamping, winterCold, role === 'whiteout:forester')
  if (!data.getBoolean('WhiteoutRoleHint')) {
    data.putBoolean('WhiteoutRoleHint', true)
    player.server.scheduleInTicks(30, () => {
      player.tell('§b/role §7— навыки · /progress — вехи · /camp — дом · /guide — дневник')
      if (global.winterDay(player.server) === 1) player.tell('§eПервые 3 палки · Shift + ПКМ пустой рукой по живому стволу')
    })
  }
  winterEquipment(player, false)
  sendRole(player, false)
}

// Внешность привязана к UUID. Достаточно обмена при входе и выборе профессии.
function shareSkin(player, role) {
  player.server.players.forEach(other => {
    if (other !== player) other.sendData('whiteout_skin', {id: String(player.uuid), role: role})
  })
}
PlayerEvents.loggedIn(event => {
  const player = event.player
  syncRole(player)
  event.server.players.forEach(other => {
    if (other !== player && other.data.whiteoutRole)
      player.sendData('whiteout_skin', {id: String(other.uuid), role: other.data.whiteoutRole})
  })
})
PlayerEvents.loggedOut(event => shareSkin(event.player, ''))
PlayerEvents.respawned(event => syncRole(event.player))
PlayerEvents.tick(event => {
  if (!event.player.data.whiteoutRole && event.player.age % 10 === 0) syncRole(event.player)
})

const winterDailyLimit = 50
const winterRoutines = {
  forester: 'Рубка живых деревьев +2, охота и разделка +5, рыбалка +3, 500 м на лыжах +3, добыча с вожаком +8.',
  porter: 'Блок щитом +2, убийство зомби в ближнем бою +4, 500 м с грузом на санях +4. Удар щитом +4, таран, бросок и прикрытие +6.',
  keeper: 'Топка +3 в день, урожай с тёплой грядки +4, готовка и обжиг кирпича +2, горячее блюдо +3.',
  engineer: 'Сборка +5, ремонт от 10% прочности +4, обход линии +8. Доставленный сигнал +3 напрямую или +8 через маяки.'
}

// Вложенный тег нужен и для счётчиков составных вех. Изменяем именно
// объект в сохранении, даже если у игрока ещё не было ни одного события.
global.winterProgress = player => {
  const data = player.persistentData
  if (!data.contains('WhiteoutProgress')) data.put('WhiteoutProgress', data.getCompound('WhiteoutProgress'))
  return data.getCompound('WhiteoutProgress')
}

function winterCanEarn(p) {
  return p && !p.level.isClientSide() && p.isAlive() && !p.isCreative() && !p.isSpectator() &&
    !!global.winterRoles[p.data.whiteoutRole]
}

function winterAward(player, amount) {
  const data = player.persistentData
  const prev = data.getInt('WhiteoutXP')
  const xp = Math.min(1000, prev + amount)
  if (xp <= prev) return 0
  data.putInt('WhiteoutXP', xp)
  player.data.whiteoutXP = xp
  const rank = Number(player.data.whiteoutRank)
  const skill = global.winterRoles[player.data.whiteoutRole]
  if (rank < 10 && prev < winterCosts[rank] && xp >= winterCosts[rank]) {
    syncRole(player)
    let current = Number(player.data.whiteoutRank)
    if (current > rank) player.tell('§6' + skill.name + ' · ' + winterRanks[current - 1] + ' §7· новый уровень')
    if (current < 10 && xp >= winterCosts[current]) player.tell(Text.of('§eВыбери талант · /role').clickRunCommand('/role'))
  } else sendRole(player, false)
  player.setStatusMessage('§a+' + (xp - prev) + '  §f' + skill.name + ' · ' + xp + ' опыта')
  return xp - prev
}

function winterSpent(progress, day) {
  return progress.getInt('Day') === day ? progress.getInt('Spent') : 0
}

global.winterXP = (player, key, amount, cooldown) => {
  if (!winterCanEarn(player) || player.persistentData.getInt('WhiteoutXP') >= 1000) return 0
  const progress = global.winterProgress(player)
  const day = global.winterDay(player.server)
  const spent = winterSpent(progress, day)
  if (spent >= winterDailyLimit) return 0
  const now = player.server.overworld().time
  if (cooldown > 0 && progress.getLong('Until_' + key) > now) return 0
  const gained = winterAward(player, Math.min(amount, winterDailyLimit - spent))
  if (!gained) return 0
  progress.putInt('Day', day)
  progress.putInt('Spent', spent + gained)
  if (cooldown > 0) progress.putLong('Until_' + key, now + cooldown)
  if (spent + gained === winterDailyLimit)
    player.tell(Text.of('§7Практика за сегодня 50/50. Вехи по-прежнему дают опыт · §b/progress').clickRunCommand('/progress'))
  return gained
}

function winterMilestones(id) {
  if (id === 'forester') return foresterMilestones()
  if (id === 'porter') return porterMilestones()
  if (id === 'keeper') return keeperMilestones()
  if (id === 'engineer') return engineerMilestones()
  return []
}

global.winterMilestone = (player, role, id) => {
  if (!winterCanEarn(player) || player.data.whiteoutRole !== 'whiteout:' + role) return false
  const progress = global.winterProgress(player)
  const key = 'Done_' + id
  if (progress.getBoolean(key)) return false
  const row = winterMilestones(role).find(entry => entry[0] === id)
  if (!row) return false
  progress.putBoolean(key, true)
  const gain = winterAward(player, row[3])
  player.tell(Text.of('§6Веха · ' + row[1] + (gain ? ' §a+' + gain + ' опыта' : '') + ' §b/progress').clickRunCommand('/progress'))
  return true
}

function winterCounter(p, data, id) {
  switch (id) {
    case 'front': return data.getInt('PorterMelee') + '/3'
    case 'bulwark': return data.getInt('PorterShield') + '/10'
    case 'disc': return data.getInt('PorterThrows') + '/8'
    case 'convoy': return Math.floor(data.getDouble('PorterMeters')) + '/1000 м'
    case 'skiPack': return Math.floor(data.getDouble('PackMetres')) + '/1000 м'
    case 'watch': {
      let time = p.level.getDayTime()
      if (time % 24000 < 13000 || time % 24000 >= 23000) return 'Жди ночи'
      if (data.getLong('PorterNight') !== Math.floor(time / 24000)) return 'Началась новая вахта'
      return 'Убито ' + data.getInt('PorterKills') + '/6 · отбито ' + data.getInt('PorterBlocks') + '/4'
    }
    case 'gameHook':
      return (data.getBoolean('kubejs:deer_carcass') ? '§a' : '§7') + 'Олень' +
        (data.getBoolean('kubejs:boar_carcass') ? ' §a' : ' §7') + 'Кабан'
    case 'garden':
    case 'kitchen': return data.getCompound('Keeper_' + id).size() + '/3'
    case 'outpost': return data.contains('KeeperHome') ? 'Первая печь · X ' + data.getInt('KeeperX') + ' Z ' + data.getInt('KeeperZ') : 'Сначала прогрей первый дом'
    case 'stoveWatch': return (p.level.time - data.getLong('KeeperWatchLast') <= 20 ?
      Math.floor((data.getLong('KeeperWatchLast') - data.getLong('KeeperWatchStart')) / 20) : 0) + '/60 с'
    case 'survey': return data.contains('WhiteoutSurvey') ? 'Первый маяк · ' + data.getString('WhiteoutSurvey') : 'Первый маяк ещё не отмечен'
    default: return ''
  }
}

ServerEvents.commandRegistry(event => {
  const cmd = event.commands
  const root = cmd.literal('progress')
  function show(ctx, index) {
    const p = ctx.source.getPlayerOrException()
    const skill = global.winterRoles[p.data.whiteoutRole]
    if (!skill) {
      p.tell('§eСначала выбери профессию.')
      return 0
    }
    const role = String(p.data.whiteoutRole).split(':')[1]
    const rows = winterMilestones(role)
    const progress = global.winterProgress(p)
    const day = global.winterDay(p.server)
    const rank = Number(p.data.whiteoutRank)
    const xp = Number(p.data.whiteoutXP)
    const line = Text.of('§6' + skill.name + ' · ' + winterRanks[rank - 1] + ' §f' + xp + '/1000  ')
    line.append(Text.of('§b[' + (rank < 10 && xp >= winterCosts[rank] ? 'Выбрать талант' : 'Навыки') + ']').clickRunCommand('/role'))
    if (index >= 0 && rows[index]) {
      let row = rows[index]
      let done = progress.getBoolean('Done_' + row[0])
      line.append(Text.of('\n§e' + row[1] + (done ? ' §a· выполнено' : ' §6· +' + row[3]) + '\n§f' + row[2]))
      let counter = done ? '' : winterCounter(p, progress, row[0])
      if (counter) line.append(Text.of('\n§b' + counter))
      line.append(Text.of('\n§b[Все вехи]').clickRunCommand('/progress'))
    } else {
      line.append(Text.of('\n§7День ' + day + ' · практика ' + winterSpent(progress, day) + '/' + winterDailyLimit +
        '  §b[За что дают опыт?]').clickRunCommand('/progress daily'))
      line.append(Text.of('\n§7Вехи вне лимита · нажми на название'))
      rows.forEach((row, i) => {
        let done = progress.getBoolean('Done_' + row[0])
        line.append(Text.of('\n' + (done ? '§a✓ ' : '§f' + (i + 1) + '. ') + row[1] +
          (done ? '' : ' §6+' + row[3])).clickRunCommand('/progress ' + (i + 1)))
      })
    }
    p.tell(line)
    return 1
  }
  root.executes(ctx => show(ctx, -1))
  root.then(cmd.literal('daily').executes(ctx => {
    const p = ctx.source.getPlayerOrException()
    const role = String(p.data.whiteoutRole).split(':')[1]
    if (!winterRoutines[role]) return show(ctx, -1)
    p.tell(Text.of('§6Практика · до 50 опыта за сутки зимовки\n§f' + winterRoutines[role] +
      '\n§7Первые топор, костёр и перевязочный материал дают по 10 в пределах лимита. У повторов есть перерыв.\n§b[Все вехи]').clickRunCommand('/progress'))
    return 1
  }))
  ;[1,2,3,4,5,6].forEach(n => root.then(cmd.literal(String(n)).executes(ctx => show(ctx, n - 1))))
  event.register(root)
})

const firstSkills = ['axe','camp','drink','aid','rest','fish','game','bag','cache','heater','shield',
  'sled','cargo','rod','bow','tree','pot','heat','stove','guard','soup','tea','tools']
global.winterGoal = (player, id) => {
  const role = player.data.whiteoutRole
  if (!global.winterRoles[role] || player.isCreative() || player.isSpectator()) return
  recordCampTask(player, id)
  recordSupplies(player, id)
  const data = player.persistentData
  const done = data.getCompound('WhiteoutSkills')
  if (firstSkills.includes(id) && !done.getBoolean(id)) {
    done.putBoolean(id, true)
    data.put('WhiteoutSkills', done)
    if (id === 'axe') player.tell('§eТопор рядом с бревном — 6 палок, над ним — 2 доски.')
    if (id === 'camp') player.tell('§eПоставь костёр, добавь бревно правой кнопкой и зажги розжигом.')
    if (['axe', 'camp', 'aid'].includes(id)) global.winterXP(player, id, 10, 0)
  }
  if (role === 'whiteout:forester' && id === 'tree') global.winterXP(player, id, 2, 120)
  if (role === 'whiteout:forester' && id === 'game') global.winterXP(player, id, 5, 120)
  if (role === 'whiteout:forester' && id === 'fish') global.winterXP(player, 'foresterFish', 3, 100)
  if (role === 'whiteout:porter' && id === 'guard') global.winterXP(player, id, 4, 60)
  if (role === 'whiteout:keeper' && id === 'soup') global.winterXP(player, id, 3, 600)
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
})
BlockEvents.broken(event => {
  const p = event.player
  if (p.data.whiteoutRole === 'whiteout:forester' && /^dynamictrees:.*_branch$/.test(event.block.id) &&
      (p.mainHandItem.hasTag('minecraft:axes') || p.mainHandItem.id === 'notreepunching:flint_axe')) global.winterGoal(p, 'tree')
})
EntityEvents.death('minecraft:zombie', event => {
  const player = event.source.actual
  if (player && player.isPlayer() && event.source.immediate === player) global.winterGoal(player, 'guard')
})

ServerEvents.commandRegistry(event => {
  const root = event.commands.literal('role')
  root.then(event.commands.literal('gear').executes(ctx => {
    const p = ctx.source.getPlayerOrException()
    if (!winterEquipment(p, true)) return 0
    sendRole(p, false)
    return 1
  }))
  winterForks.forEach(n => {
    const level = event.commands.literal(String(n))
    ;[1, 2].forEach(side => level.then(event.commands.literal(String(side)).executes(ctx => {
      const p = ctx.source.getPlayerOrException()
      const skill = global.winterRoles[p.data.whiteoutRole]
      if (!skill || p.isSpectator() || !p.isAlive() || Number(p.data.whiteoutRank) !== Number(n) - 1 ||
          p.persistentData.getInt('WhiteoutXP') < winterCosts[n - 1] || p.persistentData.getInt('WhiteoutPick' + n)) return 0
      if (Number(n) === 10 && winterForks.filter(i => Number(p.data['whiteoutPick' + i]) === Number(side)).length < 2) return 0
      p.persistentData.putInt('WhiteoutPick' + n, side)
      syncRole(p)
      p.tell('§6' + winterRanks[n - 1] + ' · ' + skill.tree[n - 1][side - 1][0])
      sendRole(p, true)
      return 1
    })))
    root.then(level)
  })
  event.register(root.executes(ctx => {
    const p = ctx.source.getPlayerOrException()
    if (!global.winterRoles[p.data.whiteoutRole]) return 0
    sendRole(p, true)
    return 1
  }))
})

// Тестируем через тот же syncRole, что при обычном выборе навыка.
ServerEvents.commandRegistry(event => {
  const cmd = event.commands
  const root = cmd.literal('roletest').requires(source => source.hasPermission(2))
  const roles = Object.keys(global.winterRoles)
  const testSlots = Java.loadClass('nuparu.tinyinv.world.inventory.SlotUtils')
  const RoleTestTag = Java.loadClass('net.minecraft.nbt.CompoundTag')
  const backup = 'WhiteoutRoleBackup'
  const fields = ['WhiteoutProfession', 'WhiteoutXP', 'WhiteoutGearDay', 'WhiteoutLegacySlots', 'WhiteoutProgress', 'WhiteoutSkills']
    .concat(winterForks.map(n => 'WhiteoutPick' + n))

  function panel(p) {
    const d = p.data
    const skill = global.winterRoles[d.whiteoutRole]
    const picks = winterForks.map(n => Number(d['whiteoutPick' + n])).filter(side => side)
    const branch = !picks.length ? '' : picks.every(side => side === picks[0])
      ? ' · ' + (picks[0] === 1 ? 'левая' : 'правая') : ' · смешанная'
    const line = Text.of('§6Тест ролей · ' + skill.name + ' · ' + d.whiteoutRank + ' ур.' + branch + '\n')
    function link(title, action) {
      line.append(Text.of('[' + title + '] ').green().clickRunCommand('/roletest ' + action))
    }
    roles.forEach(role => link(global.winterRoles[role].name, role.split(':')[1] + ' ' + (d.whiteoutRank || 1)))
    line.append(Text.of('\n'))
    winterCosts.forEach((cost, i) => link(i + 1, 'level ' + (i + 1)))
    line.append(Text.of('\n'))
    link('Левая', 'level ' + d.whiteoutRank + ' left')
    link('Правая', 'level ' + d.whiteoutRank + ' right')
    link('Выбрать самому', 'level ' + d.whiteoutRank + ' manual')
    line.append(Text.of('\n'))
    if (p.persistentData.contains(backup)) link('Вернуть персонажа', 'restore')
    else line.append(Text.of('§7Исходные навыки сохранятся. Вещи не откатываются.'))
    p.tell(line)
  }

  function change(ctx, role, rank, mode) {
    const p = ctx.source.getPlayerOrException()
    const d = p.data
    const data = p.persistentData
    if (!p.isCreative()) {
      p.tell('§eДля теста ролей включи творческий режим.')
      return 0
    }
    if (!global.winterRoles[d.whiteoutRole]) {
      p.tell('§eСначала выбери основную профессию.')
      return 0
    }
    if (!role) {
      panel(p)
      return 1
    }
    if (!p.isAlive() || d.guardFlight || d.guardRam || d.guardPassenger || p.isPassenger()) {
      p.tell('§eЗаверши приём, дождись щита и освободи транспорт.')
      return 0
    }
    const restore = role === 'restore'
    const original = data.getCompound(backup)
    if (restore && !data.contains(backup)) {
      p.tell('§7Нет сохранённой роли.')
      return 0
    }
    if (role === 'level') role = d.whiteoutRole
    const target = restore ? original : new RoleTestTag()
    if (!restore) {
      if (data.contains(backup) && role === d.whiteoutRole) {
        target.put('WhiteoutProgress', data.getCompound('WhiteoutProgress'))
        target.put('WhiteoutSkills', data.getCompound('WhiteoutSkills'))
      }
      target.putString('WhiteoutProfession', role)
      target.putInt('WhiteoutXP', winterCosts[rank - 1])
      let side = mode === 'right' ? 2 : 1
      winterForks.forEach(n => {
        if (n > rank || mode === 'manual') return
        if (!mode && role === d.whiteoutRole) side = Number(d['whiteoutPick' + n]) || side
        // Для финального таланта нужны два предыдущих выбора этой ветки.
        if (n === 10 && winterForks.filter(i => target.getInt('WhiteoutPick' + i) === side).length < 2)
          side = 3 - side
        target.putInt('WhiteoutPick' + n, side)
      })
    }
    if (d.whiteoutRole === 'whiteout:porter') {
      let limit = target.getString('WhiteoutProfession') !== 'whiteout:porter' ? 18 :
        Math.max(target.getInt('WhiteoutLegacySlots'), target.getInt('WhiteoutPick3') === 2 ? 27 : 24)
      for (let i = 9; i < 36; i++) {
        let item = p.inventory.getItem(i)
        if (testSlots.normalizeSlotId(i) >= limit && !item.isEmpty() && item.id !== 'tinyinv:fake_item') {
          p.tell('§eПереложи вещи из дополнительных ячеек Силача перед сменой.')
          return 0
        }
      }
    }
    if (!data.contains(backup)) {
      fields.forEach(key => { if (data.contains(key)) original.put(key, data.get(key)) })
      data.put(backup, original)
    }
    fields.forEach(key => {
      if (target.contains(key)) data.put(key, target.get(key))
      else data.remove(key)
    })
    syncRole(p)
    if (restore) {
      data.remove(backup)
      p.tell('§aВосстановлено · ' + global.winterRoles[d.whiteoutRole].name + ' · ' + d.whiteoutRank + ' ур. · ' + d.whiteoutXP + ' опыта')
    } else if (mode === 'manual') sendRole(p, true)
    else panel(p)
    return 1
  }

  root.executes(ctx => change(ctx))
  root.then(cmd.literal('restore').executes(ctx => change(ctx, 'restore')))
  roles.concat(['level']).forEach(role => {
    const job = cmd.literal(role.split(':').pop())
    winterCosts.forEach((cost, i) => {
      const n = i + 1
      const level = cmd.literal(String(n)).executes(ctx => change(ctx, role, n))
      ;['left', 'right', 'manual'].forEach(mode => {
        level.then(cmd.literal(mode).executes(ctx => change(ctx, role, n, mode)))
      })
      job.then(level)
    })
    root.then(job)
  })
  event.register(root)
})
