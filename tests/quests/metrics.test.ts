import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  gameMetrics,
  multikillsOf,
  respawnTime,
  itemMetrics,
  peakMetrics
} from '../../src/renderer/src/quests/metrics'
import { DATA, game, itemId } from './helpers'

// Mesures : chaque chiffre d'une quête doit être exact sur des parties construites à la main.

test('base : victoire, KDA, participation, rangs', () => {
  const f = game({ me: { k: 8, d: 2, a: 10, phys: 20000, magic: 10000, vision: 40 }, win: true })
  const m = gameMetrics(f, DATA)
  assert.equal(m.win, 1)
  assert.equal(m.k, 8)
  assert.equal(m.ka, 18)
  assert.equal(m.kda, 9)
  // Équipe : 8 + 4 × 4 = 24 éliminations.
  assert.equal(m.teamK, 24)
  assert.equal(Math.round(m.kp!), 75)
  assert.equal(m.dmgRank, 1)
  assert.equal(m.kRank, 1)
  assert.equal(m.visRank, 1)
  assert.equal(m.dur, 30)
  assert.equal(m.cs, 160)
  assert.equal(Math.round(m.csm! * 100) / 100, 5.33)
})

test('dégâts bruts comptés dans les dégâts et la part de l’équipe', () => {
  const f = game({ me: { phys: 10000, magic: 0, x: { dmgT: 10000 } } })
  const m = gameMetrics(f, DATA)
  assert.equal(m.dmg, 20000)
  assert.equal(m.dmgT, 10000)
  // Équipe : 20 000 + 4 × 14 000.
  assert.equal(Math.round(m.share!), Math.round((100 * 20000) / 76000))
})

test('éliminations : solo, avant 10 min, tardives, sur chaque poste adverse', () => {
  // pid 2 = moi (jungle bleue) ; 6..10 = adversaires (top, jungle, mid, bot, support).
  const f = game({
    kills: [
      [100, 2, 7, []],
      [400, 2, 6, [1]],
      [700, 7, 2, []],
      [1900, 2, 9, []],
      [1950, 2, 9, [3]]
    ]
  })
  const m = gameMetrics(f, DATA)
  assert.equal(m.solo, 2)
  assert.equal(m.k10, 2)
  assert.equal(m.kLate, 2)
  assert.equal(m.d10, 0)
  assert.equal(m.td3, 1)
  assert.equal(m.td15, 2)
  assert.equal(m.onJg, 1)
  assert.equal(m.onTop, 1)
  assert.equal(m.onBot, 2)
  assert.equal(m.fb, 1)
})

test('multikills : historique si connu, sinon chronologie', () => {
  assert.deepEqual(multikillsOf([100, 105, 112]), { largest: 3, n: { 2: 1, 3: 1, 4: 0, 5: 0 } })
  assert.equal(multikillsOf([100, 120]).largest, 1)
  assert.equal(multikillsOf([10, 15, 20, 25, 50]).largest, 5)
  const f = game({ me: { x: { multi: 4, x2: 2, x3: 1, x4: 1, x5: 0 } }, kills: [[100, 2, 6, []]] })
  assert.equal(gameMetrics(f, DATA).multi, 4)
  const g = game({
    kills: [
      [100, 2, 6, []],
      [104, 2, 7, []],
      [108, 2, 8, []]
    ]
  })
  assert.equal(gameMetrics(g, DATA).multi, 3)
})

