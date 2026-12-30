ServerEvents.recipes(event => {
  // Оба варианта кремня дают один нож. Уже созданные ножи Farmer's Delight по-прежнему работают.
  event.replaceOutput({ id: 'farmersdelight:flint_knife' }, 'farmersdelight:flint_knife', 'notreepunching:flint_knife')
  event.replaceInput({ id: 'farmersdelight:cooking_pot' }, 'minecraft:wooden_shovel', 'notreepunching:flint_shovel')
  // Вертел проверяет ванильный костёр и при установке, и во время жарки.
  event.remove({ output: 'butchersdelight:roaster' })
})

ServerEvents.recipes(event => {
  // Достаточно миски, снега и огня. Одна порция возвращает одну миску.
  event.shapeless('kubejs:broth_base', ['kubejs:snow_bowl', 'minecraft:bone'])
  event.shapeless('kubejs:berry_mix', ['kubejs:snow_bowl', 'minecraft:sweet_berries'])
  event.campfireCooking('farmersdelight:bone_broth', 'kubejs:broth_base').cookingTime(600)
  event.campfireCooking('kubejs:berry_tea', 'kubejs:berry_mix').cookingTime(300)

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
  const daily = role === 'whiteout:porter' ? 10 : role === 'whiteout:ascetic' ? 6 : 8
  player.causeFoodExhaustion(4 * daily / 1200)
})
