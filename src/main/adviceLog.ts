import { app } from 'electron'
import * as fs from 'fs'
import * as path from 'path'
import type { AdviceLogEntry } from '../shared/types'

// Journal des conseils affichés : runes envoyées, draft, build, plan d'objets et postes des deux
// équipes, une ligne JSON par changement (journal-conseils.jsonl, dans le dossier de l'app). Il sert
// à vérifier l'app après coup sur les vraies parties : les bilans gardent ce qui s'est passé, pas ce
// que l'app conseillait.

/** Au-delà, l'ancien journal devient journal-conseils.old.jsonl (le précédent est remplacé). */
const MAX_BYTES = 8 * 1024 * 1024

export function adviceLogFile(): string {
  return path.join(app.getPath('userData'), 'journal-conseils.jsonl')
}

const KINDS = new Set(['draft', 'runes', 'build', 'plan', 'roles'])

export function appendAdvice(entry: unknown): void {
  try {
    const e = entry as AdviceLogEntry
    if (!e || typeof e !== 'object' || !KINDS.has(e.kind) || typeof e.at !== 'number') return
    const line = JSON.stringify({
      at: e.at,
      phase: String(e.phase ?? ''),
      ...(typeof e.gameTime === 'number' ? { gameTime: Math.round(e.gameTime) } : {}),
      kind: e.kind,
      data: e.data ?? {}
    })
    if (line.length > 20000) return
    const file = adviceLogFile()
    try {
      if (fs.statSync(file).size > MAX_BYTES)
        fs.renameSync(file, file.replace(/\.jsonl$/, '.old.jsonl'))
    } catch {
      // (pas encore de journal)
    }
    fs.appendFileSync(file, line + '\n')
  } catch {
    // Le journal ne doit jamais faire planter l'application.
  }
}
