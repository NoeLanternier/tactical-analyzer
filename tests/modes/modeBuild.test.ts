import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  augmentIcon,
  commonFirstItem,
  condenseModeBuild,
  modeFormFromItems,
  withCommonFirst,
  modeItemSet,
  modeRunePayload,
  parseOpgg,
  parseOpggText,
  parseUgg
} from '../../src/renderer/src/engine/modeBuild'
import { modeOf, previousPatch, statsPatch } from '../../src/shared/gameModes'
import type { ModeSources } from '../../src/shared/types'
import { setLang } from '../../src/shared/i18n'
import { AUGMENTS, JINX, KAYN, WARWICK, makeGd, opggJinx, uggFile, uggJinx } from './fixture'

// Builds des modes : lecture des deux sites, mise en commun, corrections avec les données du jeu.

setLang('fr')
const gd = makeGd()

const sources = (over: Partial<ModeSources> = {}): ModeSources => ({
  ugg: { patch: '16_24', data: uggFile(uggJinx()) },
  opgg: { text: opggJinx() },
  mayhem: null,
  augments: null,
  errors: [],
  ...over
})

test('mode de la partie : file, puis mode du jeu', () => {
  assert.equal(modeOf({ queueId: 450, gameMode: 'ARAM', mapId: 12 }), 'aram')
  assert.equal(modeOf({ queueId: 2400, gameMode: 'KIWI', mapId: 12 }), 'mayhem')
  assert.equal(modeOf({ queueId: 1700 }), 'arena')
  assert.equal(modeOf({ queueId: 0, gameMode: '' }, 'CHERRY'), 'arena')
  assert.equal(modeOf({ queueId: 9999, gameMode: 'ARAM' }), 'aram')
  assert.equal(modeOf({ queueId: 420, gameMode: 'CLASSIC', mapId: 11 }), null)
  assert.equal(modeOf({ queueId: 0, gameMode: 'CLASSIC' }), null)
  assert.equal(modeOf(null, null), null)
  assert.equal(statsPatch('16.24.1'), '16_24')
  assert.equal(previousPatch('16_24'), '16_23')
  assert.equal(previousPatch('17_1'), '16_24')
})

test('U.GG : monde entier, runes, objets et compétences', () => {
  const u = parseUgg(uggFile(uggJinx()), '16_24')!
  assert.equal(u.games, 10000)
  assert.equal(u.patch, '16_24')
  assert.deepEqual(u.runes?.perks, [8008, 9111, 9104, 8014, 8139, 8135])
  assert.deepEqual(u.shards?.ids, [5005, 5008, 5001])
  assert.deepEqual(u.core?.ids, [3032, 3006, 3085])
  assert.equal(u.skills?.path.length, 18)
  assert.deepEqual(u.skills?.max, ['Q', 'W', 'E'])
  assert.deepEqual(
    u.later.map((l) => [l.slot, l.id, l.games]),
    [
      [4, 3031, 500],
      [4, 3094, 200],
      [5, 3036, 380],
      [5, 3031, 100],
      [6, 3072, 300]
    ]
  )
  assert.equal(parseUgg(null), null)
  assert.equal(parseUgg({}), null)
})

test('OP.GG : texte du serveur lu champ par champ, racine déclarée ou non', () => {
  for (const root of [true, false]) {
    const o = parseOpgg(opggJinx({ root }))!
    assert.equal(o.games, 20000)
    assert.equal(o.wins, 10200)
    assert.equal(o.runes?.primary, 8000)
    assert.deepEqual(o.runes?.perks, [8008, 9111, 9104, 8014, 8139, 8135])
    assert.deepEqual(o.shards?.ids, [5005, 5008, 5001])
    assert.deepEqual(o.spells?.ids, [4, 7])
    assert.deepEqual(o.core?.ids, [3032, 3085, 3031])
    assert.deepEqual(o.boots?.ids, [3006])
    assert.deepEqual(o.start?.ids, [1038, 2003, 2003])
    assert.deepEqual(
      o.later.map((l) => [l.slot, l.id]),
      [
        [4, 3036],
        [4, 3094],
        [5, 3072]
      ]
    )
    assert.deepEqual(o.skills?.max, ['Q', 'W', 'E'])
    assert.equal(o.skills?.path.length, 15)
  }
  const v = parseOpggText('class P: a,b\nP([1,-2.5,"x\\"y"],None)')
  assert.deepEqual(v, { a: [1, -2.5, 'x"y'], b: null })
})

