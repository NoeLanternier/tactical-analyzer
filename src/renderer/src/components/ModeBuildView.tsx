import type { ReactElement, ReactNode } from 'react'
import { LoaderCircle, Send, TriangleAlert } from 'lucide-react'
import type { TactiqueState } from '../hooks/useTactique'
import type { ModeBuildState } from '../hooks/useModeBuild'
import { GAME_MODES } from '../../../shared/gameModes'
import { fmtNumber, fmtPct, getLang, tr } from '../../../shared/i18n'
import { augmentIcon, type ModeBuild, type Txt } from '../engine/modeBuild'
import { champIcon, spellIcon, type GameData } from '../engine/gameData'
import { shardName } from '../engine/runes'
import { SUMMONER_SPELLS, spellName } from '../data/spells'
import { Card, Chip, ItemIcon, RuneIcon } from './ui'
import { SyncBadge } from './BuildTab'
import { FormButtons } from './FormPicker'
import { FORM_TONE } from './formTone'
import { formInfo, formLabel, formName } from '../engine/forms'

// Build des modes hors Faille (édition personnelle) : U.GG et OP.GG mis en commun et corrigés.

const txt = (x: Txt): string => (getLang() === 'en' ? x[1] : x[0])

const RARITY: Record<string, [string, string, string]> = {
  kPrismatic: ['Prismatiques', 'Prismatic', 'text-fuchsia-300'],
  kGold: ['Or', 'Gold', 'text-amber-300'],
  kSilver: ['Argent', 'Silver', 'text-slate-300']
}

/** Pastille « les deux sites » ou nom du site retenu. */
function Agree({ agree, from }: { agree: boolean; from?: string[] }): ReactElement {
  return agree ? (
    <Chip tone="green">{tr('les 2 sites', 'both sites')}</Chip>
  ) : (
    <Chip>{from?.length ? from.join(' + ') : tr('un site', 'one site')}</Chip>
  )
}

function SendButton({ onClick, label }: { onClick: () => void; label: string }): ReactElement {
  return (
    <button
      onClick={onClick}
      className="flex items-center gap-1 rounded border border-lolblue/40 px-1.5 py-0.5 text-[10px] text-lolblue hover:bg-lolblue/10"
    >
      <Send size={10} /> {label}
    </button>
  )
}

/** Icône d'objet avec un point vert quand les deux sites le proposent. */
function Item({
  gd,
  id,
  agree,
  size = 28
}: {
  gd: GameData
  id: number
  agree?: boolean
  size?: number
}): ReactElement | null {
  const it = gd.items.get(id)
  if (!it) return null
  return (
    <div className="relative">
      <ItemIcon item={it} version={gd.version} size={size} />
      {agree && (
        <span
          title={tr('Proposé par les deux sites', 'Suggested by both sites')}
          className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full border border-black bg-emerald-400"
        />
      )}
    </div>
  )
}

function Row({ label, children }: { label: string; children: ReactNode }): ReactElement {
  return (
    <div className="flex items-start gap-2">
      <span className="w-16 shrink-0 pt-1.5 text-[10px] text-slate-500">{label}</span>
      <div className="flex flex-1 flex-wrap items-center gap-1">{children}</div>
    </div>
  )
}

