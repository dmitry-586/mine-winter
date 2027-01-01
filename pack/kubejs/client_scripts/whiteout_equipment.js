JEIEvents.hideItems(event => {
  event.hide(/^tacz:(?!modern_kinetic_gun$|ammo$).+/)
})
ItemEvents.tooltip(event => {
  event.add('tacz:modern_kinetic_gun', ['§6Лесник · II уровень', 'R · зарядить    ПКМ · прицел    ЛКМ · выстрел'])
  event.add('tacz:ammo', 'Патрон .45-70 · Springfield 1873')
})
