import { useMemo, useState, type ReactElement } from 'react'
import {
  CalendarCheck,
  Check,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Crown,
  Dices,
  Flame,
  Handshake,
  Lock,
  RotateCcw,
  TrendingUp,
  Search,
  Star,
  Target,
  Trophy,
  X
} from 'lucide-react'
import type { TactiqueState } from '../hooks/useTactique'
import type { QuestsState } from '../hooks/useQuests'
import { champIcon } from '../engine/gameData'
import { roleLabel } from '../engine/role'
import { fmtNumber, getLang, tr } from '../../../shared/i18n'
import { gameTypeOf, queueName } from '../../../shared/queues'
import { QUESTS, QUEST_BY_ID, playlistOf } from '../quests/catalog'
import {
  bingoName,
  type FeedItem,
  type GameQuestEvent,
  type Proof,
  type ProofGame
} from '../quests/engine'
import { METRICS } from '../quests/metrics'
import { checkOk, checkText, condText, fmtValue, keyName, t as txt } from '../quests/text'
import { TIER_NAME } from '../quests/types'
import { Card, Chip } from './ui'

// Journal des quêtes : chaque réussite, quand (heure de la partie) et comment (la partie, les
// valeurs atteintes, les parties qui ont compté).

type Filter = 'all' | 'quests' | 'routine' | 'duels' | 'levels'

const KIND_LABEL: Record<FeedItem['kind'], [string, string]> = {
  quest: ['Quête', 'Quest'],
  daily: ['Du jour', 'Daily'],
  perfect: ['Journée parfaite', 'Perfect day'],
  streak: ['Série', 'Streak'],
  weekly: ['Semaine', 'Weekly'],
  bingo: ['Bingo', 'Bingo'],
  contract: ['Contrat', 'Contract'],
  nemesis: ['Némésis', 'Nemesis'],
  champ: ['Champion de la semaine', 'Champion of the week'],
  level: ['Niveau', 'Level']
}

const IN_FILTER: Record<Filter, FeedItem['kind'][]> = {
  all: [],
  quests: ['quest'],
  routine: ['daily', 'perfect', 'streak', 'weekly', 'bingo', 'champ'],
  duels: ['contract', 'nemesis'],
  levels: ['level']
}

export function FeedIcon({
  kind,
  size = 12
}: {
  kind: FeedItem['kind']
  size?: number
}): ReactElement {
  switch (kind) {
    case 'level':
      return <Crown size={size} className="shrink-0 text-gold" />
    case 'contract':
      return <Handshake size={size} className="shrink-0 text-lolblue" />
    case 'nemesis':
      return <Target size={size} className="shrink-0 text-red-400" />
    case 'bingo':
      return <Dices size={size} className="shrink-0 text-violet-300" />
    case 'streak':
      return <Flame size={size} className="shrink-0 text-orange-300" />
    case 'daily':
    case 'perfect':
    case 'weekly':
      return <CalendarCheck size={size} className="shrink-0 text-emerald-300" />
    case 'champ':
      return <Star size={size} className="shrink-0 text-gold/80" />
    default:
      return <Trophy size={size} className="shrink-0 text-gold/80" />
  }
}

const locale = (): string => (getLang() === 'en' ? 'en-US' : 'fr-FR')
const timeOf = (ms: number): string =>
  new Date(ms).toLocaleTimeString(locale(), {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  })
const dateOf = (ms: number): string =>
  new Date(ms).toLocaleDateString(locale(), { day: 'numeric', month: 'short', year: 'numeric' })
const dayTitle = (ms: number): string =>
  new Date(ms).toLocaleDateString(locale(), {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  })