test('les deux sites d’accord : build commun, Saut éclair en second', () => {
  const b = condenseModeBuild(gd, 'aram', JINX, sources())
  assert.deepEqual(
    b.sources.map((s) => s.name),
    ['U.GG', 'OP.GG']
  )
  assert.ok(b.runes?.agree)
  assert.deepEqual(b.runes?.value.perks, [8008, 9111, 9104, 8014, 8139, 8135])
  assert.deepEqual(b.runes?.value.shards, [5005, 5008, 5001])
  assert.ok(b.spells?.agree)
  assert.deepEqual(b.spells?.value, [7, 4])
  // U.GG compte les bottes dans ses trois premiers objets : complété par son 4e objet.
  assert.deepEqual(
    b.core.map((c) => [c.id, c.agree]),
    [
      [3032, true],
      [3085, true],
      [3031, true]
    ]
  )
  assert.deepEqual(b.boots, { id: 3006, agree: true })
  assert.deepEqual(
    b.later.map((l) => l.id),
    [3036, 3072]
  )
  assert.deepEqual(b.situational, [3094])
  assert.ok(b.skills?.agree)
  assert.equal(b.skills?.value.path.length, 18)
  assert.equal(b.augments, null)
  assert.deepEqual(b.missing, [])
})

test('départ avec un objet absent du mode : l’autre site gardé', () => {
  const b = condenseModeBuild(gd, 'aram', JINX, sources())
  // Lame de Doran (Faille seulement) côté U.GG : départ OP.GG.
  assert.deepEqual(b.start?.value, [1038, 2003, 2003])
  assert.ok(b.notes.some((n) => n[0].startsWith('Départ')))
  // Seul site : départ corrigé plutôt que rien.
  const alone = condenseModeBuild(gd, 'aram', JINX, sources({ opgg: null }))
  assert.deepEqual(alone.start?.value, [2003, 2003])
  assert.ok(alone.notes.some((n) => n[0].includes('pas vendu dans ce mode')))
})

test('runes en désaccord : la page qui réussit le mieux, avec une note', () => {
  // U.GG : Poigne (52,7 % sur 1 164 parties) ; OP.GG : Conquérant (49,3 % sur 2 531).
  const ugg = uggJinx({ runes: [1164, 614, 8400, 8000, [8437, 8446, 8429, 8451, 9111, 8014]] })
  const op = opggJinx({
    runes: 'Runes(8000,[8010,9111,9104,8299],8100,[8139,8135],[5008,5008,5001],2531,1248)'
  })
  const b = condenseModeBuild(
    gd,
    'aram',
    WARWICK,
    sources({ ugg: { patch: '16_24', data: uggFile(ugg) }, opgg: { text: op } })
  )
  assert.equal(b.runes?.agree, false)
  assert.deepEqual(b.runes?.from, ['U.GG'])
  assert.equal(b.runes?.value.primary, 8400)
  assert.deepEqual(b.runes?.value.perks, [8437, 8446, 8429, 8451, 9111, 8014])
  assert.ok(b.notes.some((n) => n[0].startsWith('Runes')))
})

test('page de runes réparée : rangée par ligne, lignes manquantes complétées', () => {
  // Ordre mélangé, une rune principale absente, une rune d'un autre arbre, deux secondaires
  // sur la même ligne.
  const ugg = uggJinx({ runes: [5000, 2700, 8000, 8100, [9104, 8008, 8224, 8139, 8126, 8014]] })
  const b = condenseModeBuild(
    gd,
    'aram',
    JINX,
    sources({ ugg: { patch: '16_24', data: uggFile(ugg) }, opgg: null })
  )
  const p = b.runes!.value
  assert.equal(p.perks.length, 6)
  assert.deepEqual(p.perks.slice(0, 4), [8008, 9101, 9104, 8014])
  // Secondaires : une seule par ligne (8139 ligne 1), puis la première rune d'une autre ligne.
  assert.deepEqual(p.perks.slice(4), [8139, 8137])
  assert.ok(b.notes.some((n) => n[0].includes('remplacée')))
})

