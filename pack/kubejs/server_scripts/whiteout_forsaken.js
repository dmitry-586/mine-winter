ServerEvents.highPriorityData(event => {
  // Оставляем готовые шаблоны Forsaken с основанием до 15 × 19 блоков.
  function homes(kind, variants, cellars) {
    const pool = 'forsaken:homes/' + kind
    const names = cellars ? variants.concat(variants.map(name => name + '_with_cellar')) : variants
    event.addJson('forsaken:worldgen/template_pool/homes/' + kind, {
      fallback: 'minecraft:empty',
      elements: names.map(name => ({
        weight: 1,
        element: {
          location: pool + '/' + name, processors: pool, projection: 'rigid',
          element_type: kind === 'turf' ? 'minecraft:single_pool_element' : 'minecraft:legacy_single_pool_element'
        }
      }))
    })
  }

  const small = ['small1', 'small2', 'small3']
  const medium = small.concat(['medium1', 'medium2', 'medium3'])
  homes('turf', small.concat(['medium2']), false)
  // В snowy/medium1 есть встроенный угольный блок.
  homes('snowy', small.concat(['medium2', 'medium3']), true)
  homes('spruce', medium, false)
  homes('oak', medium.concat(['medium4', 'medium5']), true)

  // Опциональные дымоходы содержат до двух блоков угля на дом.
  // Выбираем предусмотренный модом вариант без трубы.
  const chimneys = ['oak', 'spruce', 'snowy']
  chimneys.forEach(kind => {
    event.addJson('forsaken:worldgen/template_pool/homes/decoration/' + kind + '/chimney/throat', {
      fallback: 'minecraft:empty',
      elements: [{ weight: 1, element: { element_type: 'minecraft:empty_pool_element' } }]
    })
  })

  // У Forsaken варианты 1 и 2 содержат места под тайники. Сохраняем исходный вес пустого места.
  function decor(pool, folder, processor, count, skip) {
    const base = 'forsaken:homes/decoration/'
    const elements = [{ weight: 150, element: { element_type: 'minecraft:empty_pool_element' } }]
    for (let i = 1; i <= count; i++) {
      if (skip.includes(i)) continue
      elements.push({
        weight: i <= 2 ? 4 : 1,
        element: {
          location: base + folder + '/' + i, processors: base + processor,
          projection: 'rigid', element_type: 'minecraft:single_pool_element'
        }
      })
    }
    event.addJson('forsaken:worldgen/template_pool/homes/decoration/' + pool, {
      fallback: 'minecraft:empty', elements: elements
    })
  }

  // Пропускаем сломанные рамки, ванильные костры и кузницу с лавой.
  decor('turf/floor', 'turf/f', 'turf', 11, [8, 10])
  decor('spruce/floor', 'spruce/f', 'spruce', 16, [3, 7, 14])
  decor('cellar/oak', 'cellar', 'cellar/oak', 33, [12, 16])
  decor('cellar/snowy', 'cellar', 'cellar/snowy', 33, [12, 16])

  // Один бросок на тайник. Все пять исходов равновероятны, первый оставляет тайник пустым.
  function cache(table, items) {
    const entries = [{ type: 'minecraft:empty' }]
    items.forEach(item => entries.push({ type: 'minecraft:item', name: item }))
    event.addJson('forsaken:loot_tables/' + table, {
      type: 'minecraft:chest', pools: [{ rolls: 1, entries: entries }]
    })
  }

  cache('junk/book', ['minecraft:paper', 'minecraft:feather', 'minecraft:string', 'firstaid:plaster'])
  cache('junk/food/butcher', ['minecraft:bone', 'minecraft:rabbit_hide', 'minecraft:leather', 'minecraft:bowl'])
  cache('junk/food/drinks', ['minecraft:glass_bottle', 'minecraft:bowl', 'minecraft:stick', 'minecraft:glass_bottle'])
  cache('junk/food/icy', ['minecraft:bone', 'minecraft:bowl', 'minecraft:string', 'minecraft:cod'])
  cache('junk/food/plains', ['minecraft:bowl', 'minecraft:bone', 'minecraft:wheat_seeds', 'minecraft:potato'])
  cache('junk/food/spruce', ['minecraft:bowl', 'minecraft:bone', 'minecraft:brown_mushroom', 'minecraft:sweet_berries'])
  cache('junk/jewels', ['minecraft:string', 'minecraft:flint', 'minecraft:iron_nugget', 'firstaid:plaster'])
  cache('junk/overgrown', ['minecraft:stick', 'minecraft:string', 'minecraft:bone', 'notreepunching:plant_fiber'])
  cache('valuable/forge', ['minecraft:charcoal', 'minecraft:flint', 'minecraft:iron_nugget', 'hardcore_torches:unlit_torch'])
  cache('valuable/paint', ['minecraft:paper', 'minecraft:string', 'minecraft:glass_bottle', 'firstaid:plaster'])
})
