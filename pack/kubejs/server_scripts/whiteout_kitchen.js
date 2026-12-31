ServerEvents.recipes(event => {
  // Оба варианта кремня дают один нож. Уже созданные ножи Farmer's Delight по-прежнему работают.
  event.replaceOutput({ id: 'farmersdelight:flint_knife' }, 'farmersdelight:flint_knife', 'notreepunching:flint_knife')
  // По вертикали остаются ножи No Tree Punching. Рядом — кухонные.
  function kitchenKnife(name, material) {
    const id = 'farmersdelight:' + name + '_knife'
    event.shaped(id, ['MS'], { M: material, S: 'minecraft:stick' }).id(id)
  }
  kitchenKnife('iron', '#forge:ingots/iron')
  kitchenKnife('golden', 'minecraft:gold_ingot')
  kitchenKnife('diamond', 'minecraft:diamond')
  event.replaceInput({ id: 'farmersdelight:cooking_pot' }, 'minecraft:wooden_shovel', 'notreepunching:flint_shovel')
  // У походной печи есть отдельный рецепт с незажжённым костром.
  event.remove({ id: 'farmersdelight:stove' })
  // Вертел проверяет ванильный костёр и при установке, и во время жарки.
  event.remove({ output: 'butchersdelight:roaster' })
})

ServerEvents.recipes(event => {
  // Достаточно миски, снега и огня. Одна порция возвращает одну миску.
  event.shapeless('kubejs:broth_base', ['kubejs:snow_bowl', 'minecraft:bone'])
  event.shapeless('kubejs:berry_mix', ['kubejs:snow_bowl', 'minecraft:sweet_berries'])
  event.campfireCooking('farmersdelight:bone_broth', 'kubejs:broth_base').cookingTime(600)
  event.campfireCooking('kubejs:berry_tea', 'kubejs:berry_mix').cookingTime(300)

  event.smelting('farmersdelight:bone_broth', 'kubejs:broth_base').cookingTime(200)
  event.smelting('kubejs:berry_tea', 'kubejs:berry_mix').cookingTime(200)
  event.campfireCooking('minecraft:bread', 'farmersdelight:wheat_dough').cookingTime(600)
  event.campfireCooking('farmersdelight:smoked_ham', 'farmersdelight:ham').cookingTime(600)
  event.smelting('minecraft:sugar', 'minecraft:beetroot').id('whiteout:beet_sugar')

  // Только виды без собственной жарки. В forge:raw_fishes входят и ломтики.
  // Время и опыт те же, что у филе Aquaculture. Нож даёт до двух порций.
  function fryFish(type, ticks) {
    event.custom({
      type: 'minecraft:' + type, category: 'food', ingredient: { tag: 'whiteout:whole_fish' },
      result: 'aquaculture:fish_fillet_cooked', experience: 0.35, cookingtime: ticks
    }).id('whiteout:whole_fish_' + type)
  }
  fryFish('campfire_cooking', 600)
  fryFish('smelting', 200)
  fryFish('smoking', 100)

  function pot(id, ingredients, dish) {
    event.custom({
      type: 'farmersdelight:cooking', cookingtime: 200, experience: 1,
      ingredients: ingredients.map(value => value.startsWith('#') ? { tag: value.slice(1) } : { item: value }),
      recipe_book_tab: 'meals', result: { item: 'farmersdelight:' + dish }
    }).id('whiteout:' + id)
  }
  pot('venison_stew', ['naturalist:venison', 'minecraft:potato', 'minecraft:carrot'], 'beef_stew')
  pot('duck_soup', ['naturalist:duck', 'minecraft:carrot', '#forge:salad_ingredients', '#forge:vegetables'], 'chicken_soup')
  pot('fillet_stew', ['aquaculture:fish_fillet_raw', 'farmersdelight:tomato_sauce', '#forge:crops/onion'], 'fish_stew')
})

// 1200 игровых секунд в сутках. Каждые 4 единицы истощения расходуют 1 очко сытости.
// Штатный расход сначала тратит насыщение. Вышедшие из игры ничего не теряют.
PlayerEvents.tick(event => {
  const player = event.player
  if (player.age % 20 !== 0 || !player.isAlive() || player.isCreative() || player.isSpectator()) return
  if (player.level.getDifficulty().getId() === 0) return
  const role = player.data.whiteoutRole
  const path = Number(player.data.whiteoutPath)
  const master = Number(player.data.whiteoutRank) >= 5
  let daily = 8
  if (role === 'whiteout:porter') daily = path === 2 ? (master ? 8 : 8.8) : 10
  if (role === 'whiteout:ascetic') daily = path === 2 ? (master ? 4 : 5) : 6
  player.causeFoodExhaustion(4 * daily / 1200)
})

// Скудный запас на случай старта без животных. Шесть блоков и шесть
// единиц прочности за порцию. Лимит общий для всех ножей одного игрока.
BlockEvents.rightClicked(event => {
  const { player, block, item } = event
  if (!player.isShiftKeyDown() || player.isCreative() || player.isSpectator() || !item.hasTag('forge:tools/knives')) return
  if (!['minecraft:dirt', 'minecraft:grass_block', 'primalwinter:snowy_dirt'].includes(block.id)) return
  if (String(player.level.dimension) !== 'minecraft:overworld' || !player.mayBuild()) return
  const day = global.winterDay(player.server)
  const data = player.persistentData
  const used = data.getInt('RootDay') === day ? data.getInt('RootsDug') : 0
  if (used >= 12) {
    player.setStatusMessage('На сегодня хватит поисков. Попробуй завтра.')
  } else {
    block.set('minecraft:coarse_dirt')
    item.hurtAndBreak(1, player, p => p.broadcastBreakEvent(event.hand))
    data.putInt('RootDay', day)
    data.putInt('RootsDug', used + 1)
    if ((used + 1) % 6 === 0) {
      player.give('minecraft:potato')
      player.setStatusMessage('Картофель · запеки на огне или посади в теплице')
    } else {
      player.setStatusMessage('Ищешь клубни  ' + (used % 6 + 1) + '/6')
    }
  }
  event.cancel()
})
