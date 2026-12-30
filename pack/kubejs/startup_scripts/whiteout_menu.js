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

  const roles = [
    ['forester', 'Лесник', 'iron_axe', 'Рубит на 25% быстрее. Меньше мёрзнет.', 'Стрелы по дичи сильнее на 20%.', 'Кирка медленнее на 15%.'],
    ['porter', 'Силач', 'chest', '24 ячейки вместо 18.', 'Бьёт вблизи на 15% сильнее.', 'Еды нужно на 25% больше, воды на 15% больше.'],
    ['ascetic', 'Аскет', 'compass', 'Экономит 25% еды и 15% воды.', 'За каждые 4 бинта получает пластырь.', 'Удар слабее на 10%. Рубка и кирка −15%.'],
    ['keeper', 'Завхоз', 'iron_pickaxe', 'Копает киркой на 25% быстрее.', 'В 20% случаев бережёт прочность кирки.', 'Удар слабее на 10%. Воды нужно на 10% больше.']
  ]
  let selected = -1
  const screenEvent = 'net.minecraftforge.client.event.ScreenEvent$'
  ForgeEvents.onEvent(screenEvent + 'Init$Post', e => {
    if (e.screen instanceof menu) selected = -1
  })
  function choose(screen) {
    if (selected < 0) return
    channel.CHANNEL.sendToServer(new packet('whiteout:' + roles[selected][0], []))
    screen.onClose()
  }
  function scale(screen) {
    return Math.max(1, Math.floor(Math.min(screen.width / 342, screen.height / 220) * 4) / 4)
  }
  function hit(x, y) {
    if (x >= 0 && x < 310 && y >= 35 && y < 111) return Math.floor((y - 35) / 19)
    if (x >= 70 && x < 240 && y >= 174 && y < 195) return 4
    return -1
  }
  ForgeEvents.onEvent(screenEvent + 'MouseButtonPressed$Pre', e => {
    const screen = e.screen
    if (!(screen instanceof menu)) return
    e.setCanceled(true)
    if (e.button !== 0) return
    const k = scale(screen)
    const i = hit((e.mouseX - screen.width / 2) / k + 155, (e.mouseY - screen.height / 2) / k + 102)
    if (i === 4) choose(screen)
    else if (i >= 0) selected = i
  })
  ForgeEvents.onEvent(screenEvent + 'KeyPressed$Pre', e => {
    if (!(e.screen instanceof menu)) return
    e.setCanceled(true)
    if (e.keyCode >= 49 && e.keyCode <= 52) selected = e.keyCode - 49
    if (e.keyCode === 257) choose(e.screen)
  })
  ForgeEvents.onEvent(screenEvent + 'Render$Pre', e => {
    const screen = e.screen
    if (!(screen instanceof menu)) return
    const g = e.guiGraphics
    const font = mc.getInstance().font
    const k = scale(screen)
    const hover = hit((e.mouseX - screen.width / 2) / k + 155, (e.mouseY - screen.height / 2) / k + 102)
    const pose = g.pose()
    g.fill(0, 0, screen.width, screen.height, 0x9905090e | 0)
    pose.pushPose()
    try {
      pose.translate(screen.width / 2, screen.height / 2, 0)
      pose.scale(k, k, 1)
      pose.translate(-155, -102, 0)
      var draw = (s, x, y, color) => { g.drawWordWrap(font, Text.of(s), x, y, 400, color) }
      g.fill(-5, -4, 315, 205, 0xff101c26 | 0)
      draw('§lWHITEOUT', 7, 5, 0xa2c8dc)
      draw('Выбор на весь мир', 187, 5, 0xa2c8dc)
      draw('Кем пойдёшь на зимовку?', 7, 20, 0xffffff)
      roles.forEach((role, i) => {
        var y = 35 + 19 * i
        g.fill(0, y, 310, y + 18, (selected === i ? 0xff32566a : hover === i ? 0xff283f51 : 0xff1a2c39) | 0)
        if (selected === i) g.fill(0, y, 2, y + 18, 0xfff9cd89 | 0)
        g.renderItem(Item.of('minecraft:' + role[2]), 5, y + 1)
        draw('§l' + role[1], 25, y + 5, 0xffffff)
        draw(role[3], 82, y + 5, 0xd4e7ef)
      })
      if (selected >= 0) {
        var row = roles[selected]
        draw(row[4], 7, 119, 0xb9e8d1)
        draw(row[5], 7, 133, 0xffcd9c)
      } else draw('Нажми на строку или клавишу от 1 до 4.', 7, 126, 0xb9d3e2)
      draw('После выбора открой дневник в инвентаре.', 7, 154, 0xb0c6d3)
      g.fill(70, 174, 240, 195, (selected < 0 ? 0xff263947 : hover === 4 ? 0xffffdda4 : 0xffefbf7b) | 0)
      draw(selected < 0 ? 'Выбери персонажа' : 'Выбрать  •  ' + roles[selected][1], 110, 181, selected < 0 ? 0xacc2cf : 0x16232c)
      e.setCanceled(true)
    } finally { pose.popPose() }
  })
}