test('fragments invalides corrigés ligne par ligne', () => {
  const op = opggJinx({
    runes: 'Runes(8000,[8008,9111,9104,8014],8100,[8139,8135],[5008,5007,5005],9000,4700)'
  })
  const b = condenseModeBuild(gd, 'aram', JINX, sources({ ugg: null, opgg: { text: op } }))
  assert.deepEqual(b.runes?.value.shards, [5008, 5008, 5011])
})

test('objets corrigés : évolution, objet réservé, objet d’un autre mode', () => {
  const op = opggJinx({ core: 'CoreItems([3040,3599,9999,3153],4000,2200)' })
  const b = condenseModeBuild(gd, 'aram', JINX, sources({ ugg: null, opgg: { text: op } }))
  // Étreinte du séraphin → Bâton de l'archange ; lance de Kalista et objet d'Arène retirés.
  assert.deepEqual(
    b.core.map((c) => c.id),
    [3003, 3153, 3036]
  )
  assert.ok(b.notes.some((n) => n[0].includes('évolution')))
  assert.ok(b.notes.some((n) => n[0].includes('Arena Only')))
  assert.ok(b.core.every((c) => !c.agree))
  // Kalista garde son objet.
  const k = condenseModeBuild(gd, 'aram', 429, sources({ ugg: null, opgg: { text: op } }))
  assert.ok(k.core.some((c) => c.id === 3599))
})

test('sorts absents du mode écartés', () => {
  const op = opggJinx({ spells: 'CoreItems([4,12],15000,7900)' })
  const b = condenseModeBuild(gd, 'aram', JINX, sources({ opgg: { text: op } }))
  assert.deepEqual(b.spells?.value, [7, 4])
  assert.deepEqual(b.spells?.from, ['U.GG'])
  assert.ok(b.notes.some((n) => n[0].startsWith('Sorts')))
})

test('bottes : une seule paire, celle des deux sites d’abord', () => {
  const ugg = uggJinx()
  ;(ugg[3] as unknown[])[2] = [3032, 3111, 3085]
  const b = condenseModeBuild(
    gd,
    'aram',
    JINX,
    sources({ ugg: { patch: '16_24', data: uggFile(ugg) } })
  )
  // Une voix chacun : celles des premiers objets les plus joués (U.GG) l'emportent.
  assert.equal(b.boots?.id, 3111)
  assert.equal(b.boots?.agree, false)
  assert.ok(b.notes.some((n) => n[0].startsWith('Bottes')))
})

test('ARAM Mayhem : pas de runes, augments classés par rareté', () => {
  const b = condenseModeBuild(
    gd,
    'mayhem',
    JINX,
    sources({
      mayhem: {
        patch: '16_24',
        data: { rarities: { kPrismatic: [3, 999, 1, 2, 5, 4], kGold: [12, 11], kSilver: [21] } }
      },
      augments: AUGMENTS
    })
  )
  assert.equal(b.runes, null)
  assert.ok(b.spells)
  assert.deepEqual(
    b.augments?.map((g) => [g.rarity, g.list.map((a) => a.id)]),
    [
      ['kPrismatic', [3, 1, 2, 5]],
      ['kGold', [12, 11]],
      ['kSilver', [21]]
    ]
  )
  assert.ok(b.notes.some((n) => n[0].includes('augment')))
  assert.equal(modeRunePayload(b, 'Jinx'), null)
  assert.equal(
    augmentIcon('/lol-game-data/assets/A/One.png'),
    'https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/a/one.png'
  )
})

