import type { FactPlayer, GameFacts } from '../engine/postgame'
import { zoneOf } from '../engine/zones'
import type { Role } from '../engine/role'

// Quêtes — mesures d'une partie.
//
// Chaque quête s'écrit comme une liste de conditions sur ces mesures (« k>=10 d<=3 »). Toutes les
// mesures viennent des données enregistrées après la partie (historique du client, chronologie et
// relevés de l'app pendant la partie) : rien n'est déclaré par le joueur, tout est vérifié.
// Une mesure absente (donnée inconnue pour cette partie) vaut undefined : la quête ne peut alors
// ni réussir ni échouer sur cette partie.

/** Données de jeu nécessaires aux quêtes (champions et objets), indépendantes de Data Dragon. */
export interface QuestData {
  champ(key: number): QuestChamp | undefined
  champById(id: string): QuestChamp | undefined
  item(id: number): QuestItem | undefined
}

export interface QuestChamp {
  key: number
  /** Identifiant Data Dragon (« MonkeyKing » pour Wukong). */
  id: string
  name: string
  tags: string[]
}

export interface QuestItem {
  /** Bottes (y compris les bottes de base). */
  boots: boolean
  legendary: boolean
  stats: Record<string, number>
}

export type Metrics = Partial<Record<string, number>>

export interface MetricDef {
  fr: string
  en: string
  /** Valeur maximale plausible dans une partie (contrôle des quêtes). */
  max: number
  min?: number
  /** Suivie en direct pendant la partie. */
  live?: boolean
  /** Valeur exprimée en minutes, pourcentage… (affichage). */
  unit?: 'min' | 'pct' | 'sec'
  /** Indicateur oui / non (0 ou 1). */
  flag?: boolean
  /** Libellé quand l'indicateur vaut 0 (« Sans Saut éclair »). */
  no?: [string, string]
  /** Identifiant (rune) : seulement « = » ou « != ». */
  id?: boolean
  /** Seuil seulement au-dessus duquel la mesure a du sens (pas « <= » sur une donnée absente). */
  extra?: boolean
}

