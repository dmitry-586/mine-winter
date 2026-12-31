// Оставляем блоки в реестре для старых построек. Верстак и JEI используют один список.
global.winterDecor = [
  /^handcrafted:(?!spruce_(chair|shelf)$).+/,
  /^decorative_blocks:.+/,
  /^mcwfences:(?!spruce_(stockade|wired)_fence$).+/,
  /^mcwwindows:(?!window_base$|spruce_(window|shutter)$).+/,
  /^mcw(doors|trpdoors|roofs|bridges):.+/
]
