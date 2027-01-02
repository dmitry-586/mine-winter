const forestWolfClass = Java.loadClass('net.minecraft.world.entity.animal.Wolf')
const forestItemClass = Java.loadClass('net.minecraft.world.entity.item.ItemEntity')
const forestStack = Java.loadClass('net.minecraft.world.item.ItemStack')
const forestMonster = Java.loadClass('net.minecraft.world.entity.monster.Monster')
const forestAid = Java.loadClass('ichttt.mods.firstaid.common.util.CommonUtils')
const forestGun = Java.loadClass('com.tacz.guns.api.entity.IGunOperator')
const forestSpeed = Java.loadClass('net.minecraft.world.entity.ai.attributes.Attributes').MOVEMENT_SPEED
const forestModifier = Java.loadClass('net.minecraft.world.entity.ai.attributes.AttributeModifier')
const forestMultiply = Java.loadClass('net.minecraft.world.entity.ai.attributes.AttributeModifier$Operation').MULTIPLY_TOTAL
const forestSkis = new forestModifier(Java.loadClass('java.util.UUID').fromString('ccdf405f-ba8b-46c9-8ee8-f040c4c62e79'),
  'WHITEOUT skis', 0.4, forestMultiply)
const forestComponent = Java.loadClass('net.minecraft.network.chat.Component')

function foresterMilestones() {
  return [
    ['closeHunt', 'Ближняя охота', 'Добей взрослого оленя, кабана или утку прямым ударом или вожаком по свистку.', 100],
    ['gameHook', 'Мясной запас', 'Разделай на крюке и оленя, и кабана.', 110],
    ['stormSignal', 'Сигнал в пурге', 'В метель или WHITEOUT открой новую бочку зимнего маршрута или доведи вожака до союзника по /dog find.', 110],
    ['alpha', 'Верный друг', 'С V уровня приручи вожака или позови своего через /dog back.', 130],
    ['bringGame', 'Апорт', 'Получи от вожака тушу оленя, кабана или утки.', 130],
    ['skiPack', 'Дальняя тропа', 'С VII уровня пройди на лыжах суммарно 1 км с идущим рядом вожаком (до 16 м).', 140]
  ]
}

function forestName(name) {
  // Клиент узнаёт вожака по ключу перевода. Сама кличка остаётся без служебного префикса.
  return forestComponent.translatableWithFallback('whiteout.wolf', name)
}
const forestNames = { buran: 'Буран', taiga: 'Тайга', sever: 'Север', laika: 'Лайка' }

// Разбираем небольшие группы только в окрестностях игроков. Именных питомцев и щенков не трогаем.
function forestPack(p) {
  const wild = []
  p.level.getEntitiesOfClass(forestWolfClass, p.boundingBox.inflate(72, 24, 72)).forEach(w => {
    if (w.isAlive() && !w.isTame() && !w.isBaby() && !w.isLeashed() && !w.persistentData.getBoolean('WhiteoutFollower') &&
        (!w.hasCustomName() || w.persistentData.getBoolean('WhiteoutAlpha'))) wild.push(w)
  })
  while (wild.length) {
    let group = [wild.pop()]
    for (let i = 0; i < group.length; i++) {
      for (let j = wild.length - 1; j >= 0; j--) {
        if (group[i].distanceToSqr(wild[j]) <= 16*16) group.push(wild.splice(j, 1)[0])
      }
    }
    let chosen = group.length < 2 ? null : group.find(w => w.persistentData.getBoolean('WhiteoutAlpha')) || group[0]
    group.forEach(w => {
      if ((w === chosen) === w.persistentData.getBoolean('WhiteoutAlpha')) return
      w.persistentData.putBoolean('WhiteoutAlpha', w === chosen)
      w.setCustomName(w === chosen ? forestName('Вожак') : null)
    })
  }
}

// Номера принадлежат миру. Выгрузка чанка и выход хозяина не освобождают место.
function forestOwners(p) {
  const root = p.server.persistentData
  if (!root.contains('WhiteoutPack')) root.put('WhiteoutPack', new forestNBT())
  return root.getCompound('WhiteoutPack')
}

