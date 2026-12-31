JEIEvents.hideItems(event => {
  event.hide('notreepunching:fire_starter')
  event.hide('minecraft:campfire')
  event.hide('tinyinv:fake_item')
  event.hide('firstaid:defibrillator')
  global.winterDecor.forEach(pattern => event.hide(pattern))
})

ItemEvents.tooltip(event => {
  event.addAdvanced('hardcore_torches:fire_starter', (stack, advanced, lines) => {
    lines.removeIf(line => line.getString() === 'Has a chance to fail')
    lines.add(1, Text.gray('Наведи на костёр с топливом. Зажми ПКМ на секунду и отпусти.'))
  })
  event.add('hardcore_torches:unlit_campfire', [
    'Греет вблизи. Комнату почти не прогревает.',
    'Палка — 30 с, доска — 1 мин, бревно — 4 мин, уголь — 8 мин.',
    'ПКМ добавит одну порцию. Можно бросить стопку.',
    'Предел — 16 минут. Подбери остаток с земли.',
    'ПКМ пустой рукой показывает, на сколько его хватит.',
    'Миска + снежок → миска со снегом. Нагрей её на огне.'
  ])
  event.add(['firstaid:bandage', 'firstaid:plaster'], [
    'ПКМ — выбрать рану.',
    'Для спасения держи в руке и зажми',
    'Shift рядом с другом на 8 секунд.'
  ])
})

// Штатная памятка First Aid обещает мгновенную смерть и спасение тотемом.
ClientEvents.lang('ru_ru', event => {
  event.add('firstaid.knockdown.notice.title', 'Как спасти товарища')
  event.add('firstaid.knockdown.notice.current', 'Правило WHITEOUT — %s')
  event.add('firstaid.knockdown.mode.always', 'нокаут при критической травме')
  event.add('firstaid.knockdown.notice.always.detail', 'Если здоровье головы или корпуса упадёт до нуля, у товарищей будет до 2 мин 30 с на спасение.')
  event.add('firstaid.knockdown.notice.shared', 'Возьми бинт или пластырь и присядь рядом на 8 секунд. Тотем не поможет.')
  event.add('firstaid.knockdown.notice.footer', 'В хардкоре после смерти можно только наблюдать. Ведущему нужно оставить мир открытым.')
  event.add('firstaid.knockdown.notice.confirm', 'Понятно')
  event.add('firstaid.gui.waiting_for_rescue', 'Жди помощи товарищей.')
  event.add('firstaid.gui.unconscious', 'БЕЗ СОЗНАНИЯ')
  event.add('firstaid.gui.rescue_prompt_item', 'Возьми бинт или пластырь.')
  event.add('firstaid.gui.rescue_execute_prompt_item', 'Бинт или пластырь для помощи. Оружием можно добить раненого.')
  event.add('firstaid.gui.rescue_execute_prompt_title', '%1$s или %2$s %3$s')
  event.add('firstaid.gui.execute_prompt_title', 'Добить %s')
  event.add('firstaid.gui.execute_prompt_crouch', 'Осторожно! Если оставаться с оружием на корточках %s с, раненый погибнет.')
  event.add('firstaid.gui.critical_condition', 'КРИТИЧЕСКОЕ СОСТОЯНИЕ')
  event.add('firstaid.gui.death_countdown_seconds', 'До смерти %s с')
  event.add('firstaid.gui.give_up_hint', 'Удерживай %s 3 секунды, чтобы сдаться. В хардкоре это окончательная смерть.')
  event.add('firstaid.gui.give_up_progress', 'Сдаться %s из %s с')
  event.add('firstaid.gui.self_defib_hint', 'Позови товарища. Для спасения нужен бинт или пластырь.')
  event.add('firstaid.gui.rescue_help.line1', 'Напарник должен присесть рядом с бинтом или пластырем на 8 секунд.')
  event.add('firstaid.gui.rescue_help.line2', 'После перевязки нужно 15 секунд, чтобы прийти в себя.')
  event.add('firstaid.gui.rescue_prompt_title', 'Помочь игроку %s')
  event.add('firstaid.gui.rescue_prompt_crouch', 'Оставайся рядом на корточках %s с.')
  event.add('firstaid.gui.rescue_progress', 'Перевязка %s из %s с')
  event.add('firstaid.gui.rescue_other', 'Ты оказал помощь игроку %s.')
  event.add('firstaid.gui.rescue_received', 'Тебя спас %s.')
  event.add('firstaid.gui.stabilizing', 'ПРИХОДИШЬ В СЕБЯ')
  event.add('firstaid.gui.unconscious_left', 'До пробуждения %s')
})

ItemEvents.tooltip(event => {
  event.add(['minecraft:dirt', 'minecraft:coarse_dirt'], '4 земли в сетке 2×2 → 2 осколка кремня.')
  event.add('minecraft:stick', ['Две доски одна над другой → 4 палки.', 'Shift + ПКМ пустой рукой по живому стволу', 'даёт 3 палки раз в сутки.'])
  event.add('notreepunching:flint_knife', 'Нож + палка → 3 волокна. Нож останется.')
  event.add('notreepunching:plant_string', [
    'Подходит для обвязки, перевязок и атласа.',
    'В печи превращается в обычную нить для шерсти.'
  ])
  event.add('notreepunching:flint_pickaxe', 'Добывает камень, уголь, медь и железо.')
  event.add('cold_sweat:waterskin', 'Пустой · набери воду правой кнопкой.')
  event.add('cold_sweat:filled_waterskin', [
    'Костёр нагреет и очистит воду за минуту.',
    'В печи очистка занимает 1–2 прохода по 10 с.'
  ])
  event.add('minecraft:clay_ball', 'Обожги в печи. На костре нужен сырой кирпич.')
  event.add('minecraft:diorite', 'В плавильной печи даёт кварц для редстоуна.')
  event.add('notreepunching:plant_fiber', '3 волокна в разных клетках → нить.')
})
