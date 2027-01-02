JEIEvents.hideItems(event => {
  event.hide(/^sophisticatedbackpacks:(?!backpack$|copper_backpack$|iron_backpack$).+/)
  event.hide(/^simplytents:(?!tent$).+/)
  event.hide(/^comforts:(?!sleeping_bag_).+/)
})

ItemEvents.tooltip(event => {
  event.add('walkietalkies:walkie_talkie', [
    'Выберите одну частоту. Для текста — /radio.',
    'Дальность в блоках — 1500 в ясную погоду, 800 в метель, 350 в WHITEOUT.'
  ])
  event.add(/^snowyspirit:sled_/, [
    'ПКМ с сундуком займёт место пассажира. Боковые сумки оставляют его свободным.',
    'Для эвакуации нажми ПКМ с бинтом по пустым саням рядом с раненым.'
  ])
  event.add('simplytents:tent', 'Ставь на ровном месте. Под крышей меньше ветра, но нужен огонь.')
  event.add(/^comforts:sleeping_bag_/, [
    'ПКМ — выбрать время подъёма.',
    'Можно спать в броне даже днём.',
    'Восстановит выносливость до 70.',
    'Точка возрождения не изменится.'
  ])
  event.add('map_atlases:atlas', [
    'Держи на панели. M — открыть, J — личная метка.',
    'ПКМ по флагу — общая метка. Для расширения добавляй пустые карты.'
  ])
})

ItemEvents.tooltip(event => {
  event.add('walkietalkies:walkie_talkie', '/relay · сигналы на своей частоте через путевые маяки')
  event.add('map_atlases:atlas', '/route · общие маяки, расстояние и направление')
  event.add('kubejs:engineer_beacon', 'ПКМ ключом · включить. Сверху можно поставить флаг для атласа.')
  event.add('kubejs:engineer_bench', 'ПКМ монтажным ключом · выбрать изделие в чате')
})
