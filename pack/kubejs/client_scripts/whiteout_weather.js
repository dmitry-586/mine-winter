// Используем родной туман, снег и запись ветра Primal Winter.
// Дальность в блоках на открытом месте, плотность снега и громкость порыва.
const snowScene = {
  clear:    [0, 3, 0],
  frost:    [0, 3, 0],
  light:    [110, 4, 0],
  snow:     [68, 7, 0.18],
  warning:  [46, 9, 0.35],
  blizzard: [24, 12, 0.55],
  whiteout: [8, 15, 0.8],
  easing:   [76, 6, 0.15]
}
const winterConfig = Java.loadClass('com.alcatrazescapee.primalwinter.util.Config').INSTANCE
const weatherChannel = Java.loadClass('net.minecraft.sounds.SoundSource').WEATHER
const windSample = Java.loadClass('com.alcatrazescapee.primalwinter.client.PrimalWinterAmbience').WIND
let originalWinter = null
let scene = null
let gustDelay = 0
let volume = 0
let visualAge = 0

function resetWinter() {
  if (originalWinter) {
    winterConfig.fogDensity.set(originalWinter.fog)
    winterConfig.snowDensity.set(originalWinter.snow)
    winterConfig.windSounds.set(originalWinter.wind)
  }
  originalWinter = null
  scene = null
  gustDelay = 0
}

ClientEvents.loggedOut(resetWinter)

NetworkEvents.dataReceived('whiteout_weather', event => {
  const phase = event.data.getString('phase')
  if (!snowScene[phase]) return
  if (!originalWinter) {
    originalWinter = {
      fog: winterConfig.fogDensity.get(),
      snow: winterConfig.snowDensity.get(),
      wind: winterConfig.windSounds.get()
    }
    // Не накладываем случайный второй порыв на управляемый звук.
    winterConfig.windSounds.set(false)
  }
  scene = snowScene[phase]
  volume = scene[2] * (0.12 + 0.88 * event.data.getDouble('exposure'))
  visualAge = 0
})

ClientEvents.tick(() => {
  if (!scene || Client.isPaused()) return
  if (!Client.level || String(Client.level.dimension) !== 'minecraft:overworld' || ++visualAge > 400) {
    resetWinter()
    return
  }
  const range = Math.max(1, Client.options.getEffectiveRenderDistance() * 16)
  const target = scene[0] ? Math.min(1, scene[0] / range) : 1
  const fog = winterConfig.fogDensity.getAsFloat()
  const step = Math.min(0.012, 1 / range)
  winterConfig.fogDensity.set(fog + Math.max(-step, Math.min(step, target - fog)))
  if (visualAge % 10 === 0) {
    let flakes = winterConfig.snowDensity.getAsInt()
    winterConfig.snowDensity.set(flakes + Math.sign(scene[1] - flakes))
  }
  if (gustDelay > 0) gustDelay--
  if (volume > 0 && originalWinter.wind && gustDelay === 0 && Client.player) {
    let pos = Client.player
    Client.level.playLocalSound(pos.x, pos.y, pos.z, windSample.get(), weatherChannel, volume, 1, false)
    gustDelay = 180 + Math.floor(200 * (1 - scene[2]))
  }
})
