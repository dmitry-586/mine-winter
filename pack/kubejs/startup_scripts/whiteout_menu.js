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
  let selected = -1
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

  ForgeEvents.onEvent(screenEvent + 'Init$Post', e => {
    if (e.screen instanceof menu) selected = -1
  })
  function choose(screen) {
    if (selected < 0) return
    channel.CHANNEL.sendToServer(new packet(roleIds[selected], []))
    screen.onClose()
  }
  // Координаты экрана уже учитывают масштаб интерфейса Minecraft.
  const width = 288
  const height = 184
  function hit(screen, mouseX, mouseY) {
    const x = mouseX - Math.floor((screen.width - width) / 2)
    const y = mouseY - Math.floor((screen.height - height) / 2)
    if (x >= 8 && x < 128 && y >= 26 && y < 150 && (y - 26) % 31 < 29) return Math.floor((y - 26) / 31)
    if (x >= 136 && x < 280 && y >= 156 && y < 176) return 4
    return -1
  }
  ForgeEvents.onEvent(screenEvent + 'MouseButtonPressed$Pre', e => {
    if (!(e.screen instanceof menu)) return
    e.setCanceled(true)
    if (e.button !== 0) return
    const i = hit(e.screen, e.mouseX, e.mouseY)
    if (i === 4) choose(e.screen)
    else if (i >= 0) selected = i
  })
  ForgeEvents.onEvent(screenEvent + 'KeyPressed$Pre', e => {
    if (!(e.screen instanceof menu)) return
    e.setCanceled(true)
    if (e.keyCode >= 49 && e.keyCode <= 52) selected = e.keyCode - 49
    if (e.keyCode === 264) selected = (selected + 1) % 4
    if (e.keyCode === 265) selected = selected <= 0 ? 3 : selected - 1
    if (e.keyCode === 257 || e.keyCode === 335) choose(e.screen)
  })
  ForgeEvents.onEvent(screenEvent + 'Render$Pre', e => {
    const screen = e.screen
    if (!(screen instanceof menu)) return
    const g = e.guiGraphics
    const font = mc.getInstance().font
    const hover = hit(screen, e.mouseX, e.mouseY)
    const pose = g.pose()
    g.fill(0, 0, screen.width, screen.height, 0xa0071018 | 0)
    pose.pushPose()
    try {
      pose.translate(Math.floor((screen.width - width) / 2), Math.floor((screen.height - height) / 2), 0)
      var draw = (s, x, y, color) => g.drawWordWrap(font, Text.of(s), x, y, width, color)
      g.fill(0, 0, width, height, 0xff101c26 | 0)
      g.fill(0, 0, width, 2, 0xff94c6d6 | 0)
      draw('§lWHITEOUT', 9, 10, 0x9bd1e8)
      draw('Роль на весь мир', 137, 10, 0xffce95)
      roles.forEach((role, i) => {
        var y = 26 + 31 * i
        g.fill(8, y, 128, y + 29, (selected === i ? 0xff34586b : hover === i ? 0xff294456 : 0xff1d303e) | 0)
        if (selected === i) g.fill(8, y, 10, y + 29, 0xfff9cd89 | 0)
        g.renderItem(Item.of(role.icon), 15, y + 6)
        draw('§l' + role.name, 36, y + 5, 0xffffff)
        draw(role.job, 36, y + 16, 0xbed8e6)
        draw(String(i + 1), 116, y + 5, 0x9ebdce)
      })
      g.fill(136, 26, 280, 148, 0xff162734 | 0)
      if (selected >= 0) {
        var row = roles[selected]
        row.pros.forEach((line, i) => draw(line, 144, 34 + i * 12, 0xade5c7))
        row.cons.forEach((line, i) => draw(line, 144, 77 + i * 12, 0xffc7ad))
        g.fill(144, 106, 272, 107, 0xff385060 | 0)
        draw('II   ' + row.second, 144, 110, 0xffce95)
        draw('III  ' + row.third, 144, 122, 0xf8e4bf)
        draw('IV–VI  Пути · /role', 144, 134, 0x9bd1e8)
      } else {
        draw('§lВыбери роль', 144, 36, 0xffffff)
        draw('Можно играть одному', 144, 54, 0xc3dfeb)
        draw('или взять ту же роль,', 144, 66, 0xc3dfeb)
        draw('что и у друга.', 144, 78, 0xc3dfeb)
        draw('За разные дела', 144, 101, 0xffce95)
        draw('растёт мастерство.', 144, 113, 0xffce95)
        draw('/role  Мои навыки', 144, 130, 0x9bd1e8)
      }
      draw('1–4  Выбор   Enter  ОК', 9, 162, 0xb9d3e2)
      g.fill(136, 156, 280, 176, (selected < 0 ? 0xff263947 : hover === 4 ? 0xffffdda4 : 0xffefbf7b) | 0)
      var label = selected < 0 ? 'Выбери персонажа' : 'Выбрать  •  ' + roles[selected].name
      draw(label, 208 - Math.floor(font.width(label) / 2), 162, selected < 0 ? 0xacc2cf : 0x16232c)
      e.setCanceled(true)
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
