import { app, net } from 'electron'
import { RIOT_COMPLIANT } from '../shared/edition'
import { FORM_TRANSFORMS, GAME_MODES, previousPatch, statsPatch } from '../shared/gameModes'
import type { AugmentRaw, ModeSources, ModeSourcesRequest } from '../shared/types'
import { loadMetaCache, saveMetaCache } from './metaCache'
import { debugLog } from './logger'

/* eslint-disable @typescript-eslint/no-explicit-any */

// Builds des modes (édition personnelle) : statistiques lues sur les sites qui les publient, au
// moment de la sélection et pour ce champion seulement, gardées une demi-journée.
// - U.GG : fichiers de statistiques de ses pages (objets, runes, sorts, compétences) et classement
//   des augments d'ARAM Mayhem par champion ;
// - OP.GG : son accès officiel pour les outils (serveur MCP), qui couvre l'ARAM ;
// - CommunityDragon : noms et icônes des augments (données du jeu).
// Rien n'est republié : l'app condense ces données pour le joueur, sur sa machine.

const HALF_DAY = 12 * 3600 * 1000
const TIMEOUT = 8000
const UGG = 'https://stats2.u.gg/lol/1.5'
const UGG_STATIC = 'https://static.bigbrain.gg/custom-aram-mayhem'
const OPGG_MCP = 'https://mcp-api.op.gg/mcp'
const CDRAGON = 'https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global'

async function fetchText(
  url: string,
  init: RequestInit = {}
): Promise<{ status: number; text: string; headers: Headers }> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT)
  try {
    const res = await net.fetch(url, { ...init, signal: controller.signal })
    return { status: res.status, text: await res.text(), headers: res.headers }
  } finally {
    clearTimeout(timer)
  }
}

/** Copie locale encore fraîche, sinon null. */
function fresh<T>(key: string, maxAge = HALF_DAY): T | null {
  const c = loadMetaCache(key)
  return c && Date.now() - Date.parse(c.savedAt) < maxAge ? (c.data as T) : null
}

/**
 * Statistiques U.GG du champion : patch du jeu, sinon le précédent (début de patch). `kind` :
 * « overview » (toutes les parties) ou « ct-overview » (une forme du champion, `champKey` valant
 * alors forme × 100 000 + clé du champion).
 */
async function ugg(
  mode: string,
  champKey: number,
  version: string,
  kind: 'overview' | 'ct-overview' = 'overview'
): Promise<ModeSources['ugg']> {
  let patch = statsPatch(version)
  for (let i = 0; patch && i < 2; i++, patch = previousPatch(patch)) {
    const url = `${UGG}/${kind}/${patch}/${mode}/${champKey}/1.5.0.json`
    const cached = fresh<unknown>(url)
    if (cached) return { patch, data: cached }
    const res = await fetchText(url)
    // Fichier absent (mode fermé ou patch pas encore publié) : 403 ou 404.
    if (res.status === 403 || res.status === 404) continue
    if (res.status !== 200) throw new Error(`HTTP ${res.status}`)
    const data = JSON.parse(res.text)
    saveMetaCache(url, data)
    return { patch, data }
  }
  return null
}

/** Classement U.GG des augments d'ARAM Mayhem pour ce champion. */
async function mayhem(champKey: number, version: string): Promise<ModeSources['mayhem']> {
  let patch = statsPatch(version)
  for (let i = 0; patch && i < 2; i++, patch = previousPatch(patch)) {
    const url = `${UGG_STATIC}/${patch}/tierlist-per-champion-augments-rarity-${patch}/tierlist-augments-${champKey}-${patch}.json`
    const cached = fresh<unknown>(url)
    if (cached) return { patch, data: cached }
    const res = await fetchText(url)
    if (res.status === 403 || res.status === 404) continue
    if (res.status !== 200) throw new Error(`HTTP ${res.status}`)
    const data = JSON.parse(res.text)
    saveMetaCache(url, data)
    return { patch, data }
  }
  return null
}

// --- OP.GG (serveur MCP officiel) -----------------------------------------------------------

const OPGG_FIELDS = [
  'data.summary.average_stats.{play,win_rate}',
  'data.runes.{primary_page_id,primary_rune_ids[],secondary_page_id,secondary_rune_ids[],stat_mod_ids[],play,win}',
  'data.summoner_spells.{ids[],play,win}',
  'data.starter_items.{ids[],play,win}',
  'data.core_items.{ids[],play,win}',
  'data.boots.{ids[],play,win}',
  'data.fourth_items[].{ids[],play,win}',
  'data.fifth_items[].{ids[],play,win}',
  'data.sixth_items[].{ids[],play,win}',
  'data.last_items[].{ids[],play,win}',
  'data.skills.{order[],play,win}',
  'data.skill_masteries.{ids[],play,win}'
]

let session: string | null = null
let nextId = 1

/** Réponse JSON-RPC (JSON, ou flux « text/event-stream » d'un seul message). */
function rpcBody(text: string): any {
  const t = text.trim()
  if (t.startsWith('{')) return JSON.parse(t)
  const data = t
    .split('\n')
    .filter((l) => l.startsWith('data:'))
    .map((l) => l.slice(5).trim())
    .pop()
  return data ? JSON.parse(data) : null
}

