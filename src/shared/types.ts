// Types partagés entre le processus main, le preload et l'interface.
// Aucun code exécutable ici : uniquement des types.
import type { Lang, LanguageSetting } from './i18n'

export type LcuStatus = 'disconnected' | 'connecting' | 'connected'

export type GamePhase =
  | 'None'
  | 'Lobby'
  | 'Matchmaking'
  | 'ReadyCheck'
  | 'ChampSelect'
  | 'GameStart'
  | 'InProgress'
  | 'WaitingForStats'
  | 'PreEndOfGame'
  | 'EndOfGame'
  | 'Reconnect'
  | 'TerminatedInError'
  | string

export interface DraftPlayer {
  cellId: number
  championId: number
  /** Position assignée par le client ("jungle", "top"...), vide en partie normale/blind. */
  position: string
  spell1Id: number
  spell2Id: number
}

export interface DraftState {
  /** Champion survolé ou verrouillé par le joueur local (0 = aucun). */
  localChampId: number
  isLocked: boolean
  /** Position du joueur local ("jungle", "top", "", ...). */
  position: string
  /** Le joueur local a Châtiment (11) dans ses sorts. */
  hasSmite: boolean
  allyIds: number[]
  enemyIds: number[]
  /** Champions bannis (des deux équipes). */
  bannedIds: number[]
  /**
   * Équipe alliée, joueur local compris, dans l'ordre du client : champion (0 tant qu'il n'est pas
   * choisi), poste attribué (vide hors classée et sélection à postes), Châtiment (null : sorts
   * inconnus).
   */
  team?: { champ: number; position: string; smite: boolean | null; local: boolean }[]
  /** Équipe adverse : champion confirmé et poste quand le client le donne (rarement). */
  foes?: { champ: number; position: string }[]
  /** C'est au joueur local de bannir / de choisir maintenant. */
  banTurn: boolean
  pickTurn: boolean
  /** Phase du minuteur de sélection : PLANNING, BAN_PICK, FINALIZATION... */
  timerPhase: string
}

/**
 * Conseil affiché par l'app, enregistré quand il change (journal-conseils.jsonl) : draft, runes
 * envoyées, build retenu, plan d'objets, postes des deux équipes. Identifiants seulement
 * (champions, objets, runes).
 */
export interface AdviceLogEntry {
  /** Heure (ms depuis 1970). */
  at: number
  /** Phase du client (ChampSelect, InProgress…). */
  phase: string
  /** Temps de jeu (s), en partie. */
  gameTime?: number
  kind: 'draft' | 'runes' | 'build' | 'plan' | 'roles'
  data: Record<string, unknown>
}

/** File de la partie en cours (salon, sélection ou partie), lue dans le client. */
export interface GameQueue {
  queueId: number
  /** Mode du jeu : « CLASSIC » sur la Faille (les autres ne sont pas pris en charge). */
  gameMode: string
  mapId: number
}

export const NO_QUEUE: GameQueue = { queueId: 0, gameMode: '', mapId: 0 }

/** Champions du joueur : maîtrise (points) et champions possédés ou gratuits. */
export interface ChampionPool {
  mastery: { championId: number; points: number }[]
  owned: number[]
}

export type UpdateState =
  'idle' | 'checking' | 'available' | 'downloading' | 'ready' | 'none' | 'error' | 'unsupported'

export interface UpdateStatus {
  state: UpdateState
  version?: string
  percent?: number
  message?: string
}

export const EMPTY_DRAFT: DraftState = {
  localChampId: 0,
  isLocked: false,
  position: '',
  hasSmite: false,
  allyIds: [],
  enemyIds: [],
  bannedIds: [],
  banTurn: false,
  pickTurn: false,
  timerPhase: ''
}

export interface RunePagePayload {
  name: string
  primaryStyleId: number
  subStyleId: number
  /** 9 identifiants : 6 runes (keystone + 3 primaires + 2 secondaires) puis 3 fragments. */
  selectedPerkIds: number[]
}

export interface ItemSetBlock {
  type: string
  items: { id: string; count: number }[]
}

export interface ItemSetPayload {
  title: string
  championId: number
  /** Carte du set (11 : Faille de l'invocateur). */
  map?: number
  blocks: ItemSetBlock[]
}

export interface ActionResult {
  success: boolean
  error?: string
}

/** Page de runes recommandée par le client Riot (normalisée). */
export interface RecommendedRunePage {
  primaryStyleId: number
  subStyleId: number
  perkIds: number[]
  keystoneId: number
  summonerSpellIds: number[]
}

