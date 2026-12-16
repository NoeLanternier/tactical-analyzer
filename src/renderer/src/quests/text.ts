import { fmtNumber, tr } from '../../../shared/i18n'
import { roleLabel } from '../engine/role'
import { METRICS, isIdMetric, type QuestData } from './metrics'
import type { Cond, Quest, Scope, Txt } from './types'

// Quêtes — textes : objectifs écrits à partir des conditions (toujours exacts), portée, filtres.

export const t = (x: Txt): string => tr(x[0], x[1])

const CLASS: Record<string, Txt> = {
  Tank: ['tank', 'tank'],
  Fighter: ['combattant', 'fighter'],
  Assassin: ['assassin', 'assassin'],
  Mage: ['mage', 'mage'],
  Marksman: ['tireur', 'marksman'],
  Support: ['support', 'support']
}
export const className = (tag: string): string => (CLASS[tag] ? t(CLASS[tag]) : tag)

/** Valeur d'une mesure, avec son unité. */
export function fmtValue(metric: string, v: number): string {
  const def = METRICS[metric]
  const decimals = Number.isInteger(v) ? 0 : Math.abs(v) < 10 ? 1 : 0
  const n = fmtNumber(v, decimals)
  switch (def?.unit) {
    case 'min':
      return `${n} min`
    case 'pct':
      return tr(`${n} %`, `${n}%`)
    case 'sec':
      return `${n} s`
    default:
      return n
  }
}

const RUNES: Record<number, Txt> = {
  8005: ['Attaque soutenue', 'Press the Attack'],
  8008: ['Tempo mortel', 'Lethal Tempo'],
  8010: ['Conquérant', 'Conqueror'],
  8021: ['Jeu de jambes', 'Fleet Footwork'],
  8112: ['Électrocution', 'Electrocute'],
  8128: ['Moisson noire', 'Dark Harvest'],
  9923: ['Pluie de lames', 'Hail of Blades'],
  8214: ['Invocation d’Aery', 'Summon Aery'],
  8229: ['Comète arcanique', 'Arcane Comet'],
  8230: ['Rush phasique', 'Phase Rush'],
  8437: ['Poigne de l’immortel', 'Grasp of the Undying'],
  8439: ['Après-coup', 'Aftershock'],
  8465: ['Gardien', 'Guardian'],
  8351: ['Augment glacial', 'Glacial Augment'],
  8360: ['Grimoire déchaîné', 'Unsealed Spellbook'],
  8369: ['Premier coup', 'First Strike']
}

/** Texte d'une condition : « Éliminations ≥ 10 », « Victoire », « Sans Saut éclair ». */
export function condText([m, op, v]: Cond): string {
  const def = METRICS[m]
  if (!def) return `${m} ${op} ${v}`
  const label = t([def.fr, def.en])
  if (def.flag) {
    const yes = (op === '=' && v === 1) || (op === '!=' && v === 0) || (op === '>=' && v >= 1)
    return yes ? label : def.no ? t(def.no) : `${tr('Pas de', 'No')} ${label.toLowerCase()}`
  }
  if (isIdMetric(m)) {
    const name = RUNES[v] ? t(RUNES[v]) : `#${v}`
    return op === '=' ? `${label} : ${name}` : `${label} ≠ ${name}`
  }
  // Multikills : « un triplé » plutôt que « plus grand multikill ≥ 3 ».
  if (m === 'multi' && op === '>=' && v >= 2 && v <= 5) {
    const names: Txt[] = [
      ['Un doublé (ou mieux)', 'A double kill (or better)'],
      ['Un triplé (ou mieux)', 'A triple kill (or better)'],
      ['Un quadruplé (ou mieux)', 'A quadra kill (or better)'],
      ['Un pentakill', 'A pentakill']
    ]
    return t(names[v - 2])
  }
  const sym = op === '>=' ? '≥' : op === '<=' ? '≤' : op === '=' ? '=' : '≠'
  // Rangs : « 1er aux dégâts » plutôt que « rang = 1 ».
  if (/Rank$/.test(m) && op === '<=' && v > 1)
    return tr(
      `${label.replace(/ \(1 = .*\)$/, '')} : dans les ${v} premiers`,
      `${label.replace(/ \(1 = .*\)$/, '')}: top ${v}`
    )
  if (/Rank$/.test(m) && (op === '=' || op === '<=') && v === 1)
    return tr(
      `${label.replace(/ \(1 = .*\)$/, '')} : premier`,
      `${label.replace(/ \(1 = .*\)$/, '')}: first`
    )
  return `${label} ${sym} ${fmtValue(m, v)}`
}