async function rpc(body: object): Promise<{ status: number; json: any; session: string | null }> {
  const res = await fetchText(OPGG_MCP, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      accept: 'application/json, text/event-stream',
      'mcp-protocol-version': '2025-06-18',
      ...(session ? { 'mcp-session-id': session } : {})
    },
    body: JSON.stringify(body)
  })
  return {
    status: res.status,
    json: res.text ? rpcBody(res.text) : null,
    session: res.headers.get('mcp-session-id')
  }
}

async function openSession(): Promise<void> {
  session = null
  const init = await rpc({
    jsonrpc: '2.0',
    id: nextId++,
    method: 'initialize',
    params: {
      protocolVersion: '2025-06-18',
      capabilities: {},
      clientInfo: { name: 'AnalyseurTactique', version: app.getVersion() }
    }
  })
  if (init.status !== 200 || !init.json?.result) throw new Error(`HTTP ${init.status}`)
  session = init.session
  await rpc({ jsonrpc: '2.0', method: 'notifications/initialized' })
}

/** Analyse OP.GG du champion dans ce mode (texte renvoyé par le serveur), sinon null. */
async function opgg(mode: string, champId: string): Promise<ModeSources['opgg']> {
  const key = `opgg:${mode}:${champId}`
  const cached = fresh<string>(key)
  if (cached) return { text: cached }
  const call = (): Promise<{ status: number; json: any }> =>
    rpc({
      jsonrpc: '2.0',
      id: nextId++,
      method: 'tools/call',
      params: {
        name: 'lol_get_champion_analysis',
        arguments: {
          champion: champId.toUpperCase(),
          game_mode: mode,
          // L'ARAM n'a pas de poste : OP.GG demande quand même un poste valide, sans effet.
          position: 'top',
          lang: 'en_US',
          desired_output_fields: OPGG_FIELDS,
          client_app: `AnalyseurTactique/${app.getVersion()}`,
          user_intent: `${mode} build for ${champId}`
        }
      }
    })
  if (!session) await openSession()
  let res = await call()
  // Session expirée côté serveur : une nouvelle, une fois.
  if (res.status === 400 || res.status === 404) {
    await openSession()
    res = await call()
  }
  const result = res.json?.result
  if (!result || result.isError) {
    const msg = String(res.json?.error?.message ?? result?.content?.[0]?.text ?? res.status)
    throw new Error(msg.slice(0, 120))
  }
  const text = String(result.content?.[0]?.text ?? '')
  if (!text) return null
  saveMetaCache(key, text)
  return { text }
}

// --- Noms et icônes des augments (CommunityDragon) ------------------------------------------

async function augments(): Promise<AugmentRaw[] | null> {
  const key = `${CDRAGON}/augments-v1`
  const cached = fresh<AugmentRaw[]>(key, 3 * 24 * 3600 * 1000)
  if (cached) return cached
  const load = async (lang: string): Promise<any[]> => {
    const res = await fetchText(`${CDRAGON}/${lang}/v1/cherry-augments.json`)
    if (res.status !== 200) throw new Error(`HTTP ${res.status}`)
    const list = JSON.parse(res.text)
    return Array.isArray(list) ? list : []
  }
  const [fr, en] = await Promise.all([load('fr_fr'), load('default')])
  const frName = new Map(fr.map((a) => [Number(a.id), String(a.nameTRA ?? '')]))
  const out: AugmentRaw[] = en
    .filter((a) => Number(a.id) > 0)
    .map((a) => ({
      id: Number(a.id),
      en: String(a.nameTRA ?? ''),
      fr: frName.get(Number(a.id)) || String(a.nameTRA ?? ''),
      rarity: String(a.rarity ?? ''),
      icon: String(a.augmentSmallIconPath ?? '')
    }))
  saveMetaCache(key, out)
  return out
}

/** Toutes les sources du build d'un champion dans un mode. Édition personnelle seulement. */
export async function getModeSources(req: ModeSourcesRequest): Promise<ModeSources | null> {
  if (RIOT_COMPLIANT) return null
  const mode = GAME_MODES[req.mode]
  if (!mode || !req.champKey || !req.champId) return null
  const errors: string[] = []
  const guard = async <T>(name: string, f: () => Promise<T>): Promise<T | null> => {
    try {
      return await f()
    } catch (error) {
      const msg = `${name} : ${String((error as Error)?.message ?? error)}`
      errors.push(msg)
      debugLog('modeSources', { mode: req.mode, champ: req.champId, error: msg })
      return null
    }
  }
  // Champion à formes (Kayn) : build de chaque forme, à part.
  const transforms = mode.ugg ? (FORM_TRANSFORMS[req.champId] ?? []) : []
  const formsP = Promise.all(
    transforms.map((n) =>
      guard('U.GG formes', () =>
        ugg(mode.ugg!, n * 100000 + req.champKey, req.version, 'ct-overview')
      ).then((r) => (r ? { transform: n, ...r } : null))
    )
  )
  const [u, o, m, a] = await Promise.all([
    mode.ugg ? guard('U.GG', () => ugg(mode.ugg!, req.champKey, req.version)) : null,
    mode.opgg ? guard('OP.GG', () => opgg(mode.opgg!, req.champId)) : null,
    mode.augments === 'mayhem'
      ? guard('U.GG augments', () => mayhem(req.champKey, req.version))
      : null,
    mode.augments ? guard('CommunityDragon', augments) : null
  ])
  const forms = (await formsP).filter((f): f is NonNullable<typeof f> => !!f)
  return { ugg: u, opgg: o, mayhem: m, augments: a, forms: forms.length ? forms : null, errors }
}