export interface LiveItem {
  itemID: number
  count: number
  slot: number
}

export interface LivePlayer {
  championName: string
  rawChampionName: string
  /** Poste en partie (« TOP », « JUNGLE »… ; vide si inconnu). */
  position: string
  riotId: string
  summonerName: string
  team: 'ORDER' | 'CHAOS' | string
  level: number
  isDead: boolean
  items: LiveItem[]
  scores: { kills: number; deaths: number; assists: number; creepScore: number; wardScore: number }
  /** Sorts d'invocateur (clé Data Dragon : « SummonerFlash »…), si l'API en jeu les donne. */
  spells?: string[]
  /** Clé de voûte (identifiant de rune), si l'API en jeu la donne. */
  keystone?: number
}

/** Élimination d'un champion (événements de l'API en jeu). Noms : Riot ID sans le tag. */
export interface LiveKill {
  t: number
  killer: string
  victim: string
  assisters: string[]
}

/**
 * Événement de la partie autre qu'une élimination (API en jeu) : objectifs, multikills, ace,
 * premier sang, tours et inhibiteurs. Noms : comme dans l'API (Riot ID sans le tag, en général).
 */
export interface LiveEvent {
  t: number
  /** DragonKill, BaronKill, HeraldKill, HordeKill, AtakhanKill, Multikill, Ace, FirstBlood,
   * TurretKilled, InhibKilled. */
  name: string
  /** Auteur : tueur, auteur de l'ace (Acer) ou bénéficiaire du premier sang (Recipient). */
  killer: string
  assisters?: string[]
  /** Objectif volé (dragon, Baron, Héraut…). */
  stolen?: boolean
  /** Multikill : 2 = double… 5 = penta. */
  streak?: number
  /** Ace : équipe qui l'a réussi (ORDER / CHAOS). */
  team?: string
}

export interface LiveGameData {
  gameTime: number
  /** Mode du jeu (« CLASSIC »…) et carte, selon l'API en jeu. */
  gameMode?: string
  mapNumber?: number
  /** Éliminations de champions depuis le début de la partie. */
  kills?: LiveKill[]
  /** Autres événements de la partie (objectifs, multikills…), depuis le début de la partie. */
  events?: LiveEvent[]
  activePlayer: {
    riotId: string
    summonerName: string
    currentGold: number
    level: number
    /** Statistiques actuelles du joueur (API en jeu), si disponibles. */
    stats?: { armor: number; magicResist: number; maxHealth: number }
    /**
     * Toutes les statistiques du joueur données par l'API en jeu (abilityPower, attackDamage,
     * attackSpeed, moveSpeed, attackRange, critChance…), telles quelles.
     */
    champStats?: Record<string, number>
  } | null
  allPlayers: LivePlayer[]
}

export type RuneSource = 'auto' | 'tactique' | 'riot'

export interface Settings {
  /** Injection automatique de la page de runes. */
  autoRunes: boolean
  /** Si toutes les pages sont utilisées, remplacer la page active (sinon : message d'erreur). */
  replaceActivePageIfFull: boolean
  /** Envoyer l'ordre d'items adaptatif dans la boutique en jeu (set d'items du client). */
  autoItemSet: boolean
  /** Origine des runes : auto (base tactique si à jour, sinon Riot), base tactique, ou recommandations Riot. */
  runeSource: RuneSource
  /** Côté de l'écran où s'affiche l'overlay. */
  side: 'left' | 'right'
  /** URL du JSON de méta (builds, statistiques). Vide : méta officielle (DEFAULT_META_URL). */
  metaUrl: string
  /**
   * Niveau des données : auto = selon le rang classé (Or à Émeraude jusqu'à Émeraude, Master+ à
   * partir de Diamant), ou imposé.
   */
  metaLevel: 'auto' | 'master' | 'gold'
  /** Poste joué : auto = poste attribué en sélection (sinon détecté en partie), ou imposé. */
  role: 'auto' | 'top' | 'jungle' | 'mid' | 'bot' | 'support'
  /** Journal de debug dans le dossier de l'application. */
  debug: boolean
  /**
   * Jeton GitHub en lecture seule pour les mises à jour depuis un dépôt privé (vide : dépôt
   * public). Gardé seulement dans les réglages locaux.
   */
  updateToken: string
  /** Lancer l'application au démarrage de Windows. */
  launchAtStartup: boolean
  /** Bilan automatique en fin de partie. */
  autoReview: boolean
  /** Adapter le build à vos propres résultats (apprentissage à partir des bilans). */
  personalLearning: boolean
  /** Langue de l'application : auto = langue du client League of Legends. */
  language: LanguageSetting
}

