import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildGameData, type ChampInfo } from '../../src/renderer/src/engine/gameData'
import {
  defaultCatalog,
  mergeOverride,
  parsePositions
} from '../../src/renderer/src/engine/catalog'
import {
  assignTeamRoles,
  championRoles,
  describeTeam,
  playerAt,
  type RoleMember
} from '../../src/renderer/src/engine/teamRoles'
import { findEnemyJungler } from '../../src/renderer/src/engine/draftAdvice'
import { ROLES, type Lane } from '../../src/renderer/src/engine/role'
import { CHAMPS, POSITIONS } from './fixture'

// Postes des deux équipes (28 décembre 2026) : attribution des cinq postes ensemble, parts de postes
// mesurées par la collecte, et ce qui est sûr d'abord (poste donné, Châtiment).

const data = { data: CHAMPS }
const gd = buildGameData({
  version: '16.24.1',
  championsFr: data,
  championsEn: data,
  runesEn: [],
  runesFr: [],
  itemsEn: { data: {} },
  itemsFr: { data: {} }
})
const measured = mergeOverride(defaultCatalog(), { role: 'jungle', positions: POSITIONS }).catalog
const team = (...ids: string[]): RoleMember[] =>
  ids.map((id) => ({ champ: gd.championsById.get(id)! }))
const roles = (members: RoleMember[], catalog = measured): (Lane | null)[] =>
  assignTeamRoles(catalog, members, 'jungle').roles

test('méta : parts de postes lues, données invalides écartées', () => {
  assert.equal(measured.role, 'jungle')
  assert.deepEqual(measured.positions?.Trundle, {
    top: 8571,
    jungle: 4002,
    mid: 108,
    bot: 53,
    support: 347
  })
  assert.equal(parsePositions({ roles: ['top', 'nope'], champs: {} }), undefined)
  assert.equal(parsePositions({ roles: ['top', 'top'], champs: { A: [1, 2] } }), undefined)
  assert.equal(parsePositions(null), undefined)
  const p = championRoles(measured, gd.championsById.get('Trundle')!).probs
  assert.ok(Math.abs(ROLES.reduce((s, r) => s + p[r], 0) - 1) < 1e-9)
  assert.ok(p.top > 0.6 && p.jungle > 0.28 && p.jungle < 0.34)
})

test('équipes complètes : les cinq postes attribués ensemble (parties de Noé)', () => {
  // Défaite contre Trundle : Yorick top, donc Trundle jungle.
  assert.deepEqual(roles(team('Yorick', 'Trundle', 'Mel', 'Jhin', 'Lux')), [
    'top',
    'jungle',
    'mid',
    'bot',
    'support'
  ])
  assert.deepEqual(roles(team('Teemo', 'Sylas', 'Anivia', 'Kaisa', 'Thresh')), [
    'top',
    'jungle',
    'mid',
    'bot',
    'support'
  ])
  assert.deepEqual(roles(team('Garen', 'Amumu', 'Locke', 'Caitlyn', 'Sona')), [
    'top',
    'jungle',
    'mid',
    'bot',
    'support'
  ])
  assert.deepEqual(roles(team('Illaoi', 'XinZhao', 'Katarina', 'Jhin', 'Nami')), [
    'top',
    'jungle',
    'mid',
    'bot',
    'support'
  ])
  // Ordre quelconque : même résultat, un poste chacun.
  const r = roles(team('Lux', 'Jhin', 'Trundle', 'Mel', 'Yorick'))
  assert.deepEqual(r, ['support', 'bot', 'jungle', 'mid', 'top'])
  assert.equal(new Set(r).size, 5)
})

test('sélection en cours : jungler seulement s’il est probable', () => {
  const C = (id: string): ChampInfo => gd.championsById.get(id)!
  // Trundle seul : 31 % jungle, sans doute pas le jungler.
  assert.equal(findEnemyJungler(measured, [C('Trundle')]), null)
  // Avec Yorick (top) : Trundle.
  assert.equal(findEnemyJungler(measured, [C('Trundle'), C('Yorick')])?.id, 'Trundle')
  // Sylas : autant mid que jungle, pas encore sûr ; avec Anivia (mid), jungle.
  assert.equal(findEnemyJungler(measured, [C('Sylas')]), null)
  assert.equal(findEnemyJungler(measured, [C('Sylas'), C('Anivia')])?.id, 'Sylas')
  // Hecarim : jungler dès qu'il est choisi.
  assert.equal(findEnemyJungler(measured, [C('Hecarim')])?.id, 'Hecarim')
  // Adversaire direct d'un autre poste (méta du top) : Yorick.
  assert.equal(findEnemyJungler(measured, [C('Trundle'), C('Yorick')], 'top')?.id, 'Yorick')
})

