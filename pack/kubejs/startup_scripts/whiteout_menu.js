// На выделенном сервере клиентские классы недоступны.
if (Platform.isClientEnvironment()) registerWinterMenu()

function registerWinterMenu() {
  const aidNotice = Java.loadClass('ichttt.mods.firstaid.client.gui.KnockdownNoticeScreen')
  ForgeEvents.onEvent('net.minecraftforge.client.event.ScreenEvent$Opening', e => {
    if (e.newScreen instanceof aidNotice) e.setCanceled(true)
  })
  const menu = Java.loadClass('net.trashelemental.starting_classes.menu.ClassSelectionScreen')
  const channel = Java.loadClass('net.trashelemental.starting_classes.client.StartingClassesNetworking')
  const packet = Java.loadClass('net.trashelemental.starting_classes.client.SelectClassPacket')
  const mc = Java.loadClass('net.minecraft.client.Minecraft')
  // First Aid выводит длинное сообщение прямо в локальный чат во время
  // LoggingIn. Убираем заставки до первого игрового пакета, сохраняя историю ввода.
  const login = Java.loadClass('net.minecraftforge.client.event.ClientPlayerNetworkEvent$LoggingIn')
  const bus = Java.loadClass('net.minecraftforge.common.MinecraftForge').EVENT_BUS
  const priority = Java.loadClass('net.minecraftforge.eventbus.api.EventPriority')
  bus.addListener(priority.LOWEST, false, login, () => mc.getInstance().gui.getChat().clearMessages(false))

  // Рецепты остаются в справочнике и JEI. Системные оповещения не трогаем.
  const recipe = Java.loadClass('net.minecraft.client.gui.components.toasts.RecipeToast')
  ForgeEvents.onEvent('net.minecraftforge.client.event.ToastAddEvent', e => {
    if (e.toast instanceof recipe) e.setCanceled(true)
  })

  const roleIds = Object.keys(global.winterRoles)
  const roles = roleIds.map(id => global.winterRoles[id])
  let selected = 0
  let icons = null
  const screenEvent = 'net.minecraftforge.client.event.ScreenEvent$'
  const container = Java.loadClass('net.minecraft.client.gui.screens.inventory.AbstractContainerScreen')
  const sorter = Java.loadClass('whiteout.InventorySort')
  ForgeEvents.onEvent(screenEvent + 'MouseButtonPressed$Pre', e => {
    if (e.button !== 2 || !(e.screen instanceof container)) return
    const slot = e.screen.getSlotUnderMouse()
    const player = mc.getInstance().player
    if (!slot || !player) return
    // Forge хранит ячейку с прошлого кадра. Не сортируем при уходе мыши на JEI или другую сетку.
    const x = e.mouseX - e.screen.getGuiLeft() - slot.x
    const y = e.mouseY - e.screen.getGuiTop() - slot.y
    if (x < -1 || x >= 17 || y < -1 || y >= 17) return
    const id = e.screen.getMenu().containerId
    if (!sorter.sort(player, id, slot.index)) return
    e.setCanceled(true)
    player.sendData('whiteout_sort', {menu: id, slot: slot.index})
  })

  // Одна и та же сетка для первого выбора и /role. Координаты в единицах GUI.
  let level = 0, side = 0, confirm = false, journal = null
  const brief = {
    'Полевая разделка':'Разделка', 'Лесная приманка':'Приманка', 'Тихая охота':'Охота', 'Дорога домой':'Домой',
    'Без отходов':'Трофеи', 'Поиск людей':'Поиск', 'Точный блок':'Блок', 'Обратный удар':'Возврат',
    'Грузовые сани':'Сумки', 'Ударная волна':'Волна', 'Стальной круг':'Круг', 'Горячий кирпич':'Кирпич',
    'Тёплая грядка':'Грядка', 'Ночной запас':'Запас', 'Печной щит':'Щит', 'Тёплый этаж':'Этаж',
    'Тёплый грунт':'Грунт', 'Долгая топка':'Топка', 'Зимний сад':'Сад', 'Общий сбор':'Сбор'
  }
  const access = Java.loadClass('net.minecraft.client.gui.screens.inventory.BookViewScreen$BookAccess')
  const book = Java.loadClass('net.minecraft.client.gui.screens.inventory.BookViewScreen')
  function owned() { return mc.getInstance().player.data }
  function tab(i) { selected = i; level = 0; side = 0; confirm = false }
  global.showWinterTree = () => {
    const data = owned()
    tab(roleIds.indexOf(String(data.whiteoutRole)))
    if (selected < 0) return
    const rank = Number(data.whiteoutRank)
    const ready = rank < 10 && Number(data.whiteoutXP) >= Number(global.winterCosts[rank])
    level = ready ? rank : rank - 1
    side = (data['whiteoutPick' + (level + 1)] || 1) - 1
    const page = Item.of('minecraft:written_book', {title:'WHITEOUT', author:'WHITEOUT', resolved:true, pages:['""']})
    journal = new book(access.fromItem(page))
    mc.getInstance().setScreen(journal)
  }
  function active(screen) { return screen instanceof menu || screen === journal }
  ForgeEvents.onEvent(screenEvent + 'Init$Post', e => {
    if (e.screen instanceof menu) tab(0)
    if (active(e.screen)) icons = roles.map(role => Item.of(role.item, role.tag))
  })
  ForgeEvents.onEvent(screenEvent + 'Closing', e => {
    if (e.screen === journal) journal = null
  })
  function dimensions(screen) {
    const w = Math.min(438, screen.width - 8)
    return {x:Math.floor((screen.width - w) / 2), y:Math.floor((screen.height - 222) / 2), w:w, a:Math.floor((w - 16) / 3), b:Math.min(218, Math.floor(w * 0.49))}
  }
  function hit(d, x, y) {
    x -= d.x; y -= d.y
    if (x < 6 || y < 5 || x >= d.w - 6 || y >= 217) return -1
    if (y < 32) return Math.min(2, Math.floor((x - 6) / (d.a + 2)))
    if (y < 53) return -1
    if (y >= 196) return x < d.b ? 23 : 24
    if (y >= 193 || x < 30 || x >= d.b) return -1
    const i = Math.floor((y - 53) / 14)
    const right = x >= Math.floor((d.b + 30) / 2) && roles[selected].tree[i].length === 2
    return 3 + 2 * i + (right ? 1 : 0)
  }
  function canLearn(data) {
    if (data.whiteoutRole !== roleIds[selected] || Number(data.whiteoutRank) !== level ||
        data.whiteoutXP < global.winterCosts[level] || roles[selected].tree[level].length !== 2) return false
    return level < 9 || [3,4,6,8,9].filter(n => Number(data['whiteoutPick' + n]) === side + 1).length >= 2
  }
  function click(screen, i) {
    if (i < 0) return
    const first = screen instanceof menu
    if (i < 3) tab(i)
    else if (i < 23) {
      level = Math.floor((i - 3) / 2)
      side = (i - 3) % 2
      confirm = false
    } else if (i === 23) {
      if (first) {level = 0; side = 0; confirm = false; return}
      if (owned().whiteoutRole !== roleIds[selected] || owned().whiteoutRank < roles[selected].unlock) return
      if (owned().whiteoutIssued && confirm !== 'gear') {confirm = 'gear'; return}
      mc.getInstance().setScreen(null)
      mc.getInstance().getConnection().sendCommand('role gear')
    } else if (first) {
      if (confirm !== 'role') {confirm = 'role'; return}
      channel.CHANNEL.sendToServer(new packet(roleIds[selected], []))
      screen.onClose()
    } else if (canLearn(owned())) {
      if (confirm !== 'learn') {confirm = 'learn'; return}
      mc.getInstance().setScreen(null)
      mc.getInstance().getConnection().sendCommand('role ' + (level + 1) + ' ' + (side + 1))
    } else mc.getInstance().setScreen(null)
  }
  ForgeEvents.onEvent(screenEvent + 'MouseButtonPressed$Pre', e => {
    if (!active(e.screen)) return
    e.setCanceled(true)
    if (Number(e.button) === 0) click(e.screen, hit(dimensions(e.screen), e.mouseX, e.mouseY))
  })
  ForgeEvents.onEvent(screenEvent + 'KeyPressed$Pre', e => {
    if (!active(e.screen)) return
    const k = Number(e.keyCode)
    if (k === 256 && e.screen === journal) return
    e.setCanceled(true)
    if (k >= 49 && k <= 51) tab(k - 49)
    if (k === 264 || k === 265) click(e.screen, 3 + 2 * ((level + (k === 264 ? 1 : 9)) % 10))
    if (k === 262 || k === 263) click(e.screen, 3 + 2 * level + (roles[selected].tree[level].length === 2 ? 1 - side : 0))
    if (k === 257 || k === 335) click(e.screen, 24)
  })
  ForgeEvents.onEvent(screenEvent + 'Render$Pre', e => {
    if (!active(e.screen)) return
    e.setCanceled(true)
    let g = e.guiGraphics
    let font = mc.getInstance().font
    let first = e.screen instanceof menu
    let data = owned()
    let own = !first && data.whiteoutRole === roleIds[selected]
    let d = dimensions(e.screen)
    let hover = hit(d, e.mouseX, e.mouseY)
    let r = roles[selected]
    let rank = own ? Number(data.whiteoutRank) : 0
    let pose = g.pose()
    let gold = 0xffd18c, frost = 0xbad7e7, mint = 0x9de6c3
    g.fill(0, 0, e.screen.width, e.screen.height, 0x99061119 | 0)
    pose.pushPose()
    function fill(x,y,w,h,c) { g.fill(x,y,x+w,y+h,c | 0) }
    function draw(s,x,y,c,w) { g.drawWordWrap(font, Text.of(String(s)), x, y, w || d.w, c) }
    function center(s,x,y,w,c) { draw(s, x + Math.floor((w - font.width(s)) / 2), y, c) }
    try {
      pose.translate(d.x, d.y, 0)
      fill(0,0,d.w,222,0xff0f1f2c)
      roles.forEach((v,i) => {
        let x = 6 + i * (d.a + 2)
        fill(x,5,d.a,27,i === selected ? 0xff34586b : hover === i ? 0xff294456 : 0xff1d303e)
        if (selected === i) fill(x,30,d.a,2,gold | 0xff000000)
        g.renderItem(icons[i], x+5,10)
        draw('§l'+v.name,x+26,9,0xffffff)
        if (d.a > 113) draw(v.job,x+26,19,frost)
        else draw(['Охота','Защита','Отопление'][i],x+26,19,frost)
      })
      draw(first ? 'Профессия на весь мир' : own ? r.name+' '+global.winterRanks[rank-1]+' · '+data.whiteoutXP+' опыта' : 'Обзор профессии',9,39,gold)
      if (d.w >= 360) draw('1–3 · роли   ↑↓ · уровни',d.w-124,39,frost)
      let mid = Math.floor((d.b+30)/2)
      r.tree.forEach((row,i) => {
        let y=53+14*i
        let picked = Number(data['whiteoutPick'+(i+1)])
        draw(global.winterRanks[i],8,y+2,rank>i ? mint : frost)
        row.forEach((node,j) => {
          let x = j ? mid : 30
          let w = (row.length === 2 && !j ? mid : d.b)-x-2
          let lit = level === i && side === j
          let learned = i < rank && (row.length === 1 || picked === j+1)
          fill(x,y,w,13,lit ? 0xff906437 : hover === 3+i*2+j ? 0xff42617a : learned ? 0xff234e48 : 0xff203647)
          let title = node[0]
          if (font.width(title) > w-3 && brief[title]) title = brief[title]
          if (font.width(title) > w-2) title = font.plainSubstrByWidth(title,w-9)+'…'
          center(title,x,y+2,w,lit ? 0xffffff : learned ? mint : frost)
        })
      })
      let x=d.b+7, w=d.w-x-11, row=r.tree[level], node=row[side]
      fill(d.b+1,53,d.w-d.b-7,139,0xff162d3d)
      draw(global.winterRanks[level]+' · '+global.winterCosts[level]+' опыта',x,60,gold)
      draw('§l'+node[0],x,74,0xffffff,w)
      draw(node[1],x,85,frost,w)
      let learn = !first && canLearn(data)
      let note = level === 9 ? 'Нужны 2 выбора · '+r.paths[side] : row.length === 2 ? r.paths[side]+' · один из двух' : ''
      if (own && rank > level && row.length === 2) note = Number(data['whiteoutPick' + (level+1)]) === side+1 ? 'Навык освоен' : 'Выбран другой навык'
      if (note) draw(font.width(note) > w ? (level === 9 ? 'Два выбора в ветке' : r.paths[side]) : note,x,179,gold,w)
      else if (level === 0) draw(r.practice,x,158,mint,w)
      let gear = own && rank >= r.unlock
      fill(6,196,d.b-8,20,hover === 23 ? 0xff375267 : 0xff203647)
      let left = first ? 'Обзор · I' : !gear ? 'Снаряжение · '+global.winterRanks[r.unlock-1] :
        confirm === 'gear' ? 'За 3 слитка железа?' : data.whiteoutIssued ? 'Заменить предмет' : 'Забрать предмет'
      center(left,6,202,d.b-8,gear || first ? frost : 0x869ba7)
      fill(d.b+1,196,d.w-d.b-7,20,hover === 24 ? 0xffffdda4 : 0xffefbf7b)
      let action = first ? confirm === 'role' ? 'Подтвердить навсегда' : 'Выбрать · '+r.name :
        learn ? confirm === 'learn' ? 'Подтвердить навык' : 'Освоить · '+node[0] : 'Закрыть'
      if (learn && font.width(action) > d.w-d.b-10) action = 'Освоить навык'
      center(action,d.b+1,202,d.w-d.b-7,0x16232c)
    } finally { pose.popPose() }
  })

  // Exhausted присылает причину отказа строкой без ключа локализации.
  ForgeEvents.onEvent('net.minecraftforge.client.event.ClientChatReceivedEvent$System', e => {
    if (!e.isOverlay()) return
    const message = e.message.getString()
    const stamina = /You have reached Stamina Level ([0-9]+)/.exec(message)
    if (stamina) e.message = Text.of('§aВыносливость · уровень ' + stamina[1])
    const current = /^(?:§.)?Comfort: ([0-9.,]+)$/.exec(message)
    if (current) e.message = Text.of('§eКомфорт ' + current[1])
    const score = /\(([0-9.,]+\/[0-9.,]+) comfort\)$/.exec(message)
    if (score) e.message = Text.of('§cКомфорт ' + score[1] + '. Проверь крышу, свет и запас еды.')
  })
  // Перенос текста измеряем при получении новой карточки, а не каждый кадр.
  let measuredLines = null
  let heights = []
  let cardHeight = 0
  ForgeEvents.onEvent('net.minecraftforge.client.event.RenderGuiEvent$Post', e => {
    const game = mc.getInstance()
    const player = game.player
    if (!player || game.screen || game.options.hideGui || !player.isShiftKeyDown() || player.isSpectator()) return
    const lines = player.data.winterCard
    if (!lines || player.age - player.data.cardTime > 120 || String(player.level.dimension) !== 'minecraft:overworld') return
    const g = e.guiGraphics
    const right = game.window.guiScaledWidth - 7
    const x = right - 148
    const y = right < 530 ? 42 : 16
    if (measuredLines !== lines) {
      measuredLines = lines
      heights = lines.map(text => game.font.split(Text.of(text), 139).size() * 9 + 3)
      cardHeight = heights.reduce((total, h) => total + h, 8)
    }
    const bottom = y + cardHeight
    g.fill(x, y, right, bottom, 0xd0101c26 | 0)
    g.fill(x, y, x + 2, bottom, 0xff89becf | 0)
    let top = y + 5
    lines.forEach((text, i) => {
      let color = text.startsWith('Опасная') ? 0xff967f : i === 0 ? 0xf8e4bf : i === 2 ? 0xa2cfe7 : 0xe7f1f3
      g.drawWordWrap(game.font, Text.of(text), x + 7, top, 139, color)
      top += heights[i]
    })
  })
}
