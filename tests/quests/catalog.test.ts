import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PLAYLISTS, QUESTS, QUEST_BY_ID } from '../../src/renderer/src/quests/catalog'
import { METRICS, isIdMetric, type Metrics } from '../../src/renderer/src/quests/metrics'
import { check } from '../../src/renderer/src/quests/engine'
import { condText, objectiveLines } from '../../src/renderer/src/quests/text'
import { parseConds } from '../../src/renderer/src/quests/build'
import { setLang } from '../../src/shared/i18n'
import type { Quest } from '../../src/renderer/src/quests/types'
import { CHAMP_IDS, DATA } from './helpers'

// Catalogue : chaque quête doit être lisible, cohérente, réalisable et vérifiable.

const TAGS = new Set(['Tank', 'Fighter', 'Assassin', 'Mage', 'Marksman', 'Support'])
const ROLES = new Set(['top', 'jungle', 'mid', 'bot', 'support'])

test('identifiants uniques et playlists connues', () => {
  const ids = new Set<string>()
  for (const q of QUESTS) {
    assert.ok(!ids.has(q.id), `identifiant en double : ${q.id}`)
    ids.add(q.id)
    assert.ok(
      PLAYLISTS.some((p) => p.id === q.pl),
      `${q.id} : playlist inconnue ${q.pl}`
    )
  }
  for (const p of PLAYLISTS)
    assert.ok(
      QUESTS.some((q) => q.pl === p.id),
      `playlist vide : ${p.id}`
    )
})

test('beaucoup de quêtes, de toutes les difficultés et de toutes les durées', () => {
  assert.ok(QUESTS.length >= 300, `${QUESTS.length} quêtes seulement`)
  for (const tier of [1, 2, 3, 4, 5]) {
    const n = QUESTS.filter((q) => q.tier === tier).length
    assert.ok(n >= 10, `difficulté ${tier} : ${n} quêtes`)
  }
  const kinds = new Set(QUESTS.map((q) => q.scope.kind))
  for (const k of ['game', 'streak', 'day', 'sum', 'distinct', 'quests'])
    assert.ok(kinds.has(k as Quest['scope']['kind']), `portée absente : ${k}`)
  assert.ok(QUESTS.filter((q) => q.scope.kind === 'game' && q.scope.n === 1).length >= 200)
  assert.ok(QUESTS.filter((q) => q.scope.kind !== 'game' || q.scope.n > 1).length >= 40)
})

test('textes présents en français et en anglais', () => {
  for (const q of QUESTS) {
    for (const x of [...q.name, ...q.lore])
      assert.ok(x && x.trim().length > 1, `${q.id} : texte vide`)
    assert.ok(!/undefined|NaN/.test([...q.name, ...q.lore].join(' ')), `${q.id}`)
    if (q.title) assert.ok(q.title[0] && q.title[1], `${q.id} : titre incomplet`)
  }
  for (const p of PLAYLISTS) assert.ok(p.name[0] && p.name[1] && p.desc[0] && p.desc[1])
})

test('mesures existantes, opérateurs et seuils plausibles', () => {
  for (const q of QUESTS) {
    for (const [m, op, v] of q.conds) {
      const def = METRICS[m]
      assert.ok(def || /^it\d+$/.test(m), `${q.id} : mesure inconnue ${m}`)
      if (!def) continue
      if (isIdMetric(m)) {
        assert.ok(op === '=' || op === '!=', `${q.id} : ${m} est un identifiant`)
        continue
      }
      if (def.flag) {
        assert.ok(op === '=' && (v === 0 || v === 1), `${q.id} : ${m} est un indicateur (0 ou 1)`)
        continue
      }
      const min = def.min ?? 0
      assert.ok(v <= def.max, `${q.id} : ${m} ${op} ${v} dépasse le maximum plausible ${def.max}`)
      assert.ok(v >= min, `${q.id} : ${m} ${op} ${v} sous le minimum ${min}`)
      if (op === '>=') assert.ok(v > min, `${q.id} : ${m} >= ${v} toujours vrai`)
      if (op === '<=') assert.ok(v < def.max, `${q.id} : ${m} <= ${v} toujours vrai`)
    }
    if (q.scope.kind === 'sum')
      assert.ok(METRICS[q.scope.metric], `${q.id} : mesure ${q.scope.metric}`)
    assert.ok(q.scope.n >= 1, `${q.id} : cible ${q.scope.n}`)
  }
})