/** Journal complet des réussites. */
export function QuestLog({ t, q }: { t: TactiqueState; q: QuestsState }): ReactElement {
  const [filter, setFilter] = useState<Filter>('all')
  const [search, setSearch] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const [limit, setLimit] = useState(40)
  const feed = q.board!.feed
  const list = useMemo(() => {
    const needle = search.trim().toLowerCase()
    return feed.filter((f) => {
      if (filter !== 'all' && !IN_FILTER[filter].includes(f.kind)) return false
      if (needle && !f.name.join(' ').toLowerCase().includes(needle)) return false
      return true
    })
  }, [feed, filter, search])
  const shown = list.slice(0, limit)
  // Regroupées par jour (date de la partie).
  const groups: { day: string; at: number; items: FeedItem[] }[] = []
  for (const f of shown) {
    const day = new Date(f.at).toDateString()
    const last = groups[groups.length - 1]
    if (last && last.day === day) last.items.push(f)
    else groups.push({ day, at: f.at, items: [f] })
  }
  const filters: { id: Filter; label: string }[] = [
    { id: 'all', label: tr('Tout', 'All') },
    { id: 'quests', label: tr('Quêtes', 'Quests') },
    { id: 'routine', label: tr('Jour et semaine', 'Daily & weekly') },
    { id: 'duels', label: tr('Contrats', 'Contracts') },
    { id: 'levels', label: tr('Niveaux', 'Levels') }
  ]
  return (
    <div className="flex flex-col gap-2">
      <p className="text-[10px] leading-snug text-slate-400">
        {tr(
          'Chaque réussite, avec l’heure de la partie qui l’a prouvée. Touche une ligne pour voir comment : la partie, les valeurs atteintes et les parties qui ont compté.',
          'Every achievement, with the time of the game that proved it. Tap a line to see how: the game, the values reached and the games that counted.'
        )}
      </p>
      <div className="flex flex-wrap gap-1">
        {filters.map((f) => (
          <button
            key={f.id}
            onClick={() => {
              setFilter(f.id)
              setLimit(40)
            }}
            className={`rounded px-2 py-0.5 text-[10px] ${filter === f.id ? 'bg-lolblue/20 text-lolblue' : 'text-slate-500 hover:text-slate-300'}`}
          >
            {f.label}
          </button>
        ))}
      </div>
      <label className="flex items-center gap-1.5 rounded border border-white/10 bg-black/30 px-2 py-1">
        <Search size={12} className="text-slate-500" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={tr('Chercher une réussite…', 'Search an achievement…')}
          className="w-full bg-transparent text-[11px] text-slate-200 outline-none placeholder:text-slate-600"
        />
        {search && (
          <button onClick={() => setSearch('')} className="text-slate-500">
            <X size={12} />
          </button>
        )}
      </label>
      {groups.map((g) => (
        <section key={g.day} className="rounded-lg border border-white/10 bg-white/[0.04]">
          <div className="flex items-center justify-between border-b border-white/5 px-2.5 py-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wide text-gold first-letter:uppercase">
              {dayTitle(g.at)}
            </span>
            <span className="text-[9px] text-slate-500">
              +{fmtNumber(g.items.reduce((s, f) => s + f.xp, 0))} XP
            </span>
          </div>
          <div className="flex flex-col">
            {g.items.map((f) => (
              <LogLine
                key={f.key}
                t={t}
                q={q}
                f={f}
                open={open === f.key}
                toggle={() => setOpen(open === f.key ? null : f.key)}
              />
            ))}
          </div>
        </section>
      ))}
      {list.length > limit && (
        <button
          className="rounded bg-white/10 px-2 py-1 text-[11px] text-slate-200 hover:bg-white/20"
          onClick={() => setLimit(limit + 40)}
        >
          {tr(
            `Voir plus (${list.length - limit} de plus)`,
            `Show more (${list.length - limit} more)`
          )}
        </button>
      )}
      {list.length === 0 && (
        <p className="text-center text-[11px] text-slate-500">
          {feed.length
            ? tr('Rien avec ce filtre.', 'Nothing with this filter.')
            : tr(
                'Aucune réussite pour l’instant : joue une partie !',
                'No achievement yet: play a game!'
              )}
        </p>
      )}
    </div>
  )
}