test('Arène : ni runes ni sorts, augments par résultats', () => {
  const d = uggJinx()
  d[9] = [
    [11, 60, 100],
    [12, 40, 100],
    [1, 8, 10],
    [21, 30, 60]
  ]
  const b = condenseModeBuild(gd, 'arena', JINX, {
    ugg: { patch: '16_24', data: uggFile(d) },
    opgg: null,
    mayhem: null,
    augments: AUGMENTS,
    errors: []
  })
  assert.equal(b.runes, null)
  assert.equal(b.spells, null)
  // Objets de la Faille et de l'Abîme absents de l'Arène : retirés.
  assert.equal(b.core.length, 0)
  assert.deepEqual(
    b.augments?.map((g) => [g.rarity, g.list.map((a) => a.id)]),
    [
      ['kGold', [11, 12]],
      ['kSilver', [21]]
    ]
  )
})

test('sources absentes ou en erreur : signalées', () => {
  const b = condenseModeBuild(gd, 'aram', JINX, {
    ugg: null,
    opgg: null,
    mayhem: null,
    augments: null,
    errors: ['OP.GG : HTTP 503']
  })
  assert.equal(b.sources.length, 0)
  assert.deepEqual(
    b.missing.map((m) => m[0]),
    [
      "OP.GG injoignable pour l'instant (HTTP 503).",
      'U.GG : pas encore de statistiques pour ce mode à ce patch.'
    ]
  )
  // Format inattendu : source ignorée sans erreur.
  const odd = condenseModeBuild(gd, 'aram', JINX, sources({ opgg: { text: 'nimporte quoi (' } }))
  assert.deepEqual(
    odd.sources.map((s) => s.name),
    ['U.GG']
  )
})

test('page de runes et set d’objets envoyés au client', () => {
  const b = condenseModeBuild(gd, 'aram', JINX, sources())
  const r = modeRunePayload(b, 'Jinx')!
  assert.equal(r.selectedPerkIds.length, 9)
  assert.equal(r.primaryStyleId, 8000)
  assert.equal(r.name, 'Jinx ARAM')
  const s = modeItemSet(b, 'Jinx')!
  assert.equal(s.map, 12)
  assert.equal(s.championId, JINX)
  assert.deepEqual(
    s.blocks.map((x) => x.items.map((i) => Number(i.id))),
    [[1038, 2003, 2003], [3032, 3085, 3031, 3006, 3036, 3072], [3094]]
  )
})

test('composants et bottes rarement achetées : hors du build', () => {
  // OP.GG seul : Larme de la déesse dans les premiers objets, bottes prises dans 5 % des parties.
  const op = opggJinx({ core: 'CoreItems([3070,3032,3085,3031],4000,2200)' }).replace(
    'CoreItems([3006],12000,6200)',
    'CoreItems([3006],1000,450)'
  )
  const b = condenseModeBuild(gd, 'aram', JINX, sources({ ugg: null, opgg: { text: op } }))
  assert.deepEqual(
    b.core.map((c) => c.id),
    [3032, 3085, 3031]
  )
  assert.equal(b.boots, null)
  // Sans bottes : un objet de plus ensuite.
  assert.deepEqual(
    b.later.map((l) => l.id),
    [3036, 3094, 3072]
  )
})

