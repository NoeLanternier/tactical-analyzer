import { buildGameData, type GameData } from '../../src/renderer/src/engine/gameData'
import type { AugmentRaw } from '../../src/shared/types'

/* eslint-disable @typescript-eslint/no-explicit-any */

// Données de test synthétiques : quelques champions, objets et arbres de runes au format Data
// Dragon (identifiants réels du patch 16.24), et réponses U.GG / OP.GG inventées.

const champ = (id: string, key: number, tags: string[]): any => ({
  id,
  key: String(key),
  name: id,
  tags,
  info: { attack: 5, defense: 5, magic: 5 }
})

const CHAMPS = {
  data: {
    Jinx: champ('Jinx', 222, ['Marksman']),
    Warwick: champ('Warwick', 19, ['Fighter']),
    Yuumi: champ('Yuumi', 350, ['Support']),
    Kalista: champ('Kalista', 429, ['Marksman']),
    Kayn: champ('Kayn', 141, ['Fighter']),
    Fiddlesticks: champ('Fiddlesticks', 9, ['Mage'])
  }
}

const RUNE_ROWS: Record<number, [string, number[][]]> = {
  8000: [
    'Precision',
    [
      [8005, 8008, 8021, 8010],
      [9101, 9111, 8009],
      [9104, 9105, 9103],
      [8014, 8017, 8299]
    ]
  ],
  8100: [
    'Domination',
    [
      [8112, 8128, 9923],
      [8126, 8139, 8143],
      [8137, 8140, 8141],
      [8135, 8105, 8106]
    ]
  ],
  8200: [
    'Sorcery',
    [
      [8214, 8229, 8230],
      [8224, 8226, 8275],
      [8210, 8234, 8233],
      [8237, 8232, 8236]
    ]
  ],
  8300: [
    'Inspiration',
    [
      [8351, 8360, 8369],
      [8306, 8304, 8321],
      [8313, 8352, 8345],
      [8347, 8410, 8316]
    ]
  ],
  8400: [
    'Resolve',
    [
      [8437, 8439, 8465],
      [8446, 8463, 8401],
      [8429, 8444, 8473],
      [8451, 8453, 8242]
    ]
  ]
}

const RUNES = Object.entries(RUNE_ROWS).map(([id, [name, rows]]) => ({
  id: Number(id),
  key: name,
  name,
  icon: `perk-images/Styles/${name}.png`,
  slots: rows.map((row) => ({
    runes: row.map((r) => ({ id: r, key: `R${r}`, name: `Rune ${r}`, icon: `r/${r}.png` }))
  }))
}))

const item = (
  name: string,
  total: number,
  maps: number[],
  extra: Record<string, unknown> = {}
): any => ({
  name,
  gold: { total, purchasable: true },
  maps: Object.fromEntries([11, 12, 21, 30].map((m) => [String(m), maps.includes(m)])),
  tags: [],
  ...extra
})
const RIFT_ARAM = [11, 12]
const ITEMS = {
  data: {
    '3032': item('Yun Tal Wildarrows', 3000, RIFT_ARAM),
    '3085': item("Runaan's Hurricane", 2650, RIFT_ARAM),
    '3031': item('Infinity Edge', 3450, RIFT_ARAM),
    '3094': item('Rapid Firecannon', 2650, RIFT_ARAM),
    '3036': item("Lord Dominik's Regards", 3100, RIFT_ARAM),
    '3072': item('Bloodthirster', 3400, RIFT_ARAM),
    '3153': item('Blade of The Ruined King', 3200, RIFT_ARAM),
    '6631': item('Stridebreaker', 3300, RIFT_ARAM),
    '3006': item("Berserker's Greaves", 1100, RIFT_ARAM, { tags: ['Boots'] }),
    '3111': item("Mercury's Treads", 1250, RIFT_ARAM, { tags: ['Boots'] }),
    '1001': item('Boots', 300, RIFT_ARAM, { tags: ['Boots'], into: ['3006', '3111'] }),
    '1038': item('B. F. Sword', 1300, RIFT_ARAM),
    '2003': item('Health Potion', 50, RIFT_ARAM, { tags: ['Consumable'] }),
    '1055': item("Doran's Blade", 450, [11]),
    '3070': item('Tear of the Goddess', 400, RIFT_ARAM, { into: ['3003'] }),
    '4642': item('Bandleglass Mirror', 900, RIFT_ARAM),
    '3003': item("Archangel's Staff", 2900, RIFT_ARAM),
    '3040': item("Seraph's Embrace", 2900, RIFT_ARAM, {
      specialRecipe: 3003,
      inStore: false,
      gold: { total: 2900, purchasable: false }
    }),
    '3599': item('Kalista’s Black Spear', 0, RIFT_ARAM, { requiredChampion: 'Kalista' }),
    '9999': item('Arena Only', 3000, [30]),
    '3330': item('Scarecrow Effigy', 0, RIFT_ARAM, {
      requiredChampion: 'FiddleSticks',
      tags: ['Trinket']
    }),
    '3340': item('Stealth Ward', 0, RIFT_ARAM, { tags: ['Trinket'] })
  }
}