function Runes({ gd, b, m }: { gd: GameData; b: ModeBuild; m: ModeBuildState }): ReactElement {
  const r = b.runes!
  const runes = r.value.perks.map((id) => gd.runes.get(id)).filter((x) => !!x)
  const primary = gd.runeTrees.find((x) => x.id === r.value.primary)
  const sub = gd.runeTrees.find((x) => x.id === r.value.sub)
  return (
    <Card
      title="Runes"
      right={
        <div className="flex items-center gap-1.5">
          <Agree agree={r.agree} from={r.from} />
          <SyncBadge sync={m.runeSync} okText={tr('page envoyée', 'page sent')} />
          <SendButton onClick={m.sendRunes} label={tr('Envoyer', 'Send')} />
        </div>
      }
    >
      {runes.length === 6 && (
        <div className="flex items-center gap-2">
          <RuneIcon rune={runes[0]} size={38} keystone />
          <div className="flex flex-1 flex-col gap-1">
            <div className="flex items-center gap-1">
              {runes.slice(1, 4).map((x) => (
                <RuneIcon key={x.id} rune={x} />
              ))}
              <span className="mx-1 h-4 w-px bg-white/15" />
              {runes.slice(4, 6).map((x) => (
                <RuneIcon key={x.id} rune={x} size={18} />
              ))}
            </div>
            <div className="text-[10px] text-slate-400">
              {runes[0].label} · {primary?.label} / {sub?.label}
            </div>
          </div>
        </div>
      )}
      <div className="mt-2 text-[10px] leading-relaxed text-slate-400">
        {tr('Fragments', 'Shards')}: {r.value.shards.map((s) => shardName(s)).join(' · ')}
      </div>
      {m.runeSync.state === 'error' && (
        <p className="mt-2 text-[10px] leading-snug text-red-300">{m.runeSync.message}</p>
      )}
    </Card>
  )
}

function Items({
  gd,
  b,
  m,
  champId
}: {
  gd: GameData
  b: ModeBuild
  m: ModeBuildState
  champId?: string
}): ReactElement {
  // Forme pas encore prise : suite de la forme probable.
  const pendingInfo = m.form?.pending ? formInfo(champId, m.form.branches[0].key) : null
  const order = [
    ...b.core.map((c) => ({ ...c, kind: 'core' })),
    ...(b.boots ? [{ ...b.boots, kind: 'boots' }] : []),
    ...b.later.map((c) => ({ ...c, kind: 'later' }))
  ]
  return (
    <Card
      title={
        pendingInfo
          ? `${tr('Objets', 'Items')} · ${tr('suite si', 'then if')} ${formName(pendingInfo)}`
          : tr('Objets', 'Items')
      }
      right={
        <div className="flex items-center gap-1.5">
          <SyncBadge sync={m.itemSetSync} okText={tr('dans la boutique', 'in the shop')} />
          <SendButton onClick={m.sendItemSet} label={tr('Envoyer', 'Send')} />
        </div>
      }
    >
      <div className="flex flex-col gap-2">
        {b.start && (
          <Row label={tr('Départ', 'Start')}>
            {b.start.value.map((id, i) => (
              <Item key={`${id}-${i}`} gd={gd} id={id} agree={b.start!.agree} size={24} />
            ))}
          </Row>
        )}
        {order.length > 0 && (
          <Row label={tr('Ordre', 'Order')}>
            {order.map((x, i) => (
              <div key={x.id} className="flex items-center gap-1">
                {i > 0 && <span className="text-[10px] text-slate-600">›</span>}
                <Item gd={gd} id={x.id} agree={x.agree} />
              </div>
            ))}
          </Row>
        )}
        {b.situational.length > 0 && (
          <Row label={tr('Selon partie', 'Situational')}>
            {b.situational.map((id) => (
              <Item key={id} gd={gd} id={id} size={24} />
            ))}
          </Row>
        )}
      </div>
      {b.sources.length > 1 && (
        <p className="mt-2 flex items-center gap-1 text-[9px] text-slate-500">
          <span className="h-2 w-2 rounded-full bg-emerald-400" />
          {tr('proposé par les deux sites', 'suggested by both sites')}
        </p>
      )}
      {m.itemSetSync.state === 'error' && (
        <p className="mt-2 text-[10px] leading-snug text-red-300">{m.itemSetSync.message}</p>
      )}
    </Card>
  )
}

