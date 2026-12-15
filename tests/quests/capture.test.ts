import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  attachJournal,
  liveExtras,
  normalizeGame,
  type GameFacts
} from '../../src/renderer/src/engine/postgame'
import type { GameJournal, RawPostGame } from '../../src/shared/types'
import { key } from './helpers'

// Capture : les nouvelles données de la partie (statistiques détaillées, positions, tours,
// relevés de l'app) arrivent bien dans le bilan enregistré, sans casser l'ancien format.

const CHAMPS = [
  'Garen',
  'Warwick',
  'Ahri',
  'Jinx',
  'Leona',
  'Darius',
  'LeeSin',
  'Zed',
  'Caitlyn',
  'Thresh'
]
const POS = ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY']

function rawGame(extra: Record<string, unknown> = {}): RawPostGame {
  const participants = CHAMPS.map((c, i) => ({
    participantId: i + 1,
    teamId: i < 5 ? 100 : 200,
    championId: key(c),
    spell1Id: 4,
    spell2Id: i % 5 === 1 ? 11 : 14,
    timeline: { lane: 'NONE', role: 'NONE' },
    stats: {
      win: i < 5,
      kills: 3,
      deaths: 2,
      assists: 5,
      totalMinionsKilled: 150,
      neutralMinionsKilled: i % 5 === 1 ? 140 : 8,
      goldEarned: 11000,
      champLevel: 15,
      physicalDamageDealtToChampions: 9000,
      magicDamageDealtToChampions: 4000,
      totalHeal: 3000,
      timeCCingOthers: 12,
      visionScore: 22,
      wardsPlaced: 9,
      visionWardsBoughtInGame: 2,
      item0: 3078,
      perk0: 8010,
      perkPrimaryStyle: 8000,
      perkSubStyle: 8400,
      ...(i === 1 ? extra : {})
    }
  }))
  const frame = (min: number, events: unknown[]): unknown => ({
    timestamp: min * 60000,
    participantFrames: Object.fromEntries(
      CHAMPS.map((_, i) => [
        String(i + 1),
        {
          totalGold: 500 + 300 * min,
          currentGold: 200,
          minionsKilled: 6 * min,
          jungleMinionsKilled: 0,
          level: 1 + Math.floor(min / 2),
          position: i === 1 ? { x: 4000 + min * 10, y: 6000 } : { x: 7000, y: 7000 }
        }
      ])
    ),
    events
  })
  const frames = [
    frame(0, []),
    frame(1, []),
    frame(2, [
      {
        type: 'CHAMPION_KILL',
        timestamp: 125000,
        killerId: 2,
        victimId: 7,
        assistingParticipantIds: [],
        position: { x: 10000, y: 7500 }
      }
    ]),
    ...Array.from({ length: 10 }, (_, k) => frame(3 + k, [])),
    frame(13, [
      {
        type: 'BUILDING_KILL',
        timestamp: 790000,
        killerId: 2,
        teamId: 200,
        buildingType: 'TOWER_BUILDING',
        assistingParticipantIds: [1]
      },
      {
        type: 'BUILDING_KILL',
        timestamp: 795000,
        killerId: 0,
        teamId: 200,
        buildingType: 'INHIBITOR_BUILDING',
        assistingParticipantIds: []
      },
      { type: 'WARD_PLACED', timestamp: 796000, creatorId: 2 }
    ]),
    ...Array.from({ length: 17 }, (_, k) => frame(14 + k, []))
  ]
  return {
    gameId: 42,
    puuid: 'moi',
    summonerId: 0,
    game: {
      gameId: 42,
      gameCreation: 1_800_000_000_000,
      gameDuration: 1800,
      queueId: 420,
      mapId: 11,
      gameMode: 'CLASSIC',
      gameType: 'MATCHED_GAME',
      gameVersion: '16.24.1',
      participants,
      participantIdentities: CHAMPS.map((_, i) => ({
        participantId: i + 1,
        player: { puuid: i === 1 ? 'moi' : `p${i}` }
      }))
    },
    timeline: { frames }
  }
}

const resolve = (raw: string): number | undefined => {
  const id = raw.replace('game_character_displayname_', '')
  try {
    return key(id)
  } catch {
    return undefined
  }
}