test('positions : jungle adverse, base adverse, rivière, voies avant 14 min', () => {
  const f = game({
    kills: [
      [300, 2, 6, []],
      [400, 2, 7, []],
      [500, 2, 8, []],
      [600, 3, 9, [2]],
      [700, 2, 10, []],
      [2000, 2, 6, []]
    ],
    killPos: [
      [1500, 9000], // voie du haut
      [10000, 7500], // jungle rouge (adverse)
      [6500, 8300], // rivière
      [9000, 1500], // voie du bas (assistance)
      [5000, 7500], // jungle bleue (la mienne)
      [13800, 13800] // base rouge
    ]
  })
  const m = gameMetrics(f, DATA)
  assert.equal(m.kEJ, 1)
  assert.equal(m.kRiv, 1)
  assert.equal(m.kEB, 1)
  assert.equal(m.lanes, 2)
  // Côté rouge : la jungle adverse est la bleue.
  const red = game({ kills: [[300, 2, 6, []]], killPos: [[5000, 7500]] })
  // Le joueur local est dans l'équipe bleue dans ces parties : on inverse les équipes.
  for (const p of red.players) p.team = p.team === 100 ? 200 : 100
  assert.equal(gameMetrics(red, DATA).kEJ, 1)
})

test('ace : les cinq adversaires en 30 secondes, avec ta participation', () => {
  const kills: [number, number, number, number[]][] = [
    [1000, 1, 6, []],
    [1005, 3, 7, [2]],
    [1010, 4, 8, []],
    [1015, 1, 9, []],
    [1020, 5, 10, []],
    // Deuxième vague sans moi.
    [1600, 1, 6, []],
    [1605, 3, 7, []],
    [1610, 4, 8, []],
    [1615, 1, 9, []],
    [1620, 5, 10, []]
  ]
  assert.equal(gameMetrics(game({ kills }), DATA).ace, 1)
  assert.equal(gameMetrics(game({ kills: kills.slice(0, 4) }), DATA).ace, 0)
})

test('éliminations pendant que tu es mort : relevé en partie, sinon estimé', () => {
  // Relevé : mort de 298 à 330 s.
  const live = { from: 0, to: 1800, peak: {}, dead: [[300, 330]] as [number, number][], ev: [] }
  const f = game({
    kills: [
      [298, 7, 2, []],
      [320, 2, 6, []],
      [340, 2, 8, []]
    ],
    live
  })
  assert.equal(gameMetrics(f, DATA).wd, 1)
  // Estimé : mort à 600 s au niveau 6 (16 s de réapparition).
  assert.equal(Math.round(respawnTime(6, 600)), 16)
  const g = game({
    kills: [
      [600, 7, 2, []],
      [610, 2, 6, []],
      [625, 2, 8, []]
    ]
  })
  assert.equal(gameMetrics(g, DATA).wd, 1)
  // Mort tardive : réapparition plus longue.
  assert.ok(respawnTime(18, 50 * 60) > 52.5 * 1.3)
  assert.ok(respawnTime(18, 80 * 60) <= 52.5 * 1.5 + 1e-9)
})

test('vis-à-vis : écart de farm à 10 min et d’or à 15 min', () => {
  const f = game({
    csOf: (pid, m) => (pid === 2 ? 8 * m : 6 * m),
    goldOf: (pid, m) => (pid === 2 ? 600 * m : 450 * m)
  })
  const m = gameMetrics(f, DATA)
  assert.equal(m.csd10, 20)
  assert.equal(m.gd15, 2250)
  assert.equal(m.cs10, 80)
})

test('retard et avance d’or de l’équipe', () => {
  const f = game({ goldOf: (pid, m) => (pid <= 5 ? 400 * m : m <= 20 ? 500 * m : 300 * m) })
  const m = gameMetrics(f, DATA)
  // Minute 20 : 5 × (10 000 − 8 000).
  assert.equal(m.deficit, 10000)
  // Minute 30 : 5 × (12 000 − 9 000).
  assert.equal(m.lead, 15000)
})

test('objets : bottes, légendaires, tank, puissance, dégâts', () => {
  const tank = itemMetrics(
    [
      itemId('Boots'),
      itemId('Thornmail'),
      itemId("Warmog's Armor"),
      itemId("Rabadon's Deathcap"),
      itemId('Infinity Edge')
    ],
    DATA
  )
  assert.equal(tank.boots, 1)
  assert.equal(tank.leg, 4)
  assert.equal(tank.tankIt, 2)
  assert.equal(tank.apIt, 1)
  assert.equal(tank.adIt, 1)
  assert.equal(tank[`it${itemId('Thornmail')}`], 1)
  assert.equal(itemMetrics([itemId('Trinity Force')], DATA).tankIt, 0)
  assert.equal(itemMetrics([], DATA).boots, 0)
})