/**
 * Méta officielle, recalculée toutes les 6 heures (dépôt tactique-meta). Branche « meta » réécrite
 * à chaque publication : l'historique du dépôt ne grossit pas.
 */
export const DEFAULT_META_URL =
  'https://raw.githubusercontent.com/NoeLanternier/tactique-meta/meta/meta.json'
/** Ancienne adresse (branche main, mise à jour une fois par jour) : secours et migration. */
export const LEGACY_META_URL =
  'https://raw.githubusercontent.com/NoeLanternier/tactique-meta/main/meta.json'

/** Même fichier sur la branche main (secours si la branche meta est inaccessible), sinon null. */
export function metaFallbackUrl(url: string): string | null {
  const prefix = 'https://raw.githubusercontent.com/NoeLanternier/tactique-meta/'
  return url.startsWith(`${prefix}meta/`) ? `${prefix}main/${url.slice(prefix.length + 5)}` : null
}

export const DEFAULT_SETTINGS: Settings = {
  autoRunes: true,
  replaceActivePageIfFull: false,
  autoItemSet: true,
  runeSource: 'auto',
  side: 'left',
  metaUrl: DEFAULT_META_URL,
  metaLevel: 'auto',
  role: 'auto',
  debug: false,
  updateToken: '',
  launchAtStartup: true,
  autoReview: true,
  personalLearning: true,
  language: 'auto'
}

/** Partie de l'historique du client. */
export interface RecentGame {
  gameId: number
  createdAt: number
  queueId: number
  mapId: number
}

/** Données brutes d'après-partie lues dans le client (format de l'historique Riot). */
/**
 * Journal enregistré pendant la partie à partir de l'API en jeu (toutes les 2 s) : l'historique du
 * client ne contient pas les achats d'objets, ce journal permet d'en connaître le minutage exact.
 */
export interface GameJournal {
  /** Heure (ms) correspondant au début de la partie. */
  startedAt: number
  /** Temps de jeu (s) du premier relevé : au-delà de ~2 min, l'app a été ouverte en cours de partie. */
  from: number
  lastTime: number
  /** Indice du joueur local dans players (-1 si inconnu). */
  me: number
  /** position : poste selon l'API en jeu (« TOP », « UTILITY »…), vide si inconnu. */
  players: { champ: string; raw: string; team: string; position?: string }[]
  /** [seconde, indice du joueur, objet, op] : 1 = apparu dans l'inventaire, 0 = disparu. */
  items: [number, number, number, number][]
  /** [seconde, or en poche] du joueur local. */
  gold: [number, number][]
  /** Noms du joueur local (Riot ID complet, sans le tag, nom d'invocateur), en minuscules. */
  meNames?: string[]
  /** Valeurs maximales des statistiques du joueur local pendant la partie (API en jeu), dont
   * l'or en poche (currentGold). */
  peak?: Record<string, number>
  /** Périodes où le joueur local était mort : [premier relevé mort, dernier relevé mort] (s). */
  dead?: [number, number][]
  /** Événements de la partie (objectifs, multikills…), relevés par l'API en jeu. */
  events?: LiveEvent[]
}

/**
 * Départs de la boutique du jeu : par carte et mode (absents : Faille, CLASSIC), par poste (null :
 * tous), listes d'identifiants d'objets.
 */
export type RiotStartBundles = {
  position: string | null
  map?: number
  mode?: string
  bundles: number[][]
}[]

/** Demande du build d'un champion dans un mode (édition personnelle). */
export interface ModeSourcesRequest {
  champKey: number
  /** Identifiant Data Dragon (« MonkeyKing »). */
  champId: string
  mode: import('./gameModes').ModeKey
  /** Version du jeu (Data Dragon), pour le patch des statistiques. */
  version: string
}

/** Augment du jeu (CommunityDragon) : noms, rareté et icône. */
export interface AugmentRaw {
  id: number
  fr: string
  en: string
  /** kSilver, kGold, kPrismatic. */
  rarity: string
  /** Chemin « /lol-game-data/assets/… ». */
  icon: string
}