export function makeGd(): GameData {
  return buildGameData({
    version: '16.24.1',
    championsFr: CHAMPS,
    championsEn: CHAMPS,
    runesEn: RUNES,
    runesFr: RUNES,
    itemsEn: ITEMS,
    itemsFr: ITEMS
  })
}

export const JINX = 222
export const KAYN = 141
export const WARWICK = 19

/** Fichier U.GG compact (une région, un niveau, un poste). */
export function uggFile(d: unknown[], region = '12'): unknown {
  return {
    [region]: { '8': { '6': [d, '2026-12-10'] } },
    // Autre région plus petite : jamais retenue quand le monde entier existe.
    '1': { '8': { '6': [uggJinx({ games: 50 }), '2026-12-10'] } }
  }
}

/** Données U.GG de Jinx en ARAM (inventées). */
export function uggJinx(
  over: { games?: number; runes?: unknown; start?: unknown } = {}
): unknown[] {
  const games = over.games ?? 10000
  return [
    over.runes ?? [1000, 540, 8000, 8100, [8008, 9111, 9104, 8014, 8139, 8135]],
    [5000, 2600, [4, 7]],
    over.start ?? [3000, 1550, [1055, 2003, 2003]],
    [800, 440, [3032, 3006, 3085]],
    [
      900,
      480,
      ['Q', 'W', 'E', 'Q', 'Q', 'R', 'Q', 'W', 'Q', 'W', 'R', 'W', 'W', 'E', 'E', 'R', 'E', 'E'],
      'QWE'
    ],
    [
      [
        [3031, 300, 500],
        [3094, 100, 200]
      ],
      [
        [3036, 200, 380],
        [3031, 50, 100]
      ],
      [[3072, 150, 300]],
      [[2003, 1, 2]],
      [],
      []
    ],
    [Math.round(games * 0.52), games],
    false,
    [4000, 2100, ['5005', '5008', '5001']],
    [],
    [],
    [],
    [1],
    [0.5, 100]
  ]
}

/** Réponse OP.GG (format du serveur officiel, valeurs inventées). */
export function opggJinx(
  opts: { root?: boolean; runes?: string; spells?: string; core?: string } = {}
): string {
  const header = [
    ...(opts.root === false ? [] : ['class LolGetChampionAnalysis: data']),
    'class Data: summary,core_items,boots,starter_items,fourth_items,fifth_items,summoner_spells,runes,skills,skill_masteries,counters_meta',
    'class Summary: average_stats',
    'class AverageStats: play,win_rate',
    'class CoreItems: ids,play,win',
    'class Runes: primary_page_id,primary_rune_ids,secondary_page_id,secondary_rune_ids,stat_mod_ids,play,win',
    'class Skills: order,play,win',
    'class CountersMeta: text'
  ]
  const runes =
    opts.runes ?? 'Runes(8000,[8008,9111,9104,8014],8100,[8139,8135],[5005,5008,5001],9000,4700)'
  const spells = opts.spells ?? 'CoreItems([4,7],15000,7700)'
  const core = opts.core ?? 'CoreItems([3032,3085,3031],4000,2200)'
  const body =
    `LolGetChampionAnalysis(Data(Summary(AverageStats(20000,0.51)),${core},` +
    'CoreItems([3006],12000,6200),CoreItems([1038,2003,2003],3000,1500),' +
    '[CoreItems([3036],2000,1050),CoreItems([3094],1000,500)],[CoreItems([3072],1500,800)],' +
    `${spells},${runes},` +
    'Skills(["Q","W","E","Q","Q","R","Q","W","Q","W","R","W","W","E","E"],8000,4100),' +
    'CoreItems(["Q","W","E"],15000,7700),CountersMeta("a \\"quoted\\" note, with (parens)")))'
  return [...header, '', body].join('\n')
}

export const AUGMENTS: AugmentRaw[] = [
  {
    id: 1,
    en: 'Prism One',
    fr: 'Prisme un',
    rarity: 'kPrismatic',
    icon: '/lol-game-data/assets/A/One.png'
  },
  { id: 2, en: 'Prism Two', fr: 'Prisme deux', rarity: 'kPrismatic', icon: '' },
  { id: 3, en: 'Prism Three', fr: 'Prisme trois', rarity: 'kPrismatic', icon: '' },
  { id: 4, en: 'Prism Four', fr: 'Prisme quatre', rarity: 'kPrismatic', icon: '' },
  { id: 5, en: 'Prism Five', fr: 'Prisme cinq', rarity: 'kPrismatic', icon: '' },
  { id: 11, en: 'Gold One', fr: 'Or un', rarity: 'kGold', icon: '' },
  { id: 12, en: 'Gold Two', fr: 'Or deux', rarity: 'kGold', icon: '' },
  { id: 21, en: 'Silver One', fr: 'Argent un', rarity: 'kSilver', icon: '' }
]
