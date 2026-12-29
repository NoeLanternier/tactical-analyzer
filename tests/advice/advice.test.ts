import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildGameData, type GameData } from '../../src/renderer/src/engine/gameData'
import { chooseVariant } from '../../src/renderer/src/engine/variants'
import { buildItemPlan } from '../../src/renderer/src/engine/items'
import { DEFAULT_NEXT_MODEL } from '../../src/renderer/src/engine/nextItems'
import { analyzeThreat } from '../../src/renderer/src/engine/threat'
import {
  findEnemyJungler,
  pickVerdict,
  type DraftAdvice,
  type PickAdvice
} from '../../src/renderer/src/engine/draftAdvice'
import { soldComponents, type GameFacts } from '../../src/renderer/src/engine/postgame'
import type { Catalog } from '../../src/renderer/src/engine/catalog'
import type { BuildVariant, JunglerBuild } from '../../src/renderer/src/data/junglers'
import type { LivePlayer } from '../../src/shared/types'
import { setLang } from '../../src/shared/i18n'
import { norm } from '../../src/renderer/src/engine/normalize'

/* eslint-disable @typescript-eslint/no-explicit-any */

// Erreurs relevées sur de vraies parties (28 décembre 2026) : famille de build changée par un
// composant commun, objets presque jamais construits dans le plan, Ange gardien à la place du cœur,
// plan instable, familier pris oublié, jungler adverse pas reconnu, avis de draft trop sévère,
// composants revendus.

setLang('fr')

const champ = (id: string, key: number, range = 175, tags: string[] = ['Fighter']): any => ({
  id,
  key: String(key),
  name: id,
  tags,
  info: { attack: 7, defense: 5, magic: 2 },
  stats: { attackrange: range }
})
const CHAMPS = {
  data: {
    Warwick: champ('Warwick', 19),
    Trundle: champ('Trundle', 48),
    Yorick: champ('Yorick', 83),
    Mel: champ('Mel', 800, 550, ['Mage']),
    Jhin: champ('Jhin', 202, 550, ['Marksman']),
    Lux: champ('Lux', 99, 550, ['Mage']),
    Garen: champ('Garen', 86)
  }
}
const item = (name: string, total: number, extra: Record<string, unknown> = {}): any => ({
  name,
  gold: { total, purchasable: true },
  maps: { '11': true },
  tags: ['Damage'],
  stats: { FlatPhysicalDamageMod: 30 },
  ...extra
})
const ITEMS = {
  data: {
    '1036': item('Long Sword', 350, { into: ['6690', '1053'] }),
    '1042': item('Dagger', 250, { into: ['1043'] }),
    '6690': item('Rectrix', 775, { from: ['1036'], into: ['6672'] }),
    '3051': item('Hearthbound Axe', 1200, { into: ['6672'] }),
    '1043': item('Recurve Bow', 700, { from: ['1042'], into: ['6672', '3153'] }),
    '1053': item('Vampiric Scepter', 900, { from: ['1036'], into: ['3153'] }),
    '3133': item("Caulfield's Warhammer", 1050, { into: ['6631'] }),
    '6672': item('Kraken Slayer', 3000, { from: ['6690', '3051', '1043'] }),
    '3153': item('Blade of The Ruined King', 3200, { from: ['1053', '1043'] }),
    '6631': item('Stridebreaker', 3300, { from: ['3133'] }),
    '6333': item("Death's Dance", 3300),
    '3065': item('Spirit Visage', 2900, { tags: ['Health'], stats: { FlatHPPoolMod: 400 } }),
    '3053': item("Sterak's Gage", 3200),
    '3026': item('Guardian Angel', 3200),
    '3089': item("Rabadon's Deathcap", 3500, {
      tags: ['SpellDamage'],
      stats: { FlatMagicDamageMod: 130 }
    }),
    '3075': item('Thornmail', 2450, { tags: ['Armor'], stats: { FlatArmorMod: 70 } }),
    '3047': item('Plated Steelcaps', 1200, { tags: ['Boots'], stats: {} }),
    '1101': item('Scorchclaw Pup', 450, { tags: ['Jungle'], stats: {} }),
    '1102': item('Gustwalker Hatchling', 450, { tags: ['Jungle'], stats: {} })
  }
}
const gd: GameData = buildGameData({
  version: '16.24.1',
  championsFr: CHAMPS,
  championsEn: CHAMPS,
  runesEn: [],
  runesFr: [],
  itemsEn: ITEMS,
  itemsFr: ITEMS
})
const me = (...ids: number[]): LivePlayer =>
  ({ items: ids.map((itemID) => ({ itemID, count: 1 })) }) as unknown as LivePlayer