/** Toutes les mesures, avec leur libellé et leur valeur maximale plausible. */
export const METRICS: Record<string, MetricDef> = {
  // Résultat
  win: { fr: 'Victoire', en: 'Win', max: 1, flag: true, no: ['Défaite', 'Loss'] },
  dur: { fr: 'Durée de la partie', en: 'Game length', max: 70, unit: 'min', live: true },
  // Combat
  k: { fr: 'Éliminations', en: 'Kills', max: 40, live: true },
  d: { fr: 'Morts', en: 'Deaths', max: 25, live: true },
  a: { fr: 'Assistances', en: 'Assists', max: 50, live: true },
  ka: { fr: 'Éliminations et assistances', en: 'Kills and assists', max: 80, live: true },
  kda: { fr: 'KDA', en: 'KDA', max: 60, live: true },
  kp: {
    fr: 'Participation aux éliminations',
    en: 'Kill participation',
    max: 100,
    unit: 'pct',
    live: true
  },
  solo: { fr: 'Éliminations en solo', en: 'Solo kills', max: 25, live: true },
  k10: { fr: 'Éliminations avant 10 min', en: 'Kills before 10 min', max: 12, live: true },
  d10: { fr: 'Morts avant 10 min', en: 'Deaths before 10 min', max: 10, live: true },
  td3: { fr: 'Participations avant 3 min', en: 'Takedowns before 3 min', max: 4, live: true },
  td15: { fr: 'Participations avant 15 min', en: 'Takedowns before 15 min', max: 30, live: true },
  kLate: { fr: 'Éliminations après 30 min', en: 'Kills after 30 min', max: 25, live: true },
  multi: {
    fr: 'Plus grand multikill (2 = double… 5 = penta)',
    en: 'Largest multikill (2 = double… 5 = penta)',
    max: 5,
    live: true
  },
  x2: { fr: 'Doublés', en: 'Double kills', max: 12, live: true },
  x3: { fr: 'Triplés', en: 'Triple kills', max: 6, live: true },
  x4: { fr: 'Quadruplés', en: 'Quadra kills', max: 3, live: true },
  x5: { fr: 'Pentakills', en: 'Pentakills', max: 2, live: true },
  spree: { fr: 'Plus longue série sans mourir', en: 'Largest killing spree', max: 30 },
  fb: {
    fr: 'Premier sang',
    en: 'First blood',
    max: 1,
    flag: true,
    live: true,
    no: ['Pas le premier sang', 'No first blood']
  },
  life: { fr: 'Plus longue vie', en: 'Longest time alive', max: 70, unit: 'min' },
  wd: { fr: 'Éliminations pendant que tu es mort', en: 'Kills while dead', max: 6, live: true },
  tdd: {
    fr: 'Participations pendant que tu es mort',
    en: 'Takedowns while dead',
    max: 10,
    live: true
  },
  ace: {
    fr: 'Aces de ton équipe auxquels tu participes',
    en: 'Team aces you took part in',
    max: 6
  },
  kEJ: { fr: 'Éliminations dans la jungle adverse', en: 'Kills in the enemy jungle', max: 20 },
  kEB: { fr: 'Éliminations dans la base adverse', en: 'Kills in the enemy base', max: 20 },
  kRiv: { fr: 'Éliminations dans la rivière', en: 'Kills in the river', max: 20 },
  lanes: {
    fr: 'Voies où tu participes à une élimination avant 14 min',
    en: 'Lanes where you get a takedown before 14 min',
    max: 3
  },
  onTop: { fr: 'Éliminations sur le top adverse', en: 'Kills on the enemy top laner', max: 15 },
  onJg: { fr: 'Éliminations sur le jungler adverse', en: 'Kills on the enemy jungler', max: 15 },
  onMid: { fr: 'Éliminations sur le mid adverse', en: 'Kills on the enemy mid laner', max: 15 },
  onBot: { fr: 'Éliminations sur le tireur adverse', en: 'Kills on the enemy ADC', max: 15 },
  onSup: { fr: 'Éliminations sur le support adverse', en: 'Kills on the enemy support', max: 15 },
  kRank: {
    fr: 'Rang aux éliminations dans la partie (1 = le plus)',
    en: 'Kills rank in the game (1 = most)',
    max: 10,
    min: 1
  },
  teamK: { fr: 'Éliminations de ton équipe', en: 'Team kills', max: 80, live: true },
  enemyK: { fr: 'Éliminations de l’équipe adverse', en: 'Enemy team kills', max: 80, live: true },
  // Dégâts et résistance
  dmg: { fr: 'Dégâts aux champions', en: 'Damage to champions', max: 130000 },
  dmgP: { fr: 'Dégâts physiques aux champions', en: 'Physical damage to champions', max: 110000 },
  dmgM: { fr: 'Dégâts magiques aux champions', en: 'Magic damage to champions', max: 110000 },
  dmgT: { fr: 'Dégâts bruts aux champions', en: 'True damage to champions', max: 50000 },
  share: {
    fr: 'Part des dégâts de ton équipe',
    en: 'Share of your team’s damage',
    max: 70,
    unit: 'pct'
  },
  dmgRank: {
    fr: 'Rang aux dégâts dans la partie (1 = le plus)',
    en: 'Damage rank in the game (1 = most)',
    max: 10,
    min: 1
  },
  taken: { fr: 'Dégâts subis', en: 'Damage taken', max: 160000 },
  mitig: { fr: 'Dégâts atténués', en: 'Damage mitigated', max: 200000 },
  heal: { fr: 'Soins', en: 'Healing', max: 90000 },
  cc: {
    fr: 'Temps de contrôle infligé',
    en: 'Time spent crowd-controlling',
    max: 250,
    unit: 'sec'
  },
  ccT: {
    fr: 'Durée totale des contrôles infligés',
    en: 'Total crowd control dealt',
    max: 4000,
    unit: 'sec'
  },
  crit: { fr: 'Plus gros coup critique', en: 'Largest critical strike', max: 5000 },
  // Farm et or
  cs: { fr: 'Sbires et monstres', en: 'Minions and monsters', max: 650, live: true },
  csm: { fr: 'Sbires et monstres par minute', en: 'CS per minute', max: 13, live: true },
  cs10: { fr: 'Sbires et monstres à 10 min', en: 'CS at 10 min', max: 120, live: true },
  cs15: { fr: 'Sbires et monstres à 15 min', en: 'CS at 15 min', max: 170, live: true },
  jcs: { fr: 'Monstres de la jungle', en: 'Jungle monsters', max: 350 },
  ejcs: { fr: 'Monstres de la jungle adverse', en: 'Enemy jungle monsters', max: 120 },
  csd10: {
    fr: 'Écart de sbires avec ton vis-à-vis à 10 min',
    en: 'CS lead over your opponent at 10 min',
    max: 80,
    min: -80
  },
  gd15: {
    fr: 'Écart d’or avec ton vis-à-vis à 15 min',
    en: 'Gold lead over your opponent at 15 min',
    max: 8000,
    min: -8000
  },
  gold: { fr: 'Or gagné', en: 'Gold earned', max: 32000 },
  gpm: { fr: 'Or par minute', en: 'Gold per minute', max: 1000 },
  goldRank: {
    fr: 'Rang à l’or dans la partie (1 = le plus)',
    en: 'Gold rank in the game (1 = most)',
    max: 10,
    min: 1
  },
  spent: { fr: 'Or dépensé', en: 'Gold spent', max: 32000 },
  lvl: { fr: 'Niveau final', en: 'Final level', max: 18, min: 1, live: true },
  deficit: {
    fr: 'Plus grand retard d’or de ton équipe',
    en: 'Largest team gold deficit',
    max: 25000
  },
  lead: { fr: 'Plus grande avance d’or de ton équipe', en: 'Largest team gold lead', max: 25000 },
  // Vision
  vis: { fr: 'Score de vision', en: 'Vision score', max: 220, live: true },
  vism: { fr: 'Score de vision par minute', en: 'Vision score per minute', max: 6, live: true },
  wards: { fr: 'Balises posées', en: 'Wards placed', max: 90 },
  wk: { fr: 'Balises détruites', en: 'Wards destroyed', max: 60 },
  cw: { fr: 'Balises de contrôle achetées', en: 'Control wards bought', max: 30 },
  visRank: {
    fr: 'Rang à la vision dans la partie (1 = le plus)',
    en: 'Vision rank in the game (1 = most)',
    max: 10,
    min: 1
  },
  // Objectifs
  drag: { fr: 'Dragons achevés par toi', en: 'Dragons you secured', max: 7, live: true },
  elder: {
    fr: 'Dragons ancestraux achevés par toi',
    en: 'Elder dragons you secured',
    max: 3,
    live: true
  },
  baron: { fr: 'Barons achevés par toi', en: 'Barons you secured', max: 4, live: true },
  herald: { fr: 'Hérauts achevés par toi', en: 'Heralds you secured', max: 2, live: true },
  grubs: {
    fr: 'Larves du Néant achevées par toi',
    en: 'Void grubs you secured',
    max: 6,
    live: true
  },
  atak: { fr: 'Atakhan achevé par toi', en: 'Atakhan secured by you', max: 1, live: true },
  epic: {
    fr: 'Monstres épiques achevés par toi (dragons, Baron, Héraut, Atakhan)',
    en: 'Epic monsters you secured (dragons, Baron, Herald, Atakhan)',
    max: 10,
    live: true
  },
  tDrag: { fr: 'Dragons de ton équipe', en: 'Your team’s dragons', max: 7, live: true },
  soul: {
    fr: 'Âme du dragon pour ton équipe',
    en: 'Dragon soul for your team',
    max: 1,
    flag: true,
    no: ['Pas d’âme du dragon', 'No dragon soul']
  },
  steal: { fr: 'Objectifs volés', en: 'Objectives stolen', max: 4, live: true },
  tow: {
    fr: 'Tours détruites (dernier coup)',
    en: 'Towers destroyed (last hit)',
    max: 11,
    live: true
  },
  towTd: { fr: 'Participations à la destruction de tours', en: 'Tower takedowns', max: 11 },
  tTow: { fr: 'Tours détruites par ton équipe', en: 'Towers destroyed by your team', max: 11 },
  inhib: { fr: 'Inhibiteurs détruits', en: 'Inhibitors destroyed', max: 6, live: true },
  towD: { fr: 'Dégâts aux tours', en: 'Damage to towers', max: 45000 },
  objD: { fr: 'Dégâts aux objectifs', en: 'Damage to objectives', max: 140000 },
  // Objets, runes et sorts
  boots: {
    fr: 'Bottes en fin de partie',
    en: 'Boots at the end of the game',
    max: 1,
    flag: true,
    live: true,
    no: ['Aucune paire de bottes', 'No boots']
  },
  leg: {
    fr: 'Objets légendaires en fin de partie',
    en: 'Legendary items at the end',
    max: 6,
    live: true
  },
  tankIt: {
    fr: 'Objets légendaires de tank (PV, armure, RM, sans dégâts)',
    en: 'Tank legendaries (HP, armor, MR, no damage)',
    max: 6,
    live: true
  },
  apIt: {
    fr: 'Objets légendaires de puissance',
    en: 'Ability power legendaries',
    max: 6,
    live: true
  },
  adIt: {
    fr: 'Objets légendaires de dégâts d’attaque',
    en: 'Attack damage legendaries',
    max: 6,
    live: true
  },
  fi: {
    fr: 'Premier objet légendaire acheté avant',
    en: 'First legendary bought before',
    max: 40,
    unit: 'min'
  },
  flash: {
    fr: 'Avec Saut éclair',
    en: 'With Flash',
    max: 1,
    flag: true,
    no: ['Sans Saut éclair', 'Without Flash']
  },
  ignite: {
    fr: 'Avec Embrasement',
    en: 'With Ignite',
    max: 1,
    flag: true,
    no: ['Sans Embrasement', 'Without Ignite']
  },
  smite: {
    fr: 'Avec Châtiment',
    en: 'With Smite',
    max: 1,
    flag: true,
    no: ['Sans Châtiment', 'Without Smite']
  },
  ghost: {
    fr: 'Avec Fantôme',
    en: 'With Ghost',
    max: 1,
    flag: true,
    no: ['Sans Fantôme', 'Without Ghost']
  },
  tp: {
    fr: 'Avec Téléportation',
    en: 'With Teleport',
    max: 1,
    flag: true,
    no: ['Sans Téléportation', 'Without Teleport']
  },
  exhaust: {
    fr: 'Avec Fatigue',
    en: 'With Exhaust',
    max: 1,
    flag: true,
    no: ['Sans Fatigue', 'Without Exhaust']
  },
  ks: { fr: 'Clé de voûte', en: 'Keystone', max: 99999, id: true },
  // Statistiques maximales du champion pendant la partie (relevées par l'app)
  pAP: { fr: 'Puissance maximale', en: 'Peak ability power', max: 2500, live: true },
  pAD: { fr: 'Dégâts d’attaque maximaux', en: 'Peak attack damage', max: 1200, live: true },
  pAS: { fr: 'Vitesse d’attaque maximale', en: 'Peak attack speed', max: 3.5, live: true },
  pMS: { fr: 'Vitesse de déplacement maximale', en: 'Peak move speed', max: 1500, live: true },
  pHP: { fr: 'PV maximaux', en: 'Peak max health', max: 9000, live: true },
  pArm: { fr: 'Armure maximale', en: 'Peak armor', max: 900, live: true },
  pMR: { fr: 'Résistance magique maximale', en: 'Peak magic resist', max: 600, live: true },
  pCrit: {
    fr: 'Chances de coup critique maximales',
    en: 'Peak crit chance',
    max: 100,
    unit: 'pct',
    live: true
  },
  pRange: { fr: 'Portée d’attaque maximale', en: 'Peak attack range', max: 1300, live: true },
  pHaste: {
    fr: 'Accélération de compétence maximale',
    en: 'Peak ability haste',
    max: 250,
    live: true
  },
  pLeth: { fr: 'Létalité maximale', en: 'Peak lethality', max: 120, live: true },
  pVamp: { fr: 'Omnivampirisme maximal', en: 'Peak omnivamp', max: 60, unit: 'pct', live: true },
  pLS: { fr: 'Vol de vie maximal', en: 'Peak life steal', max: 80, unit: 'pct', live: true },
  pMana: { fr: 'Mana maximal', en: 'Peak max mana', max: 6000, live: true },
  pGold: { fr: 'Or en poche (maximum)', en: 'Peak unspent gold', max: 20000, live: true },
  // Contexte (calculé avec l'historique)
  newc: {
    fr: 'Champion jamais joué avant',
    en: 'Champion never played before',
    max: 1,
    flag: true,
    no: ['Champion déjà joué', 'Champion played before']
  },
  offRole: {
    fr: 'Hors de ton poste habituel',
    en: 'Off your usual position',
    max: 1,
    flag: true,
    no: ['À ton poste habituel', 'In your usual position']
  }
}