function forestDogs(p) {
  const pack = forestOwners(p)
  const dogs = []
  for (let i of [1, 2]) {
    let key = String(p.uuid) + '/' + i
    if (!pack.hasUUID(key)) continue
    let dog = p.level.getEntity(pack.getUUID(key))
    if (!dog || !dog.isAlive() || !dog.isOwnedBy(p) || dog.isPassenger() || dog.isLeashed()) continue
    // В старых мирах признак вожака был частью самой клички.
    if (dog.hasCustomName() && dog.getCustomName().getString().startsWith('◆ ')) {
      dog.setCustomName(forestName(dog.getCustomName().getString().substring(2)))
    }
    dogs.push(dog)
  }
  return dogs.sort((a, b) => a.distanceToSqr(p) - b.distanceToSqr(p))
}

function forestTame(p, name) {
  const meat = p.data.wildOffhand ? p.offHandItem : p.mainHandItem
  if (!forestSkill(p, 5) || !p.data.wildWolf || !meat.hasTag('whiteout:dog_meat')) {
    p.tell('Сначала присядь и нажми ПКМ мясом по вожаку. До выбора имени держи мясо в руке.')
    return 0
  }
  const dog = p.level.getEntity(forestUUID.fromString(String(p.data.wildWolf)))
  if (!dog || !dog.isAlive() || dog.isTame() || !dog.persistentData.getBoolean('WhiteoutAlpha') ||
      dog.distanceToSqr(p) > 25 || !p.hasLineOfSight(dog)) {
    p.tell('Подойди к вожаку с мясом.')
    return 0
  }
  const pack = forestOwners(p)
  const id = String(p.uuid) + '/'
  const key = !pack.contains(id + 1) ? id + 1 : id + 2
  if (pack.contains(key) || (key === id + 2 && !forestSkill(p, 10, 2))) {
    p.tell('Для второго вожака нужен навык «Своя стая».')
    return 0
  }
  // После приручения вся оставшаяся стая доступна обычным игрокам.
  p.level.getEntitiesOfClass(forestWolfClass, dog.boundingBox.inflate(16)).forEach(w => {
    if (w !== dog && !w.isTame() && !w.hasCustomName() && dog.distanceToSqr(w) <= 256) w.persistentData.putBoolean('WhiteoutFollower', true)
  })
  dog.tame(p)
  dog.setTarget(null)
  dog.setOrderedToSit(false)
  dog.setCustomName(forestName(name))
  dog.setHealth(dog.getMaxHealth())
  dog.persistentData.putString('WhiteoutSlot', key)
  pack.putUUID(key, dog.uuid)
  if (!p.isCreative()) meat.shrink(1)
  p.data.wildWolf = ''
  global.winterMilestone(p, 'forester', 'alpha')
  p.tell('§a' + name + ' теперь с тобой. §fСделай свисток из меди и нити. Команды · /dog')
  return 1
}

function forestStore(dog, stack) {
  const bag = dog.persistentData.getList('WhiteoutBag', 10)
  if (bag.size() >= 6 || !stack.getItem().canFitInsideContainerItems() ||
      /backpack|bundle|shulker_box|pouch|satchel/.test(stack.id) ||
      (stack.nbt && stack.nbt.contains('BlockEntityTag'))) return false
  bag.add(stack.save(new forestNBT()))
  dog.persistentData.put('WhiteoutBag', bag)
  return true
}

function forestBag(p, dog, item) {
  const data = dog.persistentData
  if (!data.contains('WhiteoutBag')) {
    if (item.id !== 'minecraft:chest' || !forestSkill(p, 6, 2)) return false
    data.put('WhiteoutBag', data.getList('WhiteoutBag', 10))
    global.trailGear(dog, null)
    if (!p.isCreative()) item.shrink(1)
    p.setStatusMessage('Вьюк · 6 мест · палка переключает сбор')
    return true
  }
  const bag = data.getList('WhiteoutBag', 10)
  if (item.id === 'minecraft:stick') {
    data.putBoolean('WhiteoutPause', !data.getBoolean('WhiteoutPause'))
    p.setStatusMessage(data.getBoolean('WhiteoutPause') ? 'Сбор выключен' : 'Сбор включён')
    return true
  }
  if (item.isEmpty()) {
    if (!bag.isEmpty()) {
      let stack = forestStack.of(bag.getCompound(bag.size() - 1))
      bag.remove(bag.size() - 1)
      p.give(stack)
    }
  } else if (forestSkill(p, 6, 2) && forestStore(dog, item)) item.shrink(item.count)
  else {
    p.setStatusMessage('Вьюк полон или эта вещь не помещается')
    return true
  }
  p.setStatusMessage('Вьюк · ' + data.getList('WhiteoutBag', 10).size() + '/6')
  return true
}