function LogLine({
  t,
  q,
  f,
  open,
  toggle,
  time = true
}: {
  t: TactiqueState
  q: QuestsState
  f: FeedItem
  open: boolean
  toggle: () => void
  /** Afficher l'heure de la partie (pas dans le bilan d'une partie). */
  time?: boolean
}): ReactElement {
  const quest = f.quest ? QUEST_BY_ID.get(f.quest) : undefined
  const expandable = f.kind !== 'level'
  return (
    <div className="border-b border-white/5 last:border-b-0">
      <button
        onClick={expandable ? toggle : undefined}
        className={`flex w-full items-start gap-2 px-2.5 py-1.5 text-left ${expandable ? 'hover:bg-white/[0.03]' : 'cursor-default'}`}
      >
        {time && (
          <span className="mt-px w-9 shrink-0 text-[10px] tabular-nums text-slate-500">
            {f.kind === 'level' ? '' : timeOf(f.at)}
          </span>
        )}
        <span className="mt-0.5">
          <FeedIcon kind={f.kind} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[11px] leading-tight text-slate-100">{txt(f.name)}</span>
          <span className="mt-0.5 flex flex-wrap gap-1">
            <Chip>{tr(...KIND_LABEL[f.kind])}</Chip>
            {quest && <Chip tone="blue">{txt(playlistOf(quest.pl).name)}</Chip>}
            {quest && <Chip>{txt(TIER_NAME[quest.tier])}</Chip>}
          </span>
        </span>
        {f.xp > 0 && (
          <span className="shrink-0 text-[10px] font-semibold text-gold">+{fmtNumber(f.xp)}</span>
        )}
        {expandable &&
          (open ? (
            <ChevronDown size={13} className="mt-0.5 shrink-0 text-slate-500" />
          ) : (
            <ChevronRight size={13} className="mt-0.5 shrink-0 text-slate-600" />
          ))}
      </button>
      {open && (
        <div className={`px-2.5 pb-2 ${time ? 'pl-[3.25rem]' : 'pl-7'}`}>
          <ProofView t={t} q={q} proof={f.proof} />
        </div>
      )}
    </div>
  )
}

/** Partie résumée : champion, poste, résultat, KDA, durée, file, date et heure. */
function GameLine({
  t,
  q,
  g,
  compact = false
}: {
  t: TactiqueState
  q: QuestsState
  g: ProofGame
  compact?: boolean
}): ReactElement {
  const champ = t.gd?.champions.get(g.champ)
  const name = champ?.label ?? q.data?.champ(g.champ)?.name ?? `#${g.champ}`
  const result = g.win ? tr('Victoire', 'Win') : tr('Défaite', 'Loss')
  const queue = queueName(g.queue, gameTypeOf(g.queue), getLang())
  if (compact)
    return (
      <div className="flex items-center gap-1.5 text-[10px] text-slate-400">
        <span className="w-[4.5rem] shrink-0 tabular-nums text-slate-500">
          {new Date(g.at).toLocaleDateString(locale(), { day: '2-digit', month: '2-digit' })}{' '}
          {timeOf(g.at)}
        </span>
        <span className="truncate text-slate-300">{name}</span>
        <span className={g.win ? 'text-emerald-300' : 'text-red-300'}>
          {g.win ? tr('V', 'W') : tr('D', 'L')}
        </span>
        <span className="tabular-nums">
          {g.k}/{g.d}/{g.a}
        </span>
      </div>
    )
  return (
    <div className="flex items-center gap-2 rounded bg-black/30 p-1.5">
      {champ && t.gd && (
        <img
          src={champIcon(t.gd.version, champ.id)}
          alt=""
          className="h-7 w-7 shrink-0 rounded border border-gold/40"
        />
      )}
      <div className="min-w-0 leading-tight">
        <div className="text-[11px] text-slate-100">
          {name}
          {g.role ? ` · ${roleLabel(g.role)}` : ''} ·{' '}
          <span className={g.win ? 'text-emerald-300' : 'text-red-300'}>{result}</span> ·{' '}
          <span className="tabular-nums">
            {g.k}/{g.d}/{g.a}
          </span>{' '}
          · {g.min} min
        </div>
        <div className="text-[9px] text-slate-500">
          {queue} — {tr('partie lancée le', 'game started on')} {dateOf(g.at)} {tr('à', 'at')}{' '}
          {timeOf(g.at)}
        </div>
      </div>
    </div>
  )
}