/** Portée de la quête : « 3 parties », « 3 parties d'affilée », « au total »… */
export function scopeText(s: Scope): string | null {
  switch (s.kind) {
    case 'game':
      return s.n > 1 ? tr(`Dans ${s.n} parties`, `In ${s.n} games`) : null
    case 'streak':
      return tr(`${s.n} parties d’affilée`, `${s.n} games in a row`)
    case 'day':
      return tr(`${s.n} parties le même jour`, `${s.n} games on the same day`)
    case 'sum': {
      const def = METRICS[s.metric]
      return `${def ? t([def.fr, def.en]) : s.metric} : ${fmtValue(s.metric, s.n)} ${tr('au total', 'in total')}`
    }
    case 'distinct': {
      const what: Record<typeof s.of, Txt> = {
        champ: ['champions différents', 'different champions'],
        tag: ['classes différentes', 'different classes'],
        role: ['postes différents', 'different positions'],
        ks: ['clés de voûte différentes', 'different keystones']
      }
      return `${s.n} ${t(what[s.of])}`
    }
    case 'quests':
      return null
  }
}

/** Filtres de la quête : champion, classe, poste. */
export function filterText(q: Quest, data?: QuestData | null): string[] {
  const out: string[] = []
  if (q.champs?.length) {
    const names = q.champs.map((id) => data?.champById(id)?.name ?? id)
    out.push(
      `${tr('Avec', 'With')} ${names.length > 4 ? `${names.slice(0, 4).join(', ')}…` : names.join(tr(' ou ', ' or '))}`
    )
  }
  if (q.notChamps?.length)
    out.push(
      `${tr('Sauf', 'Except')} ${q.notChamps.map((id) => data?.champById(id)?.name ?? id).join(', ')}`
    )
  if (q.tags?.length)
    out.push(`${tr('Classe', 'Class')} : ${q.tags.map(className).join(tr(' ou ', ' or '))}`)
  if (q.roles?.length) out.push(`${tr('Poste', 'Position')} : ${q.roles.map(roleLabel).join(', ')}`)
  return out
}

/** Toutes les lignes d'objectif d'une quête. */
export function objectiveLines(q: Quest, data?: QuestData | null): string[] {
  const lines = [...filterText(q, data), ...q.conds.map(condText)]
  const scope = scopeText(q.scope)
  if (scope) lines.push(scope)
  return lines
}

// --- Journal : comment une réussite a été obtenue ------------------------------------------------

/** Nom d'une clé de voûte. */
export function runeName(id: number): string {
  return RUNES[id] ? t(RUNES[id]) : `#${id}`
}

const MULTI: Txt[] = [
  ['aucun', 'none'],
  ['simple', 'single'],
  ['doublé', 'double'],
  ['triplé', 'triple'],
  ['quadruplé', 'quadra'],
  ['pentakill', 'pentakill']
]

/** Valeur obtenue pour une condition : « Éliminations : 12 (≥ 10) », « Victoire ». */
export function checkText([m, op, v]: Cond, value: number | null): string {
  const def = METRICS[m]
  if (!def || value === null)
    return `${condText([m, op, v])} — ${tr('valeur inconnue', 'unknown value')}`
  if (def.flag) return condText([m, '=', value >= 1 ? 1 : 0])
  if (isIdMetric(m)) return `${t([def.fr, def.en])} : ${runeName(value)}`
  const label = t([def.fr, def.en]).replace(/ \(.*\)$/, '')
  const shown = Math.round(value * 10) / 10
  const got =
    m === 'multi' ? `${t(MULTI[Math.max(0, Math.min(5, Math.round(value)))])}` : fmtValue(m, shown)
  const sym = op === '>=' ? '≥' : op === '<=' ? '≤' : op === '=' ? '=' : '≠'
  const goal = m === 'multi' ? t(MULTI[Math.max(0, Math.min(5, v))]) : fmtValue(m, v)
  return `${label} : ${got} (${tr('objectif', 'goal')} ${sym} ${goal})`
}

/** Condition remplie par la valeur obtenue ? */
export function checkOk([, op, v]: Cond, value: number | null): boolean | null {
  if (value === null) return null
  return op === '>='
    ? value >= v - 1e-9
    : op === '<='
      ? value <= v + 1e-9
      : op === '='
        ? value === v
        : value !== v
}

/** Nom d'un élément différent (champion, classe, poste, clé de voûte). */
export function keyName(
  of: 'champ' | 'tag' | 'role' | 'ks',
  key: string,
  data?: QuestData | null
): string {
  switch (of) {
    case 'champ':
      return data?.champ(Number(key))?.name ?? `#${key}`
    case 'tag':
      return className(key)
    case 'role':
      return roleLabel(key as Parameters<typeof roleLabel>[0])
    case 'ks':
      return runeName(Number(key))
  }
}