global.forestWolf = (p, wolf, item, offhand) => {
  if (!wolf.isTame()) {
    if (!forestSkill(p, 5) || !p.isShiftKeyDown() || !item.hasTag('whiteout:dog_meat')) {
      p.setStatusMessage('Вожак · Лесник V · присядь с мясом')
      return true
    }
    p.data.wildWolf = String(wolf.uuid)
    p.data.wildOffhand = !!offhand
    let line = Text.of('Открой чат и выбери кличку\n')
    Object.keys(forestNames).forEach(key => line.append(Text.of('[' + forestNames[key] + '] ').green().clickRunCommand('/dog ' + key)))
    line.append(Text.of('\n[Своё имя]').gold().clickSuggestCommand('/dog name '))
    p.tell(line)
    return true
  }
  if (!wolf.isOwnedBy(p)) return item.id === 'minecraft:name_tag'
  if (item.id === 'minecraft:name_tag' && item.hasCustomHoverName()) {
    wolf.setCustomName(forestName(item.getHoverName().getString()))
    if (!p.isCreative()) item.shrink(1)
    return true
  }
  if (p.isShiftKeyDown() && forestBag(p, wolf, item)) return true
  const hungry = wolf.persistentData.getBoolean('WhiteoutHungry')
  const fish = item.id !== 'minecraft:pufferfish' && (item.hasTag('whiteout:whole_fish') ||
    item.hasTag('forge:raw_fishes') || item.hasTag('forge:cooked_fishes') ||
    item.id === 'aquaculture:fish_fillet_cooked' || item.id === 'aquaculture:fish_fillet_raw')
  if (!fish && !item.hasTag('whiteout:dog_meat')) return false
  const food = item.getFoodProperties(wolf)
  if (!hungry && wolf.getHealth() >= wolf.getMaxHealth()) {
    if (!fish && food && food.isMeat()) return false
    p.setStatusMessage('Пёс сыт и здоров')
    return true
  }
  wolf.persistentData.remove('WhiteoutHungry')
  wolf.heal(food ? Math.max(3, food.getNutrition()) : 3)
  if (!p.isCreative()) item.shrink(1)
  p.setStatusMessage(hungry ? 'Пёс снова готов к охоте' : 'Пёс подкрепился')
  return true
}

EntityEvents.death('minecraft:wolf', event => {
  const dog = event.entity
  const data = dog.persistentData
  if (!data.contains('WhiteoutSlot')) return
  forestOwners(dog).remove(data.getString('WhiteoutSlot'))
  data.remove('WhiteoutSlot')
  if (data.contains('WhiteoutBag')) {
    let bag = data.getList('WhiteoutBag', 10)
    data.remove('WhiteoutBag')
    dog.block.popItem(Item.of('minecraft:chest'))
    for (let i = 0; i < bag.size(); i++) dog.block.popItem(forestStack.of(bag.getCompound(i)))
  }
  if (data.contains('WhiteoutFetch')) dog.block.popItem(forestStack.of(data.getCompound('WhiteoutFetch')))
})

// Вещи другого игрока не трогаем. Хозяин может бросить тушу своему псу.
function forestCarcass(id) {
  return !!forestCuts[id] || ['butchersdelight:dead_cow', 'butchersdelight:deadpig',
    'butchersdelight:deadsheep', 'butchersdelight:deadgoat'].includes(id)
}

function forestFetchable(drop, p, log) {
  if (!drop.isAlive()) return false
  const tag = drop.nbt
  if (log && tag.contains('Thrower')) return false
  for (let key of ['Thrower', 'Owner']) {
    if (tag.hasUUID(key) && !tag.getUUID(key).equals(p.uuid)) return false
  }
  return true
}

function forestGather(dog, p) {
  const data = dog.persistentData
  if (!data.contains('WhiteoutBag') || data.getBoolean('WhiteoutPause') || dog.distanceToSqr(p) > 100 ||
      data.getList('WhiteoutBag', 10).size() >= 6 || !forestSkill(p, 6, 2)) return
  dog.level.getEntitiesOfClass(forestItemClass, dog.boundingBox.inflate(3)).forEach(drop => {
    if (drop.age < 10) return
    let stack = drop.getItem()
    let log = stack.hasTag('minecraft:logs')
    if (!log && !forestCarcass(stack.id)) return
    if (forestFetchable(drop, p, log) && dog.hasLineOfSight(drop) && forestStore(dog, stack)) drop.discard()
  })
}

