import { app } from 'electron'
import * as fs from 'fs'
import * as path from 'path'
import type { ActionResult } from '../shared/types'
import { debugLog } from './logger'

// Quêtes (édition personnelle) : progression enregistrée dans le dossier de données de l'app.
// Écriture dans un fichier temporaire puis renommage : un arrêt brutal ne laisse jamais un
// fichier à moitié écrit (la progression ne se perd pas).

function file(): string {
  return path.join(app.getPath('userData'), 'quetes.json')
}

export function loadQuestState(): unknown {
  try {
    return JSON.parse(fs.readFileSync(file(), 'utf-8'))
  } catch {
    return null
  }
}

export function saveQuestState(state: unknown): ActionResult {
  try {
    const target = file()
    const tmp = `${target}.tmp`
    fs.mkdirSync(path.dirname(target), { recursive: true })
    fs.writeFileSync(tmp, JSON.stringify(state))
    fs.renameSync(tmp, target)
    return { success: true }
  } catch (error) {
    debugLog('quests', { saveError: String(error) })
    return { success: false, error: String((error as Error)?.message ?? error) }
  }
}
