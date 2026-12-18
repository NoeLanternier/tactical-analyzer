import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ModeSources } from '../../../shared/types'
import { RIOT_COMPLIANT } from '../../../shared/edition'
import { GAME_MODES, type ModeKey } from '../../../shared/gameModes'
import {
  condenseModeBuild,
  modeFormFromItems,
  modeItemSet,
  modeRunePayload,
  commonFirstItem,
  withCommonFirst,
  type ModeBuild,
  type ModeFormBuild
} from '../engine/modeBuild'
import { forecastForm, formInfo, formLabel, type FormForecast } from '../engine/forms'
import type { FormKey } from '../data/junglers'
import type { SyncState, TactiqueState } from './useTactique'

// Build des modes hors Faille (édition personnelle) : sources lues pour le champion en
// sélection, mises en commun, puis page de runes et set d'objets envoyés au client comme sur la
// Faille (automatiquement selon les réglages, ou à la demande). En ARAM, un échange de champion
// relance le tout pour le nouveau champion.

/** Champion à formes (Kayn) : forme suivie, et comment elle a été retenue. */
export interface ModeFormChoice {
  key: FormKey
  /** manual : choisie ; items : révélée par un objet ; forecast : prévue ; played : la plus jouée. */
  source: 'manual' | 'items' | 'forecast' | 'played'
  forecast: FormForecast | null
  /** Part des parties U.GG de chaque forme dans ce mode. */
  shares: Partial<Record<FormKey, number>>
  /**
   * Forme pas encore prise (prévue ou la plus jouée) : 1er objet commun quand il existe, les deux
   * suites proposées ; seules les runes suivent la forme probable.
   */
  pending: boolean
  firstCommon: number | null
  /** Build de chaque forme, la forme suivie d'abord. */
  branches: ModeFormBuild[]
}

export interface ModeBuildState {
  /** Mode reconnu (édition personnelle), sinon null. */
  mode: ModeKey | null
  /** Build affiché et envoyé : celui de la forme suivie pour un champion à formes. */
  build: ModeBuild | null
  form: ModeFormChoice | null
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
  const condensed = useMemo(
    () =>
      current?.sources && gd && mode && champ
        ? condenseModeBuild(gd, mode, champ.key, current.sources)
        : null,
    [current, gd, mode, champ]
  )
  // Champion à formes (Kayn) : forme choisie, révélée par un objet acheté, prévue d'après les
  // adversaires (connus en partie ; en ARAM, pas pendant la sélection), sinon la plus jouée.
  const { threat, me, formPick } = t
  const form = useMemo((): ModeFormChoice | null => {
    const forms = condensed?.forms
    if (!forms || !champ || !gd) return null
    const games = forms.map((f) => f.build.sources[0]?.games ?? 0)
    const total = games.reduce((a, b) => a + b, 0) || 1
    const shares = Object.fromEntries(forms.map((f, i) => [f.key, games[i] / total]))
    const forecast = threat
      ? forecastForm(
          champ.id,
          threat.enemies.map((e) => e.champ)
        )
      : null
    const byItems = me
      ? modeFormFromItems(
          gd,
          forms,
          me.items.map((i) => i.itemID)
        )
      : null
    const firstCommon = commonFirstItem(condensed, forms)
    const make = (key: FormKey, source: ModeFormChoice['source']): ModeFormChoice => ({
      key,
      source,
      forecast,
      shares,
      pending: source === 'forecast' || source === 'played',
      firstCommon,
      branches: [...forms].sort((a, b) => (a.key === key ? -1 : b.key === key ? 1 : 0))
    })
    if (formPick && forms.some((f) => f.key === formPick)) return make(formPick, 'manual')
    if (byItems) return make(byItems, 'items')
    if (forecast) {
      const key = (Object.entries(forecast.probs) as [FormKey, number][]).sort(
        (a, b) => b[1] - a[1]
      )[0][0]
      return make(key, 'forecast')
    }
    return make(forms[games.indexOf(Math.max(...games))].key, 'played')
  }, [condensed, champ, gd, threat, me, formPick])
  // Forme pas encore prise : 1er objet commun en tête, puis la suite de la forme probable.
  const build = useMemo(() => {
    if (!form) return condensed
    const b = condensed?.forms?.find((f) => f.key === form.key)?.build ?? condensed
    return b && form.pending ? withCommonFirst(b, form.firstCommon) : b
  }, [condensed, form])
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
  // Champion à formes : la suite de chaque forme dans la boutique.
  const itemSet = useMemo(
    () =>
      usable && champ
        ? modeItemSet(
            usable,
            champ.label,
            (form?.branches ?? []).flatMap((f) => {
              const info = formInfo(champ.id, f.key)
              return info ? [{ label: formLabel(info), build: f.build }] : []
            }),
            form?.firstCommon ?? null
          )
        : null,
    [usable, champ, form]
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
    form,
    loading: !!key && !current,
    error: current?.error ?? null,
    runeSync,
    itemSetSync,
    sendRunes,
    sendItemSet
  }
}