const threat = analyzeThreat(gd, [48, 83, 800, 202, 99], [], null, 'Warwick')

const variant = (key: string, core: string[], share: number): BuildVariant =>
  ({
    key,
    archetype: 'AD_FIGHTER',
    pet: 'Gustwalker Hatchling',
    boots: 'Plated Steelcaps',
    core,
    options: ['Thornmail'],
    skills: 'W>Q>E',
    runes: {} as any,
    games: 3000,
    winRate: 0.51,
    share,
    contexts: {}
  }) as BuildVariant
const warwick: JunglerBuild = {
  id: 'Warwick',
  archetype: 'AD_FIGHTER',
  pet: 'Gustwalker Hatchling',
  boots: 'Plated Steelcaps',
  core: ['Kraken Slayer', 'Blade of The Ruined King', 'Spirit Visage'],
  options: ['Thornmail', "Death's Dance"],
  skills: 'W>Q>E',
  runes: {} as any,
  games: 17000,
  winRate: 0.51,
  // (ordre de la méta : celui qui faisait gagner la Lame du roi déchu à tort.)
  variants: [
    variant('Stridebreaker', ['Stridebreaker', 'Blade of The Ruined King', "Death's Dance"], 0.37),
    variant(
      'Blade of The Ruined King',
      ['Blade of The Ruined King', 'Stridebreaker', "Death's Dance"],
      0.37
    ),
    variant('Kraken Slayer', ['Kraken Slayer', 'Blade of The Ruined King', 'Spirit Visage'], 0.19)
  ]
}

test('famille commencée : là où l’or est investi, pas le premier composant commun venu', () => {
  const pick = (...ids: number[]): string | undefined =>
    chooseVariant(gd, warwick, threat, me(...ids)).chosen?.variant.key
  // Hache + Rectrix + Arc courbe : les trois composants du Tueur de krakens (l'Arc courbe sert
  // aussi à la Lame du roi déchu).
  assert.equal(pick(3051, 6690, 1043), 'Kraken Slayer')
  assert.equal(pick(3051, 6690, 1043, 1053), 'Kraken Slayer')
  // Sceptre vampirique + Arc courbe : la Lame du roi déchu.
  assert.equal(pick(1053, 1043), 'Blade of The Ruined King')
  // Arc courbe seul : commun aux deux, la famille la mieux placée dans cette partie l'emporte.
  const alone = chooseVariant(gd, warwick, threat, me(1043))
  assert.equal(
    alone.chosen?.variant.key,
    alone.options[0].variant.key === 'Stridebreaker'
      ? alone.options.find((o) => o.variant.key !== 'Stridebreaker')!.variant.key
      : alone.options[0].variant.key
  )
  // Deux Épées longues : pas un début de famille.
  assert.equal(chooseVariant(gd, warwick, threat, me(1036, 1036)).locked, false)
})

const next = (base: Record<string, [number, number, number]>): any => ({
  n: 17000,
  base,
  after: {},
  ctx: {}
})
const model = { ...DEFAULT_NEXT_MODEL, second: true, measured: true, slope: 1 }

test('plan : objets presque jamais construits par ce champion écartés', () => {
  const build: JunglerBuild = {
    ...warwick,
    variants: undefined,
    next: next({
      "Rabadon's Deathcap": [5, 0.05, 0.0003],
      "Sterak's Gage": [610, 0.008, 0.034],
      "Death's Dance": [3200, 0.005, 0.18],
      'Guardian Angel': [176, 0.004, 0.01]
    })
  }
  const plan = buildItemPlan(gd, build, threat, me(1101), 0, undefined, undefined, 1, model)
  const names = [...plan.steps, ...plan.alternatives].map((s) => s.item.name)
  assert.ok(!names.includes("Rabadon's Deathcap"), names.join(', '))
  assert.ok(names.includes("Sterak's Gage"), names.join(', '))
})