function forestOrder(dog, mode, target) {
  const data = dog.persistentData
  const job = new forestNBT()
  job.putString('Mode', mode)
  job.putLong('End', dog.level.time + (mode === 'home' ? 12000 : 1600))
  if (target) job.putUUID('Target', target.uuid)
  data.put('WhiteoutOrder', job)
  dog.setOrderedToSit(false)
  dog.setTarget(null)
}

function forestStop(dog, p, message) {
  dog.persistentData.remove('WhiteoutOrder')
  dog.navigation.stop()
  forestGoal.direct(dog, dog.goalSelector, 0)
  if (message) p.setStatusMessage(message)
}

function forestFind(p) {
  let nearest = 128*128
  let result = null
  p.level.players.forEach(other => {
    let dist = p.distanceToSqr(other)
    if (other === p || other.isSpectator() || !other.isAlive() || dist > nearest) return
    let model = forestAid.getDamageModel(other)
    if ((model && model.canBeRescued()) || other.data.winterSignal > p.level.time) {
      nearest = dist
      result = other
    }
  })
  if (result) return result
  const cx = Math.floor(p.x / 16)
  const cz = Math.floor(p.z / 16)
  // Только block entities уже загруженных чанков, без поиска структур и чтения лута.
  for (let x = cx - 8; x <= cx + 8; x++) {
    for (let z = cz - 8; z <= cz + 8; z++) {
      let chunk = p.level.getChunkSource().getChunkNow(x, z)
      if (!chunk) continue
      chunk.getBlockEntities().forEach((pos, entity) => {
        let dist = forestDistance(p, pos)
        if (dist > nearest || !entity.persistentData.contains('WhiteoutTrail') ||
            entity.persistentData.getBoolean('Found/' + p.uuid)) return
        result = pos
        nearest = dist
      })
    }
  }
  return result
}

function forestStormFind(p) {
  const phase = p.server.persistentData.getCompound('WhiteoutWeather').getString('Phase')
  if (phase === 'blizzard' || phase === 'whiteout') global.winterMilestone(p, 'forester', 'stormSignal')
}

BlockEvents.rightClicked('minecraft:barrel', event => {
  const b = event.block.entity
  if (!event.player.isSpectator() && !event.player.isShiftKeyDown() && b && b.persistentData.contains('WhiteoutTrail')) {
    if (!b.persistentData.getBoolean('Found/' + event.player.uuid)) forestStormFind(event.player)
    b.persistentData.putBoolean('Found/' + event.player.uuid, true)
    b.setChanged()
  }
})

