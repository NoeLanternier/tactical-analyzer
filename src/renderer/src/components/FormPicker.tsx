import type { ReactElement } from 'react'
import type { FormKey } from '../data/junglers'
import { formName, formsOf, type FormInfo } from '../engine/forms'
import { fmtPct, tr } from '../../../shared/i18n'
import { FORM_TONE } from './formTone'

// Champion à formes (Kayn) : boutons pour choisir sa forme.

/**
 * Un bouton par forme (la forme suivie en couleur, avec sa probabilité quand elle est prévue) ;
 * cliquer la choisit, recliquer la forme choisie revient au choix automatique.
 */
export function FormButtons({
  champId,
  current,
  picked,
  probs,
  onPick
}: {
  champId: string | undefined
  /** Forme suivie (null : pas encore prise, aucune en couleur). */
  current: FormKey | null
  /** Forme choisie par le joueur (null : automatique). */
  picked: FormKey | null
  probs?: Partial<Record<FormKey, number>>
  onPick: (form: FormKey | null) => void
}): ReactElement | null {
  const forms = formsOf(champId)
  if (!forms) return null
  return (
    <div className="flex items-center gap-1">
      {forms.map((f: FormInfo) => {
        const tone = FORM_TONE[f.tone]
        const p = probs?.[f.key]
        return (
          <button
            key={f.key}
            onClick={() => onPick(picked === f.key ? null : f.key)}
            title={tr(
              `Build ${formName(f)} : jauge remplie par les ${f.fill[0]}`,
              `${formName(f)} build: gauge filled by ${f.fill[1]}`
            )}
            className={`flex flex-1 items-center justify-center gap-1 rounded border px-1.5 py-1 text-[10px] font-semibold ${f.key === current ? tone.on : tone.off}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${tone.dot}`} />
            {formName(f)}
            {p !== undefined && <span className="font-normal opacity-80">{fmtPct(p)}</span>}
          </button>
        )
      })}
      {picked && (
        <button
          onClick={() => onPick(null)}
          className="rounded border border-white/10 px-1.5 py-1 text-[10px] text-slate-400 hover:text-slate-200"
        >
          auto
        </button>
      )}
    </div>
  )
}
