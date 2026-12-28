// Données réelles (28 décembre 2026) : champions des parties de Noé et parts de postes mesurées en
// Or à Émeraude (parties de chaque champion à chaque poste : top, jungle, mid, bot, support).
/* eslint-disable */
export const CHAMPS: Record<string, any> = {
  Amumu: {
    id: 'Amumu',
    key: '32',
    name: 'Amumu',
    tags: ['Tank', 'Support'],
    info: { attack: 2, defense: 6, magic: 8, difficulty: 3 },
    stats: { attackrange: 125 }
  },
  Anivia: {
    id: 'Anivia',
    key: '34',
    name: 'Anivia',
    tags: ['Mage'],
    info: { attack: 1, defense: 4, magic: 10, difficulty: 10 },
    stats: { attackrange: 600 }
  },
  Annie: {
    id: 'Annie',
    key: '1',
    name: 'Annie',
    tags: ['Mage', 'Support'],
    info: { attack: 2, defense: 3, magic: 10, difficulty: 6 },
    stats: { attackrange: 625 }
  },
  Braum: {
    id: 'Braum',
    key: '201',
    name: 'Braum',
    tags: ['Tank', 'Support'],
    info: { attack: 3, defense: 9, magic: 4, difficulty: 3 },
    stats: { attackrange: 125 }
  },
  Caitlyn: {
    id: 'Caitlyn',
    key: '51',
    name: 'Caitlyn',
    tags: ['Marksman'],
    info: { attack: 8, defense: 2, magic: 2, difficulty: 6 },
    stats: { attackrange: 650 }
  },
  Fiora: {
    id: 'Fiora',
    key: '114',
    name: 'Fiora',
    tags: ['Fighter', 'Assassin'],
    info: { attack: 10, defense: 4, magic: 2, difficulty: 3 },
    stats: { attackrange: 150 }
  },
  Garen: {
    id: 'Garen',
    key: '86',
    name: 'Garen',
    tags: ['Fighter', 'Tank'],
    info: { attack: 7, defense: 7, magic: 1, difficulty: 5 },
    stats: { attackrange: 175 }
  },
  Hecarim: {
    id: 'Hecarim',
    key: '120',
    name: 'Hecarim',
    tags: ['Fighter', 'Tank'],
    info: { attack: 8, defense: 6, magic: 4, difficulty: 6 },
    stats: { attackrange: 175 }
  },
  Illaoi: {
    id: 'Illaoi',
    key: '420',
    name: 'Illaoi',
    tags: ['Fighter', 'Tank'],
    info: { attack: 8, defense: 6, magic: 3, difficulty: 4 },
    stats: { attackrange: 125 }
  },
  Jax: {
    id: 'Jax',
    key: '24',
    name: 'Jax',
    tags: ['Fighter'],
    info: { attack: 7, defense: 5, magic: 7, difficulty: 5 },
    stats: { attackrange: 125 }
  },
  Jhin: {
    id: 'Jhin',
    key: '202',
    name: 'Jhin',
    tags: ['Marksman', 'Mage'],
    info: { attack: 10, defense: 2, magic: 6, difficulty: 6 },
    stats: { attackrange: 550 }
  },
  Jinx: {
    id: 'Jinx',
    key: '222',
    name: 'Jinx',
    tags: ['Marksman'],
    info: { attack: 9, defense: 2, magic: 4, difficulty: 6 },
    stats: { attackrange: 525 }
  },
  Kaisa: {
    id: 'Kaisa',
    key: '145',
    name: "Kai'Sa",
    tags: ['Marksman', 'Mage'],
    info: { attack: 8, defense: 5, magic: 3, difficulty: 6 },
    stats: { attackrange: 525 }
  },
  Katarina: {
    id: 'Katarina',
    key: '55',
    name: 'Katarina',
    tags: ['Assassin', 'Mage'],
    info: { attack: 4, defense: 3, magic: 9, difficulty: 8 },
    stats: { attackrange: 125 }
  },
  Locke: {
    id: 'Locke',
    key: '805',
    name: 'Locke',
    tags: ['Assassin', 'Mage'],
    info: { attack: 6, defense: 4, magic: 2, difficulty: 5 },
    stats: { attackrange: 125 }
  },
  Lux: {
    id: 'Lux',
    key: '99',
    name: 'Lux',
    tags: ['Mage', 'Support'],
    info: { attack: 2, defense: 4, magic: 9, difficulty: 5 },
    stats: { attackrange: 550 }
  },
  Malzahar: {
    id: 'Malzahar',
    key: '90',
    name: 'Malzahar',
    tags: ['Mage'],
    info: { attack: 2, defense: 2, magic: 9, difficulty: 6 },
    stats: { attackrange: 500 }
  },
  MasterYi: {
    id: 'MasterYi',
    key: '11',
    name: 'Master Yi',
    tags: ['Fighter', 'Assassin'],
    info: { attack: 10, defense: 4, magic: 2, difficulty: 4 },
    stats: { attackrange: 175 }
  },
  Mel: {
    id: 'Mel',
    key: '800',
    name: 'Mel',
    tags: ['Mage', 'Support'],
    info: { attack: 2, defense: 4, magic: 9, difficulty: 5 },
    stats: { attackrange: 550 }
  },
  Milio: {
    id: 'Milio',
    key: '902',
    name: 'Milio',
    tags: ['Support', 'Mage'],
    info: { attack: 2, defense: 4, magic: 8, difficulty: 5 },
    stats: { attackrange: 525 }
  },
  Nami: {
    id: 'Nami',
    key: '267',
    name: 'Nami',
    tags: ['Support', 'Mage'],
    info: { attack: 4, defense: 3, magic: 7, difficulty: 5 },
    stats: { attackrange: 550 }
  },
  Orianna: {
    id: 'Orianna',
    key: '61',
    name: 'Orianna',
    tags: ['Mage', 'Support'],
    info: { attack: 4, defense: 3, magic: 9, difficulty: 7 },
    stats: { attackrange: 525 }
  },
  Senna: {
    id: 'Senna',
    key: '235',
    name: 'Senna',
    tags: ['Support', 'Marksman'],
    info: { attack: 7, defense: 2, magic: 6, difficulty: 7 },
    stats: { attackrange: 600 }
  },
  Sion: {
    id: 'Sion',
    key: '14',
    name: 'Sion',
    tags: ['Tank', 'Fighter'],
    info: { attack: 5, defense: 9, magic: 3, difficulty: 5 },
    stats: { attackrange: 175 }
  },
  Sona: {
    id: 'Sona',
    key: '37',
    name: 'Sona',
    tags: ['Support', 'Mage'],
    info: { attack: 5, defense: 2, magic: 8, difficulty: 4 },
    stats: { attackrange: 550 }
  },
  Sylas: {
    id: 'Sylas',
    key: '517',
    name: 'Sylas',
    tags: ['Mage', 'Assassin'],
    info: { attack: 3, defense: 4, magic: 8, difficulty: 5 },
    stats: { attackrange: 175 }
  },
  TahmKench: {
    id: 'TahmKench',
    key: '223',
    name: 'Tahm Kench',
    tags: ['Tank', 'Support'],
    info: { attack: 3, defense: 9, magic: 6, difficulty: 5 },
    stats: { attackrange: 175 }
  },
  Teemo: {
    id: 'Teemo',
    key: '17',
    name: 'Teemo',
    tags: ['Marksman', 'Mage'],
    info: { attack: 5, defense: 3, magic: 7, difficulty: 6 },
    stats: { attackrange: 500 }
  },
  Thresh: {
    id: 'Thresh',
    key: '412',
    name: 'Thresh',
    tags: ['Support', 'Tank'],
    info: { attack: 5, defense: 6, magic: 6, difficulty: 7 },
    stats: { attackrange: 450 }
  },
  Trundle: {
    id: 'Trundle',
    key: '48',
    name: 'Trundle',
    tags: ['Fighter', 'Tank'],
    info: { attack: 7, defense: 6, magic: 2, difficulty: 5 },
    stats: { attackrange: 175 }
  },
  Varus: {
    id: 'Varus',
    key: '110',
    name: 'Varus',
    tags: ['Marksman', 'Mage'],
    info: { attack: 7, defense: 3, magic: 4, difficulty: 2 },
    stats: { attackrange: 575 }
  },
  Vayne: {
    id: 'Vayne',
    key: '67',
    name: 'Vayne',
    tags: ['Marksman', 'Assassin'],
    info: { attack: 10, defense: 1, magic: 1, difficulty: 8 },
    stats: { attackrange: 550 }
  },
  Warwick: {
    id: 'Warwick',
    key: '19',
    name: 'Warwick',
    tags: ['Fighter', 'Tank'],
    info: { attack: 9, defense: 5, magic: 3, difficulty: 3 },
    stats: { attackrange: 125 }
  },
  XinZhao: {
    id: 'XinZhao',
    key: '5',
    name: 'Xin Zhao',
    tags: ['Fighter', 'Tank'],
    info: { attack: 8, defense: 6, magic: 3, difficulty: 2 },
    stats: { attackrange: 175 }
  },
  Yorick: {
    id: 'Yorick',
    key: '83',
    name: 'Yorick',
    tags: ['Fighter', 'Tank'],
    info: { attack: 6, defense: 6, magic: 4, difficulty: 6 },
    stats: { attackrange: 175 }
  }
}