/** Comment une réussite a été obtenue. */
export function ProofView({
  t,
  q,
  proof
}: {
  t: TactiqueState
  q: QuestsState
  proof?: Proof
}): ReactElement {
  if (!proof)
    return (
      <p className="text-[10px] italic text-slate-500">
        {tr(
          'Détails non enregistrés : réussite obtenue avant le journal, avec une partie qui n’est plus gardée.',
          'No details saved: achieved before the log existed, with a game that is no longer kept.'
        )}
      </p>
    )
  const section = (title: string): ReactElement => (
    <div className="mt-1.5 text-[9px] font-semibold uppercase tracking-wide text-slate-500">
      {title}
    </div>
  )
  const ofLabel: Record<NonNullable<Proof['of']>, [string, string]> = {
    champ: ['Champions différents', 'Different champions'],
    tag: ['Classes différentes', 'Different classes'],
    role: ['Postes différents', 'Different positions'],
    ks: ['Clés de voûte différentes', 'Different keystones']
  }
  const extra = proof.count !== undefined && proof.games ? proof.count - proof.games.length : 0
  return (
    <div className="flex flex-col gap-1">
      {proof.game && <GameLine t={t} q={q} g={proof.game} />}
      {proof.note && <p className="text-[10px] text-slate-300">{txt(proof.note)}</p>}
      {proof.checks && proof.checks.length > 0 && (
        <>
          {section(tr('Ce qui a été atteint dans cette partie', 'What was reached in this game'))}
          <ul className="space-y-0.5">
            {proof.checks.map(([cond, value], i) => {
              const ok = checkOk(cond, value)
              return (
                <li key={i} className="flex items-start gap-1 text-[10px] text-slate-300">
                  {ok === true ? (
                    <Check size={11} className="mt-px shrink-0 text-emerald-400" />
                  ) : ok === false ? (
                    <X size={11} className="mt-px shrink-0 text-red-400" />
                  ) : (
                    <CircleHelp size={11} className="mt-px shrink-0 text-slate-500" />
                  )}
                  <span>{checkText(cond, value)}</span>
                </li>
              )
            })}
          </ul>
        </>
      )}
      {proof.total && (
        <p className="text-[10px] text-slate-300">
          {proof.metric
            ? `${tr('Total', 'Total')} : ${fmtValue(proof.metric, proof.total[0])} / ${fmtValue(proof.metric, proof.total[1])} — ${txt([METRICS[proof.metric]?.fr ?? proof.metric, METRICS[proof.metric]?.en ?? proof.metric]).replace(/ \(.*\)$/, '')}${proof.count !== undefined ? ` (${tr(`${proof.count} parties`, `${proof.count} games`)})` : ''}`
            : `${tr('Avancement', 'Progress')} : ${fmtNumber(proof.total[0])} / ${fmtNumber(proof.total[1])}`}
        </p>
      )}
      {proof.keys && proof.of && (
        <>
          {section(`${tr(...ofLabel[proof.of])} (${proof.keys.length})`)}
          <p className="text-[10px] text-slate-300">
            {proof.keys.map((k) => keyName(proof.of!, k, q.data)).join(', ')}
          </p>
        </>
      )}
      {proof.quests && (
        <>
          {section(
            tr(
              `Quêtes qui ont compté (${proof.quests.length})`,
              `Quests that counted (${proof.quests.length})`
            )
          )}
          <p className="text-[10px] text-slate-300">
            {proof.quests
              .map((id) => (QUEST_BY_ID.get(id) ? txt(QUEST_BY_ID.get(id)!.name) : id))
              .join(', ')}
          </p>
        </>
      )}
      {proof.names && (
        <>
          {section(tr('Quêtes du jour réussies', 'Daily quests completed'))}
          <ul className="space-y-0.5">
            {proof.names.map((n, i) => (
              <li key={i} className="text-[10px] text-slate-300">
                · {txt(n)}
              </li>
            ))}
          </ul>
        </>
      )}
      {proof.cells && (
        <>
          {section(tr('Cases de la ligne', 'Cells of the line'))}
          <ul className="space-y-0.5">
            {proof.cells.map((c, i) => {
              const name = bingoName(c)
              return (
                <li key={i} className="text-[10px] text-slate-300">
                  · {name ? txt(name) : c.map(condText).join(' · ')}
                </li>
              )
            })}
          </ul>
        </>
      )}
      {proof.foe && (
        <p className="text-[10px] text-slate-300">
          {tr(
            `Némésis : ${t.gd?.champions.get(proof.foe[0])?.label ?? '?'}, éliminé ${proof.foe[1]} fois dans cette partie.`,
            `Nemesis: ${t.gd?.champions.get(proof.foe[0])?.label ?? '?'}, killed ${proof.foe[1]} times in this game.`
          )}
        </p>
      )}
      {proof.games && proof.games.length > (proof.game ? 1 : 0) && (
        <>
          {section(
            tr(
              `Parties qui ont compté (${proof.count ?? proof.games.length})`,
              `Games that counted (${proof.count ?? proof.games.length})`
            )
          )}
          <div className="flex flex-col gap-0.5">
            {proof.games.map((g) => (
              <GameLine key={`${g.id}-${g.at}`} t={t} q={q} g={g} compact />
            ))}
            {extra > 0 && (
              <span className="text-[9px] text-slate-500">
                {tr(`… et ${extra} partie(s) plus ancienne(s)`, `… and ${extra} older game(s)`)}
              </span>
            )}
          </div>
        </>
      )}
    </div>
  )
}