/** Mesures dont la valeur est un identifiant (clé de voûte). */
export const isIdMetric = (m: string): boolean => METRICS[m]?.id === true || /^it\d+$/.test(m)

const SPELL = { flash: 4, ignite: 14, smite: 11, ghost: 6, tp: 12, exhaust: 3 } as const

/** Temps de réapparition (s) d'un champion de ce niveau mort à t secondes (règles actuelles). */
export function respawnTime(level: number, t: number): number {
  const base = [10, 10, 12, 12, 14, 16, 20, 25, 28, 32.5, 35, 37.5, 40, 42.5, 45, 47.5, 50, 52.5]
  const brw = base[Math.max(0, Math.min(17, Math.round(level) - 1))]
  const min = t / 60
  let tif = 0
  if (min > 15) tif += Math.ceil(2 * (Math.min(min, 30) - 15)) * 0.00425
  if (min > 30) tif += Math.ceil(2 * (Math.min(min, 45) - 30)) * 0.003
  if (min > 45) tif += Math.ceil(2 * (Math.min(min, 55) - 45)) * 0.0145
  return brw * (1 + Math.min(0.5, tif))
}

type Side = 'blue' | 'red'
const sideOf = (team: number): Side => (team === 200 ? 'red' : 'blue')
const MAP = 14870

