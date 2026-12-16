import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  acceptContract,
  evaluate,
  newState,
  prepareGames,
  recordFresh,
  type FeedItem,
  type QuestState
} from '../../src/renderer/src/quests/engine'
import { checkOk, checkText, keyName } from '../../src/renderer/src/quests/text'
import { setLang } from '../../src/shared/i18n'
import type { GameFacts } from '../../src/renderer/src/engine/postgame'
import { DATA, at, game, key, type GameOpts } from './helpers'

// Journal : chaque réussite garde quand (heure de la partie) et comment (la partie, les valeurs
// atteintes, les parties qui ont compté).

const START = at(2026, 12, 1, 8)
const NOW = at(2026, 12, 20, 12)

function board(
  facts: GameFacts[],
  patch: Partial<QuestState> = {},
  now = NOW
): ReturnType<typeof evaluate> {
  const state = { ...newState(START), ...patch }
  return evaluate(state, prepareGames(facts, DATA, state.known), now)
}

function series(list: GameOpts[], from = at(2026, 12, 2, 14)): GameFacts[] {
  return list.map((o, i) => game({ at: from + i * 3600 * 1000, ...o }))
}

const item = (b: ReturnType<typeof evaluate>, k: string): FeedItem => {
  const f = b.feed.find((x) => x.key === k)
  assert.ok(f, `${k} absent du journal`)
  return f!
}

test('quête d’une partie : la partie et la valeur atteinte pour chaque condition', () => {
  const games = series([
    { me: { k: 3 } },
    { champ: 'Warwick', me: { k: 12, d: 2, a: 5 }, win: true }
  ])
  const f = item(board(games), 'q:c_k10')
  assert.equal(f.at, games[1].createdAt)
  assert.equal(f.proof?.game?.id, games[1].gameId)
  assert.equal(f.proof?.game?.champ, key('Warwick'))
  assert.deepEqual(
    [f.proof?.game?.k, f.proof?.game?.d, f.proof?.game?.a, f.proof?.game?.win],
    [12, 2, 5, true]
  )
  assert.equal(f.proof?.game?.role, 'jungle')
  assert.equal(f.proof?.game?.min, 30)
  assert.deepEqual(f.proof?.checks, [[['k', '>=', 10], 12]])
  setLang('fr')
  assert.equal(checkText(['k', '>=', 10], 12), 'Éliminations : 12 (objectif ≥ 10)')
  assert.equal(checkText(['win', '=', 1], 1), 'Victoire')
  assert.equal(
    checkText(['multi', '>=', 3], 4),
    'Plus grand multikill : quadruplé (objectif ≥ triplé)'
  )
  assert.equal(
    checkText(['kp', '>=', 70], 71.43),
    'Participation aux éliminations : 71 % (objectif ≥ 70 %)'
  )
  assert.equal(checkOk(['d', '<=', 2], 3), false)
  assert.equal(checkOk(['d', '<=', 2], null), null)
})

test('séries, totaux et collections : les parties qui ont compté', () => {
  const W = { win: true, me: { d: 1 } }
  const L = { win: false, me: { d: 1 } }
  const streak = series([W, W, L, W, W, W])
  const s = item(board(streak), 'q:s_cold').proof!
  assert.deepEqual(
    s.games?.map((g) => g.id),
    streak.slice(3).map((g) => g.gameId)
  )

  const tens = series(Array.from({ length: 12 }, () => ({ me: { k: 10 } })))
  const sum = item(board(tens), 'q:ma_k100').proof!
  assert.deepEqual(sum.total, [100, 100])
  assert.equal(sum.metric, 'k')
  assert.equal(sum.count, 10)
  assert.equal(sum.games?.length, 5)
  assert.equal(sum.game?.id, tens[9].gameId)

  const champs = ['Warwick', 'Amumu', 'Lillia', 'Rammus', 'Sejuani']
  const wins = series([...champs, 'Warwick'].map((c) => ({ champ: c, win: true })))
  const dist = item(board(wins), 'q:co_5').proof!
  assert.equal(dist.of, 'champ')
  assert.deepEqual(
    dist.keys?.map((k) => keyName('champ', k, DATA)),
    ['Warwick', 'Amumu', 'Lillia', 'Rammus', 'Sejuani']
  )
  assert.equal(dist.games?.length, 5)
})

test('quêtes de playlist : les quêtes qui ont compté', () => {
  const live = { from: 0, to: 1800, peak: { currentGold: 5000 }, dead: [], ev: [] }
  const g = series([{ win: true, min: 30, me: { spells: [6, 14], wards: 2, items: [] }, live }])
  const p = item(board(g), 'q:co_cursed').proof!
  assert.ok(p.quests && p.quests.length >= 5)
  assert.ok(p.quests!.includes('x_noflash'))
  assert.equal(p.game?.id, g[0].gameId)
})