test('premier objet légendaire : seulement si les achats sont connus', () => {
  const rab = itemId("Rabadon's Deathcap")
  const f = game({
    items: [
      [60, 2, 1001, 1],
      [780, 2, rab, 1]
    ],
    itemSource: 'live'
  })
  assert.equal(gameMetrics(f, DATA).fi, 13)
  assert.equal(gameMetrics(game(), DATA).fi, undefined)
})

test('statistiques maximales et vols (relevés de l’app)', () => {
  const p = peakMetrics({
    critChance: 0.5,
    moveSpeed: 700,
    abilityPower: 300,
    currentGold: 4200,
    lifeSteal: 0.12,
    attackRange: 650
  })
  assert.equal(p.pCrit, 50)
  assert.equal(p.pMS, 700)
  assert.equal(p.pGold, 4200)
  assert.equal(Math.round(p.pLS!), 12)
  assert.equal(p.pRange, 650)
  const live = {
    from: 0,
    to: 1800,
    peak: { moveSpeed: 900 },
    dead: [],
    ev: [
      [1500, 'BaronKill', 1, 1, 0],
      [1400, 'DragonKill', 2, 1, 0],
      [1300, 'DragonKill', 1, 0, 0]
    ] as [number, string, number, number, number][]
  }
  const m = gameMetrics(game({ live }), DATA)
  assert.equal(m.steal, 1)
  assert.equal(m.pMS, 900)
  // Sans relevé : mesures inconnues.
  const none = gameMetrics(game(), DATA)
  assert.equal(none.steal, undefined)
  assert.equal(none.pAP, undefined)
})

test('tours : détruites par l’équipe, participations, dernier coup', () => {
  const f = game({
    buildings: [
      [900, 2, 200, 'tower', []],
      [1000, 0, 200, 'tower', [2]],
      [1100, 7, 100, 'tower', []],
      [1200, 2, 200, 'inhib', []]
    ]
  })
  const m = gameMetrics(f, DATA)
  assert.equal(m.tTow, 2)
  assert.equal(m.towTd, 2)
  assert.equal(m.tow, 1)
  assert.equal(m.inhib, 1)
  // Statistiques de l'historique prioritaires.
  const g = game({ me: { x: { tow: 3 } }, buildings: [] })
  assert.equal(gameMetrics(g, DATA).tow, 3)
})

test('monstres épiques et âme du dragon', () => {
  const f = game({
    monsters: [
      [600, 2, 100, 'dragon'],
      [1000, 1, 100, 'dragon'],
      [1300, 2, 100, 'dragon'],
      [1600, 3, 100, 'dragon'],
      [1700, 2, 100, 'baron'],
      [500, 2, 100, 'grubs'],
      [520, 2, 100, 'grubs'],
      [900, 7, 200, 'herald']
    ]
  })
  const m = gameMetrics(f, DATA)
  assert.equal(m.drag, 2)
  assert.equal(m.baron, 1)
  assert.equal(m.grubs, 2)
  assert.equal(m.herald, 0)
  assert.equal(m.epic, 3)
  assert.equal(m.tDrag, 4)
  assert.equal(m.soul, 1)
})

test('sorts d’invocateur et clé de voûte', () => {
  const m = gameMetrics(game({ me: { spells: [6, 14], keystone: 8010 } }), DATA)
  assert.equal(m.flash, 0)
  assert.equal(m.ghost, 1)
  assert.equal(m.ignite, 1)
  assert.equal(m.smite, 0)
  assert.equal(m.ks, 8010)
})
