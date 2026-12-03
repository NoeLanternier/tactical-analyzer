import type { RiotStartBundles } from './types'

// Lecture des départs de la boutique dans un fichier de champion du jeu (format CommunityDragon).

/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Départs de la boutique, pour chaque carte et mode du jeu, par poste (null : tous les postes).
 * L'app ne se sert que de ceux de la Faille (voir riotStartFor).
 */
export function extractRiotStart(bin: any): RiotStartBundles {
  const out: RiotStartBundles = []
  for (const v of Object.values<any>(bin ?? {})) {
    if (v?.__type !== 'ItemRecommendationOverrideSet' || !Array.isArray(v.mOverrides)) continue
    for (const o of v.mOverrides) {
      if (!Array.isArray(o?.StartingItemBundles)) continue
      const bundles = o.StartingItemBundles.map((b: any) =>
        (Array.isArray(b?.items) ? b.items : [])
          .map((x: unknown) => Number(String(x).replace(/^Items\//, '')))
          .filter((id: number) => Number.isFinite(id) && id > 0)
      ).filter((b: number[]) => b.length > 0)
      if (!bundles.length) continue
      for (const ctx of o.mOverrideContexts ?? []) {
        const map = Number(ctx?.mMapID)
        const mode = typeof ctx?.mModeNameStringId === 'string' ? ctx.mModeNameStringId : ''
        if (!map || !mode) continue
        out.push({
          position: typeof ctx.mPosition === 'string' ? ctx.mPosition : null,
          map,
          mode,
          bundles
        })
      }
    }
  }
  return out
}

/** Départs de la Faille de l'invocateur (entrées sans carte : anciennes copies de la Faille). */
export function riotStartFor(all: RiotStartBundles): RiotStartBundles {
  return all.filter((b) => b.map === undefined || (b.map === 11 && b.mode === 'CLASSIC'))
}
/* eslint-enable @typescript-eslint/no-explicit-any */