test('quêtes du jour, journée parfaite et série : comment', () => {
  const state: Partial<QuestState> = {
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
    game({ at: at(2026, 12, 5, 21), win: false }),
    game({ at: at(2026, 12, 6, 20), win: true })
  ]
  const b = board(f, state, at(2026, 12, 6, 22))
  const win = item(b, 'd:2026-12-05:win:0').proof!
  assert.equal(win.game?.id, f[0].gameId)
  assert.deepEqual(win.checks, [[['win', '=', 1], 1]])
  const two = item(b, 'd:2026-12-05:play2:1').proof!
  assert.deepEqual(
    two.games?.map((g) => g.id),
    [f[0].gameId, f[1].gameId]
  )
  const tank = item(b, 'd:2026-12-05:class:2').proof!
  assert.deepEqual(tank.note, ['Avec un tank', 'With a tank'])
  assert.deepEqual(item(b, 'p:2026-12-05').proof?.names?.length, 3)
  assert.ok(item(b, 's:2026-12-06').proof?.note?.[0].startsWith('2 jours'))
})

test('semaine, bingo, contrat, némésis : comment', () => {
  const week = '2026-11-30'
  const cells = Array.from({ length: 16 }, (_, i) =>
    i < 4 ? [['win', '=', 1]] : [['k', '>=', 30]]
  ) as QuestState['weeks'][string]['bingo']
  const t0 = at(2026, 12, 2, 13, 50)
  let s: QuestState = {
    ...newState(START),
    weeks: {
      [week]: {
        quests: [
          { tpl: 'win5', name: ['5', '5'], kind: 'game', conds: [['win', '=', 1]], n: 2, xp: 300 }
        ],
        bingo: cells
      }
    }
  }
  s = acceptContract(
    s,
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
  const f = series([
    { win: true, champ: 'Warwick', me: { k: 6, d: 1, a: 4 } },
    {
      win: false,
      kills: [
        [300, 6, 2, []],
        [900, 6, 2, []]
      ]
    },
    {
      win: true,
      kills: [
        [300, 2, 6, []],
        [900, 2, 6, []],
        [950, 2, 6, []]
      ]
    }
  ])
  const b = evaluate(s, prepareGames(f, DATA, []), at(2026, 12, 3, 12))
  const w = item(b, `w:${week}:0`).proof!
  assert.deepEqual(w.total, [2, 2])
  assert.deepEqual(
    w.games?.map((g) => g.id),
    [f[0].gameId, f[2].gameId]
  )
  const line = item(b, `b:${week}:0`).proof!
  assert.equal(line.cells?.length, 4)
  assert.deepEqual(
    line.games?.map((g) => g.id),
    [f[0].gameId]
  )
  const c = item(b, `c:${s.contracts[0].id}`).proof!
  assert.equal(c.game?.id, f[0].gameId)
  assert.deepEqual(c.checks, [
    [['win', '=', 1], 1],
    [['kda', '>=', 3], 10]
  ])
  assert.deepEqual(c.note, ['Contrat : pari', 'Contract: bet'])
  const n = item(b, `n:${f[2].gameId}`).proof!
  assert.deepEqual(n.foe, [key('Darius'), 3])
  assert.equal(n.game?.id, f[2].gameId)
})

test('journal enregistré : les détails restent quand les parties sont effacées', () => {
  const games = series([{ me: { k: 12 } }, { me: { k: 3 } }])
  const b = board(games)
  const state = recordFresh(newState(START), b.fresh)
  assert.equal(state.ledger['q:c_k10'].proof?.checks?.[0][1], 12)
  // Bilan effacé : la réussite et ses détails restent dans le journal.
  const after = evaluate(state, prepareGames(games.slice(1), DATA, []), NOW)
  assert.equal(after.feed.find((x) => x.key === 'q:c_k10')?.proof?.game?.id, games[0].gameId)
})

test('réussites d’avant le journal : détails retrouvés tant que la partie est gardée', () => {
  const games = series([{ me: { k: 12 } }])
  const b = board(games)
  // Journal d'une version précédente : sans détails.
  const ledger: QuestState['ledger'] = {}
  for (const f of b.fresh)
    ledger[f.key] = { at: f.at, kind: f.kind, name: f.name, xp: f.xp, quest: f.quest }
  const old = { ...newState(START), ledger }
  const b2 = evaluate(old, prepareGames(games, DATA, []), NOW)
  assert.deepEqual(b2.fresh, [])
  assert.ok(b2.backfill.some((x) => x.key === 'q:c_k10' && x.proof?.game))
  assert.equal(b2.xp, b.xp)
  const fixed = recordFresh(old, b2.backfill)
  assert.ok(fixed.ledger['q:c_k10'].proof)
  assert.deepEqual(evaluate(fixed, prepareGames(games, DATA, []), NOW).backfill, [])
  // Partie effacée et pas de détails : la réussite reste, sans détails.
  const gone = evaluate(old, prepareGames([], DATA, []), NOW)
  assert.equal(gone.progress.get('c_k10')!.done, true)
  assert.equal(gone.feed.find((x) => x.key === 'q:c_k10')?.proof, undefined)
})

test('bilan d’une partie : quêtes qui ont avancé, presque réussies, séries cassées', () => {
  const games = series([
    { me: { k: 9, d: 1 }, win: true },
    { me: { k: 8, d: 1 }, win: true },
    { me: { k: 10, d: 1 }, win: false }
  ])
  const b = board(games)
  const ev = (i: number): NonNullable<ReturnType<typeof b.byGame.get>> =>
    b.byGame.get(games[i].createdAt) ?? []
  // Partie 1 : 9 éliminations, presque 10.
  const near = ev(0).find((e) => e.kind === 'near' && e.quest === 'c_k10')
  assert.equal(near?.frac, 0.9)
  // Total d'éliminations : 0 → 9 / 100.
  const sum = ev(0).find((e) => e.quest === 'ma_k100')
  assert.deepEqual(
    [sum?.kind, sum?.from, sum?.to, sum?.target, sum?.metric],
    ['progress', 0, 9, 100, 'k']
  )
  // Série de victoires avec au plus 2 morts : 1 puis 2, cassée par la défaite.
  assert.deepEqual(
    [ev(0), ev(1)].map((l) => l.find((e) => e.quest === 's_cold')?.to),
    [1, 2]
  )
  const reset = ev(2).find((e) => e.quest === 's_cold')
  assert.deepEqual([reset?.kind, reset?.from, reset?.target], ['reset', 2, 3])
  // Partie 2 : 8 éliminations, pas mieux que 9 : pas de « presque ».
  assert.equal(
    ev(1).find((e) => e.quest === 'c_k10'),
    undefined
  )
  // Partie 3 : 10 éliminations, réussie (dans le journal, pas dans « avancé »).
  assert.equal(
    ev(2).find((e) => e.quest === 'c_k10'),
    undefined
  )
  assert.ok(b.feed.some((f) => f.key === 'q:c_k10' && f.at === games[2].createdAt))
})

test('bilan d’une partie : quêtes du jour, semaine, bingo, contrat raté, nouvelle némésis', () => {
  const week = '2026-11-30'
  const cells = Array.from({ length: 16 }, (_, i) =>
    i === 0 ? [['win', '=', 1]] : [['k', '>=', 30]]
  ) as QuestState['weeks'][string]['bingo']
  const t0 = at(2026, 12, 2, 13, 50)
  let s: QuestState = {
    ...newState(START),
    days: {
      '2026-12-02': [{ tpl: 'play2', name: ['Deux parties', 'Two games'], conds: [], n: 2, xp: 60 }]
    },
    weeks: {
      [week]: {
        quests: [
          { tpl: 'win5', name: ['5', '5'], kind: 'game', conds: [['win', '=', 1]], n: 5, xp: 300 }
        ],
        bingo: cells
      }
    }
  }
  s = acceptContract(
    s,
    { kind: 'bet', conds: [['win', '=', 1]], name: ['Pari', 'Bet'], xp: 200 },
    key('Warwick'),
    t0
  )
  const f = series([
    {
      win: false,
      champ: 'Warwick',
      kills: [
        [300, 6, 2, []],
        [900, 6, 2, []]
      ]
    },
    { win: true }
  ])
  const b = evaluate(s, prepareGames(f, DATA, []), at(2026, 12, 3, 12))
  const g0 = b.byGame.get(f[0].createdAt) ?? []
  const g1 = b.byGame.get(f[1].createdAt) ?? []
  const daily = g0.find((e) => e.source === 'daily')
  assert.deepEqual([daily?.from, daily?.to, daily?.target], [0, 1, 2])
  assert.ok(g0.some((e) => e.kind === 'contract' && e.name[0] === 'Pari'))
  const nem = g0.find((e) => e.kind === 'nemesis')
  assert.deepEqual([nem?.foe, nem?.to], [key('Darius'), 2])
  const weekly = g1.find((e) => e.source === 'weekly')
  assert.deepEqual([weekly?.from, weekly?.to, weekly?.target], [0, 1, 5])
  const cell = g1.find((e) => e.kind === 'cell')
  assert.deepEqual(cell?.cells, [[['win', '=', 1]]])
  // La quête du jour se termine avec la deuxième partie : dans le journal de cette partie.
  assert.ok(b.feed.some((x) => x.kind === 'daily' && x.at === f[1].createdAt))
  assert.equal(
    g1.find((e) => e.source === 'daily'),
    undefined
  )
})