function forestCall(p, mode) {
  if (!forestSkill(p, 5)) return 0
  const dogs = forestDogs(p)
  if (!dogs.length) {
    p.setStatusMessage('Нужен свой вожак поблизости · без поводка и вне транспорта')
    return 0
  }
  if (mode === 'back') {
    dogs.forEach(dog => forestOrder(dog, 'back'))
    global.winterMilestone(p, 'forester', 'alpha')
    p.setStatusMessage('Ко мне!')
    return 1
  }
  const dog = dogs.find(w => !w.persistentData.contains('WhiteoutOrder') && !w.isOrderedToSit())
  if (!dog) {
    p.setStatusMessage('Подними пса или отзови его · Shift + свисток')
    return 0
  }
  if (mode === 'home') {
    if (!forestSkill(p, 8, 2) || !p.persistentData.contains('WhiteoutTrailHome')) {
      p.setStatusMessage('Нужна «Дорога домой» · Shift + свисток по постели')
      return 0
    }
    forestOrder(dog, mode)
    dog.persistentData.getCompound('WhiteoutOrder').putInt('Step', p.persistentData.getList('WhiteoutTrailHome', 10).size() - 1)
    p.setStatusMessage('Иди за псом')
    return 1
  }
  if (mode === 'find') {
    if (!forestSkill(p, 9, 2)) {
      p.setStatusMessage('Нужен навык «Поиск пропавших»')
      return 0
    }
    if (p.data.forestNextFind > p.level.time) return 0
    p.data.forestNextFind = p.level.time + 80
    let found = forestFind(p)
    if (!found) {
      p.setStatusMessage('В пределах 128 м нет сигнала или новой бочки')
      return 0
    }
    if (found instanceof forestPos) {
      forestOrder(dog, 'cache')
      dog.persistentData.getCompound('WhiteoutOrder').put('Point', forestPoint(found))
    } else forestOrder(dog, 'find', found)
    p.setStatusMessage('След найден · ' + forestDirection(p, found))
    return 1
  }

  let target = p.rayTrace(32).entity
  let action = ''
  if (target && global.winterGame.includes(target.type) && forestPrey(target) && target.health < target.getMaxHealth()) action = 'hunt'
  else if (target && ['naturalist:duck', 'minecraft:rabbit'].includes(target.type) && forestSkill(p, 8, 1) && forestPrey(target)) {
    if (dog.persistentData.getBoolean('WhiteoutHungry')) {
      p.setStatusMessage('Дай псу мясо или рыбу без Shift')
      return 0
    }
    action = 'small'
  } else if (target && ['naturalist:deer', 'naturalist:boar'].includes(target.type) && forestSkill(p, 6, 1) && forestPrey(target)) action = 'drive'
  if (!action) {
    let nearest = 4096
    p.level.getEntitiesOfClass(forestMob, p.boundingBox.inflate(64, 16, 64)).forEach(m => {
      let dist = m.distanceToSqr(p)
      if (dist > nearest || !global.winterGame.includes(m.type) || !forestPrey(m) || m.health >= m.getMaxHealth()) return
      nearest = dist
      target = m
      action = 'hunt'
    })
    p.level.getEntitiesOfClass(forestItemClass, p.boundingBox.inflate(64, 16, 64)).forEach(drop => {
      let dist = drop.distanceToSqr(p)
      if (dist > nearest || !forestCarcass(drop.getItem().id) || !forestFetchable(drop, p)) return
      nearest = dist
      target = drop
      action = 'fetch'
    })
  }
  if (!action) {
    p.setStatusMessage('Рядом нет подранка или туши · /dog')
    return 0
  }
  forestOrder(dog, action, target)
  p.setStatusMessage(action === 'drive' ? 'Пёс заходит за зверя' : 'Пёс взял след')
  return 1
}

ServerEvents.commandRegistry(event => {
  const command = event.commands.literal('dog')
  const names = Java.loadClass('com.mojang.brigadier.arguments.StringArgumentType')
  ;['name', 'rename'].forEach(action => command.then(event.commands.literal(action)
    .then(event.commands.argument('name', names.greedyString()).executes(ctx => {
      const p = ctx.source.getPlayerOrException()
      if (p.isSpectator() || !p.isAlive()) return 0
      const name = String(names.getString(ctx, 'name')).trim()
      if (!/^[А-Яа-яЁёA-Za-z0-9][А-Яа-яЁёA-Za-z0-9 -]{0,19}$/.test(name)) {
        p.tell('Кличка до 20 знаков. Подойдут буквы, цифры, пробел и дефис.')
        return 0
      }
      if (action === 'name') return forestTame(p, name)
      const dog = forestDogs(p)[0]
      if (!dog || dog.distanceToSqr(p) > 25 || !p.hasLineOfSight(dog)) {
        p.tell('Подойди к своему вожаку и сними поводок.')
        return 0
      }
      dog.setCustomName(forestName(name))
      p.tell('Теперь ближайшего пса зовут ' + name)
      return 1
    }))))
  Object.keys(forestNames).forEach(key => command.then(event.commands.literal(key).executes(ctx =>
    forestTame(ctx.source.getPlayerOrException(), forestNames[key]))))
  ;['home', 'find', 'back', 'sos'].forEach(mode => command.then(event.commands.literal(mode).executes(ctx => {
    let p = ctx.source.getPlayerOrException()
    if (p.isSpectator() || !p.isAlive()) return 0
    if (mode === 'sos') {
      p.data.winterSignal = p.level.time + 1200
      p.setStatusMessage('На минуту тебя можно найти с псом')
      return 1
    }
    return forestCall(p, mode)
  })))
  event.register(command.executes(ctx => {
    ctx.source.getPlayerOrException().tell('§aВожак · Лесник V\n§fShift + ПКМ мясом — приручить · /dog name Буран\n/dog rename Север — сменить кличку ближнего пса\nПКМ свистком — по следу. Shift — ко мне.\n/dog home — к постели · /dog find — на поиски\n/dog back — ко мне · /dog sos — подать сигнал на минуту')
    return 1
  }))
})