test('Kayn : un build par forme (U.GG), en plus du build commun', () => {
  // Rhaast : Estropieur, Sandales de Mercure, Lame du roi déchu ; Assassin : Salutations de Dominik,
  // Jambières du berzerker, Lame d'infini.
  const form = (core: number[], later: number[], games: number): unknown[] => {
    const d = uggJinx({ games })
    d[3] = [games / 4, games / 8, core]
    d[5] = [[[later[0], 50, 100]], [[later[1], 40, 80]], [], [], [], []]
    return d
  }
  const src = sources({
    forms: [
      { transform: 1, patch: '16_24', data: uggFile(form([6631, 3111, 3153], [3072, 3085], 2000)) },
      { transform: 2, patch: '16_24', data: uggFile(form([3036, 3006, 3031], [3094, 3032], 1500)) }
    ]
  })
  const b = condenseModeBuild(gd, 'aram', KAYN, src)
  assert.deepEqual(
    b.forms?.map((f) => f.key),
    ['slayer', 'assassin']
  )
  const [red, blue] = b.forms!.map((f) => f.build)
  assert.deepEqual(
    red.sources.map((s) => [s.name, s.games]),
    [['U.GG', 2000]]
  )
  assert.equal(red.boots?.id, 3111)
  assert.deepEqual(
    red.core.slice(0, 2).map((c) => c.id),
    [6631, 3153]
  )
  assert.equal(blue.boots?.id, 3006)
  assert.deepEqual(
    blue.core.slice(0, 2).map((c) => c.id),
    [3036, 3031]
  )
  assert.deepEqual(red.missing, [])
  // Le build commun reste celui des deux sites.
  assert.deepEqual(
    b.sources.map((s) => s.name),
    ['U.GG', 'OP.GG']
  )
  // Forme révélée par un objet propre à une forme.
  assert.equal(modeFormFromItems(gd, b.forms!, [3153]), 'slayer')
  assert.equal(modeFormFromItems(gd, b.forms!, [3036, 3031]), 'assassin')
  assert.equal(modeFormFromItems(gd, b.forms!, [2003]), null)
  assert.equal(modeFormFromItems(gd, b.forms!, [3153, 3036]), null)
  // Une seule forme lue : pas de builds par forme.
  const one = condenseModeBuild(gd, 'aram', KAYN, { ...src, forms: src.forms!.slice(0, 1) })
  assert.equal(one.forms, undefined)
  // Champion sans formes : les statistiques de forme sont ignorées.
  assert.equal(condenseModeBuild(gd, 'aram', JINX, src).forms, undefined)
})

test('objets réservés (casse de Data Dragon) et balises hors du build', () => {
  const op = opggJinx().replace(
    'CoreItems([1038,2003,2003],3000,1500)',
    'CoreItems([1038,2003,3330,3340],3000,1500)'
  )
  const b = condenseModeBuild(gd, 'aram', 9, sources({ ugg: null, opgg: { text: op } }))
  assert.deepEqual(b.start?.value, [1038, 2003])
})

test('Kayn, forme pas encore prise : 1er objet commun, les deux suites dans la boutique', () => {
  const form = (core: number[], later: number[]): unknown[] => {
    const d = uggJinx({ games: 2000 })
    d[3] = [500, 260, core]
    d[5] = [[[later[0], 50, 100]], [[later[1], 40, 80]], [], [], [], []]
    return d
  }
  // Rhaast : Estropieur d'abord ; Assassin : Salutations d'abord ; Flèches des Yun Tal (1er objet
  // du build commun) dans les deux.
  const src = sources({
    forms: [
      { transform: 1, patch: '16_24', data: uggFile(form([6631, 3111, 3153], [3032, 3085])) },
      { transform: 2, patch: '16_24', data: uggFile(form([3036, 3006, 3031], [3032, 3094])) }
    ]
  })
  const b = condenseModeBuild(gd, 'aram', KAYN, src)
  assert.equal(b.core[0].id, 3032)
  const first = commonFirstItem(b, b.forms!)
  assert.equal(first, 3032)
  const red = withCommonFirst(b.forms![0].build, first)
  assert.deepEqual(
    red.core.map((c) => c.id),
    [3032, 6631, 3153]
  )
  assert.ok(!red.later.some((l) => l.id === 3032))
  // Le même 1er objet pour les deux formes : commun d'office.
  assert.equal(commonFirstItem(b, [b.forms![0], b.forms![0]]), 6631)
  // Boutique : plan de la forme probable, puis la suite de chaque forme (sans le 1er objet commun).
  const set = modeItemSet(
    red,
    'Kayn',
    b.forms!.map((f) => ({ label: f.key, build: f.build })),
    first
  )!
  const blocks = Object.fromEntries(
    set.blocks.map((x) => [x.type, x.items.map((i) => Number(i.id))])
  )
  assert.deepEqual(blocks['Suite slayer'].slice(0, 3), [6631, 3153, 3111])
  assert.deepEqual(blocks['Suite assassin'].slice(0, 3), [3036, 3031, 3006])
  assert.ok(!blocks['Suite slayer'].includes(3032))
})
