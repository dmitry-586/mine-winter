const WinterClass = Java.loadClass('net.trashelemental.starting_classes.capability.PlayerClassHelper')
const WinterModifier = Java.loadClass('net.minecraft.world.entity.ai.attributes.AttributeModifier')
const WinterOperation = Java.loadClass('net.minecraft.world.entity.ai.attributes.AttributeModifier$Operation')
const WinterUuid = Java.loadClass('java.util.UUID')
const carrySlots = Java.loadClass('nuparu.tinyinv.init.ModAttributes').SLOTS.get()
const coldDamping = Java.loadClass('com.momosoftworks.coldsweat.util.registries.ModAttributes').COLD_DAMPENING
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
  const goals = Object.assign({}, winterGoals, global.winterRoles[role].goals)
  const count = Object.keys(goals).filter(id => done.getBoolean(id)).length
  return { done: done, goals: goals, count: count, rank: winterRank(count) }
}

function winterRank(count) {
  return count >= 7 ? 3 : count >= 3 ? 2 : 1
}

const winterCarry = new WinterModifier(WinterUuid.fromString('fcfb1af1-27f0-472c-bbc1-99ef06d68027'),
  'WHITEOUT carry', 6, WinterOperation.ADDITION)
const winterPack = new WinterModifier(WinterUuid.fromString('7111aa6d-2f72-49ab-ab44-d5484c86f710'),
  'WHITEOUT porter', 3, WinterOperation.ADDITION)
const winterCold = new WinterModifier(WinterUuid.fromString('95366742-b40d-4551-afe1-0e61e879bf61'),
  'WHITEOUT cold', 0.15, WinterOperation.ADDITION)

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
  const rank = winterRecord(player, role).rank
  applyRoleBonus(player, carrySlots, winterPack, role === 'whiteout:porter' && rank >= 2)
  applyRoleBonus(player, carrySlots, winterCarry, role === 'whiteout:porter')
  applyRoleBonus(player, coldDamping, winterCold, role === 'whiteout:forester')
  player.sendData('whiteout_role', { role: role, rank: rank })
  player.data.whiteoutRank = rank
  if (!player.data.whiteoutRole && !player.persistentData.getBoolean('WhiteoutRoleHint')) {
    player.server.scheduleInTicks(30, () => {
      player.tell('§b/role §7— навыки и дела на зимовку')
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
  const record = winterRecord(player, role)
  if (!record.goals[id] || record.done.getBoolean(id)) return
  record.done.putBoolean(id, true)
  player.persistentData.put('WhiteoutSkills', record.done)
  const count = record.count + 1
  const rank = winterRank(count)
  if (rank > record.rank) {
    syncRole(player)
    const skill = global.winterRoles[role]
    const bonus = rank === 2 ? 'II  §f' + skill.second : 'III  §f' + skill.third
    player.tell('§6' + skill.name + ' · ' + bonus + '  §b/role')
  }
  player.setStatusMessage('§a✓ ' + record.goals[id] + '  §f' + count + '/10  §b/role')
}

const winterCrafts = {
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
    player.give(Item.of('firstaid:plaster', player.data.whiteoutRank >= 2 ? 2 : 1))
  }
})

ServerEvents.commandRegistry(event => {
  event.register(event.commands.literal('role').executes(ctx => {
    const player = ctx.source.getPlayerOrException()
    const role = player.data.whiteoutRole
    const skill = global.winterRoles[role]
    if (!skill) return 0
    const record = winterRecord(player, role)
    const pages = [[], [], []]
    function line(page, text, color) {
      pages[page].push({text: text + '\n', color: color})
    }
    line(0, skill.name + ' · ' + ['I', 'II', 'III'][record.rank - 1], 'dark_red')
    line(0, 'Дела  ' + record.count + ' из 10', 'dark_gray')
    for (let i = 1; i <= 2; i++) {
      let active = record.rank > i
      line(0, '\n' + (i === 1 ? 'II · 3 дела' : 'III · 7 дел'), active ? 'dark_green' : 'dark_blue')
      line(0, i === 1 ? skill.second : skill.third, active ? 'dark_green' : 'black')
    }
    line(0, '\nКаждое дело один раз. Список дальше →', 'dark_gray')
    function checklist(title, goals) {
      line(1, title, 'dark_red')
      Object.keys(goals).forEach(id => {
        let done = record.done.getBoolean(id)
        line(1, (done ? '✓ ' : '· ') + goals[id], done ? 'dark_green' : 'black')
      })
    }
    checklist('Дела на зимовку', winterGoals)
    checklist(skill.job, skill.goals)
    line(2, 'На старте', 'dark_red')
    skill.pros.forEach(text => line(2, text, 'dark_green'))
    line(2, '\nЦена выбора', 'dark_red')
    skill.cons.forEach(text => line(2, text, 'black'))
    line(2, '\nНовые бонусы заменяют прежние.', 'dark_gray')
    player.sendData('whiteout_skills', { pages: pages.map(lines => JSON.stringify({text: '', extra: lines})) })
    return 1
  }))
})

// Возвращаем только реально списанную единицу. Сломанную кирку не восстанавливаем.
BlockEvents.broken(event => {
  const player = event.player
  if (player.data.whiteoutRole !== 'whiteout:keeper' || player.isCreative()) return
  if (Math.random() >= (player.data.whiteoutRank >= 2 ? 0.35 : 0.2)) return
  const pick = player.mainHandItem
  if ((!pick.hasTag('minecraft:pickaxes') && pick.id !== 'notreepunching:flint_pickaxe') || !event.block.hasTag('minecraft:mineable/pickaxe')) return
  const wear = pick.damageValue
  player.server.scheduleInTicks(1, () => {
    if (!pick.isEmpty() && pick.damageValue === wear + 1) pick.damageValue = wear
  })
})