// --- Bilan d'une partie : ce que la partie a fait avancer ---------------------------------------

const SOURCE_LABEL: Record<GameQuestEvent['source'], [string, string]> = {
  quest: ['Quête', 'Quest'],
  daily: ['Du jour', 'Daily'],
  weekly: ['Semaine', 'Weekly'],
  bingo: ['Bingo', 'Bingo'],
  contract: ['Contrat', 'Contract'],
  nemesis: ['Némésis', 'Nemesis']
}

/** Barre d'avancement : déjà fait avant la partie, puis gagné pendant la partie. */
function GainBar({ from, to, target }: { from: number; to: number; target: number }): ReactElement {
  const pct = (x: number): string => `${Math.max(0, Math.min(100, (x / (target || 1)) * 100))}%`
  return (
    <div className="relative mt-0.5 h-1 w-full overflow-hidden rounded bg-white/10">
      <div className="absolute inset-y-0 left-0 bg-lolblue/35" style={{ width: pct(from) }} />
      <div
        className="absolute inset-y-0 bg-lolblue"
        style={{ left: pct(from), width: pct(Math.max(0, to - from)) }}
      />
    </div>
  )
}

/** Avancement « 3 → 4 / 5 » (avec l'unité d'un total). */
function stepText(e: GameQuestEvent): string {
  const v = (x: number): string => (e.metric ? fmtValue(e.metric, x) : fmtNumber(x))
  return `${v(e.from ?? 0)} → ${v(e.to ?? 0)} / ${v(e.target ?? 0)}`
}