test('champions, classes et postes valides', () => {
  for (const q of QUESTS) {
    for (const c of [...(q.champs ?? []), ...(q.notChamps ?? [])])
      assert.ok(CHAMP_IDS.has(c), `${q.id} : champion inconnu ${c}`)
    for (const tag of q.tags ?? []) assert.ok(TAGS.has(tag), `${q.id} : classe inconnue ${tag}`)
    for (const r of q.roles ?? []) assert.ok(ROLES.has(r), `${q.id} : poste inconnu ${r}`)
    // Un champion imposé doit pouvoir remplir la classe imposée.
    if (q.champs && q.tags)
      assert.ok(
        q.champs.some((c) => DATA.champById(c)!.tags.some((t) => q.tags!.includes(t))),
        `${q.id}`
      )
  }
})

test('épopées : chapitres dans l’ordre, sans boucle, avec un titre à la fin', () => {
  for (const q of QUESTS.filter((x) => x.after)) {
    const pre = QUEST_BY_ID.get(q.after!)
    assert.ok(pre, `${q.id} : chapitre précédent inconnu ${q.after}`)
    assert.equal(pre!.pl, q.pl)
    const seen = new Set<string>()
    let cur: Quest | undefined = q
    while (cur?.after) {
      assert.ok(!seen.has(cur.id), `boucle dans l’épopée de ${q.id}`)
      seen.add(cur.id)
      cur = QUEST_BY_ID.get(cur.after)
    }
  }
  const ends = QUESTS.filter((q) => q.pl === 'epopee' && !QUESTS.some((x) => x.after === q.id))
  assert.ok(ends.length >= 8)
  for (const e of ends) assert.ok(e.title, `${e.id} : fin d’épopée sans titre`)
})

test('quêtes « playlist » : cible atteignable', () => {
  for (const q of QUESTS) {
    if (q.scope.kind !== 'quests') continue
    const pl = q.scope.pl
    const n = QUESTS.filter((x) => x.pl === pl).length
    assert.ok(q.scope.n <= n, `${q.id} : ${q.scope.n} quêtes demandées, ${n} disponibles`)
  }
})

/** Partie qui remplit juste les conditions. */
function witness(q: Quest): Metrics {
  const m: Metrics = {}
  for (const [k, op, v] of q.conds) m[k] = op === '!=' ? v + 1 : v
  return m
}

test('chaque quête est réalisable et chaque condition compte (témoins)', () => {
  for (const q of QUESTS) {
    const m = witness(q)
    assert.equal(check(q.conds, m), true, `${q.id} : conditions contradictoires`)
    q.conds.forEach(([k, op, v], i) => {
      if (op === '!=') return
      const def = METRICS[k]
      const step = def?.flag ? 1 : Math.max(0.01, Math.abs(v) * 0.01)
      const bad = { ...m }
      bad[k] = op === '>=' ? v - step : op === '<=' ? v + step : def?.flag ? 1 - v : v + 1
      assert.equal(
        check(q.conds, bad),
        false,
        `${q.id} : la condition ${i + 1} (${k} ${op} ${v}) ne compte pas`
      )
    })
  }
})

