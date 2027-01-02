// Короткие подписи, которые видны в мире, в инвентаре и на экране сна.
ClientEvents.lang('ru_ru', event => {
  function names(prefix, entries) {
    Object.keys(entries).forEach(key => event.add(prefix + key, entries[key]))
  }

  names('somnia.gui.', {
    fatigue: 'Усталость %s', wts_title: 'Когда проснуться?', cancel: 'Отмена',
    reset_spawn: 'Сменить спавн', no_reset_spawn: 'Оставить спавн',
    select_wake_time: 'Выбрать время подъёма', time_midnight: 'Полночь',
    time_after_midnight: 'После полуночи', time_before_midnight: 'До полуночи',
    time_before_sunrise: 'До рассвета', time_mid_sunrise: 'На рассвете', time_after_sunrise: 'После рассвета',
    time_early_morning: 'Раннее утро', time_mid_morning: 'Утро', time_late_morning: 'До полудня',
    time_noon: 'Полдень', time_early_afternoon: 'После полудня', time_mid_afternoon: 'Днём',
    time_late_afternoon: 'Под вечер', time_before_sunset: 'До заката',
    time_mid_sunset: 'На закате', time_after_sunset: 'После заката'
  })

  names('firstaid.gui.', {
    left_arm: 'Л. рука', right_arm: 'П. рука', left_leg: 'Л. нога', right_leg: 'П. нога',
    left_foot: 'Л. стопа', right_foot: 'П. стопа',
    crawl_hint: 'Можно медленно ползти', prompt_action_execute: 'добить', prompt_action_rescue: 'спасти',
    execute_progress: 'Добивание %s из %s с', execute_other: 'Ты добил игрока %s.', execute_received: 'Тебя добил %s.',
    healing_progress: 'Лечение %s из %s с', healing_prompt_title: 'Обработать рану',
    healing_prompt_detail: 'Удерживай %1$s в течение %3$s с. Место травмы — %2$s.',
    healing_selection_cleared: 'Выбери часть тела ещё раз.',
    // Заголовок попадает на голову модели. Пустую строку KubeJS не принимает.
    healthscreen: '\u200b',
    medicine_progress: '%1$s · %2$s из %3$s с', medicine_prompt_title: 'Применить лекарство',
    medicine_prompt_detail: '%2$s · удерживай %1$s в течение %3$s с.',
    tutorial: 'Первая помощь', unconscious_hint: 'Пока ты без сознания, осмотреть травмы нельзя.',
    'pain.mild': 'слабая', 'pain.moderate': 'умеренная', 'pain.severe': 'сильная',
    'pain.extreme': 'острая', 'pain.critical': 'нестерпимая',
    'status.pain': 'Боль — %s', 'status.pain_relieved': 'Боль — %s (ослаблена)',
    'status.pain_suppressed': 'Боль заглушена', 'status.painkiller': 'Действует обезболивающее',
    'status.adrenaline': 'Адреналин — %s', 'status.suppression': 'Адреналин — %s',
    'status.addiction_decrease': 'Зависимость ослабевает', 'status.addiction_increase': 'Зависимость растёт',
    'status.addiction_ultra_increase': 'Зависимость резко усилилась', 'status.withdrawal_darkness': 'Ломка · темнеет в глазах',
    'status.withdrawal_pain': 'Ломка · боль', 'status.withdrawal_nausea': 'Ломка · тошнота',
    'status.withdrawal_slowness': 'Ломка · замедление', 'status.withdrawal_weakness': 'Ломка · слабость'
  })
  names('firstaid.gui.adrenaline.', { low: 'низкий', medium: 'средний', high: 'высокий' })
  names('firstaid.gui.suppression.', { low: 'низкий', medium: 'средний', high: 'высокий' })
  names('item.firstaid.', {
    adrenaline_injector: 'Шприц с адреналином', morphine_injector: 'Шприц с морфином',
    painkillers: 'Обезболивающее', defibrillator: 'Дефибриллятор'
  })
  names('firstaid.tooltip.', {
    healer: 'Всего сердец — %s. Половина сердца за %s.',
    painkillers: 'Начинает действовать через %s. Облегчает боль на %s.',
    morphine: 'Через %s снимает боль на %s и даёт регенерацию на %s.',
    morphine_injector: 'Через %s снимает боль на %s и даёт регенерацию на %s. Две дозы.',
    adrenaline_injector: 'Поднимает адреналин, ослабляет боль и даёт поглощение на %2$s.'
  })

  names('block.hardcore_torches.', {
    stove: 'Походная печь', hardcore_campfire: 'Костёр', lit_soul_torch: 'Горящий факел душ',
    unlit_soul_torch: 'Незажжённый факел душ', lit_soul_lantern: 'Горящий фонарь душ', unlit_soul_lantern: 'Погашенный фонарь душ'
  })
  names('item.hardcore_torches.', {
    fire_starter: 'Набор для розжига', unlit_campfire: 'Незажжённый костёр',
    stove: 'Походная печь', hardcore_campfire: 'Костёр'
  })
  event.add('item.exhausted.hiking', 'Походные ботинки')
  names('item.tacz.', { modern_kinetic_gun: 'Ружьё', ammo: 'Патроны', attachment: 'Деталь оружия' })
  names('block.tacz.', { workbench_a: 'Оружейный стол', workbench_b: 'Оружейный стол', workbench_c: 'Оружейный стол' })
  // Старые предметы Simply Tents доступны только в перенесённых мирах.
  const tentColors = {
    white: 'белый', orange: 'оранжевый', magenta: 'пурпурный', light_blue: 'голубой',
    yellow: 'жёлтый', lime_green: 'лаймовый', pink: 'розовый', grey: 'серый',
    light_grey: 'светло-серый', cyan: 'бирюзовый', purple: 'фиолетовый', blue: 'синий',
    brown: 'коричневый', green: 'зелёный', red: 'красный', black: 'чёрный'
  }
  Object.keys(tentColors).forEach(color => {
    const suffix = ['white', 'orange', 'magenta', 'yellow', 'lime_green', 'pink', 'light_grey', 'purple', 'red'].includes(color)
    const half = suffix ? 'half_tent_' + color : color + '_half_tent'
    event.add('item.simplytents.' + half + '_on_hand', 'Свёрток полупалатки · ' + tentColors[color])
    event.add('item.simplytents.' + color + '_tenton_hand', 'Свёрток палатки · ' + tentColors[color])
    event.add('item.simplytents.' + color + '_tent_roof_on_hand', 'Тент · ' + tentColors[color])
  })
  event.add('item.simplytents.brown_tent_corner_on_han', 'Угол палатки · коричневый')
  names('item.simplytents.', { tent_clamp: 'Зажим для палаток', tent_lock: 'Замок для палатки' })
  const tents = {
    tent: ['Походная палатка', 'Вход с двух сторон.'],
    wall_tent: ['Односкатная палатка', 'С одной открытой стороной.'],
    zip_tent: ['Палатка на молнии', 'Вход можно закрыть.'],
    roof_tent: ['Тент', 'Навес без стен.']
  }
  const packTent = ' Чтобы свернуть, присядь и нажми ПКМ пустой рукой.'
  Object.keys(tents).forEach(id => {
    const tent = tents[id]
    const sizes = id === 'roof_tent' ? ['Двойной тент', 'Большой тент'] :
      ['Двухместная ' + tent[0].toLowerCase(), 'Большая ' + tent[0].toLowerCase()]
    const prefixes = ['', 'duo_', 'large_']
    prefixes.forEach((prefix, i) => {
      event.add('block.simplytents.' + prefix + id, i === 0 ? tent[0] : sizes[i - 1])
      event.add('tooltip.simplytents.' + prefix + id, tent[1] + packTent)
    })
  })
  names('block.simplytents.', {
    tipi_tent: 'Типи', small_tipi_tent: 'Малый типи', yurt_tent: 'Юрта',
    canvas_wall_block: 'Тканевая перегородка', zip_canvas_wall_block: 'Перегородка на молнии'
  })
  names('tooltip.simplytents.', {
    frame: 'Каркас — ', trim: 'Отделка — ', contents: 'Внутри',
    tent_clamp: 'Нажми ПКМ по двум соседним палаткам, чтобы соединить их. Shift + ПКМ разъединяет.',
    tent_lock: 'ПКМ по палатке закрывает замок. Дать доступ — /simplytents trust <игрок>.',
    canvas_wall_block: 'Сворачивается вместе с соседней палаткой.',
    zip_canvas_wall_block: 'ПКМ открывает и закрывает проход.' + packTent,
    tipi_tent: 'Просторное укрытие с закрывающимся входом.' + packTent,
    small_tipi_tent: 'Компактное укрытие с закрывающимся входом.' + packTent,
    yurt_tent: 'Круглое укрытие с закрывающимся входом.' + packTent
  })
  names('tooltip.simplytents.trim_material.', {
    amethyst_shard: 'Аметист', copper_ingot: 'Медь', diamond: 'Алмаз', emerald: 'Изумруд', gold_ingot: 'Золото',
    iron_ingot: 'Железо', lapis_lazuli: 'Лазурит', nether_brick: 'Незерский кирпич', netherite_ingot: 'Незерит',
    quartz: 'Кварц', redstone: 'Редстоун'
  })
  names('message.simplytents.', {
    no_space: 'Здесь мало места для палатки.', no_containers_in_tent: 'Внутри палатки нельзя ставить контейнеры.',
    camp_locked: 'Другую палатку в лагере запер кто-то ещё.',
    camp_too_large: 'В лагере слишком много палаток. Вместе можно свернуть до %s.',
    clamp_linked: 'Палатки соединены. Теперь их можно свернуть вместе.',
    clamp_not_linked: 'Палатка ни с чем не соединена.', clamp_not_touching: 'Палатки должны соприкасаться.',
    clamp_selected: 'Теперь нажми на соседнюю палатку.', clamp_unlinked: 'Палатка отсоединена от лагеря.',
    container_limit: 'В этой палатке уже достигнут лимит контейнеров (%s).',
    lock_not_owner: 'Это чужая палатка.', locked: 'Палатка заперта.', locked_break: 'Палатка заперта.',
    locked_pickup: 'Палатка заперта.', unlocked: 'Палатка открыта.', state_locked: 'заперта', state_unlocked: 'открыта',
    trust_added: 'Теперь у %s есть доступ к палатке.', trust_already: 'У %s уже есть доступ к палатке.',
    trust_list: 'Есть доступ — %s', trust_list_empty: 'Доступ к палатке никому не выдан.',
    trust_missing: 'У %s нет доступа к палатке.', trust_removed: 'У %s больше нет доступа к палатке.',
    trust_no_tent: 'Посмотри на палатку и повтори команду.', trust_not_owner: 'Это чужая палатка.',
    trust_players_only: 'Эту команду может выполнить только игрок.', trust_state: 'Палатка %s.'
  })
  event.add('primalwinter.subtitle.wind', 'Завывает ветер')
  names('block.primalwinter.snowy_', {
    dirt: 'Земля под снегом', coarse_dirt: 'Каменистая земля под снегом', dirt_path: 'Заметённая тропа',
    andesite: 'Андезит под снегом', diorite: 'Диорит под снегом', granite: 'Гранит под снегом',
    gravel: 'Гравий под снегом', stone: 'Камень под снегом', mud: 'Грязь под снегом',
    sand: 'Песок под снегом', red_sand: 'Красный песок под снегом', vine: 'Заснеженные лианы',
    mangrove_roots: 'Мангровые корни под снегом', muddy_mangrove_roots: 'Грязные мангровые корни под снегом',
    terracotta: 'Терракота под снегом', orange_terracotta: 'Оранжевая терракота под снегом',
    light_gray_terracotta: 'Светло-серая терракота под снегом', brown_terracotta: 'Коричневая терракота под снегом',
    red_terracotta: 'Красная терракота под снегом', white_terracotta: 'Белая терракота под снегом',
    yellow_terracotta: 'Жёлтая терракота под снегом'
  })
  const trees = {
    oak: 'дуба', dark_oak: 'тёмного дуба', spruce: 'ели', birch: 'берёзы', acacia: 'акации',
    jungle: 'тропического дерева', cherry: 'вишни', mangrove: 'мангрового дерева'
  }
  Object.keys(trees).forEach(id => {
    event.add('block.primalwinter.snowy_' + id + '_log', 'Заснеженный ствол ' + trees[id])
    event.add('block.primalwinter.snowy_' + id + '_leaves', (id === 'spruce' ? 'Заснеженная хвоя ' : 'Заснеженная листва ') + trees[id])
  })

  names('item.notreepunching.', {
    iron_knife: 'Железный нож', gold_knife: 'Золотой нож', diamond_knife: 'Алмазный нож', netherite_knife: 'Незеритовый нож',
    iron_saw: 'Железная пила', gold_saw: 'Золотая пила', diamond_saw: 'Алмазная пила', netherite_saw: 'Незеритовая пила',
    iron_mattock: 'Железная мотыга-топор', gold_mattock: 'Золотая мотыга-топор',
    diamond_mattock: 'Алмазная мотыга-топор', netherite_mattock: 'Незеритовая мотыга-топор',
    flint_knife: 'Кремнёвый нож', flint_shard: 'Осколок кремня', flint_shovel: 'Кремнёвая лопата',
    flint_pickaxe: 'Кремнёвая кирка', flint_hoe: 'Кремнёвая мотыга', flint_axe: 'Кремнёвый топор',
    plant_fiber: 'Растительное волокно', plant_string: 'Растительная нить', fire_starter: 'Набор для розжига',
    clay_brick: 'Сырой кирпич', clay_tool: 'Гончарный инструмент', ceramic_bucket: 'Керамическое ведро',
    ceramic_water_bucket: 'Керамическое ведро воды', ceramic_small_vessel: 'Керамический сосуд', macuahuitl: 'Макуавитль'
  })
  names('block.notreepunching.', {
    ceramic_large_vessel: 'Большой керамический сосуд', clay_bucket: 'Необожжённое ведро',
    clay_flower_pot: 'Необожжённый цветочный горшок', clay_large_vessel: 'Большой глиняный сосуд',
    clay_small_vessel: 'Малый глиняный сосуд', clay_worked: 'Мятая глина', stone_loose_rock: 'Камешек',
    granite_loose_rock: 'Кусок гранита', andesite_loose_rock: 'Кусок андезита', diorite_loose_rock: 'Кусок диорита',
    sandstone_loose_rock: 'Кусок песчаника', red_sandstone_loose_rock: 'Кусок красного песчаника'
  })
  names('notreepunching.advancements.story.', {
    'root.title': 'Дерево кулаком не срубишь', 'root.description': 'Для рубки дерева понадобится топор.',
    'knapping.title': 'Первый скол', 'knapping.description': 'Ударь кремнем по камню, чтобы получить осколки.',
    'plant_fiber.title': 'Растительное волокно', 'plant_fiber.description': 'Срежь траву кремнёвым ножом.',
    'flint_axe.title': 'Первый топор', 'flint_axe.description': 'Сделай кремнёвый топор, чтобы рубить деревья.',
    'flint_pickaxe.title': 'Первая кирка', 'flint_pickaxe.description': 'Сделай кремнёвую кирку.'
  })
  event.add('walkietalkies.tooltip.ptt', 'В слоте или инвентаре — удерживай %s для передачи.')
  event.add('notreepunching.subtitle.knapping', 'Стук камней')
  names('item.butchersdelight.', {
    dead_cow: 'Туша коровы', deadchiken: 'Тушка курицы', deadpig: 'Туша свиньи',
    deadgoat: 'Туша козы', deadsheep: 'Туша овцы', deadllama: 'Туша ламы',
    cow_hide: 'Коровья шкура', sheephide: 'Овчина', goat_fur: 'Козья шкура', cleaver: 'Тесак'
  })
  const rabbits = ['black', 'blackandwhite', 'brown', 'gold', 'salt', 'white']
  rabbits.forEach(color => {
    event.add('item.butchersdelight.deadrabbit' + color, 'Тушка кролика')
  })
  event.add('block.butchersdelight.hook', 'Крюк для туши')
})

