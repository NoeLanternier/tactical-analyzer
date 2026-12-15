import { test } from 'node:test'
import assert from 'node:assert/strict'
import { liveConds, liveMetrics, liveQuest, trackLive } from '../../src/renderer/src/quests/live'
import type { LiveGameData, LivePlayer } from '../../src/shared/types'
import { DATA, itemId } from './helpers'

// Suivi en partie : ce que l'app sait pendant la partie, avec l'API en jeu.

function player(name: string, team: string, over: Partial<LivePlayer> = {}): LivePlayer {
  return {
    championName: name,
    rawChampionName: `game_character_displayname_${name}`,
    position: '',
    riotId: `${name}Joueur#EUW`,
    summonerName: '',
    team,
    level: 10,
    isDead: false,
    items: [],
    scores: { kills: 0, deaths: 0, assists: 0, creepScore: 0, wardScore: 0 },
    ...over
  }
}

function snapshot(
  t: number,
  over: Partial<LiveGameData> = {},
  me: Partial<LivePlayer> = {}
): LiveGameData {
  return {
    gameTime: t,
    activePlayer: {
      riotId: 'WarwickJoueur#EUW',
      summonerName: '',
      currentGold: 500,
      level: 10,
      champStats: { moveSpeed: 400, abilityPower: 0, critChance: 0 }
    },
    allPlayers: [
      player('Warwick', 'ORDER', me),
      player('Ahri', 'ORDER', {
        scores: { kills: 3, deaths: 1, assists: 2, creepScore: 100, wardScore: 5 }
      }),
      player('Darius', 'CHAOS'),
      player('Zed', 'CHAOS')
    ],
    kills: [],
    events: [],
    ...over
  }
}

test('suivi : statistiques maximales, morts, nouvelle partie', () => {
  const t0 = 1_800_000_000_000
  let tr = trackLive(null, snapshot(100), t0)
  const fast = snapshot(102)
  fast.activePlayer!.champStats = { moveSpeed: 720 }
  fast.activePlayer!.currentGold = 4100
  tr = trackLive(tr, fast, t0 + 2000)
  tr = trackLive(tr, snapshot(104, {}, { isDead: true }), t0 + 4000)
  tr = trackLive(tr, snapshot(106, {}, { isDead: true }), t0 + 6000)
  tr = trackLive(tr, snapshot(108), t0 + 8000)
  assert.equal(tr.peak.moveSpeed, 720)
  assert.equal(tr.peak.currentGold, 4100)
  assert.deepEqual(tr.dead, [[104, 106]])
  // Nouvelle partie (horloge revenue au début) : suivi remis à zéro.
  const fresh = trackLive(tr, snapshot(30), t0 + 3_600_000)
  assert.deepEqual(fresh.dead, [])
  assert.equal(fresh.peak.moveSpeed, 400)
  // Farm à 10 minutes.
  const ten = trackLive(
    fresh,
    snapshot(
      601,
      {},
      { scores: { kills: 0, deaths: 0, assists: 0, creepScore: 77, wardScore: 0 } }
    ),
    t0 + 4_200_000
  )
  assert.equal(ten.cs10, 77)
})

test('mesures en direct : éliminations, multikills, objectifs, objets', () => {
  const d = snapshot(
    1900,
    {
      kills: [
        { t: 100, killer: 'WarwickJoueur', victim: 'DariusJoueur', assisters: [] },
        { t: 700, killer: 'AhriJoueur', victim: 'ZedJoueur', assisters: ['WarwickJoueur'] },
        { t: 1850, killer: 'WarwickJoueur', victim: 'ZedJoueur', assisters: ['AhriJoueur'] }
      ],
      events: [
        { t: 100, name: 'FirstBlood', killer: 'WarwickJoueur' },
        { t: 1200, name: 'DragonKill', killer: 'WarwickJoueur', stolen: true },
        { t: 1300, name: 'DragonKill', killer: 'AhriJoueur', stolen: false },
        { t: 1400, name: 'DragonKill', killer: 'DariusJoueur', stolen: false },
        { t: 1500, name: 'Multikill', killer: 'WarwickJoueur', streak: 2 },
        { t: 1501, name: 'Multikill', killer: 'WarwickJoueur', streak: 3 },
        { t: 1600, name: 'TurretKilled', killer: 'WarwickJoueur' }
      ]
    },
    {
      scores: { kills: 6, deaths: 2, assists: 4, creepScore: 190, wardScore: 20 },
      items: [
        { itemID: itemId('Boots'), count: 1, slot: 0 },
        { itemID: itemId('Thornmail'), count: 1, slot: 1 }
      ]
    }
  )
  const m = liveMetrics(d, null, DATA)
  assert.equal(m.k, 6)
  assert.equal(m.kda, 5)
  assert.equal(m.teamK, 9)
  assert.equal(m.kp, 100)
  assert.equal(m.solo, 1)
  assert.equal(m.k10, 1)
  assert.equal(m.kLate, 1)
  assert.equal(m.td15, 2)
  assert.equal(m.fb, 1)
  assert.equal(m.drag, 1)
  assert.equal(m.steal, 1)
  assert.equal(m.tDrag, 2)
  assert.equal(m.multi, 3)
  assert.equal(m.tow, 1)
  assert.equal(m.boots, 1)
  assert.equal(m.tankIt, 1)
  assert.equal(Math.round(m.csm! * 10) / 10, 6)
})

test('éliminations pendant que tu es mort, en direct', () => {
  const t0 = 1_800_000_000_000
  let tr = trackLive(null, snapshot(500, {}, { isDead: true }), t0)
  tr = trackLive(tr, snapshot(512, {}, { isDead: true }), t0 + 12000)
  const d = snapshot(520, {
    kills: [{ t: 505, killer: 'WarwickJoueur', victim: 'ZedJoueur', assisters: [] }]
  })
  assert.equal(liveMetrics(d, tr, DATA).wd, 1)
})

test('conditions en direct : réussie, à faire, ratée pour de bon, en fin de partie', () => {
  const m = { k: 6, d: 3, kda: 2.5, pMS: 500 }
  const [k, d, win, ms, kda] = liveConds(
    [
      ['k', '>=', 5],
      ['d', '<=', 2],
      ['win', '=', 1],
      ['pMS', '>=', 650],
      ['kda', '>=', 3]
    ],
    m
  )
  assert.equal(k.state, 'ok')
  assert.equal(d.state, 'failed')
  assert.equal(win.state, 'end')
  assert.equal(ms.state, 'todo')
  assert.equal(kda.state, 'todo')
  const q = liveQuest(
    [
      ['k', '>=', 5],
      ['win', '=', 1]
    ],
    m
  )
  assert.equal(q.ready, true)
  assert.equal(q.failed, false)
  assert.equal(liveQuest([['win', '=', 1]], m).ready, false)
})
