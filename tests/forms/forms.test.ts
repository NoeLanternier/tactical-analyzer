import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildGameData, type GameData } from '../../src/renderer/src/engine/gameData'
import {
  CHAMPION_FORMS,
  forecastForm,
  formFromItems,
  formLabel,
  formOfTransform,
  formsOf
} from '../../src/renderer/src/engine/forms'
import { chooseVariant } from '../../src/renderer/src/engine/variants'
import { defaultCatalog, mergeOverride } from '../../src/renderer/src/engine/catalog'
import { buildItemPlan, toItemSet } from '../../src/renderer/src/engine/items'
import { DEFAULT_NEXT_MODEL } from '../../src/renderer/src/engine/nextItems'
import { analyzeGame, normalizeGame, type GameFacts } from '../../src/renderer/src/engine/postgame'
import { analyzeThreat, type ThreatProfile } from '../../src/renderer/src/engine/threat'
import type { BuildVariant, JunglerBuild } from '../../src/renderer/src/data/junglers'
import type { LivePlayer } from '../../src/shared/types'
import { setLang } from '../../src/shared/i18n'

/* eslint-disable @typescript-eslint/no-explicit-any */

// Champions à formes (Kayn) : forme prévue d'après les adversaires, révélée par les objets ou
// choisie, et build de cette forme.

setLang('fr')