/** Données brutes des sites pour le build d'un mode (lues et corrigées dans engine/modeBuild). */
export interface ModeSources {
  /** Fichier de statistiques U.GG (format compact de ses pages). */
  ugg: { patch: string; data: unknown } | null
  /** Texte renvoyé par l'accès officiel d'OP.GG. */
  opgg: { text: string } | null
  /** Classement U.GG des augments d'ARAM Mayhem pour le champion. */
  mayhem: { patch: string; data: unknown } | null
  /** Champion à formes (Kayn) : statistiques U.GG de chaque forme (numéro Riot de la forme). */
  forms?: { transform: number; patch: string; data: unknown }[] | null
  augments: AugmentRaw[] | null
  /** Sources injoignables (message court). */
  errors: string[]
}

export interface RawPostGame {
  gameId: number
  game: unknown
  timeline: unknown
  puuid: string
  summonerId: number
  /** Dernier journal de partie enregistré (rattaché si les champions correspondent). */
  journal?: GameJournal | null
}

export interface TactiqueApi {
  onDraftUpdate: (cb: (draft: DraftState) => void) => () => void
  onPhaseUpdate: (cb: (phase: GamePhase) => void) => () => void
  onLcuStatus: (cb: (status: LcuStatus) => void) => () => void
  onLiveUpdate: (cb: (data: LiveGameData | null) => void) => () => void
  onTogglePin: (cb: () => void) => () => void
  /** Le curseur a quitté le panneau ouvert (suivi par le processus principal). */
  onOverlayLeave: (cb: () => void) => () => void
  /** File de la partie (mode de jeu), dès le salon. */
  onQueueUpdate: (cb: (queue: GameQueue) => void) => () => void
  getInitialState: () => Promise<{
    status: LcuStatus
    phase: GamePhase
    draft: DraftState
    queue: GameQueue
    lang: Lang
  }>
  /** Langue effective (réglage, ou langue du client LoL en mode auto). */
  onLangUpdate: (cb: (lang: Lang) => void) => () => void
  applyRunes: (payload: RunePagePayload) => Promise<ActionResult>
  applyItemSet: (payload: ItemSetPayload) => Promise<ActionResult>
  getRecommendedRunes: (
    championId: number,
    position: string,
    mapId?: number
  ) => Promise<RecommendedRunePage[]>
  /** Départs proposés par la boutique du jeu pour ce champion (édition personnelle, sinon null). */
  getRiotStart: (alias: string) => Promise<RiotStartBundles | null>
  /** Build d'un mode (ARAM, Mayhem, Arène…) : sources lues sur les sites (édition personnelle). */
  getModeSources: (req: ModeSourcesRequest) => Promise<ModeSources | null>
  getChampionPool: () => Promise<ChampionPool>
  /** Rang classé solo du joueur ('GOLD', 'UNRANKED'…), null si inconnu. */
  getRankedTier: () => Promise<string | null>
  getAppInfo: () => Promise<{ version: string; update: UpdateStatus }>
  onUpdateStatus: (cb: (status: UpdateStatus) => void) => () => void
  checkForUpdates: () => void
  installUpdate: () => void
  getSettings: () => Promise<Settings>
  saveSettings: (settings: Settings) => Promise<Settings>
  fetchMetaOverride: (url: string) => Promise<{ ok: boolean; data?: unknown; error?: string }>
  /** Dernière méta reçue pour cette URL, gardée sur le disque (démarrage rapide, hors ligne). */
  getCachedMeta: (url: string) => Promise<{ data: unknown; savedAt: string } | null>
  /** Attend la partie qui vient de se terminer (jusqu'à 4 min) et la renvoie. */
  waitForFinishedGame: (sinceMs: number) => Promise<RawPostGame | null>
  getRecentGames: (count: number) => Promise<RecentGame[]>
  getGameDetails: (gameId: number) => Promise<RawPostGame | null>
  /** Bilans enregistrés (données compactes de chaque partie), les plus récents d'abord. */
  listReports: () => Promise<unknown[]>
  saveReport: (gameId: number, facts: unknown) => Promise<ActionResult>
  /** Journal des conseils affichés (journal-conseils.jsonl), une ligne par changement. */
  logAdvice: (entry: AdviceLogEntry) => void
  openReportsFolder: () => void
  /** Quêtes (édition personnelle) : progression enregistrée, null si jamais activées. */
  getQuestState: () => Promise<unknown>
  saveQuestState: (state: unknown) => Promise<ActionResult>
  setOverlayMode: (expanded: boolean) => void
  /** Signe de vie du panneau (toutes les 5 secondes) avec son état ouvert / replié. */
  heartbeat: (expanded: boolean) => void
  /** Prendre le clavier pour écrire dans un champ, ou le rendre au jeu. */
  setKeyboard: (on: boolean) => void
  closeApp: () => void
}