// У модов уже есть переводы этих ключей. Переопределяем их в том же пространстве имён.
ClientEvents.highPriorityAssets(event => {
  event.add('hardcore_torches:lang/ru_ru', {
    'block.hardcore_torches.unlit_torch': 'Незажжённый факел',
    'block.hardcore_torches.lit_torch': 'Горящий факел',
    'block.hardcore_torches.unlit_lantern': 'Погашенный фонарь',
    'block.hardcore_torches.lit_lantern': 'Горящий фонарь'
  })
  event.add('farmersdelight:lang/ru_ru', {
    'item.farmersdelight.iron_knife': 'Железный кухонный нож',
    'item.farmersdelight.golden_knife': 'Золотой кухонный нож',
    'item.farmersdelight.diamond_knife': 'Алмазный кухонный нож',
    'item.farmersdelight.netherite_knife': 'Незеритовый кухонный нож'
  })
  event.add('thirst:lang/ru_ru', { 'item.thirst.terracotta_bowl': 'Обожжённая глиняная миска' })
})

ItemEvents.tooltip(event => {
  // Моды добавляют эти строки напрямую, без ключей перевода.
  event.addAdvanced(/^butchersdelight:(hook|cleaver)$/, (stack, advanced, lines) => {
    lines.removeIf(line => line.getString() === 'Used to hang animal carcasses' || line.getString() === 'Used to cut animal carcasses')
    lines.add(1, Text.gray(stack.id === 'butchersdelight:hook' ? 'Подвесь тушу на крюк.' : 'Разделывает подвешенную тушу.'))
  })
  event.addAdvanced(/^simplytents:(.*_)?tent$/, (stack, advanced, lines) => {
    let color
    lines.removeIf(line => {
      const match = /^█ Tent Color: (#[0-9a-f]{6})$/i.exec(line.getString())
      if (match) color = match[1]
      return !!match
    })
    if (color) lines.add(1, Text.of('█ ').color(parseInt(color.slice(1), 16)).append(Text.gray('Цвет ткани — ' + color)))
  })
})