test('cœur : remplacé seulement par un objet vraiment construit par ce champion', () => {
  const base = (ga: [number, number, number]): JunglerBuild => ({
    ...warwick,
    variants: undefined,
    next: next({
      'Guardian Angel': ga,
      'Blade of The Ruined King': [3800, 0.0, 0.22],
      'Spirit Visage': [2600, 0.0, 0.15],
      "Death's Dance": [3200, 0.0, 0.18]
    })
  })
  const second = (b: JunglerBuild): string =>
    buildItemPlan(gd, b, threat, me(1101), 0, undefined, undefined, 1, model).core.map(
      (id) => gd.items.get(id)!.name
    )[1]
  // Ange gardien : 176 achats (1 % des joueurs), même avec un gros écart mesuré : pas au cœur.
  assert.equal(second(base([176, 0.06, 0.01])), 'Blade of The Ruined King')
  // Construit par 20 % des joueurs et nettement meilleur : il remplace le 2e objet.
  assert.equal(second(base([3000, 0.06, 0.2])), 'Guardian Angel')
})

test('stabilité : l’objet affiché reste tant qu’un autre ne le dépasse pas nettement', () => {
  const b = (dd: number): JunglerBuild => ({
    ...warwick,
    variants: undefined,
    next: next({
      'Blade of The Ruined King': [3800, 0.0, 0.22],
      "Death's Dance": [3200, dd, 0.22],
      'Spirit Visage': [2600, 0.0, 0.15]
    })
  })
  const coreOf = (build: JunglerBuild, opts = {}): string =>
    gd.items.get(
      buildItemPlan(gd, build, threat, me(1101), 0, undefined, undefined, 1, model, opts).core[1]
    )!.name
  const dd = gd.itemsByName.get(norm("Death's Dance"))!.id
  const botrk = gd.itemsByName.get(norm('Blade of The Ruined King'))!.id
  // Danse de la mort nettement meilleure : elle remplace la Lame du roi déchu.
  assert.equal(coreOf(b(0.025)), "Death's Dance")
  // L'écart baisse sous le seuil : affichée juste avant, elle reste ; sinon, la Lame.
  assert.equal(coreOf(b(0.012)), 'Blade of The Ruined King')
  assert.equal(coreOf(b(0.012), { previous: { second: dd } }), "Death's Dance")
  // Lame du roi déchu affichée juste avant : il faut un écart net en plus pour changer.
  assert.equal(coreOf(b(0.025), { previous: { second: botrk } }), 'Blade of The Ruined King')
  assert.equal(coreOf(b(0.045), { previous: { second: botrk } }), "Death's Dance")
})

test('familier : celui pris reste affiché une fois évolué', () => {
  const build: JunglerBuild = { ...warwick, variants: undefined, pet: 'Gustwalker Hatchling' }
  const kraken = gd.itemsByName.get(norm('Kraken Slayer'))!.id
  const plan = buildItemPlan(gd, build, threat, me(kraken), 0, undefined, undefined, 1, undefined, {
    petTaken: 1101
  })
  const pet = plan.steps.find((s) => s.kind === 'starter')!
  assert.equal(pet.item.name, 'Scorchclaw Pup')
  assert.equal(pet.owned, true)
})

test('draft : jungler adverse reconnu quand l’équipe est complète', () => {
  const catalog = {
    junglerStats: { Trundle: { games: 4000 }, Yorick: { games: 514 }, Jhin: { games: 242 } },
    profiles: { Trundle: { games: 13099 }, Yorick: { games: 16939 }, Jhin: { games: 61048 } }
  } as unknown as Catalog
  const C = (id: string): any => gd.championsById.get(id)!
  // Trundle : 31 % de ses parties en jungle. Seul : sans doute pas le jungler (pas encore choisi) ;
  // avec Yorick (top), si.
  assert.equal(findEnemyJungler(catalog, [C('Trundle')]), null)
  assert.equal(findEnemyJungler(catalog, [C('Trundle'), C('Yorick')])?.id, 'Trundle')
  assert.equal(
    findEnemyJungler(catalog, ['Yorick', 'Trundle', 'Mel', 'Jhin', 'Lux'].map(C))?.id,
    'Trundle'
  )
})