ItemEvents.rightClicked('naturalist:whistle', event => {
  const p = event.player
  if (!p.level.isClientSide() && forestSkill(p, 5) && String(event.hand) === 'MAIN_HAND' &&
      !p.getCooldowns().isOnCooldown(event.item.item)) {
    forestCall(p, p.isShiftKeyDown() ? 'back' : 'hunt')
    p.addItemCooldown(event.item.item, 15)
  }
})

BlockEvents.rightClicked(event => {
  const { player, block } = event
  if (player.mainHandItem.id !== 'naturalist:whistle' || !forestSkill(player, 8, 2) || !player.isShiftKeyDown() ||
      (!block.hasTag('minecraft:beds') && !block.id.startsWith('comforts:sleeping_bag_'))) return
  if (String(event.hand) !== 'MAIN_HAND') {
    event.cancel()
    return
  }
  player.addItemCooldown(player.mainHandItem.item, 15)
  const path = player.persistentData.getList('WhiteoutTrailHome', 10)
  path.clear()
  path.add(forestPoint(player.blockPosition()))
  player.persistentData.put('WhiteoutTrailHome', path)
  player.setStatusMessage('Путь начинается здесь · /dog home')
  event.cancel()
})

function forestReturn(dog, p) {
  const data = dog.persistentData
  if (dog.distanceToSqr(p) > 6) {
    forestWalk(dog, p, 1.4)
    return
  }
  forestStop(dog, p, '')
  if (data.contains('WhiteoutFetch')) {
    let stack = forestStack.of(data.getCompound('WhiteoutFetch'))
    data.remove('WhiteoutFetch')
    if (forestCuts[stack.id]) global.winterMilestone(p, 'forester', 'bringGame')
    p.give(stack)
    p.setStatusMessage('Вожак принёс добычу')
    global.winterXP(p, 'retrieval', 8, 400)
  }
}

function forestDrive(dog, p, target, job) {
  const dx = target.x - p.x
  const dz = target.z - p.z
  const r = Math.max(1, Math.sqrt(dx*dx + dz*dz))
  if (r <= 12) {
    forestWalk(dog, { x: target.x + dz*6/r, y: target.y, z: target.z - dx*6/r }, 1.4)
    job.putString('Mode', 'wait')
    job.putLong('End', dog.level.time + 80)
    p.setStatusMessage('Пёс отошёл в сторону')
    return
  }
  const flank = !job.getBoolean('Behind')
  const side = flank && (dog.x - p.x) * dx + (dog.z - p.z) * dz < r*r ? 8 : 0
  const behind = { x: target.x + (dx*4 + dz*side)/r, y: target.y, z: target.z + (dz*4 - dx*side)/r }
  if (!forestWalk(dog, behind, 1.55) && forestDistance(dog, behind) > 9) {
    forestStop(dog, p, 'Пёс не нашёл обхода')
    return
  }
  target.persistentData.putLong('WhiteoutDriven', p.level.time + 20)
  if (forestDistance(dog, behind) <= 9) job.putBoolean('Behind', true)
  if (job.getBoolean('Behind')) {
    forestGoal.direct(target, target.goalSelector, 16)
    forestWalk(target, p, 1.15)
  }
}

function forestGuide(dog, p, job, mode, target) {
  if (mode === 'home') {
    let path = p.persistentData.getList('WhiteoutTrailHome', 10)
    let step = job.getInt('Step')
    while (step >= 0 && forestDistance(dog, forestBlock(path.getCompound(step))) <= 6) step--
    if (step < 0) return forestStop(dog, p, 'Это место привала')
    job.putInt('Step', step)
    target = forestBlock(path.getCompound(step))
  } else if (mode === 'cache') target = forestBlock(job.getCompound('Point'))
  else if (!target || !target.isAlive() || target.isSpectator() ||
      !(target.data.winterSignal > p.level.time || forestAid.getDamageModel(target).canBeRescued())) {
    return forestStop(dog, p, 'Сигнал пропал')
  }
  if (forestDistance(dog, target) <= 6) {
    if (mode === 'find' && dog.distanceToSqr(p) <= 64) forestStormFind(p)
    return forestStop(dog, p, 'Нашёл!')
  }
  if (dog.distanceToSqr(p) > 64) {
    dog.navigation.stop()
    return
  }
  if (!forestWalk(dog, target, 1.05)) {
    dog.navigation.stop()
    p.setStatusMessage('Пёс ждёт обхода · ' + forestDirection(p, target))
  }
}