/** Base adverse : la victime est dans la base de l'autre équipe. */
function inBaseOf(x: number, y: number, side: Side): boolean {
  return side === 'blue' ? x + y < 5200 : x + y > 24400
}

function inRiver(x: number, y: number): boolean {
  const z = zoneOf(x, y)
  return Math.abs(x + y - MAP) < 1300 && (z === 'jungle' || z === 'mid')
}

/** Jungle d'un côté de la carte (hors rivière). */
function inJungleOf(x: number, y: number, side: Side): boolean {
  if (zoneOf(x, y) !== 'jungle' || inRiver(x, y)) return false
  return side === 'blue' ? x + y < MAP : x + y > MAP
}

function rankOf(values: number[], mine: number): number {
  return 1 + values.filter((v) => v > mine).length
}

/** Dégâts aux champions d'un joueur (avec les dégâts bruts s'ils sont connus). */
function damageOf(p: FactPlayer): number {
  if (p.x?.dmg !== undefined) return p.x.dmg
  return p.phys + p.magic + (p.x?.dmgT ?? 0)
}

const ROLE_METRIC: Record<Role, string> = {
  top: 'onTop',
  jungle: 'onJg',
  mid: 'onMid',
  bot: 'onBot',
  support: 'onSup'
}

/** Mesures d'une partie (joueur local). */
export function gameMetrics(f: GameFacts, data: QuestData): Metrics {
  const me = f.players.find((p) => p.pid === f.me)
  if (!me) return {}
  const m: Metrics = {}
  const dur = Math.max(1, f.duration / 60)
  const allies = f.players.filter((p) => p.team === me.team)
  const foes = f.players.filter((p) => p.team !== me.team)
  const side = sideOf(me.team)
  const foeSide: Side = side === 'blue' ? 'red' : 'blue'
  const x = me.x ?? {}

  m.win = me.win ? 1 : 0
  m.dur = dur
  m.k = me.k
  m.d = me.d
  m.a = me.a
  m.ka = me.k + me.a
  m.kda = (me.k + me.a) / Math.max(1, me.d)
  const teamK = allies.reduce((s, p) => s + p.k, 0)
  m.teamK = teamK
  m.enemyK = foes.reduce((s, p) => s + p.k, 0)
  m.kp = teamK > 0 ? Math.min(100, (100 * (me.k + me.a)) / teamK) : 0
  m.kRank = rankOf(
    f.players.map((p) => p.k),
    me.k
  )

  // Dégâts
  const dmg = damageOf(me)
  m.dmg = dmg
  m.dmgP = me.phys
  m.dmgM = me.magic
  if (x.dmgT !== undefined) m.dmgT = x.dmgT
  const teamDmg = allies.reduce((s, p) => s + damageOf(p), 0)
  m.share = teamDmg > 0 ? (100 * dmg) / teamDmg : 0
  m.dmgRank = rankOf(f.players.map(damageOf), dmg)
  if (x.taken !== undefined) m.taken = x.taken
  if (x.mitig !== undefined) m.mitig = x.mitig
  m.heal = me.heal
  m.cc = me.cc
  if (x.ccT !== undefined) m.ccT = x.ccT
  if (x.crit !== undefined) m.crit = x.crit

  // Farm, or
  m.cs = me.cs + me.jcs
  m.csm = (me.cs + me.jcs) / dur
  m.jcs = me.jcs
  if (x.ejcs !== undefined) m.ejcs = x.ejcs
  const meIdx = f.players.indexOf(me)
  const at = (min: number, idx: number, k: number): number | undefined =>
    f.frames[min] ? f.frames[min][idx]?.[k] : undefined
  const cs10 = at(10, meIdx, 2)
  const cs15 = at(15, meIdx, 2)
  if (cs10 !== undefined && f.duration >= 600) m.cs10 = cs10
  if (cs15 !== undefined && f.duration >= 900) m.cs15 = cs15
  m.gold = me.gold
  m.gpm = me.gold / dur
  m.goldRank = rankOf(
    f.players.map((p) => p.gold),
    me.gold
  )
  if (x.spent !== undefined) m.spent = x.spent
  m.lvl = me.level

  // Vis-à-vis (même poste dans l'autre équipe)
  const opp = me.role ? foes.find((p) => p.role === me.role) : undefined
  if (opp) {
    const oIdx = f.players.indexOf(opp)
    const a = at(10, meIdx, 2)
    const b = at(10, oIdx, 2)
    if (a !== undefined && b !== undefined && f.duration >= 600) m.csd10 = a - b
    const g1 = at(15, meIdx, 0)
    const g2 = at(15, oIdx, 0)
    if (g1 !== undefined && g2 !== undefined && f.duration >= 900) m.gd15 = g1 - g2
  }

  // Avance et retard d'or de l'équipe
  if (f.frames.length > 1) {
    let deficit = 0
    let lead = 0
    for (const row of f.frames) {
      let mine = 0
      let theirs = 0
      f.players.forEach((p, i) => {
        if (p.team === me.team) mine += row[i]?.[0] ?? 0
        else theirs += row[i]?.[0] ?? 0
      })
      deficit = Math.max(deficit, theirs - mine)
      lead = Math.max(lead, mine - theirs)
    }
    m.deficit = deficit
    m.lead = lead
  }

  // Vision
  m.vis = me.vision
  m.vism = me.vision / dur
  m.wards = me.wards
  if (x.wk !== undefined) m.wk = x.wk
  m.cw = me.controlWards
  m.visRank = rankOf(
    f.players.map((p) => p.vision),
    me.vision
  )

  // Éliminations (chronologie)
  const mine = (killer: number, assists: number[]): boolean =>
    killer === f.me || assists.includes(f.me)
  const myKills = f.kills.filter(([, killer]) => killer === f.me)
  m.solo = myKills.filter(([, , , as]) => as.length === 0).length
  m.k10 = myKills.filter(([t]) => t < 600).length
  m.kLate = myKills.filter(([t]) => t >= 1800).length
  m.d10 = f.kills.filter(([t, , victim]) => victim === f.me && t < 600).length
  m.td3 = f.kills.filter(([t, k, , as]) => t < 180 && mine(k, as)).length
  m.td15 = f.kills.filter(([t, k, , as]) => t < 900 && mine(k, as)).length
  if (x.fb !== undefined) m.fb = x.fb
  else if (f.kills.length) m.fb = f.kills[0][1] === f.me ? 1 : 0
  for (const r of Object.values(ROLE_METRIC)) m[r] = 0
  for (const [, killer, victim] of f.kills) {
    if (killer !== f.me) continue
    const v = f.players.find((p) => p.pid === victim)
    if (v?.role) m[ROLE_METRIC[v.role]] = (m[ROLE_METRIC[v.role]] ?? 0) + 1
  }

  // Multikills
  if (x.multi !== undefined) {
    m.multi = x.multi
    m.x2 = x.x2 ?? 0
    m.x3 = x.x3 ?? 0
    m.x4 = x.x4 ?? 0
    m.x5 = x.x5 ?? 0
  } else {
    const counts = multikillsOf(myKills.map(([t]) => t))
    m.multi = counts.largest
    m.x2 = counts.n[2]
    m.x3 = counts.n[3]
    m.x4 = counts.n[4]
    m.x5 = counts.n[5]
  }
  if (x.spree !== undefined) m.spree = x.spree
  if (x.life !== undefined) m.life = x.life / 60

  // Positions des éliminations
  if (f.killPos && f.killPos.length === f.kills.length) {
    let ej = 0
    let eb = 0
    let riv = 0
    const lanes = new Set<string>()
    f.kills.forEach(([t, killer, , as], i) => {
      const [px, py] = f.killPos![i]
      if (px < 0) return
      if (killer === f.me) {
        if (inJungleOf(px, py, foeSide)) ej++
        if (inBaseOf(px, py, foeSide)) eb++
        if (inRiver(px, py)) riv++
      }
      if (t < 840 && mine(killer, as)) {
        const z = zoneOf(px, py)
        if (z === 'top' || z === 'mid' || z === 'bot') lanes.add(z)
      }
    })
    m.kEJ = ej
    m.kEB = eb
    m.kRiv = riv
    m.lanes = lanes.size
  }

  // Aces : les 5 adversaires éliminés en moins de 30 secondes, avec ta participation.
  m.ace = acesOf(f, me.team)

  // Éliminations pendant que tu es mort
  const dead = deadIntervals(f, meIdx)
  const isDead = (t: number): boolean => dead.some(([a, b]) => t >= a && t <= b)
  m.wd = myKills.filter(([t]) => isDead(t)).length
  m.tdd = f.kills.filter(([t, k, , as]) => mine(k, as) && isDead(t)).length

  // Objectifs
  const mons = f.monsters.filter(([, killer]) => killer === f.me)
  const count = (kind: string): number => mons.filter(([, , , k]) => k === kind).length
  m.drag = count('dragon') + count('elder')
  m.elder = count('elder')
  m.baron = count('baron')
  m.herald = count('herald')
  m.grubs = count('grubs')
  m.atak = count('atakhan')
  m.epic = m.drag + m.baron + m.herald + m.atak
  const teamDrag = f.monsters.filter(([, , team, k]) => team === me.team && k === 'dragon').length
  m.tDrag =
    teamDrag + f.monsters.filter(([, , team, k]) => team === me.team && k === 'elder').length
  m.soul = teamDrag >= 4 ? 1 : 0
  if (x.tow !== undefined) m.tow = x.tow
  if (x.inhib !== undefined) m.inhib = x.inhib
  if (x.towD !== undefined) m.towD = x.towD
  if (x.objD !== undefined) m.objD = x.objD
  if (f.buildings) {
    const towers = f.buildings.filter(([, , team, kind]) => kind === 'tower' && team !== me.team)
    m.tTow = towers.length
    m.towTd = towers.filter(([, k, , , as]) => mine(k, as)).length
    if (m.tow === undefined) m.tow = towers.filter(([, k]) => k === f.me).length
    if (m.inhib === undefined)
      m.inhib = f.buildings.filter(
        ([, k, team, kind]) => kind === 'inhib' && team !== me.team && k === f.me
      ).length
  }

  // Objets, sorts, runes
  Object.assign(m, itemMetrics(me.items, data))
  const firstLeg = f.itemSource
    ? f.items.find(([, pid, id, op]) => pid === f.me && op === 1 && data.item(id)?.legendary)
    : undefined
  if (f.itemSource) m.fi = firstLeg ? firstLeg[0] / 60 : 99
  const spells = me.spells ?? []
  if (spells.length) for (const [k, id] of Object.entries(SPELL)) m[k] = spells.includes(id) ? 1 : 0
  if (me.keystone) m.ks = me.keystone

  // Relevés de l'app pendant la partie
  const live = f.live
  if (live) {
    Object.assign(m, peakMetrics(live.peak))
    const ev = live.ev
    const objKinds = ['DragonKill', 'BaronKill', 'HeraldKill', 'HordeKill', 'AtakhanKill']
    m.steal = ev.filter(
      ([, name, who, stolen]) => objKinds.includes(name) && who === 1 && stolen
    ).length
  }
  return m
}

