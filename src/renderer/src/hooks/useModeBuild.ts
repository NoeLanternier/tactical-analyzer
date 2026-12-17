import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ModeSources } from '../../../shared/types'
import { RIOT_COMPLIANT } from '../../../shared/edition'
import { GAME_MODES, type ModeKey } from '../../../shared/gameModes'
import {
  condenseModeBuild,
  modeItemSet,
  modeRunePayload,
  type ModeBuild
} from '../engine/modeBuild'
import type { SyncState, TactiqueState } from './useTactique'

// Build des modes hors Faille (édition personnelle) : sources lues pour le champion en
// sélection, mises en commun, puis page de runes et set d'objets envoyés au client comme sur la
// Faille (automatiquement selon les réglages, ou à la demande). En ARAM, un échange de champion
// relance le tout pour le nouveau champion.

export interface ModeBuildState {
  /** Mode reconnu (édition personnelle), sinon null. */
  mode: ModeKey | null
  build: ModeBuild | null
  loading: boolean
  /** Lecture impossible (aucune source joignable). */
  error: string | null
  runeSync: SyncState
  itemSetSync: SyncState
  sendRunes: () => void
  sendItemSet: () => void
}

const INJECT_DELAY = 700
const ITEMSET_DELAY = 1500

interface Loaded {
  key: string
  sources: ModeSources | null
  error: string | null
}

interface Keyed {
  key: string
  sync: SyncState
}

export function useModeBuild(t: TactiqueState): ModeBuildState {
  const mode = RIOT_COMPLIANT ? null : t.mode
  const { gd, champ, phase, lcuStatus, settings, draft } = t
  const key = mode && champ && gd ? `${mode}:${champ.key}:${gd.version}` : ''
  const [loaded, setLoaded] = useState<Loaded>({ key: '', sources: null, error: null })

  useEffect(() => {
    if (!key || !mode || !champ || !gd) return
    let cancelled = false
    window.api
      .getModeSources({ champKey: champ.key, champId: champ.id, mode, version: gd.version })
      .then((sources) => {
        if (!cancelled) setLoaded({ key, sources, error: null })
      })
      .catch((e: unknown) => {
        if (!cancelled) setLoaded({ key, sources: null, error: String((e as Error)?.message ?? e) })
      })
    return () => {
      cancelled = true
    }
    // key résume mode, champion et version.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  const current = loaded.key === key ? loaded : null
  const build = useMemo(
    () =>
      current?.sources && gd && mode && champ
        ? condenseModeBuild(gd, mode, champ.key, current.sources)
        : null,
    [current, gd, mode, champ]
  )
  const hasData = !!build && build.sources.length > 0
  const usable = hasData ? build : null

  // Envois au client.
  const runePayload = useMemo(
    () =>
      usable && champ && GAME_MODES[usable.mode].runes
        ? modeRunePayload(usable, champ.label)
        : null,
    [usable, champ]
  )
  const itemSet = useMemo(
    () => (usable && champ ? modeItemSet(usable, champ.label) : null),
    [usable, champ]
  )
  const runeKey = runePayload
    ? `${key}:${runePayload.primaryStyleId}:${runePayload.selectedPerkIds.join(',')}`
    : ''
  const itemSetKey = itemSet
    ? `${key}:${itemSet.blocks.map((b) => b.items.map((i) => i.id).join(',')).join('|')}`
    : ''
  const [runeState, setRuneState] = useState<Keyed>({ key: '', sync: { state: 'idle' } })
  const [itemState, setItemState] = useState<Keyed>({ key: '', sync: { state: 'idle' } })
  const appliedRunes = useRef('')
  const appliedItems = useRef('')
  // Nouvelle sélection : tout peut être renvoyé.
  useEffect(() => {
    if (['None', 'Lobby', 'Matchmaking', 'EndOfGame'].includes(phase)) {
      appliedRunes.current = ''
      appliedItems.current = ''
    }
  }, [phase])

  const sendRunes = useCallback(() => {
    if (!runePayload || !runeKey) return
    const k = runeKey
    setRuneState({ key: k, sync: { state: 'pending' } })
    void window.api.applyRunes(runePayload).then((res) => {
      if (res.success) appliedRunes.current = k
      setRuneState({
        key: k,
        sync: res.success
          ? { state: 'ok', at: Date.now() }
          : { state: 'error', message: res.error ?? 'Erreur inconnue' }
      })
    })
  }, [runePayload, runeKey])
  const sendItemSet = useCallback(() => {
    if (!itemSet || !itemSetKey) return
    const k = itemSetKey
    setItemState({ key: k, sync: { state: 'pending' } })
    void window.api.applyItemSet(itemSet).then((res) => {
      if (res.success) appliedItems.current = k
      setItemState({
        key: k,
        sync: res.success
          ? { state: 'ok', at: Date.now() }
          : { state: 'error', message: res.error ?? 'Erreur inconnue' }
      })
    })
  }, [itemSet, itemSetKey])

  const connected = lcuStatus === 'connected'
  useEffect(() => {
    if (!settings.autoRunes || phase !== 'ChampSelect' || !connected || !runeKey) return
    if (appliedRunes.current === runeKey) return
    const timer = setTimeout(sendRunes, INJECT_DELAY)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runeKey, phase, settings.autoRunes, connected])
  useEffect(() => {
    if (!settings.autoItemSet || phase !== 'ChampSelect' || !draft.isLocked) return
    if (!connected || !itemSetKey || appliedItems.current === itemSetKey) return
    const timer = setTimeout(sendItemSet, ITEMSET_DELAY)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemSetKey, phase, draft.isLocked, settings.autoItemSet, connected])

  const runeSync: SyncState = !runeKey
    ? { state: 'idle' }
    : runeState.key === runeKey
      ? runeState.sync
      : !settings.autoRunes
        ? { state: 'disabled' }
        : { state: 'idle' }
  const itemSetSync: SyncState = !itemSetKey
    ? { state: 'idle' }
    : itemState.key === itemSetKey
      ? itemState.sync
      : !settings.autoItemSet
        ? { state: 'disabled' }
        : { state: 'idle' }

  return {
    mode,
    build,
    loading: !!key && !current,
    error: current?.error ?? null,
    runeSync,
    itemSetSync,
    sendRunes,
    sendItemSet
  }
}
