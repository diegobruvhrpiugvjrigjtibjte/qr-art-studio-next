// QR Art Studio: ready-made designs. Each one is only the difference from the default design (qr-engine.js).
(function (root) {
  'use strict';
  var T = [
    ['classic', 'Classic', 'Classico', { mod: 'square', eye: 'square', ball: 'square', c1: '#000000' }],
    ['studio', 'Studio', 'Studio', { mod: 'fluid', eye: 'rounded', ball: 'circle', c1: '#0b1220', ballC: '#1f5eff' }],
    ['ocean', 'Ocean', 'Oceano', { mod: 'barsv', eye: 'circle', ball: 'circle', mode: 'linear', c1: '#0b4f8a', c2: '#0a7f8f', angle: 60, eyeC: '#0b3c6b' }],
    ['terracotta', 'Terracotta', 'Terracotta', { mod: 'classy', eye: 'leaf', ball: 'leaf', c1: '#8f3a1f', bg: '#fbf1e7', eyeC: '#5c2413' }],
    ['confetti', 'Confetti', 'Coriandoli', { mod: 'bubbles', eye: 'circle', ball: 'circle', mode: 'multi', c1: '#c2255c', c2: '#1864ab', c3: '#5f3dc4', eyeC: '#1b1464' }],
    ['botanic', 'Botanic', 'Botanico', { mod: 'leaf', eye: 'petal', ball: 'leaf', c1: '#1e5b3a', bg: '#f2f7ec', logo: 'icon:leaf', logoPlate: 'circle' }],
    ['menu', 'Menu', 'Menu', { mod: 'rounded', eye: 'rounded', ball: 'rounded', c1: '#2b2118', frame: 'bottom', frameC: '#b3321f', frameText: ['OUR MENU', 'IL MENU'], logo: 'icon:utensils', logoC: '#b3321f', logoPlate: 'circle' }],
    ['cafe', 'Café', 'Caffè', { mod: 'dots', eye: 'circle', ball: 'circle', c1: '#4a2c1a', bg: '#fdf6ec', frame: 'ring', frameC: '#4a2c1a', frameText: ['SCAN AND SIT DOWN', 'INQUADRA E ACCOMODATI'], shape: 'circle', logo: 'icon:mug-hot', logoPlate: 'circle' }],
    ['wifi', 'Guest Wi-Fi', 'Wi-Fi ospiti', { mod: 'fluid', eye: 'rounded', ball: 'rounded', c1: '#143a8c', logo: 'icon:wifi', logoPlate: 'circle', frame: 'pill', frameC: '#143a8c', frameText: ['FREE WI-FI', 'WI-FI GRATIS'] }],
    ['wedding', 'Wedding', 'Matrimonio', { mod: 'dots', eye: 'drop', ball: 'heart', c1: '#6d5a2f', bg: '#fffdf8', logo: 'icon:heart', logoC: '#a68a3f', logoPlate: 'circle', frame: 'polaroid', frameC: '#6d5a2f', font: 'hand', frameText: ['Our wedding', 'Il nostro matrimonio'] }],
    ['ticket', 'Ticket', 'Biglietto', { mod: 'square', eye: 'octagon', ball: 'octagon', c1: '#1d1d1f', frame: 'ticket', frameC: '#1d1d1f', bg: '#fff7d6', font: 'mono', frameText: ['ADMIT ONE', 'INGRESSO'] }],
    ['app', 'App', 'App', { mod: 'rounded', eye: 'rounded', ball: 'circle', c1: '#101828', frame: 'phone', frameC: '#101828', frameText: ['GET THE APP', 'SCARICA L’APP'] }],
    ['instagram', 'Instagram', 'Instagram', { mod: 'dots', eye: 'rounded', ball: 'circle', mode: 'linear', c1: '#6a2fb5', c2: '#c4315a', angle: 45, logo: 'icon:instagram' }],
    ['whatsapp', 'WhatsApp', 'WhatsApp', { mod: 'fluid', eye: 'circle', ball: 'circle', c1: '#0f6b3c', bg: '#f1fbf4', logo: 'icon:whatsapp', logoPlate: 'circle', frame: 'bubble', frameC: '#0f6b3c', frameText: ['WRITE TO US', 'SCRIVICI'] }],
    ['pixel', 'Pixel', 'Pixel', { mod: 'small', eye: 'square', ball: 'square', c1: '#22223b', eyeC: '#c9184a', ballC: '#22223b', font: 'mono', frame: 'line', frameC: '#22223b' }],
    ['night', 'Night', 'Notte', { mod: 'sparkle', eye: 'circle', ball: 'star', c1: '#ffe08a', bg: '#101a3a', eyeC: '#ffffff', ballC: '#ffe08a' }],
    ['love', 'Love', 'Amore', { mod: 'heart', eye: 'rounded', ball: 'heart', c1: '#c21e4b', bg: '#fff5f7', logo: 'icon:heart', logoPlate: 'circle' }],
    ['garden', 'Garden', 'Giardino', { mod: 'flower', eye: 'petal', ball: 'flower', mode: 'multi', c1: '#7b2d8b', c2: '#b02a5b', c3: '#34459c', eyeC: '#3d1f56', bg: '#fdf9ff' }],
    ['honey', 'Honey', 'Miele', { mod: 'hexagon', eye: 'octagon', ball: 'octagon', c1: '#6b4300', bg: '#fff4cf' }],
    ['mosaic', 'Mosaic', 'Mosaico', { mod: 'mosaic', eye: 'soft', ball: 'grid', mode: 'multi', c1: '#0f4c5c', c2: '#9a031e', c3: '#5f0f40' }],
    ['lines', 'Lines', 'Linee', { mod: 'barsh', eye: 'circle', ball: 'bars', c1: '#111827', shape: 'circle' }],
    ['gym', 'Sport', 'Sport', { mod: 'diamond', eye: 'octagon', ball: 'octagon', c1: '#111111', frame: 'top', frameC: '#d9480f', font: 'impact', frameText: ['JOIN THE TEAM', 'UNISCITI A NOI'] }],
    ['focus', 'Focus', 'Mirino', { mod: 'rounded', eye: 'rounded', ball: 'rounded', c1: '#0b1220', frame: 'corners', frameC: '#1f5eff', frameText: ['SCAN ME', 'INQUADRAMI'] }],
    ['dots', 'Bubbles', 'Bolle', { mod: 'dots', eye: 'dots', ball: 'grid', mode: 'radial', c1: '#5f0f8f', c2: '#1f3fae', shape: 'circle' }],
  ].map(function (t) { return { id: t[0], name: { en: t[1], it: t[2] }, design: t[3] }; });

  function design(t, lang) { var d = Object.assign({}, t.design); if (Array.isArray(d.frameText)) d.frameText = d.frameText[lang === 'it' ? 1 : 0]; return d; }

  // The texts that come with the templates: anything else was written by the person and must be kept.
  var STOCK = ['', 'QR', 'SCAN ME', 'INQUADRAMI'];
  T.forEach(function (t) { STOCK = STOCK.concat(t.design.frameText || []); });
  function own(text) { return STOCK.indexOf(String(text || '').trim()) < 0; }

  // Colour pairs: [ink, second colour, background]
  var PALETTES = [['#0b1220', '#1f5eff', '#ffffff'], ['#000000', '#444444', '#ffffff'], ['#143a8c', '#0a7f8f', '#f3f8ff'], ['#1e5b3a', '#4b7f1a', '#f2f7ec'], ['#8f3a1f', '#b3321f', '#fbf1e7'], ['#6a2fb5', '#c4315a', '#ffffff'],
    ['#c21e4b', '#8a1c7c', '#fff5f7'], ['#4a2c1a', '#8a5a2b', '#fdf6ec'], ['#6b4300', '#9a3b00', '#fff4cf'], ['#0f4c5c', '#5f0f40', '#f5fbfc'], ['#22223b', '#c9184a', '#f6f5fb'], ['#ffe08a', '#ffffff', '#101a3a']];

  root.QRTemplates = { list: T, design: design, own: own, PALETTES: PALETTES };
}(typeof globalThis !== 'undefined' ? globalThis : this));