test('une partie moyenne ne réussit pas une quête difficile', () => {
  // Partie ordinaire (victoire) : chiffres habituels en Or à Émeraude.
  const avg: Metrics = {
    win: 1,
    dur: 30,
    k: 6,
    d: 5,
    a: 7,
    ka: 13,
    kda: 2.6,
    kp: 55,
    solo: 1,
    k10: 1,
    d10: 1,
    td3: 0,
    td15: 3,
    kLate: 1,
    multi: 2,
    x2: 1,
    x3: 0,
    x4: 0,
    x5: 0,
    spree: 3,
    fb: 0,
    life: 9,
    wd: 0,
    tdd: 0,
    ace: 0,
    kEJ: 1,
    kEB: 0,
    kRiv: 1,
    lanes: 1,
    onTop: 1,
    onJg: 1,
    onMid: 1,
    onBot: 1,
    onSup: 1,
    kRank: 4,
    teamK: 25,
    enemyK: 22,
    dmg: 20000,
    dmgP: 10000,
    dmgM: 9000,
    dmgT: 1500,
    share: 22,
    dmgRank: 4,
    taken: 25000,
    mitig: 20000,
    heal: 6000,
    cc: 20,
    ccT: 200,
    crit: 600,
    cs: 180,
    csm: 6,
    cs10: 55,
    cs15: 85,
    jcs: 120,
    ejcs: 5,
    csd10: 0,
    gd15: 0,
    gold: 11000,
    gpm: 370,
    goldRank: 5,
    spent: 10000,
    lvl: 15,
    deficit: 3000,
    lead: 3000,
    vis: 25,
    vism: 0.85,
    wards: 10,
    wk: 3,
    cw: 2,
    visRank: 4,
    drag: 1,
    elder: 0,
    baron: 0,
    herald: 0,
    grubs: 1,
    atak: 0,
    epic: 1,
    tDrag: 2,
    soul: 0,
    steal: 0,
    tow: 1,
    towTd: 3,
    tTow: 5,
    inhib: 0,
    towD: 3000,
    objD: 15000,
    boots: 1,
    leg: 3,
    tankIt: 1,
    apIt: 1,
    adIt: 1,
    fi: 13,
    flash: 1,
    ignite: 0,
    smite: 0,
    ghost: 0,
    tp: 0,
    exhaust: 0,
    ks: 8010,
    pAP: 150,
    pAD: 150,
    pAS: 1.2,
    pMS: 420,
    pHP: 2500,
    pArm: 120,
    pMR: 70,
    pCrit: 0,
    pRange: 400,
    pHaste: 30,
    pLeth: 10,
    pVamp: 0,
    pLS: 0,
    pMana: 1200,
    pGold: 1500,
    newc: 0,
    offRole: 0
  }
  for (const k of Object.keys(METRICS)) assert.ok(k in avg, `partie moyenne : ${k} manquant`)
  // Les quêtes dont la seule condition est de gagner tirent leur difficulté du champion, de la
  // classe ou du poste imposés (hors de ta zone) : elles en ont forcément un.
  const winOnly = (q: Quest): boolean => q.conds.every(([m]) => m === 'win')
  for (const q of QUESTS.filter((x) => x.tier >= 3 && winOnly(x)))
    assert.ok(
      q.roles || q.tags || q.champs || q.scope.kind !== 'game' || q.scope.n > 1,
      `${q.id} : trop facile`
    )
  const easy = QUESTS.filter(
    (q) =>
      q.tier >= 3 &&
      !winOnly(q) &&
      q.scope.kind === 'game' &&
      q.scope.n === 1 &&
      check(q.conds, avg)
  )
  assert.deepEqual(
    easy.map((q) => q.id),
    []
  )
})

test('objectifs écrits pour chaque quête, en français et en anglais', () => {
  for (const lang of ['fr', 'en'] as const) {
    setLang(lang)
    for (const q of QUESTS) {
      const lines = objectiveLines(q, DATA)
      assert.ok(lines.length > 0 || q.conds.length === 0, q.id)
      for (const l of lines) assert.ok(l && !/undefined|NaN|\[object/.test(l), `${q.id} : « ${l} »`)
    }
  }
  setLang('fr')
  assert.equal(condText(['k', '>=', 10]), 'Éliminations ≥ 10')
  assert.equal(condText(['win', '=', 1]), 'Victoire')
  assert.equal(condText(['flash', '=', 0]), 'Sans Saut éclair')
  assert.equal(condText(['dmgRank', '=', 1]), 'Rang aux dégâts dans la partie : premier')
  assert.equal(condText(['kp', '>=', 70]), 'Participation aux éliminations ≥ 70 %')
  setLang('en')
  assert.equal(condText(['kp', '>=', 70]), 'Kill participation ≥ 70%')
  setLang('fr')
})

test('lecture des conditions', () => {
  assert.deepEqual(parseConds('k>=10 d<=3 win'), [
    ['k', '>=', 10],
    ['d', '<=', 3],
    ['win', '=', 1]
  ])
  assert.deepEqual(parseConds('loss ks!=8010'), [
    ['win', '=', 0],
    ['ks', '!=', 8010]
  ])
  assert.deepEqual(parseConds(''), [])
  assert.throws(() => parseConds('k>>3'))
  assert.throws(() => parseConds('kills'))
})

test('défis signature : la plupart des champions, dont ceux que tu joues', () => {
  const sig = QUESTS.filter((q) => q.pl === 'signature')
  const covered = new Set(sig.flatMap((q) => q.champs ?? []))
  assert.ok(sig.length >= 150, `${sig.length} défis signature`)
  assert.ok(covered.size >= 140, `${covered.size} champions couverts`)
  for (const c of [
    'Mordekaiser',
    'Warwick',
    'Lillia',
    'Amumu',
    'Chogath',
    'Rammus',
    'Veigar',
    'Shyvana',
    'Teemo',
    'DrMundo',
    'Zyra',
    'Viego',
    'Morgana',
    'Sejuani',
    'Malphite',
    'Zaahen'
  ])
    assert.ok(covered.has(c), `pas de défi pour ${c}`)
})

test('quêtes maudites et secrètes bien marquées', () => {
  for (const q of QUESTS) {
    if (q.pl === 'maudit') assert.ok(q.cursed, `${q.id} : quête maudite non marquée`)
    if (q.pl === 'secret') assert.ok(q.secret, `${q.id} : quête secrète non marquée`)
  }
})
