import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  acceptContract,
  baseline,
  BINGO_LINES,
  contractOffers,
  dayKey,
  ensureState,
  evaluate,
  levelOf,
  newState,
  parseState,
  prepareGames,
  recordFresh,
  rerollDaily,
  weekKey,
  type QuestState
} from '../../src/renderer/src/quests/engine'
import type { GameFacts } from '../../src/renderer/src/engine/postgame'
import { TIER_XP } from '../../src/renderer/src/quests/types'
import { ALL_CHAMPS, DATA, at, game, key, type GameOpts } from './helpers'

// Moteur : progression, épopées, séries, quêtes du jour et de la semaine, bingo, contrats,
// némésis, niveaux.

const START = at(2026, 12, 1, 8)

function board(
  facts: GameFacts[],
  patch: Partial<QuestState> = {},
  now = at(2026, 12, 20, 12)
): ReturnType<typeof evaluate> {
  const state = { ...newState(START), ...patch }
  return evaluate(state, prepareGames(facts, DATA, state.known), now)
}

/** Parties à la suite, une par heure à partir d'une date. */
function series(list: GameOpts[], from = at(2026, 12, 2, 14)): GameFacts[] {
  return list.map((o, i) => game({ at: from + i * 3600 * 1000, ...o }))
}

test('jour de jeu à partir de 6 h, semaine à partir du lundi', () => {
  assert.equal(dayKey(at(2026, 12, 15, 5, 59)), '2026-12-14')
  assert.equal(dayKey(at(2026, 12, 15, 6, 0)), '2026-12-15')
  // Mardi 15 décembre 2026 → lundi 14.
  assert.equal(weekKey(at(2026, 12, 15, 20)), '2026-12-14')
  // Lundi 21 à 3 h : encore la semaine précédente (jour de jeu du dimanche).
  assert.equal(weekKey(at(2026, 12, 21, 3)), '2026-12-14')
  assert.equal(weekKey(at(2026, 12, 21, 7)), '2026-12-21')
})

test('niveaux : 250 XP pour le niveau 2, puis 60 de plus à chaque niveau', () => {
  assert.deepEqual(levelOf(0), { level: 1, levelXp: 0, need: 250 })
  assert.deepEqual(levelOf(249), { level: 1, levelXp: 249, need: 250 })
  assert.deepEqual(levelOf(250), { level: 2, levelXp: 0, need: 310 })
  assert.equal(levelOf(250 + 310 + 370).level, 4)
})

test('réussites acquises : gardées quand les vieux bilans sont effacés', () => {
  const games = series([{ me: { k: 12 } }, { me: { k: 3 } }])
  const b = board(games)
  assert.ok(b.fresh.some((x) => x.key === 'q:c_k10'))
  const state = recordFresh(newState(START), b.fresh)
  assert.ok(state.ledger['q:c_k10'])
  // Bilan de la première partie effacé : la quête reste réussie, l'XP aussi.
  const after = evaluate(state, prepareGames(games.slice(1), DATA, []), at(2026, 12, 20, 12))
  assert.equal(after.progress.get('c_k10')!.done, true)
  assert.equal(after.xp, b.xp)
  assert.deepEqual(after.fresh, [])
  // Rien de neuf : l'état ne change pas.
  assert.equal(recordFresh(state, []), state)
})

test('parties avant l’activation ignorées', () => {
  const before = game({ at: START - 3600 * 1000, me: { k: 12 } })
  const after = game({ at: START + 3600 * 1000, me: { k: 12 } })
  assert.equal(board([before]).progress.get('c_k10')!.done, false)
  const b = board([before, after])
  assert.equal(b.progress.get('c_k10')!.done, true)
  assert.equal(b.progress.get('c_k10')!.gameId, after.gameId)
  assert.equal(b.games, 1)
})