/** Quêtes réussies et quêtes qui ont avancé pendant une partie (onglet Bilan). */
export function QuestsInGame({
  t,
  q,
  at
}: {
  t: TactiqueState
  q: QuestsState
  /** Heure de lancement de la partie (identifie la partie). */
  at: number
}): ReactElement | null {
  const [open, setOpen] = useState<string | null>(null)
  const b = q.board
  const s = q.state
  if (!q.available || !s || !s.enabled || !b) return null
  if (at < s.activatedAt)
    return (
      <Card title={tr('Quêtes', 'Quests')}>
        <p className="text-[10px] text-slate-500">
          {tr(
            'Partie jouée avant l’activation des quêtes : elle ne compte pas pour elles.',
            'Game played before quests were enabled: it does not count for them.'
          )}
        </p>
      </Card>
    )
  const done = b.feed
    .filter((f) => f.at === at)
    .sort((x, y) => (x.kind === 'level' ? 1 : 0) - (y.kind === 'level' ? 1 : 0) || y.xp - x.xp)
  const events = b.byGame.get(at) ?? []
  const progress = events.filter((e) => e.kind === 'progress')
  const near = events
    .filter((e) => e.kind === 'near')
    .sort((x, y) => (y.frac ?? 0) - (x.frac ?? 0))
    .slice(0, 5)
  const resets = events.filter((e) => e.kind === 'reset')
  const other = events.filter(
    (e) => e.kind === 'cell' || e.kind === 'contract' || e.kind === 'nemesis'
  )
  const unlocked = done
    .map((f) => (f.quest ? QUESTS.find((x) => x.after === f.quest) : undefined))
    .filter((x): x is NonNullable<typeof x> => !!x)
  const xp = done.reduce((sum, f) => sum + f.xp, 0)
  const section = (title: string, icon: ReactElement): ReactElement => (
    <div className="mb-1 mt-2 flex items-center gap-1 text-[9px] font-semibold uppercase tracking-wide text-slate-500 first:mt-0">
      {icon} {title}
    </div>
  )
  const empty = !done.length && !events.length
  return (
    <Card
      title={tr('Quêtes de cette partie', 'Quests in this game')}
      right={
        xp > 0 ? (
          <span className="text-[10px] font-semibold text-gold">+{fmtNumber(xp)} XP</span>
        ) : undefined
      }
    >
      {empty && (
        <p className="text-[10px] text-slate-500">
          {tr('Aucune quête n’a avancé dans cette partie.', 'No quest moved forward in this game.')}
        </p>
      )}
      {done.length > 0 && (
        <>
          {section(
            tr(
              `Réussies (${done.filter((f) => f.kind !== 'level').length})`,
              `Completed (${done.filter((f) => f.kind !== 'level').length})`
            ),
            <Trophy size={10} className="text-gold" />
          )}
          <div className="-mx-2.5 flex flex-col">
            {done.map((f) => (
              <LogLine
                key={f.key}
                t={t}
                q={q}
                f={f}
                time={false}
                open={open === f.key}
                toggle={() => setOpen(open === f.key ? null : f.key)}
              />
            ))}
          </div>
        </>
      )}
      {unlocked.length > 0 && (
        <>
          {section(tr('Chapitres débloqués', 'Chapters unlocked'), <Lock size={10} />)}
          {unlocked.map((x) => (
            <p key={x.id} className="text-[10px] text-slate-300">
              · {txt(x.name)}
            </p>
          ))}
        </>
      )}
      {progress.length > 0 && (
        <>
          {section(
            tr(`En progrès (${progress.length})`, `Progressed (${progress.length})`),
            <TrendingUp size={10} className="text-lolblue" />
          )}
          <div className="flex flex-col gap-1.5">
            {progress.map((e, i) => (
              <div key={i}>
                <div className="flex items-center justify-between gap-2">
                  <span className="min-w-0 truncate text-[11px] text-slate-200">
                    <span className="mr-1 text-[9px] uppercase text-slate-500">
                      {tr(...SOURCE_LABEL[e.source])}
                    </span>
                    {txt(e.name)}
                  </span>
                  <span className="shrink-0 text-[10px] tabular-nums text-slate-400">
                    {stepText(e)}
                  </span>
                </div>
                <GainBar from={e.from ?? 0} to={e.to ?? 0} target={e.target ?? 1} />
              </div>
            ))}
          </div>
        </>
      )}
      {near.length > 0 && (
        <>
          {section(
            tr('Presque réussies', 'Almost there'),
            <Target size={10} className="text-orange-300" />
          )}
          <div className="flex flex-col gap-1">
            {near.map((e) => {
              const quest = e.quest ? QUEST_BY_ID.get(e.quest) : undefined
              return (
                <div key={e.quest}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="min-w-0 truncate text-[11px] text-slate-200">
                      {txt(e.name)}
                    </span>
                    <span className="shrink-0 text-[10px] tabular-nums text-orange-300">
                      {Math.round((e.frac ?? 0) * 100)} %
                    </span>
                  </div>
                  {quest && (
                    <div className="text-[9px] text-slate-500">
                      {quest.conds.map(condText).join(' · ')}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </>
      )}
      {resets.length > 0 && (
        <>
          {section(
            tr('Séries cassées', 'Streaks broken'),
            <RotateCcw size={10} className="text-red-300" />
          )}
          {resets.map((e, i) => (
            <p key={i} className="text-[10px] text-slate-300">
              · {txt(e.name)} —{' '}
              {tr(
                `${e.from} d’affilée sur ${e.target}, à recommencer`,
                `${e.from} in a row out of ${e.target}, start again`
              )}
            </p>
          ))}
        </>
      )}
      {other.length > 0 && (
        <>
          {section(tr('Aussi', 'Also'), <Dices size={10} className="text-violet-300" />)}
          {other.map((e, i) => (
            <p key={i} className="text-[10px] text-slate-300">
              ·{' '}
              {e.kind === 'cell'
                ? `${txt(e.name)} : ${(e.cells ?? [])
                    .map((c) => {
                      const n = bingoName(c)
                      return n ? txt(n) : c.map(condText).join(' · ')
                    })
                    .join(', ')}`
                : e.kind === 'contract'
                  ? tr(`Contrat raté : ${txt(e.name)}`, `Contract failed: ${txt(e.name)}`)
                  : tr(
                      `Nouvelle némésis : ${t.gd?.champions.get(e.foe ?? 0)?.label ?? '?'} (t’a éliminé ${e.to} fois)`,
                      `New nemesis: ${t.gd?.champions.get(e.foe ?? 0)?.label ?? '?'} (killed you ${e.to} times)`
                    )}
            </p>
          ))}
        </>
      )}
    </Card>
  )
}