/** Mesures tirées des objets de l'inventaire. */
export function itemMetrics(items: number[], data: QuestData): Metrics {
  const m: Metrics = {}
  let boots = 0
  let leg = 0
  let tank = 0
  let ap = 0
  let ad = 0
  for (const id of items) {
    const it = data.item(id)
    if (!it) continue
    m[`it${id}`] = (m[`it${id}`] ?? 0) + 1
    if (it.boots) boots = 1
    if (!it.legendary) continue
    leg++
    const s = it.stats
    const hasAP = (s.FlatMagicDamageMod ?? 0) > 0
    const hasAD = (s.FlatPhysicalDamageMod ?? 0) > 0
    const offensive =
      hasAP || hasAD || (s.PercentAttackSpeedMod ?? 0) > 0 || (s.FlatCritChanceMod ?? 0) > 0
    if (hasAP) ap++
    if (hasAD) ad++
    if (
      !offensive &&
      ((s.FlatHPPoolMod ?? 0) > 0 || (s.FlatArmorMod ?? 0) > 0 || (s.FlatSpellBlockMod ?? 0) > 0)
    )
      tank++
  }
  m.boots = boots
  m.leg = leg
  m.tankIt = tank
  m.apIt = ap
  m.adIt = ad
  return m
}

const pct = (v: number | undefined): number | undefined =>
  v === undefined ? undefined : v <= 1.5 ? v * 100 : v