test('quête réussie : XP, titre, fil des réussites', () => {
  const b = board(
    series([
      {
        me: { k: 26 },
        win: true,
        kills: [
          [100, 2, 6, []],
          [104, 2, 7, []],
          [108, 2, 8, []],
          [112, 2, 9, []],
          [116, 2, 10, []]
        ]
      }
    ])
  )
  for (const id of ['c_k10', 'c_k15', 'c_k20', 'c_k25', 'c_penta', 'c_quadra', 'c_triple'])
    assert.equal(b.progress.get(id)!.done, true, id)
  assert.ok(b.titles.some((t) => t.id === 'q:c_penta'))
  assert.ok(b.titles.some((t) => t.id === 'q:c_k25'))
  const xp = b.feed.filter((f) => f.kind !== 'level').reduce((s, f) => s + f.xp, 0)
  assert.equal(b.xp, xp)
  assert.ok(b.feed.some((f) => f.key === 'q:c_penta' && f.xp === TIER_XP[5]))
  const keys = b.feed.map((f) => f.key)
  assert.equal(new Set(keys).size, keys.length)
})

test('meilleur essai : progression partielle sur une partie', () => {
  const b = board(series([{ me: { k: 5 } }, { me: { k: 7 } }]))
  const p = b.progress.get('c_k10')!
  assert.equal(p.done, false)
  assert.equal(p.best, 0.7)
  assert.equal(p.tries, 2)
})

test('épopée : un chapitre ne compte qu’à partir de la partie suivante', () => {
  const dragons = (n: number): GameFacts['monsters'] =>
    Array.from(
      { length: n },
      (_, i) => [600 + i * 300, 2, 100, 'dragon'] as [number, number, number, 'dragon']
    )
  const games = series([
    { monsters: dragons(2), win: true },
    { monsters: dragons(2), win: true }
  ])
  const b = board(games.slice(0, 1))
  assert.equal(b.progress.get('ep_dragon1')!.done, true)
  assert.equal(b.progress.get('ep_dragon2')!.done, false)
  assert.equal(b.progress.get('ep_dragon2')!.locked, false)
  assert.equal(b.progress.get('ep_dragon3')!.locked, true)
  const b2 = board(games)
  assert.equal(b2.progress.get('ep_dragon2')!.done, true)
  assert.equal(b2.progress.get('ep_dragon2')!.gameId, games[1].gameId)
})

test('série : une partie ratée remet le compteur à zéro', () => {
  const W = { win: true, me: { d: 1 } }
  const L = { win: false, me: { d: 1 } }
  const games = series([W, W, L, W, W, W])
  const b5 = board(games.slice(0, 5))
  assert.equal(b5.progress.get('s_cold')!.done, false)
  assert.equal(b5.progress.get('s_cold')!.cur, 2)
  const b6 = board(games)
  assert.equal(b6.progress.get('s_cold')!.done, true)
  assert.equal(b6.progress.get('s_cold')!.gameId, games[5].gameId)
})

test('mesure inconnue : la partie ne compte pas (ni réussite ni échec)', () => {
  const b = board(series([{ champ: 'Warwick' }]))
  assert.equal(b.progress.get('sig_ww_hunt')!.tries, 0)
  const live = { from: 0, to: 1800, peak: { moveSpeed: 700 }, dead: [], ev: [] }
  const b2 = board(series([{ champ: 'Warwick', live }]))
  assert.equal(b2.progress.get('sig_ww_hunt')!.done, true)
})

test('même jour de jeu : la nuit compte pour la veille', () => {
  const games = [at(2026, 12, 3, 22), at(2026, 12, 3, 23, 30), at(2026, 12, 4, 1, 30)].map((t) =>
    game({ at: t })
  )
  assert.equal(board(games).progress.get('d_evening')!.done, true)
  const split = [at(2026, 12, 3, 22), at(2026, 12, 3, 23, 30), at(2026, 12, 4, 7)].map((t) =>
    game({ at: t })
  )
  assert.equal(board(split).progress.get('d_evening')!.done, false)
})

test('totaux et collections', () => {
  const games = series(Array.from({ length: 10 }, () => ({ me: { k: 10 } })))
  const b = board(games)
  assert.equal(b.progress.get('ma_k100')!.done, true)
  assert.equal(b.progress.get('ma_k100')!.gameId, games[9].gameId)
  assert.equal(board(games.slice(0, 9)).progress.get('ma_k100')!.cur, 90)
  const champs = ['Warwick', 'Amumu', 'Lillia', 'Rammus', 'Sejuani']
  const wins = series(champs.map((c) => ({ champ: c, win: true })))
  assert.equal(board(wins).progress.get('co_5')!.done, true)
  assert.equal(board(wins.slice(0, 4)).progress.get('co_5')!.cur, 4)
  // Même champion cinq fois : un seul.
  assert.equal(
    board(series(champs.map(() => ({ champ: 'Warwick', win: true })))).progress.get('co_5')!.cur,
    1
  )
})

