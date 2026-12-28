import { useEffect, useRef } from 'react'
import type { AdviceLogEntry } from '../../../shared/types'

/**
 * Journal des conseils affichés : le conseil est envoyé au processus principal chaque fois qu'il
 * change (fichier journal-conseils.jsonl du dossier de l'app), pour vérifier l'app après coup sur
 * les vraies parties. `data` : identifiants seulement, sans le temps de jeu (sinon il changerait à
 * chaque relevé) ; null : rien à enregistrer.
 */
export function useAdviceLog(
  kind: AdviceLogEntry['kind'],
  data: Record<string, unknown> | null,
  phase: string,
  gameTime?: number
): void {
  const last = useRef('')
  const key = data ? JSON.stringify(data) : ''
  useEffect(() => {
    if (!key || key === last.current) return
    last.current = key
    window.api.logAdvice?.({
      at: Date.now(),
      phase,
      ...(gameTime !== undefined ? { gameTime } : {}),
      kind,
      data: JSON.parse(key)
    })
    // Seul un changement du conseil compte (phase et temps de jeu notés au moment de l'envoi).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
}