function Augments({ b }: { b: ModeBuild }): ReactElement {
  const en = getLang() === 'en'
  return (
    <Card title={tr('Augments', 'Augments')}>
      <div className="flex flex-col gap-2">
        {b.augments!.map((g) => (
          <div key={g.rarity}>
            <div className={`mb-1 text-[10px] font-semibold ${RARITY[g.rarity]?.[2] ?? ''}`}>
              {RARITY[g.rarity] ? tr(RARITY[g.rarity][0], RARITY[g.rarity][1]) : g.rarity}
            </div>
            <div className="flex flex-col gap-0.5">
              {g.list.map((a, i) => (
                <div key={a.id} className="flex items-center gap-1.5 text-[11px] text-slate-200">
                  <span className="w-3 text-right text-[9px] tabular-nums text-slate-500">
                    {i + 1}
                  </span>
                  {augmentIcon(a.icon) && (
                    <img
                      src={augmentIcon(a.icon)}
                      alt=""
                      width={20}
                      height={20}
                      className="rounded bg-black/40"
                    />
                  )}
                  <span className="truncate">{en ? a.en : a.fr}</span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      <p className="mt-2 text-[9px] text-slate-500">
        {tr('Classement U.GG pour ce champion.', 'U.GG ranking for this champion.')}
      </p>
    </Card>
  )
}

/** Champion à formes (Kayn) : forme suivie, et boutons pour choisir l'autre. */
function FormCard({ t, m }: { t: TactiqueState; m: ModeBuildState }): ReactElement | null {
  const f = m.form
  const info = f ? formInfo(t.champ?.id, f.key) : null
  if (!f || !info) return null
  // Forme pas encore prise : 1er objet commun, puis la suite de chaque forme.
  if (f.pending) {
    const probable = f.branches[0]
    const pInfo = formInfo(t.champ?.id, probable.key)!
    const p0 = f.forecast?.probs[probable.key]
    const common = f.firstCommon ? t.gd!.items.get(f.firstCommon) : undefined
    return (
      <div className="rounded border border-white/10 bg-white/[0.04] p-2">
        <div className="flex flex-wrap items-center gap-x-1.5 text-[11px] text-slate-100">
          <b>{tr('Forme pas encore prise', 'Form not taken yet')}</b>
          <span className={FORM_TONE[pInfo.tone].text}>
            · {formName(pInfo)}{' '}
            {p0 !== undefined
              ? tr(`probable à ${fmtPct(p0)}`, `${fmtPct(p0)} likely`)
              : tr(
                  `la plus jouée (${fmtPct(f.shares[probable.key] ?? 0)})`,
                  `most played (${fmtPct(f.shares[probable.key] ?? 0)})`
                )}
          </span>
        </div>
        <div className="text-[10px] leading-snug text-slate-400">
          {f.forecast
            ? tr(
                `${f.forecast.known - f.forecast.ranged} adversaire(s) de mêlée, ${f.forecast.ranged} à distance`,
                `${f.forecast.known - f.forecast.ranged} melee, ${f.forecast.ranged} ranged opponent(s)`
              )
            : tr('adversaires pas encore connus', 'opponents not known yet')}{' '}
          ·{' '}
          {tr(
            'runes de cette forme (choisies avant la partie)',
            'runes of this form (set before the game)'
          )}
        </div>
        <div className="mt-1.5 flex items-center gap-1.5 text-[10px] text-slate-300">
          {common ? (
            <>
              {tr('1er objet commun', 'Shared 1st item')}
              <ItemIcon item={common} version={t.gd!.version} size={22} />
            </>
          ) : (
            tr('1er objet selon la forme', '1st item depends on the form')
          )}
        </div>
        {f.branches.map((br) => {
          const bi = formInfo(t.champ?.id, br.key)!
          const tone = FORM_TONE[bi.tone]
          const ids = [
            ...br.build.core.map((c) => c.id).filter((id) => id !== f.firstCommon),
            ...(br.build.boots ? [br.build.boots.id] : [])
          ]
          return (
            <div
              key={br.key}
              className={`mt-1 flex items-center gap-1.5 rounded border px-1.5 py-1 ${br === probable ? tone.box : 'border-white/10'}`}
            >
              <span className={`h-2 w-2 shrink-0 rounded-full ${tone.dot}`} />
              <span
                className={`w-[124px] shrink-0 truncate text-[10px] font-semibold ${tone.text}`}
              >
                {tr('Si', 'If')} {formName(bi)}
              </span>
              <div className="flex flex-wrap gap-0.5">
                {ids.map((id) => (
                  <Item key={id} gd={t.gd!} id={id} size={22} />
                ))}
              </div>
            </div>
          )
        })}
        <div className="mt-1.5">
          <FormButtons
            champId={t.champ?.id}
            current={null}
            picked={t.formPick}
            probs={f.forecast?.probs}
            onPick={t.setFormPick}
          />
        </div>
        <div className="mt-1 text-[9px] leading-snug text-slate-500">
          {tr(
            'Une fois transformé, clique ta forme : tout le build la suit. Les deux suites sont dans la boutique. Builds par forme d’après U.GG (OP.GG ne sépare pas les deux formes).',
            'Once transformed, click your form: the whole build follows it. Both paths are in the shop. Per-form builds from U.GG (OP.GG doesn’t split the two forms).'
          )}
        </div>
      </div>
    )
  }

  const tone = FORM_TONE[info.tone]
  const p = f.forecast?.probs[f.key]
  const reason =
    f.source === 'manual'
      ? tr('forme choisie', 'form you picked')
      : f.source === 'items'
        ? tr('révélée par tes objets', 'revealed by your items')
        : f.source === 'forecast' && f.forecast && p !== undefined
          ? tr(
              `probable à ${fmtPct(p)} : ${f.forecast.known - f.forecast.ranged} adversaire(s) de mêlée, ${f.forecast.ranged} à distance`,
              `${fmtPct(p)} likely: ${f.forecast.known - f.forecast.ranged} melee, ${f.forecast.ranged} ranged opponent(s)`
            )
          : tr(
              `la plus jouée dans ce mode (${fmtPct(f.shares[f.key] ?? 0)}), adversaires pas encore connus`,
              `most played in this mode (${fmtPct(f.shares[f.key] ?? 0)}), opponents not known yet`
            )
  return (
    <div className={`rounded border p-2 ${tone.box}`}>
      <div className="flex items-center gap-1.5 text-[11px] text-slate-100">
        <span className={`h-2 w-2 shrink-0 rounded-full ${tone.dot}`} />
        <span className="truncate">
          {tr('Forme', 'Form')} <b className={tone.text}>{formLabel(info)}</b>
        </span>
        {(f.source === 'manual' || f.source === 'items') && (
          <Chip tone="green">{tr('suivie', 'locked')}</Chip>
        )}
      </div>
      <div className="truncate text-[10px] text-slate-400">{reason}</div>
      <div className="mt-1.5">
        <FormButtons
          champId={t.champ?.id}
          current={f.key}
          picked={t.formPick}
          probs={f.forecast?.probs}
          onPick={t.setFormPick}
        />
      </div>
      <div className="mt-1 text-[9px] leading-snug text-slate-500">
        {tr(
          `${formName(info)} se remplit par les ${info.fill[0]}. Build de cette forme d'après U.GG (OP.GG ne sépare pas les deux formes).`,
          `${formName(info)} fills from ${info.fill[1]}. Build for this form from U.GG (OP.GG doesn't split the two forms).`
        )}
      </div>
    </div>
  )
}

export function ModeBuildView({ t, m }: { t: TactiqueState; m: ModeBuildState }): ReactElement {
  const gd = t.gd!
  const mode = m.mode ? GAME_MODES[m.mode] : null
  const b = m.build
  const champ = t.champ
  const header = (
    <div className="flex items-center gap-2">
      {champ && (
        <img
          src={champIcon(gd.version, champ.id)}
          alt=""
          width={34}
          height={34}
          className="rounded border border-gold/60"
        />
      )}
      <div className="min-w-0 flex-1 leading-tight">
        <div className="text-sm font-semibold text-slate-100">
          {champ?.label ?? tr('En attente du champion', 'Waiting for the champion')}
        </div>
        <div className="text-[10px] text-slate-400">
          {mode ? tr(mode.name[0], mode.name[1]) : ''} ·{' '}
          {tr('build des sites de statistiques', 'build from stats sites')}
        </div>
      </div>
    </div>
  )
  if (!champ)
    return (
      <div className="flex flex-col gap-3">
        <Card>{header}</Card>
        <p className="text-[11px] text-slate-400">
          {tr(
            'Le build s’affiche dès que ton champion est connu.',
            'The build shows as soon as your champion is known.'
          )}
        </p>
      </div>
    )
  if (m.loading)
    return (
      <div className="flex flex-col gap-3">
        <Card>{header}</Card>
        <div className="flex items-center gap-2 text-[11px] text-slate-400">
          <LoaderCircle size={14} className="animate-spin text-gold" />
          {tr('Lecture de U.GG et OP.GG…', 'Reading U.GG and OP.GG…')}
        </div>
      </div>
    )
  const empty = !b || b.sources.length === 0
  return (
    <div className="flex flex-col gap-3">
      <Card>
        {header}
        {b && b.sources.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1">
            {b.sources.map((s) => (
              <Chip key={s.name} tone="blue">
                {s.name} · {fmtNumber(s.games)} {tr('parties', 'games')} · {fmtPct(s.winRate, 1)}
                {s.patch ? ` · ${s.patch.replace('_', '.')}` : ''}
              </Chip>
            ))}
          </div>
        )}
        {b && b.sources.length === 1 && !m.form && (
          <p className="mt-1.5 text-[10px] leading-snug text-slate-400">
            {tr(
              'Une seule source pour ce mode : build repris d’elle, corrigé avec les données du jeu.',
              'Only one source for this mode: build taken from it, checked against game data.'
            )}
          </p>
        )}
      </Card>

      {m.form && <FormCard t={t} m={m} />}

      {empty && (
        <p className="rounded bg-orange-500/10 px-2 py-1.5 text-[11px] leading-snug text-orange-200">
          {m.error ??
            tr(
              'Aucune statistique trouvée pour ce champion dans ce mode (mode fermé ou trop récent ?).',
              'No stats found for this champion in this mode (mode closed or too new?).'
            )}
        </p>
      )}

      {b && !empty && mode?.runes && b.runes && <Runes gd={gd} b={b} m={m} />}

      {b && !empty && b.spells && (
        <Card
          title={tr('Sorts', 'Spells')}
          right={<Agree agree={b.spells.agree} from={b.spells.from} />}
        >
          <div className="flex items-center gap-2">
            {b.spells.value.map((id) => (
              <div key={id} className="flex items-center gap-1.5 text-[11px] text-slate-200">
                {SUMMONER_SPELLS[id] && (
                  <img
                    src={spellIcon(gd.version, SUMMONER_SPELLS[id].key)}
                    alt=""
                    width={24}
                    height={24}
                    className="rounded border border-gold/60"
                  />
                )}
                {spellName(id)}
              </div>
            ))}
          </div>
        </Card>
      )}

      {b && !empty && (b.core.length > 0 || b.start) && (
        <Items gd={gd} b={b} m={m} champId={t.champ?.id} />
      )}

      {b && !empty && b.skills && (
        <Card
          title={tr('Compétences', 'Skills')}
          right={<Agree agree={b.skills.agree} from={b.skills.from} />}
        >
          <div className="text-xs font-semibold text-slate-100">
            {tr('Monter', 'Max')} {b.skills.value.max.join(' › ')}
          </div>
          {b.skills.value.path.length > 0 && (
            <div className="mt-1.5 flex flex-wrap gap-0.5">
              {b.skills.value.path.slice(0, 18).map((k, i) => (
                <span
                  key={i}
                  title={`${tr('Niveau', 'Level')} ${i + 1}`}
                  className={`w-4 rounded text-center text-[9px] font-semibold ${k === 'R' ? 'bg-gold/20 text-gold' : 'bg-white/5 text-slate-300'}`}
                >
                  {k}
                </span>
              ))}
            </div>
          )}
        </Card>
      )}

      {b && b.augments && b.augments.length > 0 && <Augments b={b} />}

      {b && (b.notes.length > 0 || b.missing.length > 0) && (
        <Card title={tr('Corrections', 'Corrections')}>
          <ul className="flex flex-col gap-1 text-[10px] leading-snug text-slate-400">
            {b.notes.map((n) => (
              <li key={n[0]}>• {txt(n)}</li>
            ))}
            {b.missing.map((n) => (
              <li key={n[0]} className="flex items-start gap-1 text-orange-200">
                <TriangleAlert size={10} className="mt-0.5 shrink-0" /> {txt(n)}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}