function forestRun(dog, p) {
  const data = dog.persistentData
  if (!data.contains('WhiteoutOrder')) {
    if (data.contains('WhiteoutFetch')) forestReturn(dog, p)
    else if (!dog.isOrderedToSit()) forestGather(dog, p)
    return
  }
  const job = data.getCompound('WhiteoutOrder')
  const mode = job.getString('Mode')
  if (dog.isOrderedToSit() || p.level.time > job.getLong('End')) return forestStop(dog, p, '')
  forestGoal.direct(dog, dog.goalSelector, 24)
  const target = job.hasUUID('Target') ? dog.level.getEntity(job.getUUID('Target')) : null
  if (mode === 'wait') return
  if (mode === 'back') return forestReturn(dog, p)
  if (['cache','home','find'].includes(mode)) return forestGuide(dog, p, job, mode, target)
  if (mode === 'pickup') {
    let spot = forestBlock(job.getCompound('Point'))
    let found = null
    dog.level.getEntitiesOfClass(forestItemClass, new lureBox(spot).inflate(3)).forEach(drop => {
      if (forestFetchable(drop, p) && drop.getItem().id === job.getString('Drop')) found = drop
    })
    if (!found) return forestStop(dog, p, 'Добычи нет')
    forestOrder(dog, 'fetch', found)
    return
  }
  if (!target || !target.isAlive() || dog.distanceToSqr(target) > 96*96) return forestStop(dog, p, 'След потерян')
  if (mode === 'drive') return forestDrive(dog, p, target, job)
  if (dog.distanceToSqr(target) > 5 || !dog.hasLineOfSight(target)) {
    if (mode === 'fetch') {
      let distance = dog.distanceToSqr(target)
      if (!job.contains('Best') || distance < job.getDouble('Best') - 0.25) {
        job.putDouble('Best', distance)
        job.putLong('Progress', p.level.time)
      } else if (p.level.time - job.getLong('Progress') >= 160) {
        return forestStop(dog, p, 'Вожак не может пройти к туше')
      }
    }
    forestWalk(dog, target, 1.55)
    return
  }
  if (mode === 'fetch') {
    if (!forestFetchable(target, p)) return forestStop(dog, p, 'След потерян')
    if (data.contains('WhiteoutFetch')) return forestOrder(dog, 'back')
    data.put('WhiteoutFetch', target.getItem().save(new forestNBT()))
    target.discard()
    forestOrder(dog, 'back')
    return
  }
  if (!forestPrey(target)) return forestStop(dog, p, 'След потерян')
  const rabbit = target.type === 'minecraft:rabbit'
  if (rabbit) target.persistentData.putBoolean('WhiteoutRabbit', true)
  target.attack(p.damageSources().playerAttack(p), 8)
  if (target.isAlive()) {
    if (rabbit) target.persistentData.remove('WhiteoutRabbit')
    return
  }
  if (mode === 'small') data.putBoolean('WhiteoutHungry', true)
  job.putString('Mode', 'pickup')
  job.put('Point', forestPoint(target.blockPosition()))
  job.putString('Drop', rabbit ? 'minecraft:rabbit' : 'kubejs:' + target.type.split(':')[1] + '_carcass')
}

function forestRescue(p, dogs, model) {
  const data = p.persistentData
  let held = data.getInt('WhiteoutDogHelp')
  if (!dogs.length || dogs[0].distanceToSqr(p) >= 9) {
    if (held < 100) data.remove('WhiteoutDogHelp')
    if (dogs.length) forestWalk(dogs[0], p, 1.5)
    return
  }
  const helper = dogs[0]
  helper.setTarget(null)
  helper.navigation.stop()
  forestGoal.direct(helper, helper.goalSelector, 20)
  if (dogs.length > 1 && forestSkill(p, 10, 2)) {
    let guard = dogs[1]
    let foe = null
    let nearest = 36
    if (guard.distanceToSqr(p) <= 36) {
      p.level.getEntitiesOfClass(forestMonster, p.boundingBox.inflate(6)).forEach(mob => {
        let d = p.distanceToSqr(mob)
        if (d <= nearest && mob.isAlive() && guard.hasLineOfSight(mob)) {
          nearest = d
          foe = mob
        }
      })
    }
    guard.setOrderedToSit(false)
    guard.setTarget(foe)
    if (!foe && guard.distanceToSqr(p) > 9) forestWalk(guard, p, 1.4)
  }
  if (held >= 100) return
  held = held ? Math.min(held + 10, 100) : 1
  if (held === 100) {
    let tag = model.serializeNBT()
    tag.putInt('unconsciousTicks', model.getUnconsciousTicks() + 900)
    tag.putInt('unconsciousMaxTicks', tag.getInt('unconsciousMaxTicks') + 900)
    model.deserializeNBT(tag)
    forestAid.syncDamageModel(p)
    p.tell('§aВожак согревает тебя · +45 секунд на спасение')
  }
  data.putInt('WhiteoutDogHelp', held)
}