test('quêtes de playlist : cinq défis maudits dans une même partie', () => {
  const live = { from: 0, to: 1800, peak: { currentGold: 5000 }, dead: [], ev: [] }
  const g = series([{ win: true, min: 30, me: { spells: [6, 14], wards: 2, items: [] }, live }])
  const b = board(g)
  const cursed = ['x_noflash', 'x_kamikaze', 'x_hoard', 'x_blind', 'x_barefoot', 'x_minimal']
  for (const id of cursed) assert.equal(b.progress.get(id)!.done, true, id)
  assert.equal(b.progress.get('co_cursed')!.done, true)
})

test('nouveau champion et hors du poste habituel', () => {
  const games = series([
    { champ: 'Warwick', role: 'jungle' },
    { champ: 'Warwick', role: 'jungle' },
    { champ: 'Amumu', role: 'jungle' },
    {
      champ: 'Garen',
      role: 'top',
      champs: [
        'Darius',
        'Warwick',
        'Ahri',
        'Jinx',
        'Leona',
        'Shen',
        'LeeSin',
        'Zed',
        'Caitlyn',
        'Thresh'
      ]
    }
  ])
  const g = prepareGames(games, DATA, [key('Amumu')])
  assert.deepEqual(
    g.map((x) => x.m.newc),
    [1, 0, 0, 1]
  )
  assert.deepEqual(
    g.map((x) => x.m.offRole),
    [0, 0, 0, 1]
  )
})

test('quêtes du jour : tirage stable, relance unique, journée parfaite et série', () => {
  const day1 = at(2026, 12, 5, 12)
  const games = prepareGames([], DATA, [])
  const s1 = ensureState(newState(START), games, day1)
  const s1b = ensureState(newState(START), games, day1)
  assert.deepEqual(s1.days, s1b.days)
  assert.equal(s1.days['2026-12-05'].length, 3)
  assert.equal(ensureState(s1, games, day1), s1)
  const r = rerollDaily(s1, games, day1, 0)
  assert.notDeepEqual(r.days['2026-12-05'][0], s1.days['2026-12-05'][0])
  assert.equal(r.days['2026-12-05'][1], s1.days['2026-12-05'][1])
  assert.equal(r.rerolled['2026-12-05'], true)
  assert.equal(rerollDaily(r, games, day1, 1), r)
  assert.ok(!r.days['2026-12-05'].slice(1).some((d) => d.tpl === r.days['2026-12-05'][0].tpl))

  // Jour 5 : trois quêtes fixées à la main.
  const state: QuestState = {
    ...newState(START),
    days: {
      '2026-12-05': [
        { tpl: 'win', name: ['Gagne', 'Win'], conds: [['win', '=', 1]], xp: 80 },
        { tpl: 'play2', name: ['Deux parties', 'Two games'], conds: [], n: 2, xp: 60 },
        { tpl: 'class', name: ['Tank', 'Tank'], conds: [['win', '=', 1]], tag: 'Tank', xp: 100 }
      ],
      '2026-12-06': [{ tpl: 'win', name: ['Gagne', 'Win'], conds: [['win', '=', 1]], xp: 80 }]
    }
  }
  const f = [
    game({ at: at(2026, 12, 5, 20), champ: 'Warwick', win: true }),
    game({
      at: at(2026, 12, 5, 21),
      champ: 'Ahri',
      win: false,
      champs: [
        'Garen',
        'LeeSin',
        'Ahri',
        'Jinx',
        'Leona',
        'Darius',
        'Warwick',
        'Zed',
        'Caitlyn',
        'Thresh'
      ],
      role: 'mid'
    }),
    game({ at: at(2026, 12, 6, 20), win: true })
  ]
  const b = evaluate(state, prepareGames(f, DATA, []), at(2026, 12, 6, 22))
  const kinds = b.feed.map((x) => x.kind)
  assert.equal(kinds.filter((k) => k === 'daily').length, 4)
  assert.ok(b.feed.some((x) => x.key === 'p:2026-12-05' && x.xp === 100))
  assert.ok(b.feed.some((x) => x.key === 's:2026-12-06' && x.xp === 40))
  assert.equal(b.today.streak, 2)
  assert.equal(b.today.perfect, true)
  // Le lendemain sans partie : la série tient jusqu'au soir.
  assert.equal(evaluate(state, prepareGames(f, DATA, []), at(2026, 12, 7, 22)).today.streak, 2)
  assert.equal(evaluate(state, prepareGames(f, DATA, []), at(2026, 12, 8, 22)).today.streak, 0)
})

