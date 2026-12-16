import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { TactiqueState } from './useTactique'
import { RIOT_COMPLIANT } from '../../../shared/edition'
import { tr } from '../../../shared/i18n'
import type { GameData } from '../engine/gameData'
import { QUESTS, QUEST_BY_ID } from '../quests/catalog'
import {
  acceptContract,
  contractOffers,
  eligible,
  ensureState,
  evaluate,
  newState,
  parseState,
  prepareGames,
  recordFresh,
  rerollDaily,
  type ContractOffer,
  type ContractStatus,
  type FeedItem,
  type GameEntry,
  type QuestBoard,
  type QuestState
} from '../quests/engine'
import {
  liveMetrics,
  liveQuest,
  trackLive,
  type LiveQuestState,
  type LiveTracker
} from '../quests/live'
import type { Metrics, QuestData } from '../quests/metrics'
import { t as txt } from '../quests/text'
import { TIER_XP, type Cond, type Txt } from '../quests/types'

// Quêtes (édition personnelle) : état enregistré, tableau de progression, contrats en sélection,
// suivi pendant la partie et annonces des réussites.

export interface TrackedQuest {
  key: string
  source: 'contract' | 'daily' | 'pinned' | 'signature'
  name: Txt
  conds: Cond[]
  xp: number
  live: LiveQuestState
}

export interface QuestToast {
  id: string
  title: string
  text: string
  xp?: number
  until: number
}

export interface QuestsState {
  /** L'onglet existe (édition personnelle). */
  available: boolean
  loading: boolean
  /** null : quêtes jamais activées. */
  state: QuestState | null
  board: QuestBoard | null
  data: QuestData | null
  games: GameEntry[]
  /** Parties enregistrées avant l'activation (proposées à l'activation). */
  history: number
  /** Contrats proposés pendant la sélection des champions. */
  offers: ContractOffer[] | null
  /** Contrat accepté pour le champion actuel, en attente de la partie. */
  contract: ContractStatus | null
  live: { metrics: Metrics; tracked: TrackedQuest[] } | null
  toasts: QuestToast[]
  dismissToast: (id: string) => void
  activate: (retro: boolean) => void
  accept: (offer: ContractOffer) => void
  reroll: (index: number) => void
  togglePin: (id: string) => void
  setTitle: (id: string | null) => void
  setHideCursed: (on: boolean) => void
  setEnabled: (on: boolean) => void
}

function questData(gd: GameData): QuestData {
  const champ = (
    c: { key: number; id: string; label: string; tags: string[] } | undefined
  ): ReturnType<QuestData['champ']> =>
    c ? { key: c.key, id: c.id, name: c.label, tags: c.tags } : undefined
  return {
    champ: (k) => champ(gd.champions.get(k)),
    champById: (id) => champ(gd.championsById.get(id)),
    item: (id) => {
      const it = gd.items.get(id)
      return it
        ? { boots: it.tags.includes('Boots'), legendary: it.isLegendary, stats: it.stats }
        : undefined
    }
  }
}

const TOAST_MS = 7000