test('en partie : poste donné par le jeu, Châtiment au-dessus de tout', () => {
  const m = (id: string, position: Lane | null, smite?: boolean): RoleMember => ({
    champ: gd.championsById.get(id)!,
    position,
    smite
  })
  // Postes du jeu, même inhabituels (Sylas mid, Teemo jungle).
  const odd = [
    m('Sylas', 'mid', false),
    m('Teemo', 'jungle', true),
    m('Anivia', 'top', false),
    m('Kaisa', 'bot', false),
    m('Thresh', 'support', false)
  ]
  assert.deepEqual(assignTeamRoles(measured, odd).roles, ['mid', 'jungle', 'top', 'bot', 'support'])
  // Postes échangés en sélection : le poste donné dit jungle, mais le Châtiment est chez le top.
  const swapped = [
    m('Yorick', 'top', true),
    m('Trundle', 'jungle', false),
    m('Mel', 'mid', false),
    m('Jhin', 'bot', false),
    m('Lux', 'support', false)
  ]
  const s = assignTeamRoles(measured, swapped)
  assert.equal(s.roles[0], 'jungle')
  assert.equal(s.roles[1], 'top')
  assert.equal(s.sure[0], true)
  // Deux Châtiments (Châtiment top) : le poste donné départage.
  const two = [m('Yorick', 'top', true), m('Trundle', 'jungle', true), m('Mel', 'mid', false)]
  assert.deepEqual(assignTeamRoles(measured, two).roles.slice(0, 2), ['top', 'jungle'])
  // Sans poste donné (partie normale à l'aveugle) : le Châtiment donne le jungler, même Yorick.
  const blind = [
    m('Yorick', null, true),
    m('Trundle', null, false),
    m('Mel', null, false),
    m('Jhin', null, false),
    m('Lux', null, false)
  ]
  const b = assignTeamRoles(measured, blind)
  assert.equal(b.roles[0], 'jungle')
  assert.equal(b.roles[1], 'top')
  assert.equal(playerAt(b, blind, 'jungle')?.champ.id, 'Yorick')
})

test('sans parts dans la méta : parts intégrées à l’app, puis estimation', () => {
  const plain = mergeOverride(defaultCatalog(), { role: 'jungle' }).catalog
  const r = assignTeamRoles(plain, team('Yorick', 'Trundle', 'Mel', 'Jhin', 'Lux'), 'jungle')
  assert.equal(r.source, 'repere')
  assert.deepEqual(r.roles, ['top', 'jungle', 'mid', 'bot', 'support'])
  // Champion inconnu de l'app (nouveau) : ses rôles Data Dragon.
  const newcomer = {
    ...gd.championsById.get('Jinx')!,
    id: 'Nouveau',
    key: 9999,
    tags: ['Marksman']
  }
  const members: RoleMember[] = [...team('Yorick', 'Trundle', 'Mel', 'Lux'), { champ: newcomer }]
  const e = assignTeamRoles(plain, members, 'jungle')
  assert.equal(e.source, 'estimation')
  assert.equal(e.roles[4], 'bot')
})

test('probabilités : chaque joueur a un poste, la somme fait 1', () => {
  const side = describeTeam(measured, team('Yorick', 'Trundle', 'Mel'), 'jungle')
  assert.equal(side.players.length, 3)
  for (const p of side.players) assert.ok(p.role && p.prob > 0 && p.prob <= 1)
  const a = assignTeamRoles(measured, team('Yorick', 'Trundle', 'Mel'), 'jungle')
  for (const p of a.probs) assert.ok(Math.abs(ROLES.reduce((s, r) => s + p[r], 0) - 1) < 1e-9)
  assert.equal(side.opponent('jungle')?.id, 'Trundle')
})