test('repère du joueur : 20 dernières parties au poste, sinon valeur par défaut', () => {
  const few = prepareGames(series([{ me: { vision: 60 } }]), DATA, [])
  assert.equal(baseline(few, 'jungle', 'vism', Date.now() + 1e10), 1)
  const many = prepareGames(
    series(Array.from({ length: 8 }, () => ({ me: { vision: 60 } }))),
    DATA,
    []
  )
  assert.equal(baseline(many, 'jungle', 'vism', Date.now() + 1e10), 2)
})

test('semaine : quêtes, bingo et champion de la semaine', () => {
  const week = '2026-11-30'
  const cells = Array.from({ length: 16 }, (_, i) =>
    i < 4 ? [['win', '=', 1]] : [['k', '>=', 30]]
  ) as QuestState['weeks'][string]['bingo']
  const state: QuestState = {
    ...newState(START),
    weeks: {
      [week]: {
        quests: [
          { tpl: 'win5', name: ['5', '5'], kind: 'game', conds: [['win', '=', 1]], n: 2, xp: 300 },
          { tpl: 'ka60', name: ['ka', 'ka'], kind: 'sum', conds: [], metric: 'ka', n: 30, xp: 300 },
          {
            tpl: 'streak3',
            name: ['s', 's'],
            kind: 'streak',
            conds: [['win', '=', 1]],
            n: 3,
            xp: 400
          }
        ],
        bingo: cells,
        champ: key('Rammus')
      }
    }
  }
  const f = series([
    { win: true, me: { k: 10, a: 10 } },
    { win: false },
    { win: true, champ: 'Rammus' }
  ])
  const b = evaluate(state, prepareGames(f, DATA, []), at(2026, 12, 3, 12))
  assert.equal(b.week.key, week)
  assert.deepEqual(
    b.week.quests.map((q) => q.done),
    [true, true, false]
  )
  assert.equal(b.week.quests[2].cur, 1)
  assert.equal(b.week.lines, 1)
  assert.deepEqual(b.week.champ, { champ: key('Rammus'), played: true, won: true })
  assert.ok(b.feed.some((x) => x.key === `b:${week}:0` && x.xp === 100))
  assert.equal(BINGO_LINES.length, 10)
})

test('tirage de la semaine : champion jamais joué, grille de 16 cases', () => {
  const games = prepareGames(series([{ champ: 'Warwick' }]), DATA, [])
  const s = ensureState(newState(START), games, at(2026, 12, 3, 12), { owned: ALL_CHAMPS })
  const w = s.weeks['2026-11-30']
  assert.equal(w.quests.length, 3)
  assert.equal(w.bingo.length, 16)
  assert.ok(w.champ && w.champ !== key('Warwick'))
})