export function useQuests(t: TactiqueState): QuestsState {
  const available = !RIOT_COMPLIANT
  // État enregistré (undefined : en lecture, null : quêtes jamais activées).
  const [stored, setStored] = useState<QuestState | null | undefined>(undefined)
  const [now, setNow] = useState(() => Date.now())
  const [pool, setPool] = useState<{ owned: number[]; mastery: number[] } | null>(null)
  const [toasts, setToasts] = useState<QuestToast[]>([])
  const [tracker, setTracker] = useState<LiveTracker | null>(null)
  const announced = useRef(new Set<string>())
  const lastLevel = useRef<number | null>(null)
  const lastSaved = useRef('')
  const liveInfo = useRef<{ start: number; tracked: TrackedQuest[] } | null>(null)

  const pushToasts = useCallback((list: Omit<QuestToast, 'until'>[]) => {
    if (!list.length) return
    const until = Date.now() + TOAST_MS
    setToasts((prev) =>
      [...prev, ...list.map((x, i) => ({ ...x, until: until + i * 2500 }))].slice(-6)
    )
  }, [])

  // État enregistré.
  useEffect(() => {
    if (!available) return
    void window.api.getQuestState().then((raw) => {
      const s = raw ? parseState(raw, Date.now()) : null
      lastSaved.current = JSON.stringify(s)
      setStored(s)
    })
  }, [available])
  // Horloge (changement de jour, contrats expirés).
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(timer)
  }, [])
  // Relevés de la partie : statistiques maximales, morts, minute 10 et 15 ; annonce d'un objectif
  // atteint (une fois par partie et par quête).
  useEffect(() => {
    if (!available) return
    return window.api.onLiveUpdate((d) => {
      if (d) setTracker((prev) => trackLive(prev, d, Date.now()))
      const info = liveInfo.current
      if (!d || !info) return
      const list: Omit<QuestToast, 'until'>[] = []
      for (const x of info.tracked) {
        const k = `${Math.round(info.start / 60000)}:${x.key}`
        if (!x.live.ready || announced.current.has(k)) continue
        announced.current.add(k)
        const rest = x.live.conds.some((c) => c.state === 'end')
        list.push({
          id: `live:${k}`,
          title: tr('Objectif atteint !', 'Objective reached!'),
          text: `${txt(x.name)}${rest ? tr(' — à confirmer en fin de partie', ' — to be confirmed at the end') : ''}`,
          xp: x.xp
        })
      }
      pushToasts(list)
    })
  }, [available, pushToasts])

  // Champions possédés et maîtrise (champion de la semaine, « jamais joué »).
  useEffect(() => {
    if (!available || t.lcuStatus !== 'connected' || pool) return
    void window.api.getChampionPool().then((p) => {
      if (!p.owned.length && !p.mastery.length) return
      setPool({
        owned: p.owned,
        mastery: p.mastery.filter((m) => m.points > 0).map((m) => m.championId)
      })
    })
  }, [available, t.lcuStatus, pool])

  const data = useMemo(() => (t.gd ? questData(t.gd) : null), [t.gd])
  const facts = t.review.facts
  const games = useMemo(
    () => (data && stored ? prepareGames(facts, data, stored.known, stored.newSince) : []),
    [facts, data, stored]
  )

  // État complété : champions déjà joués (maîtrise, sauf ceux joués depuis l'activation), quêtes
  // du jour et de la semaine. Enregistré plus bas dès qu'il change.
  const state = useMemo(() => {
    if (!stored || !data) return stored ?? null
    let s = stored
    if (!s.knownSet && pool) {
      const since = new Set(games.filter((g) => g.at >= s.newSince).map((g) => g.champ))
      s = { ...s, known: pool.mastery.filter((c) => !since.has(c)), knownSet: true }
    }
    return s.enabled ? ensureState(s, games, now, pool ? { owned: pool.owned } : {}) : s
  }, [stored, data, pool, games, now])

  const board = useMemo(
    () => (state && data && state.enabled ? evaluate(state, games, now) : null),
    [state, games, now, data]
  )

  // Enregistrement : nouvelles réussites acquises pour de bon (puis annoncées), tirages du jour.
  useEffect(() => {
    if (!state) return
    const fresh = board?.fresh ?? []
    // Les détails des réussites déjà acquises sont complétés sans nouvelle annonce.
    const next = recordFresh(state, [...fresh, ...(board?.backfill ?? [])])
    const json = JSON.stringify(next)
    if (json === lastSaved.current) return
    const timer = setTimeout(() => {
      void window.api.saveQuestState(next).then((res) => {
        if (!res.success) return
        lastSaved.current = json
        setStored(next)
        if (fresh.length > 4)
          pushToasts([
            {
              id: `lot:${Date.now()}`,
              title: tr(`${fresh.length} réussites !`, `${fresh.length} achievements!`),
              text: tr('Ouvre l’onglet Quêtes pour les voir.', 'Open the Quests tab to see them.'),
              xp: fresh.reduce((x, f) => x + f.xp, 0)
            }
          ])
        else pushToasts(fresh.map((f) => toastOf(f)))
      })
    }, 300)
    return () => clearTimeout(timer)
  }, [state, board, pushToasts])

  // Niveau gagné.
  useEffect(() => {
    if (!board) return
    if (lastLevel.current !== null && board.level > lastLevel.current)
      pushToasts([
        {
          id: `niveau:${board.level}`,
          title: tr(`Niveau ${board.level} !`, `Level ${board.level}!`),
          text: txt(board.title.name)
        }
      ])
    lastLevel.current = board.level
  }, [board, pushToasts])

  // Nettoyage des annonces expirées.
  useEffect(() => {
    if (!toasts.length) return
    const next = Math.min(...toasts.map((x) => x.until)) - Date.now()
    const timer = setTimeout(
      () => setToasts((prev) => prev.filter((x) => x.until > Date.now())),
      Math.max(200, next)
    )
    return () => clearTimeout(timer)
  }, [toasts])

  // Contrats en sélection des champions.
  const draftChamp = t.phase === 'ChampSelect' ? t.draft.localChampId : 0
  const offers = useMemo(
    () =>
      board && data && draftChamp > 0
        ? contractOffers(draftChamp, t.role, board, games, data, now)
        : null,
    [board, data, draftChamp, t.role, games, now]
  )
  const currentChamp = t.champ?.key ?? 0
  const contract = useMemo(
    () =>
      board?.contracts.find((c) => c.state === 'pending' && c.contract.champ === currentChamp) ??
      null,
    [board, currentChamp]
  )

  // Suivi pendant la partie.
  const live = useMemo(() => {
    if (!t.live || !board || !data || !state) return null
    const metrics = liveMetrics(t.live, tracker, data)
    const champ = t.champ ? data.champ(t.champ.key) : undefined
    const me = { champId: champ?.id ?? '', tags: champ?.tags ?? [], role: t.role }
    const tracked: TrackedQuest[] = []
    if (contract)
      tracked.push({
        key: `c:${contract.contract.id}`,
        source: 'contract',
        name: contract.contract.name,
        conds: contract.contract.conds,
        xp: contract.contract.xp,
        live: liveQuest(contract.contract.conds, metrics)
      })
    board.today.dailies.forEach((d, i) => {
      if (d.done || (d.def.tag && !me.tags.includes(d.def.tag)) || d.def.n) return
      tracked.push({
        key: `d:${board.today.day}:${i}`,
        source: 'daily',
        name: d.def.name,
        conds: d.def.conds,
        xp: d.def.xp,
        live: liveQuest(d.def.conds, metrics)
      })
    })
    for (const id of state.pinned) {
      const q = QUEST_BY_ID.get(id)
      const p = board.progress.get(id)
      if (!q || !p || p.done || p.locked || !eligible(q, me)) continue
      if (q.scope.kind !== 'game' && q.scope.kind !== 'streak' && q.scope.kind !== 'day') continue
      tracked.push({
        key: `q:${id}`,
        source: 'pinned',
        name: q.name,
        conds: q.conds,
        xp: TIER_XP[q.tier],
        live: liveQuest(q.conds, metrics)
      })
    }
    const sig = QUESTS.filter(
      (q) =>
        q.pl === 'signature' &&
        !board.progress.get(q.id)!.done &&
        eligible(q, me) &&
        !state.pinned.includes(q.id)
    )
      .sort((a, b) => a.tier - b.tier)
      .slice(0, 2)
    for (const q of sig)
      tracked.push({
        key: `q:${q.id}`,
        source: 'signature',
        name: q.name,
        conds: q.conds,
        xp: TIER_XP[q.tier],
        live: liveQuest(q.conds, metrics)
      })
    return { metrics, tracked }
  }, [t.live, tracker, board, data, state, contract, t.champ, t.role])

  // Quêtes suivies, relues à chaque relevé de la partie pour les annonces.
  useEffect(() => {
    liveInfo.current = live && tracker ? { start: tracker.start, tracked: live.tracked } : null
  }, [live, tracker])

  /** Action du joueur : appliquée à l'état complet (quêtes du jour comprises). */
  const update = (f: (s: QuestState) => QuestState): void => {
    if (state) setStored(f(state))
  }

  return {
    available,
    loading: stored === undefined,
    state,
    board,
    data,
    games,
    history: facts.length,
    offers,
    contract,
    live,
    toasts,
    dismissToast: (id) => setToasts((prev) => prev.filter((x) => x.id !== id)),
    activate: (retro) => {
      const at = Date.now()
      setStored({
        ...newState(at),
        activatedAt: retro ? 0 : at,
        ...(pool ? { known: pool.mastery, knownSet: true } : {})
      })
    },
    accept: (offer) => {
      if (draftChamp > 0) update((s) => acceptContract(s, offer, draftChamp, Date.now()))
    },
    reroll: (i) => update((s) => rerollDaily(s, games, Date.now(), i)),
    togglePin: (id) =>
      update((s) => ({
        ...s,
        pinned: s.pinned.includes(id)
          ? s.pinned.filter((x) => x !== id)
          : [...s.pinned, id].slice(-5)
      })),
    setTitle: (id) => update((s) => ({ ...s, title: id })),
    setHideCursed: (on) => update((s) => ({ ...s, hideCursed: on })),
    setEnabled: (on) => update((s) => ({ ...s, enabled: on }))
  }
}

function toastOf(f: FeedItem): Omit<QuestToast, 'until'> {
  const title: Record<FeedItem['kind'], [string, string]> = {
    quest: ['Quête réussie !', 'Quest complete!'],
    daily: ['Quête du jour réussie', 'Daily quest complete'],
    perfect: ['Journée parfaite !', 'Perfect day!'],
    streak: ['Série en cours', 'Streak going'],
    weekly: ['Quête de la semaine réussie', 'Weekly quest complete'],
    bingo: ['Bingo !', 'Bingo!'],
    contract: ['Contrat rempli !', 'Contract fulfilled!'],
    nemesis: ['Vengeance !', 'Revenge!'],
    champ: ['Champion de la semaine', 'Champion of the week'],
    level: ['Niveau supérieur', 'Level up']
  }
  return { id: `f:${f.key}`, title: tr(...title[f.kind]), text: txt(f.name), xp: f.xp }
}