/** Statistiques maximales relevées par l'API en jeu. */
export function peakMetrics(peak: Record<string, number>): Metrics {
  const m: Metrics = {}
  const set = (k: string, v: number | undefined): void => {
    if (v !== undefined && Number.isFinite(v)) m[k] = v
  }
  set('pAP', peak.abilityPower)
  set('pAD', peak.attackDamage)
  set('pAS', peak.attackSpeed)
  set('pMS', peak.moveSpeed)
  set('pHP', peak.maxHealth)
  set('pArm', peak.armor)
  set('pMR', peak.magicResist)
  set('pCrit', pct(peak.critChance))
  set('pRange', peak.attackRange)
  set('pHaste', peak.abilityHaste)
  set('pLeth', peak.physicalLethality)
  set('pVamp', pct(peak.omnivamp))
  set('pLS', pct(peak.lifeSteal))
  set('pMana', peak.resourceMax)
  set('pGold', peak.currentGold)
  return m
}

/** Multikills d'une liste d'heures d'élimination (10 s entre deux éliminations au plus). */
export function multikillsOf(times: number[]): { largest: number; n: Record<number, number> } {
  const n: Record<number, number> = { 2: 0, 3: 0, 4: 0, 5: 0 }
  let largest = times.length ? 1 : 0
  let run = 0
  let last = -Infinity
  for (const t of [...times].sort((a, b) => a - b)) {
    run = t - last <= (run >= 4 ? 30 : 10) ? run + 1 : 1
    last = t
    if (run >= 2) {
      const c = Math.min(5, run)
      n[c]++
      largest = Math.max(largest, c)
    }
  }
  return { largest, n }
}

