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
    ['forester', 'Лесник', 'minecraft:iron_axe', 'Рубка и охота',
      ['Рубит на 25% быстрее', 'Стрелы по дичи +20%', 'Медленнее мёрзнет'], ['Кирка медленнее на 15%']],
    ['porter', 'Силач', 'sophisticatedbackpacks:backpack', 'Груз и защита',
      ['24 места вместо 18', 'Урон вблизи +15%'], ['Еда +25%', 'Вода +15%']],
    ['ascetic', 'Аскет', 'firstaid:bandage', 'Еда и лечение',
      ['Еда −25%, вода −15%', 'Пластырь за 4 бинта'], ['Урон вблизи −10%', 'Топор и кирка −15%']],
    ['keeper', 'Завхоз', 'minecraft:iron_pickaxe', 'Добыча руды',
      ['Кирка быстрее на 25%', 'Шанс сберечь кирку 20%'], ['Урон вблизи −10%', 'Вода +10%']]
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
    return Math.max(1, Math.floor(Math.min(screen.width / 334, screen.height / 226) * 2) / 2)
  }
  function hit(screen, mouseX, mouseY) {
    const k = scale(screen)
    const x = (mouseX - screen.width / 2) / k + 155
    const y = (mouseY - screen.height / 2) / k + 104
    if (x >= 9 && x < 139 && y >= 35 && y < 167 && (y - 35) % 33 < 31) return Math.floor((y - 35) / 33)
    if (x >= 149 && x < 301 && y >= 177 && y < 199) return 4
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
    const k = scale(screen)
    const hover = hit(screen, e.mouseX, e.mouseY)
    const pose = g.pose()
    g.fill(0, 0, screen.width, screen.height, 0xa0071018 | 0)
    pose.pushPose()
    try {
      pose.translate(screen.width / 2, screen.height / 2, 0)
      pose.scale(k, k, 1)
      pose.translate(-155, -104, 0)
      var draw = (s, x, y, color) => g.drawWordWrap(font, Text.of(s), x, y, 300, color)
      g.fill(0, 0, 310, 208, 0xff101c26 | 0)
      g.fill(0, 0, 310, 2, 0xff94c6d6 | 0)
      draw('§lWHITEOUT', 10, 13, 0x9bd1e8)
      draw('Кем пойдёшь на зимовку?', 150, 13, 0xffffff)
      roles.forEach((role, i) => {
        var y = 35 + 33 * i
        g.fill(9, y, 139, y + 31, (selected === i ? 0xff34586b : hover === i ? 0xff294456 : 0xff1d303e) | 0)
        if (selected === i) g.fill(9, y, 11, y + 31, 0xfff9cd89 | 0)
        g.renderItem(Item.of(role[2]), 17, y + 7)
        draw('§l' + role[1], 40, y + 5, 0xffffff)
        draw(role[3], 40, y + 17, 0xbed8e6)
        draw(String(i + 1), 127, y + 5, 0x9ebdce)
      })
      g.fill(149, 35, 301, 165, 0xff162734 | 0)
      if (selected >= 0) {
        var row = roles[selected]
        draw('§l' + row[1], 158, 44, 0xffffff)
        row[4].forEach((line, i) => draw(line, 158, 63 + i * 13, 0xade5c7))
        g.fill(158, 106, 291, 107, 0xff385060 | 0)
        draw('Цена выбора', 158, 115, 0xffce95)
        row[5].forEach((line, i) => draw(line, 158, 131 + i * 13, 0xffd9ba))
      } else {
        draw('§lВместе или один', 158, 45, 0xffffff)
        draw('Любой выживший может', 158, 66, 0xc3dfeb)
        draw('разжечь костёр, строить', 158, 79, 0xc3dfeb)
        draw('и лечить товарищей.', 158, 92, 0xc3dfeb)
        draw('Можно взять ту же роль,', 158, 119, 0xc3dfeb)
        draw('что и у друга.', 158, 132, 0xc3dfeb)
      }
      draw('Роль на весь мир', 10, 177, 0xffce95)
      draw('1–4  Выбор   Enter  ОК', 10, 191, 0xb9d3e2)
      g.fill(149, 177, 301, 199, (selected < 0 ? 0xff263947 : hover === 4 ? 0xffffdda4 : 0xffefbf7b) | 0)
      var label = selected < 0 ? 'Выбери персонажа' : 'Выбрать  •  ' + roles[selected][1]
      draw(label, 225 - Math.floor(font.width(label) / 2), 184, selected < 0 ? 0xacc2cf : 0x16232c)
      e.setCanceled(true)
    } finally { pose.popPose() }
  })

  // Exhausted присылает причину отказа строкой без ключа локализации.
  ForgeEvents.onEvent('net.minecraftforge.client.event.ClientChatReceivedEvent$System', e => {
    if (!e.isOverlay()) return
    const message = e.message.getString()
    const current = /^(?:§.)?Comfort: ([0-9.,]+)$/.exec(message)
    if (current) e.message = Text.of('§eКомфорт ' + current[1])
    const score = /\(([0-9.,]+\/[0-9.,]+) comfort\)$/.exec(message)
    if (score) e.message = Text.of('§cКомфорт ' + score[1] + '. Проверь крышу, свет и запас еды.')
  })
}
