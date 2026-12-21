// Glossy 3D-rendered transparent PNG game icons (generated via Gemini, auto-trimmed to public/ui/).

export function coinSvg(size = 22) {
  return `<img class="ico-svg" src="ui/coin.png" width="${size}" height="${size}" alt="" draggable="false">`;
}

export function chestSvg(kind = 'bronze', size = 68) {
  const file = kind.startsWith('pack_') ? `${kind}.webp` : `chest_${kind}.png`; // a chest or a card pack
  return `<img class="ico-svg chest-svg" style="object-fit:contain" src="ui/${file}" width="${size}" height="${size}" alt="" draggable="false">`;
}

export function giftSvg(size = 38) {
  return `<img class="ico-svg" src="ui/gift.png" width="${size}" height="${size}" alt="" draggable="false">`;
}

export function trophySvg(size = 36) {
  return `<img class="ico-svg" src="ui/trophy.png" width="${size}" height="${size}" alt="" draggable="false">`;
}

export function questSvg(size = 36) {
  return `<img class="ico-svg" src="ui/quest.png" width="${size}" height="${size}" alt="" draggable="false">`;
}

export function wheelSvg(size = 36) {
  return `<img class="ico-svg" src="ui/wheel.png" width="${size}" height="${size}" alt="" draggable="false">`;
}

export function medalSvg(size = 38) {
  return `<img class="ico-svg" src="ui/medal.png" width="${size}" height="${size}" alt="" draggable="false">`;
}

export function gearSvg(size = 26) {
  return `<img class="ico-svg" src="ui/gear.png" width="${size}" height="${size}" alt="" draggable="false">`;
}
