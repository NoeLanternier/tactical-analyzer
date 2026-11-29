import { app } from 'electron'
import * as fs from 'fs'
import * as path from 'path'

// Journal de fonctionnement de l'overlay, toujours actif et petit : ce qui peut figer le panneau
// (fenêtre qui ne reçoit plus les clics, page qui ne répond plus, processus graphique tombé, mise en
// veille, verrouillage, changement d'écran…) et ce que l'app a fait pour le réparer. Fichier
// diagnostic.log dans le dossier de données de l'application ; au-delà de 512 Ko, il devient
// diagnostic.old.log et un nouveau commence. Écriture en arrière-plan : il ne bloque jamais rien.

const MAX_SIZE = 512 * 1024
let file: string | null = null
let size = -1

export function diag(event: string, data?: unknown): void {
  try {
    file ??= path.join(app.getPath('userData'), 'diagnostic.log')
    if (size < 0) size = fs.existsSync(file) ? fs.statSync(file).size : 0
    if (size > MAX_SIZE) {
      fs.renameSync(file, file.replace(/\.log$/, '.old.log'))
      size = 0
    }
    const line =
      JSON.stringify({
        t: new Date().toISOString(),
        event,
        ...(data === undefined ? {} : { data })
      }) + '\n'
    size += Buffer.byteLength(line)
    fs.appendFile(file, line, () => {})
  } catch {
    // Le journal ne doit jamais faire planter l'application.
  }
}
