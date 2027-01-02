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

  // Одинаковая геометрия для мыши и рисования, в единицах GUI Minecraft.
  const texture = Java.loadClass('net.minecraft.resources.ResourceLocation')
  const badges = roleIds.map(id => new texture('kubejs', 'textures/role/badge_' + id.split(':')[1] + '.png'))
  const colors = [0x9de6bb, 0xffaa97, 0xffd18c, 0x84dcff]
  const access = Java.loadClass('net.minecraft.client.gui.screens.inventory.BookViewScreen$BookAccess')
  const book = Java.loadClass('net.minecraft.client.gui.screens.inventory.BookViewScreen')
  let level = 0, side = 0, confirm = '', journal = null
  function owned() { return mc.getInstance().player.data }
  function browse(n) {
    level = n
    const data = owned()
    side = data.whiteoutRole === roleIds[selected] ? Number(data['whiteoutPick' + (n + 1)] || 1) - 1 : 0
    if (level === 9 && Number(data.whiteoutRank) === 9 && data.whiteoutRole === roleIds[selected] && !qualified(data,0)) side = 1
    confirm = ''
  }
  function tab(i) {
    selected = i
    const data = owned()
    const rank = data.whiteoutRole === roleIds[i] ? Number(data.whiteoutRank) : 0
    browse(rank && rank < 10 && data.whiteoutXP >= global.winterCosts[rank] ? rank : Math.max(0,rank-1))
  }
  global.showWinterTree = () => {
    const index = roleIds.indexOf(String(owned().whiteoutRole))
    if (index < 0) return
    tab(index)
    const page = Item.of('minecraft:written_book', {title:'WHITEOUT', author:'WHITEOUT', resolved:true, pages:['""']})
    journal = new book(access.fromItem(page))
    mc.getInstance().setScreen(journal)
  }
  function active(screen) { return screen instanceof menu || screen === journal }
  ForgeEvents.onEvent(screenEvent + 'Init$Post', e => {
    if (e.screen instanceof menu && mc.getInstance().player) tab(0)
  })
  ForgeEvents.onEvent(screenEvent + 'Closing', e => {
    if (e.screen === journal) journal = null
  })
  function dimensions(screen) {
    const w = Math.min(440, screen.width - 8)
    return {x:Math.floor((screen.width-w)/2), y:Math.floor((screen.height-222)/2), w:w,
      tab:Math.floor((w-10)/roles.length), step:Math.floor((w-10)/10), half:Math.floor((w-14)/2)}
  }
  function hit(d,x,y) {
    x -= d.x + 6
    y -= d.y
    if (x < 0 || x >= d.w-12) return -1
    if (y >= 5 && y < 32 && x < roles.length*d.tab && x%d.tab < d.tab-2) return Math.floor(x/d.tab)
    const start = Math.floor((d.w-10-d.step*10)/2)
    if (y >= 51 && y < 70 && x >= start && x < start+d.step*10 && (x-start)%d.step < d.step-2)
      return roles.length + Math.floor((x-start)/d.step)
    if (x === d.half || x === d.half+1) return -1
    const right = x > d.half ? 1 : 0
    if (y >= 86 && y < 191 && roles[selected].tree[level].length === 2) return roles.length+10+right
    if (y >= 196 && y < 216) return roles.length+12+right
    return -1
  }
  function qualified(data,index) {
    return level < 9 || [3,4,6,8,9].filter(n => Number(data['whiteoutPick'+n]) === index+1).length >= 2
  }
  function pending(data) {
    return data.whiteoutRole === roleIds[selected] && Number(data.whiteoutRank) === level &&
      data.whiteoutXP >= global.winterCosts[level] && roles[selected].tree[level].length === 2
  }
  function click(screen,i) {
    if (i < 0) return
    const first = screen instanceof menu
    const data = owned()
    if (i < roles.length) tab(i)
    else if (i < roles.length+10) browse(i-roles.length)
    else if (i < roles.length+12) {
      side = i-roles.length-10
      confirm = ''
    } else if (i === roles.length+12) {
      if (first) {browse(0); return}
      if (data.whiteoutRole !== roleIds[selected]) {tab(roleIds.indexOf(String(data.whiteoutRole))); return}
      if (data.whiteoutRank < roles[selected].unlock) return
      if (data.whiteoutIssued && confirm !== 'gear') {confirm = 'gear'; return}
      mc.getInstance().setScreen(null)
      mc.getInstance().getConnection().sendCommand('role gear')
    } else if (first) {
      if (confirm !== 'role') {confirm = 'role'; return}
      channel.CHANNEL.sendToServer(new packet(roleIds[selected], []))
      screen.onClose()
    } else if (pending(data)) {
      if (!qualified(data,side)) return
      if (confirm !== 'learn') {confirm = 'learn'; return}
      mc.getInstance().setScreen(null)
      mc.getInstance().getConnection().sendCommand('role ' + (level+1) + ' ' + (side+1))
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
    if (k === 256 && e.screen === journal && !confirm) return
    e.setCanceled(true)
    if (k === 256) confirm = ''
    if (k >= 49 && k < 49 + roles.length) tab(k-49)
    if (k === 264 || k === 265) browse((level + (k === 264 ? 1 : 9)) % 10)
    if ((k === 262 || k === 263) && roles[selected].tree[level].length === 2) click(e.screen,roles.length + (k === 262 ? 11 : 10))
    if (k === 257 || k === 335) click(e.screen,roles.length+13)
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
    let hover = hit(d,e.mouseX,e.mouseY)
    let r = roles[selected]
    let rank = own ? Number(data.whiteoutRank) : 0
    let row = r.tree[level]
    let fork = row.length === 2
    let learn = own && pending(data)
    let gold = 0xffd18c, frost = 0xbad7e7, mint = 0x9de6c3, accent = colors[selected]
    function fill(x,y,w,h,c) { g.fill(x,y,x+w,y+h,c | 0) }
    function draw(s,x,y,c,w) { g.drawWordWrap(font,Text.of(String(s)),x,y,w || d.w,c) }
    function center(s,x,y,w,c) { draw(s,x+Math.floor((w-font.width(s))/2),y,c) }
    g.fill(0,0,e.screen.width,e.screen.height,0x99061119 | 0)
    let pose = g.pose()
    pose.pushPose()
    try {
      pose.translate(d.x,d.y,0)
      fill(0,0,d.w,222,0xff0f1f2c)
      roles.forEach((v,i) => {
        let x = 6+i*d.tab
        fill(x,5,d.tab-2,27,i === selected ? 0xff34586b : hover === i ? 0xff294456 : 0xff1d303e)
        if (selected === i) fill(x,30,d.tab-2,2,colors[i] | 0xff000000)
        let inset = d.tab < 84 ? 5 : 26
        if (inset === 26) g.blit(badges[i],x+5,10,0,0,16,16,16,16)
        draw('§l'+v.name,x+inset,9,colors[i])
        draw(d.tab > 117 ? v.job : ['Охота','Защита','Тепло','Связь'][i],x+inset,19,0xe2eff5)
      })
      let xp = own ? data.whiteoutXP+(rank < 10 && data.whiteoutXP < global.winterCosts[rank] ? '/'+global.winterCosts[rank] : '')+' опыта' : ''
      draw(own ? 'Уровень '+rank+'   ·   '+xp : first ? 'Профессия на весь мир' : 'Обзор профессии',8,38,gold)
      let hint = d.w < 375 ? '↑↓ уровни' : '1–4 роли   ↑↓ уровни   ←→ навык'
      draw(hint,d.w-8-font.width(hint),38,frost)
      for (let n=0;n<10;n++) {
        let x = 6+Math.floor((d.w-10-d.step*10)/2)+d.step*n
        let ready = own && n === rank && data.whiteoutXP >= global.winterCosts[n]
        fill(x,51,d.step-2,19,n === level ? accent | 0xff000000 : hover === roles.length+n ? 0xff375267 : n < rank ? 0xff224438 : 0xff203647)
        center(String(n+1),x,56,d.step-2,n === level ? 0x11232a : ready ? gold : n < rank ? mint : 0xe2eff5)
        if (r.tree[n].length === 2) {
          let mark = n === level ? 0xff25444c : ready ? 0xffffce89 : 0xff8eabbb
          fill(x+Math.floor(d.step/2)-5,66,3,1,mark)
          fill(x+Math.floor(d.step/2),66,3,1,mark)
        }
      }
      let state = rank > level ? 'Освоено' : level === 9 ? 'Нужны 2 навыка в ветке' :
        learn ? 'Выбери один навык' : fork ? 'Один из двух навыков' : 'Откроется сразу'
      draw('Уровень '+(level+1)+'   ·   '+state,8,74,learn ? gold : 0xe2eff5)
      let cost = global.winterCosts[level]+' опыта'
      if (level && rank <= level) draw(cost,d.w-8-font.width(cost),74,gold)
      row.forEach((node,i) => {
        let x = 6+i*(d.half+2), w = fork ? d.half : d.w-12
        let chosen = rank > level && (!fork || Number(data['whiteoutPick'+(level+1)]) === i+1)
        let focus = fork && rank <= level && side === i
        fill(x,86,w,105,chosen ? 0xff1e4039 : focus ? 0xff304c60 : fork && hover === roles.length+10+i ? 0xff294456 : 0xff1c303f)
        if (focus || chosen) fill(x,86,w,2,(chosen ? mint : accent) | 0xff000000)
        draw('§l'+node[0],x+6,92,chosen ? mint : 0xffffff)
        if (fork) {
          let path = r.paths[i]
          let label = chosen ? 'Освоено' : rank > level ? 'Закрыто' : ''
          if (own && level === 9 && rank < 10) label = qualified(data,i) ? 'Готово' : 'Закрыто'
          draw(path,x+6,104,accent)
          if (label) draw(label,x+w-6-font.width(label),104,chosen ? mint : gold)
        }
        draw(node[1],x+6,fork ? 116 : 109,0xe1edf3,w-12)
        if (!level) {
          draw('За что дают опыт',x+6,144,accent)
          draw(r.practice,x+6,156,0xe1edf3,w-12)
          draw(r.tool+'   ·   уровень '+r.unlock,x+6,177,gold)
        }
      })
      let gear = own && rank >= r.unlock
      fill(6,196,d.half,20,hover === roles.length+12 ? 0xff375267 : 0xff203647)
      let left = first ? 'К первому уровню' : !own ? 'Мои навыки' : !gear ? 'Предмет с уровня '+r.unlock :
        confirm === 'gear' ? 'За 3 слитка железа?' : data.whiteoutIssued ? 'Заменить предмет' : 'Забрать предмет'
      center(left,6,202,d.half,own && !gear ? 0xacc0ce : frost)
      let allowed = !learn || qualified(data,side)
      fill(d.half+8,196,d.half,20,!allowed ? 0xff364758 : hover === roles.length+13 ? 0xffffdda4 : 0xffefbf7b)
      let action = first ? confirm === 'role' ? 'Подтвердить навсегда' : 'Выбрать · '+r.name :
        learn ? !allowed ? 'Нужны 2 навыка ветки' : confirm === 'learn' ? 'Подтвердить навык' : 'Освоить · '+row[side][0] : 'Закрыть'
      if (learn && allowed && font.width(action) > d.half-6) action = 'Освоить навык'
      center(action,d.half+8,202,d.half,allowed ? 0x16232c : frost)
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
  let wrappedCard = []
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
      wrappedCard = lines.map(text => {
        let label = Text.of(text)
        return { label: label, height: game.font.split(label, 139).size() * 9 + 3 }
      })
      cardHeight = wrappedCard.reduce((total, entry) => total + entry.height, 8)
    }
    const bottom = y + cardHeight
    g.fill(x, y, right, bottom, 0xd0101c26 | 0)
    g.fill(x, y, x + 2, bottom, 0xff89becf | 0)
    let top = y + 5
    lines.forEach((text, i) => {
      let color = text.startsWith('Опасная') ? 0xff967f : i === 0 ? 0xf8e4bf : i === 2 ? 0xa2cfe7 : 0xe7f1f3
      g.drawWordWrap(game.font, wrappedCard[i].label, x + 7, top, 139, color)
      top += wrappedCard[i].height
    })
  })
}
