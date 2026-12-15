import type { Role } from '../engine/role'

// Quêtes — types communs au catalogue et au moteur.

export type Tier = 1 | 2 | 3 | 4 | 5
export type Op = '>=' | '<=' | '=' | '!='
/** Condition sur une mesure de la partie : [mesure, opérateur, valeur]. */
export type Cond = [string, Op, number]
/** Texte en français et en anglais. */
export type Txt = [string, string]

export type PlaylistId =
  | 'debut'
  | 'combat'
  | 'survie'
  | 'farm'
  | 'vision'
  | 'objectifs'
  | 'jungle'
  | 'voies'
  | 'tank'
  | 'combattant'
  | 'assassin'
  | 'mage'
  | 'tireur'
  | 'support'
  | 'signature'
  | 'exil'
  | 'maudit'
  | 'epopee'
  | 'collection'
  | 'marathon'
  | 'secret'

/**
 * Portée d'une quête :
 * - game : n parties qui remplissent les conditions (pas forcément d'affilée) ;
 * - streak : n parties d'affilée (parmi celles qui comptent pour la quête) ;
 * - day : n parties qui remplissent les conditions le même jour ;
 * - sum : total d'une mesure sur les parties qui remplissent les conditions ;
 * - distinct : n champions (classes, postes, clés de voûte) différents ;
 * - quests : n quêtes d'une playlist terminées.
 */
export type Scope =
  | { kind: 'game'; n: number }
  | { kind: 'streak'; n: number }
  | { kind: 'day'; n: number }
  | { kind: 'sum'; metric: string; n: number }
  | { kind: 'distinct'; of: 'champ' | 'tag' | 'role' | 'ks'; n: number }
  | { kind: 'quests'; pl: PlaylistId; n: number }

export interface Quest {
  id: string
  pl: PlaylistId
  tier: Tier
  name: Txt
  /** Histoire ou indice : pourquoi la quête, comment s'y prendre. */
  lore: Txt
  /** Conditions sur une partie (toutes). */
  conds: Cond[]
  scope: Scope
  /** Champions (identifiants Data Dragon), classes (tags Data Dragon) ou postes concernés. */
  champs?: string[]
  notChamps?: string[]
  tags?: string[]
  roles?: Role[]
  /** Quête décalée : à faire plutôt en partie normale. */
  cursed?: boolean
  /** Cachée jusqu'à ce qu'elle soit réussie. */
  secret?: boolean
  /** Étape d'une épopée : quête à terminer avant (les parties comptent ensuite). */
  after?: string
  /** Titre gagné. */
  title?: Txt
}

export interface Playlist {
  id: PlaylistId
  name: Txt
  desc: Txt
  /** Nom de l'icône (lucide). */
  icon: string
}

/** Expérience gagnée par difficulté. */
export const TIER_XP: Record<Tier, number> = { 1: 50, 2: 120, 3: 250, 4: 500, 5: 1000 }

export const TIER_NAME: Record<Tier, Txt> = {
  1: ['Facile', 'Easy'],
  2: ['Moyenne', 'Medium'],
  3: ['Difficile', 'Hard'],
  4: ['Très difficile', 'Very hard'],
  5: ['Légendaire', 'Legendary']
}