function forestSki(p) {
  const active = forestSkill(p, 7)
  if (p.data.skisReady !== active || p.tags.contains('WhiteoutSkis') !== active) {
    p.data.skisReady = active
    if (active) p.addTag('WhiteoutSkis')
    else p.removeTag('WhiteoutSkis')
    p.sendData('whiteout_skis', {active: active})
  }
  const stat = p.getAttribute(forestSpeed)
  let skiing = false
  if (active && p.isSprinting() && p.onGround() && !p.isInWater() && !p.isPassenger() && !p.isUsingItem()) {
    let b = p.level.getBlock(p.blockPosition())
    skiing = (b.id.includes('snow') || b.down.id.includes('snow')) && p.level.canSeeSky(b.up.pos) &&
      !forestGun.fromLivingEntity(p).getSynIsAiming()
  }
  if (skiing && !stat.hasModifier(forestSkis)) stat.addTransientModifier(forestSkis)
  if (!skiing && stat.hasModifier(forestSkis)) stat.removeModifier(forestSkis.getId())

  // Не соединяем отрезки после остановки, смены мира или телепорта.
  let last = p.data.forestSkiPoint
  let now = skiing && !p.isCreative() && p.mayBuild() && String(p.level.dimension) === 'minecraft:overworld'
    ? { x: p.x, z: p.z, tick: p.age } : false
  p.data.forestSkiPoint = now
  if (!now || !last || now.tick - last.tick !== 4) return
  let metres = Math.sqrt(Math.pow(now.x - last.x, 2) + Math.pow(now.z - last.z, 2))
  if (metres <= 0 || metres > 4) return
  let progress = global.winterProgress(p)
  let distance = progress.getDouble('SkiMetres') + metres
  progress.putDouble('SkiMetres', distance % 500)
  if (distance >= 500) global.winterXP(p, 'ski', 3, 0)
  let together = progress.getDouble('PackMetres')
  if (together < 1000 && p.data.forestPackUntil >= now.tick) {
    progress.putDouble('PackMetres', together + metres)
    if (together + metres >= 1000) global.winterMilestone(p, 'forester', 'skiPack')
  }
}

PlayerEvents.tick(event => {
  const p = event.player
  if (p.age % 4 === 0 && (p.data.whiteoutRole === 'whiteout:forester' || p.data.skisReady || p.tags.contains('WhiteoutSkis'))) forestSki(p)
  if (p.age % 10 || String(p.level.dimension) !== 'minecraft:overworld' || !p.isAlive() || p.isSpectator()) return
  if (p.age % 80 === 0) forestPack(p)
  if (!forestSkill(p, 5)) return
  const dogs = forestDogs(p)
  if (p.data.forestSkiPoint) {
    p.data.forestPackUntil = dogs.some(dog => !dog.isOrderedToSit() && dog.distanceToSqr(p) <= 256) ? p.age + 10 : 0
  }
  const model = forestAid.getDamageModel(p)
  if (model && model.canBeRescued() && model.isCriticalDowned()) {
    forestRescue(p, dogs, model)
    return
  }
  p.persistentData.remove('WhiteoutDogHelp')
  dogs.forEach(dog => forestRun(dog, p))
  if (forestSkill(p, 8, 2) && p.persistentData.contains('WhiteoutTrailHome') &&
      !dogs.some(dog => dog.persistentData.getCompound('WhiteoutOrder').getString('Mode') === 'home')) {
    let path = p.persistentData.getList('WhiteoutTrailHome', 10)
    if (forestDistance(p, forestBlock(path.getCompound(path.size() - 1))) >= 16) {
      if (path.size() === 256) path.remove(1)
      path.add(forestPoint(p.blockPosition()))
    }
  }
})
