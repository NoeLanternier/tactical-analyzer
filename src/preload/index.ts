import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import type { TactiqueApi } from '../shared/types'

// Chaque abonnement renvoie une fonction de désinscription (évite les écouteurs en double).
function listen<T>(channel: string, cb: (value: T) => void): () => void {
  const handler = (_event: IpcRendererEvent, value: T): void => cb(value)
  ipcRenderer.on(channel, handler)
  return () => ipcRenderer.removeListener(channel, handler)
}

// Métas : le processus principal transmet le texte reçu, lu ici (dans la page) plutôt que là-bas.
function parseMeta(r: { ok: boolean; text?: string; error?: string }): {
  ok: boolean
  data?: unknown
  error?: string
} {
  if (!r?.ok || typeof r.text !== 'string') return { ok: false, error: r?.error ?? '?' }
  try {
    return { ok: true, data: JSON.parse(r.text) }
  } catch {
    return { ok: false, error: 'JSON ?' }
  }
}
function parseCached(
  r: { text: string; savedAt: string } | null
): { data: unknown; savedAt: string } | null {
  if (!r) return null
  try {
    return { data: JSON.parse(r.text), savedAt: r.savedAt }
  } catch {
    return null
  }
}

const api: TactiqueApi = {
  onDraftUpdate: (cb) => listen('lcu-draft-update', cb),
  onPhaseUpdate: (cb) => listen('lcu-phase-update', cb),
  onLcuStatus: (cb) => listen('lcu-status', cb),
  onLiveUpdate: (cb) => listen('live-update', cb),
  onTogglePin: (cb) => listen('toggle-pin', () => cb()),
  onOverlayLeave: (cb) => listen('overlay-leave', () => cb()),
  onLangUpdate: (cb) => listen('lang-update', cb),
  onQueueUpdate: (cb) => listen('lcu-queue-update', cb),
  getInitialState: () => ipcRenderer.invoke('get-initial-state'),
  applyRunes: (payload) => ipcRenderer.invoke('apply-runes', payload),
  applyItemSet: (payload) => ipcRenderer.invoke('apply-item-set', payload),
  getRecommendedRunes: (championId, position, mapId) =>
    ipcRenderer.invoke('get-recommended-runes', championId, position, mapId),
  getRiotStart: (alias) => ipcRenderer.invoke('get-riot-start', alias),
  getModeSources: (req) => ipcRenderer.invoke('get-mode-sources', req),
  getChampionPool: () => ipcRenderer.invoke('get-champion-pool'),
  getRankedTier: () => ipcRenderer.invoke('get-ranked-tier'),
  getAppInfo: () => ipcRenderer.invoke('get-app-info'),
  onUpdateStatus: (cb) => listen('update-status', cb),
  checkForUpdates: () => ipcRenderer.send('check-for-updates'),
  installUpdate: () => ipcRenderer.send('install-update'),
  getSettings: () => ipcRenderer.invoke('get-settings'),
  saveSettings: (settings) => ipcRenderer.invoke('save-settings', settings),
  fetchMetaOverride: (url) => ipcRenderer.invoke('fetch-meta-override', url).then(parseMeta),
  getCachedMeta: (url) => ipcRenderer.invoke('get-cached-meta', url).then(parseCached),
  waitForFinishedGame: (sinceMs) => ipcRenderer.invoke('wait-finished-game', sinceMs),
  getRecentGames: (count) => ipcRenderer.invoke('get-recent-games', count),
  getGameDetails: (gameId) => ipcRenderer.invoke('get-game-details', gameId),
  listReports: () => ipcRenderer.invoke('list-reports'),
  saveReport: (gameId, facts) => ipcRenderer.invoke('save-report', gameId, facts),
  logAdvice: (entry) => ipcRenderer.send('log-advice', entry),
  openReportsFolder: () => ipcRenderer.send('open-reports-folder'),
  getQuestState: () => ipcRenderer.invoke('get-quest-state'),
  saveQuestState: (state) => ipcRenderer.invoke('save-quest-state', state),
  setOverlayMode: (expanded) => ipcRenderer.send('set-overlay-mode', expanded),
  heartbeat: (expanded) => ipcRenderer.send('overlay-heartbeat', expanded),
  setKeyboard: (on) => ipcRenderer.send('set-keyboard', on),
  closeApp: () => ipcRenderer.send('close-app')
}

contextBridge.exposeInMainWorld('api', api)