const champ = (id: string, key: number, range: number, tags: string[] = []): any => ({
  id,
  key: String(key),
  name: id,
  tags,
  info: { attack: 5, defense: 5, magic: 5 },
  stats: { attackrange: range }
})
const CHAMPS = {
  data: {
    Kayn: champ('Kayn', 141, 175, ['Fighter']),
    Garen: champ('Garen', 86, 175),
    Darius: champ('Darius', 122, 175),
    Sett: champ('Sett', 875, 125),
    Jinx: champ('Jinx', 222, 525, ['Marksman']),
    Lux: champ('Lux', 99, 550, ['Mage']),
    Ahri: champ('Ahri', 103, 550, ['Mage'])
  }
}
const item = (name: string, total: number, extra: Record<string, unknown> = {}): any => ({
  name,
  gold: { total, purchasable: true },
  maps: { '11': true, '12': true },
  tags: ['Damage'],
  stats: { FlatPhysicalDamageMod: 40 },
  ...extra
})
const ITEMS = {
  data: {
    '6692': item('Eclipse', 2900),
    '3071': item('Black Cleaver', 3000),
    '6333': item("Death's Dance", 3300),
    '3053': item("Sterak's Gage", 3200),
    '6699': item('Voltaic Cyclosword', 2900),
    '6697': item('Hubris', 3000),
    '3036': item("Lord Dominik's Regards", 3000),
    '3814': item('Edge of Night', 2800),
    '3026': item('Guardian Angel', 3200),
    '3047': item('Plated Steelcaps', 1200, { tags: ['Boots'], stats: {} }),
    '3158': item('Ionian Boots of Lucidity', 900, { tags: ['Boots'], stats: {} }),
    '1036': item('Long Sword', 350, { into: ['6692', '3071'] })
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
const C = (id: string): any => gd.championsById.get(id)!
const threat = (...ids: string[]): ThreatProfile =>
  ({ enemies: ids.map((id) => ({ champ: C(id), power: 1 })) }) as unknown as ThreatProfile
const me = (...ids: number[]): LivePlayer =>
  ({ items: ids.map((itemID) => ({ itemID, count: 1 })) }) as unknown as LivePlayer

const RUNES = {
  keystone: 'Conqueror',
  primary: ['Triumph', 'Legend: Haste', 'Last Stand'],
  secondary: ['Magical Footwear', 'Cosmic Insight'],
  shards: ['AF', 'AF', 'HS']
}
const variant = (form: 'slayer' | 'assassin', over: Partial<BuildVariant> = {}): BuildVariant => ({
  form,
  key: 'Voltaic Cyclosword',
  archetype: 'AD_ASSASSIN',
  pet: 'Scorchclaw Pup',
  boots: form === 'slayer' ? 'Plated Steelcaps' : 'Ionian Boots of Lucidity',
  core:
    form === 'slayer'
      ? ['Voltaic Cyclosword', 'Black Cleaver', "Death's Dance"]
      : ['Voltaic Cyclosword', 'Hubris', "Lord Dominik's Regards"],
  options: form === 'slayer' ? ["Sterak's Gage", 'Edge of Night'] : ['Edge of Night'],
  skills: 'Q>E>W',
  runes: RUNES as any,
  games: form === 'slayer' ? 3000 : 6000,
  winRate: form === 'slayer' ? 0.52 : 0.49,
  share: form === 'slayer' ? 0.33 : 0.67,
  contexts: {},
  ...over
})
const kayn: JunglerBuild = {
  id: 'Kayn',
  archetype: 'AD_ASSASSIN',
  pet: 'Scorchclaw Pup',
  boots: 'Plated Steelcaps',
  core: ['Voltaic Cyclosword', 'Black Cleaver', "Death's Dance"],
  options: [],
  skills: 'Q>E>W',
  runes: RUNES as any,
  games: 9000,
  winRate: 0.5,
  variants: [variant('assassin'), variant('slayer')],
  forms: {
    byRanged: {
      0: { slayer: [400, 0.53] },
      1: { slayer: [800, 0.52], assassin: [200, 0.5] },
      2: { slayer: [700, 0.51], assassin: [700, 0.5] },
      3: { slayer: [150, 0.5], assassin: [1350, 0.49] },
      4: { slayer: [20, 0.5], assassin: [1000, 0.49] }
    }
  }
}

test('formes connues : Kayn seulement, numéros Riot', () => {
  assert.deepEqual(Object.keys(CHAMPION_FORMS), ['Kayn'])
  assert.equal(formsOf('Garen'), null)
  assert.equal(formOfTransform('Kayn', 1), 'slayer')
  assert.equal(formOfTransform('Kayn', 2), 'assassin')
  assert.equal(formOfTransform('Kayn', 0), null)
  assert.equal(formOfTransform('Garen', 1), null)
  assert.equal(formLabel(formsOf('Kayn')![0]), 'Rhaast (forme rouge)')
  setLang('en')
  assert.equal(formLabel(formsOf('Kayn')![1]), 'Shadow Assassin (blue form)')
  setLang('fr')
})

test('forme prévue : règle sans mesure, mesure de la méta sinon', () => {
  // Règle : quatre adversaires de mêlée sur cinq → Rhaast très probable.
  const rule = forecastForm('Kayn', ['Garen', 'Darius', 'Sett', 'Garen', 'Jinx'].map(C))!
  assert.equal(rule.measured, false)
  assert.equal(rule.ranged, 1)
  assert.ok(rule.probs.slayer > 0.95)
  // Mesure : 3 adversaires à distance sur 5 → ligne « 3 » (150 Rhaast, 1 350 Assassin).
  const m = forecastForm('Kayn', ['Garen', 'Darius', 'Jinx', 'Lux', 'Ahri'].map(C), kayn.forms)!
  assert.equal(m.measured, true)
  assert.ok(Math.abs(m.probs.slayer - 0.1) < 0.01, String(m.probs.slayer))
  assert.ok(Math.abs(m.probs.slayer + m.probs.assassin - 1) < 1e-9)
  // Sélection : 2 adversaires connus dont 1 à distance → 2,5 sur cinq (entre les lignes 2 et 3).
  const half = forecastForm('Kayn', ['Garen', 'Jinx'].map(C), kayn.forms)!
  assert.equal(half.known, 2)
  assert.ok(half.probs.slayer > 0.25 && half.probs.slayer < 0.4, String(half.probs.slayer))
  assert.equal(forecastForm('Kayn', [], kayn.forms), null)
  assert.equal(forecastForm('Garen', [C('Jinx')]), null)
})

test('forme révélée par un objet propre à une forme (pas par le premier objet commun)', () => {
  const vs = kayn.variants!
  assert.equal(formFromItems(gd, vs, [6699]), null)
  assert.equal(formFromItems(gd, vs, [6699, 3071])?.form, 'slayer')
  assert.equal(formFromItems(gd, vs, [6699, 3071])?.item.name, 'Black Cleaver')
  assert.equal(formFromItems(gd, vs, [6697])?.form, 'assassin')
  // Objets des deux formes à égalité : rien.
  assert.equal(formFromItems(gd, vs, [3071, 6697]), null)
  // Bottes seules : indice faible, mais propre à une forme.
  assert.equal(formFromItems(gd, vs, [3158])?.form, 'assassin')
})

test('build de la forme : prévue, puis révélée, choisie ou prise dans la partie', () => {
  const pick = (
    t: ThreatProfile,
    m: LivePlayer | null = null,
    forms = {}
  ): ReturnType<typeof chooseVariant> =>
    chooseVariant(gd, kayn, t, m, undefined, undefined, undefined, null, forms)
  // Adversaires inconnus : la forme la plus jouée.
  let c = pick(threat())
  assert.equal(c.form?.key, 'assassin')
  assert.equal(c.form?.source, 'played')
  // Équipe de mêlée : Rhaast, son build et ses bottes, sans les objets propres à l'Assassin.
  c = pick(threat('Garen', 'Darius', 'Sett', 'Garen', 'Jinx'))
  assert.equal(c.form?.key, 'slayer')
  assert.equal(c.form?.source, 'forecast')
  assert.equal(c.locked, false)
  assert.deepEqual(c.build.core, ['Voltaic Cyclosword', 'Black Cleaver', "Death's Dance"])
  assert.equal(c.build.boots, 'Plated Steelcaps')
  assert.deepEqual(c.build.excludeItems?.sort(), [
    'Hubris',
    'Ionian Boots of Lucidity',
    "Lord Dominik's Regards"
  ])
  assert.ok(c.build.choiceLock?.includes('boots'))
  assert.match(c.reason ?? '', /probable à \d+ % : 4 adversaire\(s\) de mêlée, 1 à distance/)
  // Un objet de l'Assassin acheté : suivi, même face à la mêlée.
  c = pick(threat('Garen', 'Darius', 'Sett', 'Garen', 'Jinx'), me(6699, 6697))
  assert.equal(c.form?.key, 'assassin')
  assert.equal(c.form?.source, 'items')
  assert.equal(c.locked, true)
  assert.match(c.reason ?? '', /Hubris/)
  // Choix du joueur : prioritaire sur les objets ; forme de la partie (bilan) : sur tout.
  c = pick(threat('Garen'), me(6697), { manual: 'slayer' })
  assert.equal(c.form?.key, 'slayer')
  assert.equal(c.form?.source, 'manual')
  c = pick(threat('Garen'), null, { manual: 'slayer', played: 'assassin' })
  assert.equal(c.form?.key, 'assassin')
  assert.equal(c.form?.source, 'game')
  // Champion sans formes : familles d'objets habituelles.
  const fam = chooseVariant(gd, { ...kayn, id: 'Garen', variants: [] }, threat('Jinx'), null)
  assert.equal(fam.form, null)
})

test('plan d’objets de la forme : jamais les objets propres à l’autre forme', () => {
  const c = chooseVariant(gd, kayn, threat('Garen', 'Darius', 'Sett', 'Garen', 'Jinx'), null)
  // Mesures d'objets suivants réunissant les deux formes : Hubris y est très bien placé.
  const build: JunglerBuild = {
    ...c.build,
    next: {
      n: 5000,
      base: { Hubris: [3000, 0.05, 0.4], "Sterak's Gage": [800, 0.0, 0.1] },
      after: {},
      ctx: {}
    } as any
  }
  const full = analyzeThreat(gd, [86], [], null, 'Kayn')
  const plan = buildItemPlan(gd, build, full, me(6699, 3071, 6333), 0)
  const names = plan.steps.map((s) => s.item.name)
  assert.ok(!names.includes('Hubris'), names.join(', '))
  // (sans l'exclusion, Hubris serait proposé : la mesure le place devant.)
  const mixed = buildItemPlan(
    gd,
    { ...build, excludeItems: [], formItems: undefined },
    full,
    me(6699, 3071, 6333),
    0
  )
  assert.ok(mixed.steps.some((s) => s.item.name === 'Hubris'))
  assert.ok(!names.includes("Lord Dominik's Regards"))
})

test('plan d’objets de la forme : le cœur de la forme, puis ses options d’abord', () => {
  // Rhaast prévu, puis choisi : mesures d'objets suivants réunissant les deux formes, où Ange
  // gardien (dans aucune des deux suites) gagne nettement plus que le reste.
  const next = {
    n: 5000,
    base: {
      'Guardian Angel': [900, 0.06, 0.2],
      'Black Cleaver': [2000, 0.0, 0.3],
      "Death's Dance": [2000, 0.0, 0.3],
      "Sterak's Gage": [800, 0.0, 0.1],
      'Edge of Night': [800, -0.01, 0.1]
    },
    after: {},
    ctx: {}
  } as any
  const model = { ...DEFAULT_NEXT_MODEL, second: true }
  const full = analyzeThreat(gd, [86], [], null, 'Kayn')
  for (const forms of [{}, { manual: 'slayer' as const }]) {
    const c = chooseVariant(
      gd,
      kayn,
      threat('Garen', 'Darius', 'Sett', 'Garen', 'Jinx'),
      me(6699),
      undefined,
      undefined,
      undefined,
      null,
      forms
    )
    assert.equal(c.form?.key, 'slayer')
    const build: JunglerBuild = { ...c.build, next }
    const plan = buildItemPlan(gd, build, full, me(6699), 0, undefined, undefined, 1, model)
    const names = plan.steps.filter((s) => s.item.isLegendary).map((s) => s.item.name)
    // Cœur de Rhaast jamais remplacé, puis ses options ; Ange gardien seulement « si besoin ».
    assert.deepEqual(names.slice(0, 3), ['Voltaic Cyclosword', 'Black Cleaver', "Death's Dance"])
    assert.ok(!names.includes('Guardian Angel'), names.join(', '))
    assert.ok(names.includes("Sterak's Gage") && names.includes('Edge of Night'), names.join(', '))
    assert.ok(!plan.steps.some((s) => s.swapped))
    assert.ok(plan.alternatives.some((s) => s.item.name === 'Guardian Angel'))
    // (sans la forme, Ange gardien remplace le 2e objet : la mesure le place loin devant.)
    const mixed = buildItemPlan(
      gd,
      { ...build, formItems: undefined },
      full,
      me(6699),
      0,
      undefined,
      undefined,
      1,
      model
    )
    assert.equal(mixed.steps.filter((s) => s.item.isLegendary)[1].item.name, 'Guardian Angel')
  }
})

test('familier : celui pris en début de partie, même si l’autre forme en conseille un autre', () => {
  const pets = {
    data: {
      ...ITEMS.data,
      '1101': item('Scorchclaw Pup', 450, { tags: ['Jungle'], stats: {} }),
      '1102': item('Gustwalker Hatchling', 450, { tags: ['Jungle'], stats: {} })
    }
  }
  const g = buildGameData({
    version: '16.24.1',
    championsFr: CHAMPS,
    championsEn: CHAMPS,
    runesEn: [],
    runesFr: [],
    itemsEn: pets,
    itemsFr: pets
  })
  const build: JunglerBuild = { ...variant('assassin'), id: 'Kayn', pet: 'Gustwalker Hatchling' }
  const full = analyzeThreat(g, [86], [], null, 'Kayn')
  // Build lancé (un objet légendaire) : l'étape montre le familier pris (Scorchclaw).
  const plan = buildItemPlan(g, build, full, me(1101, 6699), 0)
  const pet = plan.steps.find((s) => s.kind === 'starter')!
  assert.equal(pet.item.name, 'Scorchclaw Pup')
  assert.equal(pet.owned, true)
})

test('méta : formes lues, toutes deux nécessaires', () => {
  const raw = (variants: any[]): any => ({
    patch: '16.24',
    builds: [
      { ...kayn, variants, forms: { byRanged: { 2: { slayer: [10, 0.5], x: [3, 1] }, 9: {} } } }
    ]
  })
  const ok = mergeOverride(defaultCatalog(), raw(kayn.variants!)).catalog.builds.get('Kayn')!
  assert.deepEqual(
    ok.variants?.map((v) => v.form),
    ['assassin', 'slayer']
  )
  assert.deepEqual(ok.forms, { byRanged: { 2: { slayer: [10, 0.5] } } })
  const one = mergeOverride(
    defaultCatalog(),
    raw([variant('slayer'), { ...variant('slayer'), form: undefined, key: 'Eclipse' }])
  )
  assert.equal(one.catalog.builds.get('Kayn')!.variants, undefined)
})

test('bilan : forme enregistrée par la partie, sinon révélée par les objets de fin de partie', () => {
  const player = (pid: number, championId: number, extra: Record<string, unknown> = {}): any => ({
    participantId: pid,
    teamId: pid <= 5 ? 100 : 200,
    championId,
    puuid: pid === 2 ? 'moi' : `p${pid}`,
    summoner1Id: pid === 2 ? 11 : 4,
    summoner2Id: 4,
    teamPosition: ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY'][(pid - 1) % 5],
    win: pid <= 5,
    kills: 5,
    deaths: 3,
    assists: 7,
    totalMinionsKilled: 50,
    neutralMinionsKilled: 150,
    goldEarned: 12000,
    champLevel: 15,
    item0: 0,
    ...extra
  })
  const raw = (kaynExtra: Record<string, unknown>): any => ({
    gameId: 1,
    puuid: 'moi',
    summonerId: 0,
    timeline: null,
    game: {
      gameDuration: 1800,
      gameCreation: Date.UTC(2026, 11, 17),
      queueId: 420,
      mapId: 11,
      gameVersion: '16.24.1',
      participants: [
        player(1, 86),
        player(2, 141, kaynExtra),
        player(3, 99),
        player(4, 222),
        player(5, 103),
        player(6, 86),
        player(7, 122, { summoner1Id: 11 }),
        player(8, 875),
        player(9, 222),
        player(10, 99)
      ]
    }
  })
  const catalog = mergeOverride(defaultCatalog(), { patch: '16.24', builds: [kayn] }).catalog
  // Forme dans l'historique (2 : Assassin de l'ombre), malgré des objets de Rhaast.
  const facts = normalizeGame(raw({ championTransform: 2, item0: 3071, item1: 6333 }))
  assert.ok(!('skip' in facts), JSON.stringify(facts))
  const f = facts as GameFacts
  assert.equal(f.players.find((p) => p.champ === 141)?.form, 2)
  assert.equal(analyzeGame(gd, catalog, f).form, 'assassin')
  // Sans forme dans l'historique : objets de fin de partie.
  const items = normalizeGame(raw({ item0: 6699, item1: 3071, item2: 6333 })) as GameFacts
  assert.equal(items.players.find((p) => p.champ === 141)?.form, undefined)
  assert.equal(analyzeGame(gd, catalog, items).form, 'slayer')
})

test('forme pas encore prise : 1er objet commun aux deux formes, puis la suite probable', () => {
  // Rhaast commence par Éclipse, l'Assassin par Orgueil ; Cyclosabre (1er objet de toutes les
  // parties) est dans les deux builds.
  const red = variant('slayer', {
    key: 'Eclipse',
    core: ['Eclipse', 'Black Cleaver', "Death's Dance"],
    options: ['Voltaic Cyclosword', "Sterak's Gage"]
  })
  const blue = variant('assassin', {
    runes: { ...RUNES, keystone: 'Dark Harvest' } as any,
    key: 'Hubris',
    core: ['Hubris', 'Voltaic Cyclosword', "Lord Dominik's Regards"],
    options: ['Edge of Night']
  })
  const b: JunglerBuild = { ...kayn, variants: [blue, red] }
  const melee = threat('Garen', 'Darius', 'Sett', 'Garen', 'Jinx')
  let c = chooseVariant(gd, b, melee, null)
  assert.equal(c.form?.pending, true)
  assert.equal(c.form?.firstCommon, 'Voltaic Cyclosword')
  assert.deepEqual(c.build.core, ['Voltaic Cyclosword', 'Eclipse', 'Black Cleaver'])
  // Runes de la forme probable (choisies avant la partie).
  assert.equal(c.build.runes.keystone, 'Conqueror')
  assert.deepEqual(
    c.form?.branches.map((x) => x.key),
    ['slayer', 'assassin']
  )
  assert.ok(c.form!.branches[0].prob! > 0.5)
  assert.ok(c.form!.branches[0].only.includes('Eclipse'))
  assert.ok(!c.form!.branches[0].only.includes('Voltaic Cyclosword'))
  // Forme prise (clic) : tout le build de la forme, 1er objet compris.
  c = chooseVariant(gd, b, melee, null, undefined, undefined, undefined, null, { manual: 'slayer' })
  assert.equal(c.form?.pending, false)
  assert.deepEqual(c.build.core, ['Eclipse', 'Black Cleaver', "Death's Dance"])
  // Aucun objet commun : la suite de la forme probable dès le 1er objet.
  const none: JunglerBuild = {
    ...b,
    core: ['Hubris', 'Voltaic Cyclosword', "Lord Dominik's Regards"],
    variants: [blue, { ...red, options: ["Sterak's Gage"] }]
  }
  c = chooseVariant(gd, none, melee, null)
  assert.equal(c.form?.firstCommon, null)
  assert.deepEqual(c.build.core, ['Eclipse', 'Black Cleaver', "Death's Dance"])
})

test('boutique : la suite de chaque forme en plus du plan', () => {
  const c = chooseVariant(gd, kayn, threat('Garen'), null)
  const full = analyzeThreat(gd, [86], [], null, 'Kayn')
  const plan = buildItemPlan(gd, c.build, full, null, 0)
  const item = (n: string): any => gd.itemsByName.get(n.toLowerCase().replace(/[^a-z0-9]/g, ''))
  const set = toItemSet(141, 'Kayn', plan, 11, [
    { type: 'Suite Rhaast', items: [item('Black Cleaver')] },
    { type: 'Suite Assassin', items: [item('Hubris')] }
  ])
  const types = set.blocks.map((x) => x.type)
  assert.ok(types.indexOf('Suite Rhaast') > types.indexOf('Cœur (ordre d’achat)'))
  assert.deepEqual(set.blocks.find((x) => x.type === 'Suite Assassin')?.items, [
    { id: '6697', count: 1 }
  ])
})