export const POSITIONS = {
  roles: ['top', 'jungle', 'mid', 'bot', 'support'],
  champs: {
    Amumu: [79, 13730, 23, 0, 3441],
    Anivia: [1748, 0, 6617, 380, 1742],
    Annie: [610, 0, 12152, 276, 1447],
    Braum: [32, 0, 0, 0, 16501],
    Caitlyn: [414, 0, 485, 48374, 108],
    Fiora: [14788, 0, 360, 184, 125],
    Garen: [41130, 435, 1928, 78, 74],
    Hecarim: [32, 14276, 0, 0, 0],
    Illaoi: [13383, 69, 291, 45, 76],
    Jax: [20704, 4659, 318, 86, 225],
    Jhin: [428, 242, 695, 59285, 275],
    Jinx: [41, 0, 96, 41445, 35],
    Kaisa: [484, 330, 1032, 51042, 155],
    Katarina: [410, 40, 23612, 3335, 98],
    Locke: [459, 1676, 14473, 285, 193],
    Lux: [249, 24, 16416, 2921, 31772],
    Malzahar: [2239, 71, 23684, 914, 453],
    MasterYi: [1665, 22348, 369, 386, 233],
    Mel: [184, 0, 9327, 4947, 1885],
    Milio: [0, 0, 0, 0, 19347],
    Nami: [0, 0, 20, 0, 45053],
    Orianna: [107, 32, 11895, 186, 297],
    Senna: [240, 0, 100, 2581, 26917],
    Sion: [12930, 24689, 2688, 497, 1318],
    Sona: [21, 0, 58, 25, 14679],
    Sylas: [2260, 15670, 15328, 178, 2514],
    TahmKench: [9210, 177, 323, 899, 11024],
    Teemo: [22437, 4629, 1084, 655, 3715],
    Thresh: [116, 0, 56, 57, 41886],
    Trundle: [8571, 4002, 108, 53, 347],
    Varus: [1437, 0, 844, 13940, 115],
    Vayne: [6623, 534, 664, 22932, 73],
    Warwick: [6193, 17246, 186, 32, 76],
    XinZhao: [895, 7664, 1238, 109, 121],
    Yorick: [15458, 514, 723, 88, 131]
  } as Record<string, number[]>
}