test('statistiques détaillées gardées, absentes = inconnues', () => {
  const f = normalizeGame(
    rawGame({
      largestCriticalStrike: 1234,
      pentaKills: 1,
      largestMultiKill: 5,
      turretKills: 2,
      trueDamageDealtToChampions: 777,
      firstBloodKill: true,
      totalTimeCCDealt: 321
    }),
    resolve
  ) as GameFacts
  assert.ok(!('skip' in f))
  const me = f.players.find((p) => p.pid === f.me)!
  assert.equal(me.x?.crit, 1234)
  assert.equal(me.x?.x5, 1)
  assert.equal(me.x?.multi, 5)
  assert.equal(me.x?.tow, 2)
  assert.equal(me.x?.dmgT, 777)
  assert.equal(me.x?.fb, 1)
  // Nom du format « V5 » pris en second.
  assert.equal(me.x?.ccT, 321)
  // Champ absent de l'historique : inconnu (pas 0).
  assert.equal(me.x?.wk, undefined)
  assert.equal(f.v, 1)
})

test('positions des éliminations, tours, trajet du joueur', () => {
  const f = normalizeGame(rawGame(), resolve) as GameFacts
  assert.deepEqual(f.killPos, [[10000, 7500]])
  assert.equal(f.kills.length, 1)
  assert.deepEqual(f.buildings, [
    [790, 2, 200, 'tower', [1]],
    [795, 0, 200, 'inhib', []]
  ])
  assert.equal(f.path?.length, 31)
  assert.deepEqual(f.path?.[3], [4030, 6000])
})

function journal(): GameJournal {
  return {
    startedAt: 1_800_000_000_000,
    from: 0,
    lastTime: 1795,
    me: 1,
    players: CHAMPS.map((c, i) => ({
      champ: c,
      raw: `game_character_displayname_${c}`,
      team: i < 5 ? 'ORDER' : 'CHAOS',
      position: POS[i % 5]
    })),
    items: [],
    gold: [[0, 500]],
    meNames: ['moi#euw', 'moi'],
    peak: {
      abilityPower: 0,
      attackDamage: 250,
      moveSpeed: 720,
      critChance: 0.25,
      currentGold: 3200
    },
    dead: [[300, 318]],
    events: [
      { t: 900, name: 'DragonKill', killer: 'Moi', stolen: true },
      { t: 1000, name: 'BaronKill', killer: 'Autre', assisters: ['moi'], stolen: false },
      { t: 1100, name: 'Multikill', killer: 'moi', streak: 3 },
      { t: 1200, name: 'Ace', killer: 'Autre', team: 'ORDER' },
      { t: 1300, name: 'Ace', killer: 'Ennemi', team: 'CHAOS' }
    ]
  }
}

test('relevés de l’app rattachés au bilan, rapportés au joueur local', () => {
  const raw = rawGame()
  raw.journal = journal()
  const f = normalizeGame(raw, resolve) as GameFacts
  assert.ok(f.live)
  assert.equal(f.live!.peak.moveSpeed, 720)
  assert.deepEqual(f.live!.dead, [[300, 318]])
  assert.deepEqual(f.live!.ev, [
    [900, 'DragonKill', 1, 1, 0],
    [1000, 'BaronKill', 2, 0, 0],
    [1100, 'Multikill', 1, 0, 3],
    [1200, 'Ace', 2, 0, 0],
    [1300, 'Ace', 0, 0, 0]
  ])
})

test('journal d’une autre partie : rien n’est rattaché', () => {
  const f = normalizeGame(rawGame(), resolve) as GameFacts
  const j = journal()
  j.players[0] = { ...j.players[0], champ: 'Teemo', raw: 'game_character_displayname_Teemo' }
  j.players[2] = { ...j.players[2], champ: 'Lux', raw: 'game_character_displayname_Lux' }
  assert.equal(attachJournal(f, j, resolve), false)
  assert.equal(f.live, undefined)
})

test('ancien journal sans relevés : pas de données inventées', () => {
  const j = journal()
  delete j.peak
  delete j.dead
  delete j.events
  assert.equal(liveExtras(j), null)
})
