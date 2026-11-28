// Everything Crowd Rush is made of that isn't code: cities, colours, hats,
// power-ups and the names the rival crowds go by.

/** Cities, in unlock order. Winning a round in one opens the next. */
export const LEVELS = [
  {
    id: 'downtown',
    name: 'Downtown',
    blurb: 'Glass towers and wide avenues.',
    size: 150,
    block: 21,
    street: 8,
    bots: 7,
    neutrals: 900,
    sky: [0x8fd3ff, 0xe7f6ff],
    fog: 0xcfe9ff,
    ground: 0x6b7280,
    walk: 0xb9bfc9,
    park: 0x7ccf6a,
    buildings: [0x9fb6d6, 0xc7d3e6, 0x7f95b8, 0xe3e8f0, 0x6d84a8],
    roof: 0x5e6b7d,
    tree: 0x3fae5a,
    edge: 'water',
  },
  {
    id: 'beach',
    name: 'Beach Town',
    blurb: 'Pastel houses by the sea.',
    size: 150,
    block: 20,
    street: 8,
    bots: 8,
    neutrals: 950,
    sky: [0x6fd0ff, 0xfff3d6],
    fog: 0xfde8c8,
    ground: 0xe9cf98,
    walk: 0xf6e5bd,
    park: 0x8fd16c,
    buildings: [0xffb5a7, 0xa8e6cf, 0xffd3b6, 0x9ad0ec, 0xfff1a8],
    roof: 0xe07a5f,
    tree: 0x2fa36b,
    edge: 'water',
    palms: true,
  },
  {
    id: 'snow',
    name: 'Snow Village',
    blurb: 'Snowy squares and cosy cabins.',
    size: 156,
    block: 21,
    street: 9,
    bots: 8,
    neutrals: 1000,
    sky: [0xa9d4f5, 0xf4fbff],
    fog: 0xe8f3fb,
    ground: 0xdfe8f1,
    walk: 0xffffff,
    park: 0xf2f7fb,
    buildings: [0xb5523b, 0x8d5a3b, 0xd9a066, 0x6c8ebf, 0xa34a4a],
    roof: 0xf4f8fc,
    tree: 0x2e7d5b,
    edge: 'snow',
  },
  {
    id: 'neon',
    name: 'Neon Night',
    blurb: 'Bright signs, dark streets.',
    size: 160,
    block: 22,
    street: 9,
    bots: 9,
    neutrals: 1100,
    sky: [0x1b0f3b, 0x3d1a6e],
    fog: 0x2a1655,
    ground: 0x262338,
    walk: 0x3a3552,
    park: 0x2f5a4a,
    buildings: [0x3b2f6b, 0x2c3e70, 0x4a2a5e, 0x26324f, 0x5a2d55],
    roof: 0x1c1830,
    tree: 0x2bd99a,
    edge: 'water',
    night: true,
  },
  {
    id: 'sunset',
    name: 'Sunset Harbor',
    blurb: 'The biggest city. The biggest crowds.',
    size: 170,
    block: 22,
    street: 9,
    bots: 10,
    neutrals: 1250,
    sky: [0xff8f6b, 0xffd9a0],
    fog: 0xffc9a3,
    ground: 0x7a6a6a,
    walk: 0xd8bfa8,
    park: 0x9bc46b,
    buildings: [0xf2a65a, 0xe56b6f, 0xb56576, 0xeaac8b, 0x6d597a],
    roof: 0x4a3b52,
    tree: 0x5c9e4a,
    edge: 'water',
  },
];

/** Crowd colours. The first is free; the rest are bought with coins. */
export const COLORS = [
  { id: 'blue', hex: 0x3d8bff, price: 0 },
  { id: 'red', hex: 0xff4d5e, price: 0 },
  { id: 'green', hex: 0x2ecc71, price: 150 },
  { id: 'yellow', hex: 0xffcc00, price: 150 },
  { id: 'purple', hex: 0x9b5cff, price: 250 },
  { id: 'orange', hex: 0xff8c2e, price: 250 },
  { id: 'pink', hex: 0xff6fcf, price: 350 },
  { id: 'cyan', hex: 0x19d3e6, price: 350 },
  { id: 'lime', hex: 0xa6e22e, price: 450 },
  { id: 'black', hex: 0x30323d, price: 600 },
];

/** Hats for the crowd's leader. */
export const HATS = [
  { id: 'none', name: 'No hat', price: 0 },
  { id: 'cap', name: 'Cap', price: 100 },
  { id: 'crown', name: 'Crown', price: 400 },
  { id: 'cowboy', name: 'Cowboy', price: 250 },
  { id: 'party', name: 'Party hat', price: 200 },
  { id: 'viking', name: 'Viking', price: 350 },
  { id: 'tophat', name: 'Top hat', price: 300 },
  { id: 'halo', name: 'Halo', price: 500 },
];

/** Pick-ups lying around the city. `time` is how long the effect lasts. */
export const POWERUPS = {
  speed: { name: 'Speed', color: 0xffcc00, time: 6 },
  magnet: { name: 'Magnet', color: 0xff4d8d, time: 8 },
  shield: { name: 'Shield', color: 0x2ee6a8, time: 6 },
  crowd: { name: '+20 Crowd', color: 0x7b5cff, time: 0 },
};

export const BOT_NAMES = [
  'Zoomer', 'Mango', 'Pixel', 'Rocket', 'Bubbles', 'Ninja', 'Captain', 'Waffle', 'Turbo', 'Biscuit', 'Comet', 'Noodle',
  'Blaze', 'Pickle', 'Shadow', 'Taco', 'Ziggy', 'Sprout', 'Maverick', 'Jelly', 'Echo', 'Banjo', 'Cosmo', 'Muffin',
];

export const NEUTRAL = 0xd9dce3;

export const MODES = {
  classic: { name: 'Classic', blurb: 'Biggest crowd after 2 minutes wins.', time: 120 },
  last: { name: 'Last Standing', blurb: 'Swallow every other crowd. No timer.', time: 0 },
};
