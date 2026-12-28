import {
  app,
  shell,
  BrowserWindow,
  ipcMain,
  globalShortcut,
  powerMonitor,
  screen,
  net
} from 'electron'
import { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import { LcuService } from './lcu'
import { LivePoller } from './live'
import { loadSettings, saveSettings } from './settings'
import { setDebug } from './logger'
import {
  checkForUpdates,
  getUpdateStatus,
  initUpdater,
  installUpdate,
  setUpdateToken
} from './updater'
import { listReports, reportsDir, saveReport } from './reports'
import { loadQuestState, saveQuestState } from './quests'
import * as fs from 'fs'
import { JournalRecorder } from './journal'
import { appendAdvice } from './adviceLog'
import { langFromLocale, setLang, tr, type Lang } from '../shared/i18n'
import { loadMetaText, saveMetaText } from './metaCache'
import { diag } from './diag'
import { getRiotStart } from './riotStart'
import { getModeSources } from './modeSources'
import {
  metaFallbackUrl,
  type ItemSetPayload,
  type RawPostGame,
  type RunePagePayload,
  type Settings,
  type ModeSourcesRequest
} from '../shared/types'

// Plus de "ignore-certificate-errors" : l'API en jeu est vérifiée avec le certificat Riot (live.ts).

const WIDTH = 380
const TOGGLE_SHORTCUT = 'CommandOrControl+Shift+T'

if (!app.requestSingleInstanceLock()) {
  app.quit()
  process.exit(0)
}

// Calcul d'occultation des fenêtres de Chromium désactivé : il est à l'origine des clics avalés
// (voir plus bas). Il ne sert qu'à économiser le rendu des fenêtres cachées, ce que l'overlay refuse
// de toute façon (backgroundThrottling: false).
app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion')

let mainWindow: BrowserWindow | null = null

/**
 * Panneau ouvert au survol : il se referme quand le curseur en sort. La sortie est vérifiée sur la
 * position réelle du curseur, et pas seulement sur l'événement de la page : au-dessus d'un jeu en
 * plein écran, Windows ne l'envoie pas toujours (en particulier après un clic dans le panneau),
 * et le panneau restait alors ouvert.
 */
const LEAVE_DELAY = 300
let cursorTimer: NodeJS.Timeout | null = null
function stopWatchingCursor(): void {
  if (cursorTimer) clearInterval(cursorTimer)
  cursorTimer = null
}
function watchCursor(win: BrowserWindow): void {
  stopWatchingCursor()
  let outsideSince = 0
  cursorTimer = setInterval(() => {
    if (win.isDestroyed()) return stopWatchingCursor()
    const p = screen.getCursorScreenPoint()
    const b = win.getBounds()
    const inside = p.x >= b.x && p.x < b.x + b.width && p.y >= b.y && p.y < b.y + b.height
    if (inside) {
      outsideSince = 0
      return
    }
    if (!outsideSince) outsideSince = Date.now()
    else if (Date.now() - outsideSince >= LEAVE_DELAY) {
      stopWatchingCursor()
      setKeyboard(win, false)
      win.webContents.send('overlay-leave')
    }
  }, 100)
}

/** Clavier pris par l'overlay (pour écrire dans un champ), ou rendu au jeu. */
let keyboard = false
function setKeyboard(win: BrowserWindow, on: boolean): void {
  if (win.isDestroyed() || keyboard === on) return
  keyboard = on
  if (on) {
    win.setFocusable(true)
    win.focus()
  } else {
    // Le focus revient à la fenêtre d'avant (le jeu).
    win.blur()
    win.setFocusable(false)
    // (Electron retire alors la fenêtre de la barre des tâches : on l'y remet, comme au lancement.)
    win.setSkipTaskbar(false)
  }
}
/**
 * État souris de l'overlay, tenu ici et réappliqué régulièrement. Le panneau se figeait parfois
 * (affiché, mais plus aucun clic ne passait). Windows peut retirer sans prévenir le suivi de la souris
 * d'une fenêtre qui laisse passer les clics (si le processus principal reste occupé quelques
 * centaines de millisecondes), et la mise en veille, le verrouillage, un changement d'écran ou une
 * autre application en plein écran peuvent changer l'état de la fenêtre. L'état voulu est donc
 * réappliqué toutes les 3 secondes, le suivi de la souris réinstallé chaque minute et après chacun de
 * ces événements, et le panneau confirme son état toutes les 5 secondes (overlay-heartbeat).
 */
let overlayExpanded = false
function applyMouseMode(win: BrowserWindow): void {
  if (win.isDestroyed()) return
  if (overlayExpanded) win.setIgnoreMouseEvents(false)
  else win.setIgnoreMouseEvents(true, { forward: true })
}
/** Panneau replié : retire puis réinstalle l'écoute de la souris d'Electron (survol du bouton). */
function refreshMouseHook(win: BrowserWindow): void {
  if (win.isDestroyed() || overlayExpanded) return
  win.setIgnoreMouseEvents(true)
  win.setIgnoreMouseEvents(true, { forward: true })
}
/** Fenêtre remise au premier plan, au bon endroit, avec le bon état souris. */
function reassertWindow(win: BrowserWindow, reason: string): void {
  if (win.isDestroyed()) return
  diag('fenêtre réaffirmée', { reason, expanded: overlayExpanded })
  win.setBounds(windowBounds(settings.side))
  win.setAlwaysOnTop(true, 'screen-saver')
  win.moveTop()
  applyMouseMode(win)
  refreshMouseHook(win)
  relayoutPanel(win)
}

/**
 * Clics avalés : le survol marchait (boutons surlignés) mais aucun clic ne passait, alors que le
 * raccourci marchait (souvent après un démarrage de Windows, un verrouillage ou un écran mis en
 * veille). Cause, dans Chromium : les clics d'une page passent par une petite fenêtre Windows posée
 * sur elle (« fenêtre d'entrée »). Quand la fenêtre de l'app est jugée cachée (session verrouillée,
 * écran éteint, fenêtre recouverte), Chromium masque la fenêtre d'entrée ; avec backgroundThrottling
 * désactivé, il ne la réaffiche jamais. Les clics arrivent alors sur la fenêtre principale qui, ne
 * prenant jamais le focus (focusable: false), les jette (WM_MOUSEACTIVATE → MA_NOACTIVATEANDEAT) ;
 * les mouvements de la souris, eux, passent toujours.
 *
 * - Prévention : calcul d'occultation désactivé (en tête de fichier).
 * - Secours : WM_MOUSEACTIVATE n'arrive à la fenêtre principale que si un clic va être jeté (hors
 *   saisie au clavier, où la fenêtre peut prendre le focus). Le panneau est alors redimensionné
 *   d'un pixel puis remis : à chaque redimensionnement, Chromium replace et réaffiche la fenêtre
 *   d'entrée. Si un clic est encore jeté juste après, le panneau est rechargé. Le même
 *   redimensionnement suit un déverrouillage, un réveil, un changement d'écran et le raccourci.
 */
const WM_MOUSEACTIVATE = 0x0021
let relayoutAt = 0
let relayoutPending = false
let swallowedLoggedAt = 0
function relayoutPanel(win: BrowserWindow): void {
  if (win.isDestroyed() || relayoutPending) return
  relayoutAt = Date.now()
  relayoutPending = true
  const b = windowBounds(settings.side)
  win.setBounds({ ...b, height: b.height - 1 })
  setTimeout(() => {
    relayoutPending = false
    if (!win.isDestroyed()) win.setBounds(windowBounds(settings.side))
  }, 50)
}
function onMouseActivate(win: BrowserWindow, lParam: Buffer): void {
  if (keyboard) return
  const now = Date.now()
  // Déjà redimensionné il y a peu et toujours des clics jetés : panneau rechargé.
  const again = now - relayoutAt < 15000
  if (again || now - swallowedLoggedAt > 60000) {
    swallowedLoggedAt = now
    diag('clic avalé', {
      // Zone visée (1 : page) et bouton (513 : gauche), tels que Windows les donne.
      hit: lParam.length >= 4 ? lParam.readInt16LE(0) : null,
      button: lParam.length >= 4 ? lParam.readUInt16LE(2) : null,
      repair: again ? 'panneau rechargé' : 'panneau redimensionné'
    })
  }
  // Hors du traitement du message Windows en cours.
  setTimeout(() => (again ? recoverRenderer(win, 'clics avalés') : relayoutPanel(win)), 0)
}

/**
 * Panneau qui ne répond plus (plus de signe de vie depuis 45 secondes, page tombée, processus
 * graphique tombé) : il est rechargé. Au plus 3 fois en 10 minutes, pour ne pas tourner en boucle.
 */
const STALL_MS = 45000
let lastBeat = Date.now()
let recoveries: number[] = []
let quitting = false
function recoverRenderer(win: BrowserWindow, reason: string): void {
  if (win.isDestroyed() || quitting) return
  const now = Date.now()
  recoveries = recoveries.filter((t) => now - t < 10 * 60000)
  if (recoveries.length >= 3) return
  recoveries.push(now)
  diag('panneau rechargé', { reason })
  lastBeat = now
  overlayExpanded = false
  stopWatchingCursor()
  applyMouseMode(win)
  // Page figée : arrêtée de force, puis rechargée (render-process-gone) ; tombée : rechargée.
  if (win.webContents.isCrashed()) win.webContents.reload()
  else win.webContents.forcefullyCrashRenderer()
}

let settings: Settings = loadSettings()
setDebug(settings.debug)

/** Lancement au démarrage de Windows (uniquement pour l'app installée ou l'exe). */
function applyLoginItem(enabled: boolean): void {
  if (!app.isPackaged) return
  const exe = process.env['PORTABLE_EXECUTABLE_FILE'] || process.execPath
  app.setLoginItemSettings({ openAtLogin: enabled, path: exe })
}

const lcu = new LcuService()

/** Langue effective : réglage, ou en mode auto la langue du client LoL (sinon celle du système). */
let lang: Lang = 'fr'
function updateLang(): void {
  const next =
    settings.language === 'auto'
      ? langFromLocale(lcu.locale ?? (app.isReady() ? app.getLocale() : 'fr'))
      : settings.language
  setLang(next)
  if (next !== lang) {
    lang = next
    send('lang-update', next)
  }
}
let journal: JournalRecorder
const live = new LivePoller(() => ['GameStart', 'InProgress', 'Reconnect'].includes(lcu.phase))

function windowBounds(side: 'left' | 'right'): Electron.Rectangle {
  const area = screen.getPrimaryDisplay().workArea
  const height = Math.min(780, area.height - 40)
  return {
    width: WIDTH,
    height,
    x: side === 'left' ? area.x : area.x + area.width - WIDTH,
    y: area.y + Math.round((area.height - height) / 2)
  }
}

function send(channel: string, ...args: unknown[]): void {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send(channel, ...args)
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    ...windowBounds(settings.side),
    show: false,
    transparent: true,
    frame: false,
    alwaysOnTop: true,
    resizable: false,
    skipTaskbar: false,
    // Un clic dans l'overlay ne prend pas le focus au jeu (sinon, de retour dans le jeu, le premier
    // clic ne sert qu'à le réactiver). Le clavier n'est pris que pour écrire (voir set-keyboard).
    focusable: false,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: true,
      contextIsolation: true,
      backgroundThrottling: false
    }
  })

  // Niveau le plus haut pour rester visible au-dessus du jeu en mode "Sans bordures".
  mainWindow.setAlwaysOnTop(true, 'screen-saver')
  mainWindow.setVisibleOnAllWorkspaces(true)
  mainWindow.setIgnoreMouseEvents(true, { forward: true })
  // (une fenêtre qui ne prend pas le focus est retirée de la barre des tâches : on l'y remet.)
  mainWindow.setSkipTaskbar(false)

  mainWindow.on('ready-to-show', () => mainWindow?.showInactive())
  if (process.platform === 'win32') {
    const w = mainWindow
    w.hookWindowMessage(WM_MOUSEACTIVATE, (_wParam, lParam) => onMouseActivate(w, lParam))
  }
  mainWindow.on('closed', () => (mainWindow = null))
  const win = mainWindow
  win.webContents.on('did-finish-load', () => (lastBeat = Date.now()))
  win.webContents.on('render-process-gone', (_e, details) => {
    diag('page tombée', details)
    if (quitting || win.isDestroyed()) return
    lastBeat = Date.now()
    setTimeout(() => {
      if (!win.isDestroyed() && !quitting) win.webContents.reload()
    }, 300)
  })
  win.webContents.on('unresponsive', () => diag('page sans réponse'))
  win.webContents.on('responsive', () => diag('page de nouveau active'))

  mainWindow.webContents.setWindowOpenHandler((details) => {
    if (details.url.startsWith('https://')) void shell.openExternal(details.url)
    return { action: 'deny' }
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    void mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    void mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

function registerIpc(): void {
  ipcMain.handle('get-initial-state', () => ({
    lang,
    status: lcu.status,
    phase: lcu.phase,
    draft: lcu.draft,
    queue: lcu.queue
  }))

  ipcMain.handle('apply-runes', (_e, payload: RunePagePayload) =>
    lcu.applyRunePage(payload, settings.replaceActivePageIfFull)
  )

  ipcMain.handle('apply-item-set', (_e, payload: ItemSetPayload) => lcu.applyItemSet(payload))

  ipcMain.handle(
    'get-recommended-runes',
    (_e, championId: number, position: string, mapId?: number) =>
      lcu.getRecommendedRunes(championId, position, Number(mapId) || 11)
  )
  ipcMain.handle('get-riot-start', (_e, alias: string) => getRiotStart(String(alias)))
  ipcMain.handle('get-mode-sources', (_e, req: ModeSourcesRequest) => getModeSources(req))

  ipcMain.handle('get-champion-pool', () => lcu.getChampionPool())
  ipcMain.handle('get-ranked-tier', () => lcu.getRankedTier())

  ipcMain.handle('get-app-info', () => ({ version: app.getVersion(), update: getUpdateStatus() }))
  ipcMain.on('check-for-updates', () => checkForUpdates())
  ipcMain.on('install-update', () => installUpdate())

  ipcMain.handle('get-settings', () => settings)

  ipcMain.handle('save-settings', (_e, next: Settings) => {
    const previousSide = settings.side
    const previousStartup = settings.launchAtStartup
    const previousToken = settings.updateToken
    settings = saveSettings(next)
    if (settings.updateToken !== previousToken) {
      setUpdateToken(settings.updateToken)
      checkForUpdates()
    }
    setDebug(settings.debug)
    updateLang()
    if (settings.launchAtStartup !== previousStartup) applyLoginItem(settings.launchAtStartup)
    if (mainWindow && settings.side !== previousSide)
      mainWindow.setBounds(windowBounds(settings.side))
    return settings
  })

  ipcMain.handle('fetch-meta-override', async (_e, url: string) => {
    if (!/^https:\/\//i.test(url))
      return { ok: false, error: tr('URL https:// requise', 'https:// URL required') }
    const get = async (from: string): Promise<{ ok: boolean; text?: string; error?: string }> => {
      const controller = new AbortController()
      const timeout = setTimeout(() => controller.abort(), 8000)
      try {
        const res = await net.fetch(from, { signal: controller.signal })
        if (!res.ok) return { ok: false, error: `HTTP ${res.status}` }
        // Texte transmis tel quel, lu par la page (preload) : lire puis copier un objet de 8 Mo ici
        // bloquait le processus principal près d'une seconde (voir applyMouseMode).
        const text = await res.text()
        const t = text.trim()
        if (!t.startsWith('{') || !t.endsWith('}')) return { ok: false, error: 'JSON ?' }
        return { ok: true, text }
      } catch (error) {
        return { ok: false, error: String((error as Error)?.message ?? error) }
      } finally {
        clearTimeout(timeout)
      }
    }
    // Méta officielle : branche meta, sinon la copie quotidienne de la branche main.
    let res = await get(url)
    const fallback = metaFallbackUrl(url)
    if (!res.ok && fallback) {
      const second = await get(fallback)
      if (second.ok) res = second
    }
    if (res.ok && res.text) saveMetaText(url, res.text)
    return res
  })

  ipcMain.handle('get-cached-meta', async (_e, url: string) => {
    const fallback = metaFallbackUrl(String(url))
    return (await loadMetaText(String(url))) ?? (fallback ? await loadMetaText(fallback) : null)
  })

  // Après-partie.
  // Le journal enregistré pendant la partie est joint : le renderer le rattache si les champions
  // correspondent à la partie récupérée.
  const withJournal = (raw: RawPostGame | null): RawPostGame | null =>
    raw ? { ...raw, journal: journal.latest() } : null
  ipcMain.handle('wait-finished-game', async (_e, sinceMs: number) =>
    withJournal(await lcu.waitForFinishedGame(Number(sinceMs) || 0))
  )
  ipcMain.handle('get-recent-games', (_e, count: number) => lcu.getRecentGames(Number(count) || 20))
  ipcMain.handle('get-game-details', async (_e, gameId: number) =>
    withJournal(await lcu.getGameDetails(Number(gameId)))
  )
  ipcMain.handle('list-reports', () => listReports())
  ipcMain.handle('save-report', (_e, gameId: number, facts: unknown) =>
    saveReport(Number(gameId), facts)
  )
  // Journal des conseils affichés (vérification de l'app sur les vraies parties).
  ipcMain.on('log-advice', (_e, entry: unknown) => appendAdvice(entry))
  ipcMain.handle('get-quest-state', () => loadQuestState())
  ipcMain.handle('save-quest-state', (_e, state: unknown) => saveQuestState(state))
  ipcMain.on('open-reports-folder', () => {
    const dir = reportsDir()
    fs.mkdirSync(dir, { recursive: true })
    void shell.openPath(dir)
  })

  ipcMain.on('set-overlay-mode', (event, expanded: boolean) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (!win) return
    overlayExpanded = !!expanded
    applyMouseMode(win)
    if (overlayExpanded) watchCursor(win)
    else {
      stopWatchingCursor()
      setKeyboard(win, false)
    }
  })

  // Signe de vie du panneau (toutes les 5 secondes), avec son état : s'il ne correspond pas à celui
  // de la fenêtre (panneau ouvert, fenêtre qui laisse passer les clics…), la fenêtre est corrigée.
  ipcMain.on('overlay-heartbeat', (event, expanded: boolean) => {
    lastBeat = Date.now()
    const win = BrowserWindow.fromWebContents(event.sender)
    if (!win || !!expanded === overlayExpanded) return
    diag('état désynchronisé, corrigé', { page: !!expanded, fenetre: overlayExpanded })
    overlayExpanded = !!expanded
    applyMouseMode(win)
    if (overlayExpanded) watchCursor(win)
    else stopWatchingCursor()
  })

  // Champ de saisie (recherche, réglages) : la fenêtre prend le clavier le temps d'écrire, puis
  // le rend au jeu.
  ipcMain.on('set-keyboard', (event, on: boolean) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (win) setKeyboard(win, !!on)
  })

  ipcMain.on('close-app', () => app.quit())
}

app.whenReady().then(() => {
  electronApp.setAppUserModelId('com.tactique.analyzer')
  app.on('browser-window-created', (_, window) => optimizer.watchWindowShortcuts(window))

  journal = new JournalRecorder()
  updateLang()
  registerIpc()
  createWindow()

  lcu.on('status', (s) => send('lcu-status', s))
  lcu.on('phase', (p) => send('lcu-phase-update', p))
  lcu.on('draft', (d) => send('lcu-draft-update', d))
  lcu.on('queue', (q) => send('lcu-queue-update', q))
  lcu.on('locale', () => updateLang())
  live.on('update', (d) => {
    journal.update(d)
    send('live-update', d)
  })
  lcu.start()
  live.start()
  applyLoginItem(settings.launchAtStartup)
  initUpdater((s) => send('update-status', s), settings.updateToken)

  // Raccourci global : épingler / masquer le panneau sans passer la souris dessus. Il sert aussi de
  // secours : la fenêtre est remise d'aplomb, et le panneau rechargé s'il ne répond plus.
  globalShortcut.register(TOGGLE_SHORTCUT, () => {
    if (mainWindow) {
      if (Date.now() - lastBeat > 10000) recoverRenderer(mainWindow, 'raccourci, panneau muet')
      else reassertWindow(mainWindow, 'raccourci')
    }
    send('toggle-pin')
  })

  diag('démarrage', { version: app.getVersion() })
  // État souris réappliqué (3 s), suivi de la souris réinstallé (1 min), panneau surveillé (5 s).
  setInterval(() => mainWindow && applyMouseMode(mainWindow), 3000)
  setInterval(() => mainWindow && refreshMouseHook(mainWindow), 60000)
  setInterval(() => {
    if (mainWindow && Date.now() - lastBeat > STALL_MS)
      recoverRenderer(mainWindow, 'plus de signe de vie')
  }, 5000)
  // Processus principal bloqué : noté, et suivi de la souris réinstallé (Windows a pu le retirer).
  let tickAt = Date.now()
  setInterval(() => {
    const now = Date.now()
    const lag = now - tickAt - 1000
    tickAt = now
    if (lag > 500 && lag < 60000) {
      diag('processus principal bloqué', { ms: lag })
      if (mainWindow) refreshMouseHook(mainWindow)
    }
  }, 1000)
  // Veille, verrouillage, écrans : fenêtre remise d'aplomb.
  powerMonitor.on('suspend', () => diag('mise en veille'))
  powerMonitor.on('lock-screen', () => diag('session verrouillée'))
  for (const ev of ['resume', 'unlock-screen'] as const)
    powerMonitor.on(ev as 'resume', () => {
      lastBeat = Date.now()
      if (mainWindow) reassertWindow(mainWindow, ev)
    })
  for (const ev of ['display-added', 'display-removed', 'display-metrics-changed'] as const)
    screen.on(ev as 'display-added', () => mainWindow && reassertWindow(mainWindow, ev))
  app.on('child-process-gone', (_e, details) => {
    diag('processus secondaire tombé', details)
    if (details.type === 'GPU' && mainWindow) {
      const win = mainWindow
      setTimeout(() => recoverRenderer(win, 'processus graphique tombé'), 1000)
    }
  })

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('before-quit', () => (quitting = true))

app.on('will-quit', () => {
  globalShortcut.unregisterAll()
  lcu.stop()
  live.stop()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
