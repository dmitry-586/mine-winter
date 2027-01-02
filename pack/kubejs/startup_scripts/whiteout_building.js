// Верстак и JEI используют один список укреплений.
global.winterDecor = [
  /^mcwfences:(?!spruce_(stockade|wired)_fence$).+/,
  /^mcwwindows:(?!window_base$|spruce_(window|shutter)$).+/
]

StartupEvents.modifyCreativeTab('mcwfences:fenceitemgroup', event => event.remove(global.winterDecor[0]))
StartupEvents.modifyCreativeTab('mcwwindows:mcwwindows', event => event.remove(global.winterDecor[1]))