test('draft : le 4e meilleur choix n’est pas « déconseillé » à cause d’un seul champion', () => {
  const p = (id: string, winRate: number, rank: number): PickAdvice =>
    ({
      champ: gd.championsById.get(id)!,
      winRate,
      score: winRate,
      rank,
      lowData: false,
      inPool: false
    }) as any
  const ranking = [
    p('Trundle', 0.564, 1),
    p('Yorick', 0.536, 2),
    p('Mel', 0.532, 3),
    p('Warwick', 0.525, 4),
    ...Array.from({ length: 40 }, (_, i) => p('Lux', 0.5 - i * 0.001, 5 + i)),
    p('Garen', 0.49, 45)
  ]
  const advice = { ranking, picks: [] } as unknown as DraftAdvice
  assert.equal(pickVerdict(advice, gd.championsById.get('Warwick')!).level, 'good')
  assert.equal(pickVerdict(advice, gd.championsById.get('Garen')!).level, 'bad')
})

test('bilan : composants revendus sans avoir servi', () => {
  const facts = {
    me: 7,
    items: [
      [301, 7, 3051, 1],
      [531, 7, 6690, 1],
      [531, 7, 1043, 1],
      [671, 7, 1053, 1],
      // Lame du roi déchu : Sceptre et Arc courbe utilisés.
      [901, 7, 1053, 0],
      [901, 7, 1043, 0],
      [901, 7, 3153, 1],
      // Hache et Rectrix revendus.
      [1213, 7, 3051, 0],
      [1213, 7, 6690, 0],
      // Familier disparu : pas une revente.
      [848, 7, 1101, 0]
    ]
  } as unknown as GameFacts
  assert.deepEqual(
    soldComponents(gd, facts).map((x) => x.item.name),
    ['Hearthbound Axe', 'Rectrix']
  )
})

test('objet aux composants tous achetés : terminé en priorité', () => {
  // Plan : Lame du roi déchu d'abord ; les trois composants du Tueur de krakens sont achetés.
  const build: JunglerBuild = {
    ...warwick,
    variants: undefined,
    core: ['Blade of The Ruined King', 'Kraken Slayer', 'Spirit Visage']
  }
  const plan = buildItemPlan(gd, build, threat, me(1101, 3051, 6690, 1043), 2000)
  assert.equal(plan.next?.item.name, 'Kraken Slayer')
  assert.equal(plan.next?.remaining, 325)
})

test('cœur : un composant du 1er objet ne fait pas changer les objets suivants', () => {
  // (29 décembre 2026, Lee Sin : Marteau de Caulfield acheté pour l'Éclipse, puis Sceau d'acier
  // pour l'Ange gardien ; la Danse de la mort, qui en est faite aussi, remplaçait chaque fois le
  // Couperet noir.) Ici : Arc courbe acheté pour le Tueur de krakens, la Lame du roi déchu en est
  // faite aussi.
  const build: JunglerBuild = {
    ...warwick,
    variants: undefined,
    core: ['Kraken Slayer', 'Spirit Visage', "Death's Dance"],
    next: next({
      'Blade of The Ruined King': [3800, 0.0, 0.22],
      'Spirit Visage': [2600, 0.0, 0.15],
      "Death's Dance": [3200, 0.0, 0.18]
    })
  }
  const coreOf = (...ids: number[]): string[] =>
    buildItemPlan(gd, build, threat, me(...ids), 0, undefined, undefined, 1, model).core.map(
      (id) => gd.items.get(id)!.name
    )
  // Tueur de krakens pas encore acheté : l'Arc courbe lui revient, le cœur ne bouge pas.
  assert.deepEqual(coreOf(1101), ['Kraken Slayer', 'Spirit Visage', "Death's Dance"])
  assert.deepEqual(coreOf(1101, 1043), ['Kraken Slayer', 'Spirit Visage', "Death's Dance"])
  // Tueur de krakens acheté : un nouvel Arc courbe est bien un début de Lame du roi déchu.
  assert.ok(coreOf(1101, 6672, 1043).includes('Blade of The Ruined King'))
})