test('contrats : réussi, raté, en attente, expiré', () => {
  const t0 = at(2026, 12, 4, 20)
  let state = newState(START)
  state = acceptContract(
    state,
    {
      kind: 'bet',
      conds: [
        ['win', '=', 1],
        ['kda', '>=', 3]
      ],
      name: ['Pari', 'Bet'],
      xp: 200
    },
    key('Warwick'),
    t0
  )
  const won = game({
    at: t0 + 5 * 60 * 1000,
    champ: 'Warwick',
    win: true,
    me: { k: 6, d: 1, a: 4 }
  })
  const lost = game({ at: t0 + 5 * 60 * 1000, champ: 'Warwick', win: false })
  const ok = evaluate(state, prepareGames([won], DATA, []), t0 + 3600 * 1000)
  assert.equal(ok.contracts[0].state, 'success')
  assert.ok(ok.feed.some((x) => x.kind === 'contract' && x.xp === 200))
  assert.equal(
    evaluate(state, prepareGames([lost], DATA, []), t0 + 3600 * 1000).contracts[0].state,
    'failed'
  )
  assert.equal(
    evaluate(state, prepareGames([], DATA, []), t0 + 3600 * 1000).contracts[0].state,
    'pending'
  )
  assert.equal(
    evaluate(state, prepareGames([], DATA, []), t0 + 5 * 3600 * 1000).contracts[0].state,
    'expired'
  )
  // Autre champion joué : le contrat ne s'applique pas.
  const other = game({ at: t0 + 5 * 60 * 1000, champ: 'Amumu', win: true })
  assert.equal(
    evaluate(state, prepareGames([other], DATA, []), t0 + 3600 * 1000).contracts[0].state,
    'pending'
  )
  // Nouveau contrat dans la même sélection : remplace le précédent.
  const s2 = acceptContract(
    state,
    { kind: 'record', conds: [['kp', '>=', 70]], name: ['R', 'R'], xp: 250 },
    key('Warwick'),
    t0 + 60 * 1000
  )
  assert.equal(s2.contracts.length, 1)
  assert.equal(s2.contracts[0].kind, 'record')
})

test('offres de contrat : défi du champion, record, pari', () => {
  const games = prepareGames(
    series([{ champ: 'Warwick', me: { k: 9, a: 9 } }, { champ: 'Warwick' }, { champ: 'Warwick' }]),
    DATA,
    []
  )
  const b = evaluate(newState(START), games, at(2026, 12, 3, 12))
  const offers = contractOffers(key('Warwick'), 'jungle', b, games, DATA, at(2026, 12, 3, 12))
  assert.equal(offers.length, 3)
  assert.equal(offers[0].kind, 'sig')
  assert.ok(offers[0].quest!.startsWith('sig_ww_'))
  assert.equal(offers[1].kind, 'record')
  assert.equal(offers[1].conds[0][0], 'kp')
  assert.equal(offers[1].conds[0][2], Math.max(...games.map((g) => Math.round(g.m.kp!))))
  assert.equal(offers[2].kind, 'bet')
})

test('némésis : l’adversaire qui t’a le plus tué dans ta dernière défaite, puis la vengeance', () => {
  // Darius (pid 6) me tue deux fois dans une défaite.
  const loss = {
    win: false,
    kills: [
      [300, 6, 2, []],
      [900, 6, 2, []]
    ] as GameFacts['kills']
  }
  const revenge = {
    win: true,
    kills: [
      [300, 2, 6, []],
      [900, 2, 6, []]
    ] as GameFacts['kills']
  }
  const b = board(series([loss]))
  assert.deepEqual(b.nemesis && { champ: b.nemesis.champ, kills: b.nemesis.kills }, {
    champ: key('Darius'),
    kills: 2
  })
  const b2 = board(series([loss, revenge]))
  assert.equal(b2.nemesis, null)
  assert.equal(b2.vengeances, 1)
  assert.ok(b2.feed.some((x) => x.kind === 'nemesis' && x.xp === 200))
})

test('état enregistré illisible : nouvel état propre', () => {
  const now = at(2026, 12, 10)
  assert.equal(parseState(null, now).activatedAt, now)
  assert.equal(parseState({ v: 2 }, now).activatedAt, now)
  const s = parseState(
    { v: 1, activatedAt: 5, pinned: ['c_k10', 'inconnue'], known: [1, 'x'] },
    now
  )
  assert.equal(s.activatedAt, 5)
  assert.deepEqual(s.pinned, ['c_k10'])
  assert.deepEqual(s.known, [1])
  assert.deepEqual(s.days, {})
})

test('titre porté : celui choisi s’il est débloqué, sinon celui du niveau', () => {
  const b = board([], { title: 'q:c_penta' })
  assert.equal(b.title.id, 'lvl:1')
  const b2 = board(
    series([
      {
        kills: [
          [100, 2, 6, []],
          [104, 2, 7, []],
          [108, 2, 8, []],
          [112, 2, 9, []],
          [116, 2, 10, []]
        ]
      }
    ]),
    { title: 'q:c_penta' }
  )
  assert.equal(b2.title.id, 'q:c_penta')
})
