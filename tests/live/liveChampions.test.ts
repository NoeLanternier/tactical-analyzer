import { test } from 'node:test'
import assert from 'node:assert/strict'
import { emptyPins, pinLiveChampions } from '../../src/renderer/src/engine/liveChampions'
import type { LiveGameData, LivePlayer } from '../../src/shared/types'

// Neeko déguisée (30/12/2026) : l'API en jeu donne le champion qu'elle imite. Le champion de chaque
// joueur reste celui du premier relevé de la partie.

const player = (riotId: string, team: string, champ: string): LivePlayer => ({
  championName: champ,
  rawChampionName: `game_character_displayname_${champ}`,
  position: '',
  riotId,
  summonerName: '',
  team,
  level: 1,
  isDead: false,
  items: [],
  scores: { kills: 0, deaths: 0, assists: 0, creepScore: 0, wardScore: 0 }
})
const snap = (gameTime: number, players: LivePlayer[]): LiveGameData => ({
  gameTime,
  activePlayer: null,
  allPlayers: players
})
const champs = (d: LiveGameData | null): string[] => d!.allPlayers.map((p) => p.championName)

test('Neeko déguisée garde son champion pour toute la partie', () => {
  const pins = emptyPins()
  const team = (support: string): LivePlayer[] => [
    player('a#1', 'CHAOS', 'Riven'),
    player('b#1', 'CHAOS', 'Twitch'),
    player('c#1', 'CHAOS', support)
  ]
  assert.deepEqual(champs(pinLiveChampions(snap(10, team('Neeko')), pins)), [
    'Riven',
    'Twitch',
    'Neeko'
  ])
  // Déguisée en Riven, puis sous un nom inconnu : toujours Neeko.
  const disguised = pinLiveChampions(snap(200, team('Riven')), pins)
  assert.deepEqual(champs(disguised), ['Riven', 'Twitch', 'Neeko'])
  assert.equal(disguised!.allPlayers[2].rawChampionName, 'game_character_displayname_Neeko')
  assert.deepEqual(champs(pinLiveChampions(snap(210, team('???')), pins)), [
    'Riven',
    'Twitch',
    'Neeko'
  ])
  // Relevé inchangé : rendu tel quel.
  const same = snap(220, team('Neeko'))
  assert.equal(pinLiveChampions(same, pins), same)
})

test('nouvelle partie : les champions sont relevés à nouveau', () => {
  const pins = emptyPins()
  pinLiveChampions(snap(1500, [player('a#1', 'ORDER', 'Neeko')]), pins)
  // Temps revenu en arrière (nouvelle partie, mêmes joueurs) : nouveau champion pris.
  assert.deepEqual(champs(pinLiveChampions(snap(5, [player('a#1', 'ORDER', 'Lux')]), pins)), [
    'Lux'
  ])
  // Fin de partie (plus de relevé) : tout est oublié.
  assert.equal(pinLiveChampions(null, pins), null)
  assert.deepEqual(champs(pinLiveChampions(snap(900, [player('a#1', 'ORDER', 'Ahri')]), pins)), [
    'Ahri'
  ])
  // Autres joueurs : nouvelle partie aussi.
  pinLiveChampions(snap(950, [player('z#9', 'ORDER', 'Neeko')]), pins)
  assert.deepEqual(champs(pinLiveChampions(snap(960, [player('z#9', 'ORDER', 'Garen')]), pins)), [
    'Neeko'
  ])
})

test('joueur sans nom : pas de suivi, relevé gardé tel quel', () => {
  const pins = emptyPins()
  const anon = (c: string): LivePlayer => ({ ...player('', 'ORDER', c), summonerName: '' })
  pinLiveChampions(snap(10, [anon('Neeko')]), pins)
  assert.deepEqual(champs(pinLiveChampions(snap(20, [anon('Riven')]), pins)), ['Riven'])
})