/** Périodes où le joueur local était mort : relevées en partie, sinon estimées. */
export function deadIntervals(f: GameFacts, meIdx: number): [number, number][] {
  const live = f.live
  const deaths = f.kills.filter(([, , victim]) => victim === f.me).map(([t]) => t)
  if (live && live.from <= 90 && live.to >= f.duration - 120 && live.dead.length >= deaths.length)
    return live.dead
  return deaths.map((t) => {
    const lvl = f.frames[Math.floor(t / 60)]?.[meIdx]?.[3] || 1
    // Marge de 3 s : la mort et la réapparition ne sont pas connues à la seconde près.
    return [t + 3, t + respawnTime(lvl, t) - 3] as [number, number]
  })
}

/** Aces de l'équipe (5 adversaires éliminés en 30 s) auxquels le joueur local a participé. */
export function acesOf(f: GameFacts, team: number): number {
  const foes = new Set(f.players.filter((p) => p.team !== team).map((p) => p.pid))
  const kills = f.kills.filter(([, , victim]) => foes.has(victim))
  let aces = 0
  let i = 0
  while (i < kills.length) {
    const start = kills[i][0]
    const window = kills.filter(([t]) => t >= start && t <= start + 30)
    const victims = new Set(window.map(([, , v]) => v))
    if (victims.size >= Math.min(5, foes.size)) {
      if (window.some(([, k, , as]) => k === f.me || as.includes(f.me))) aces++
      i = kills.findIndex(([t]) => t > start + 30)
      if (i < 0) break
    } else i++
  }
  return aces
}
