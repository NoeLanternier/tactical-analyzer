import { useMemo, useState, type ReactElement, type ReactNode } from 'react'
import {
  Axe,
  Castle,
  Check,
  ChevronLeft,
  ChevronRight,
  Circle,
  Compass,
  Crosshair,
  Eye,
  Flame,
  Grid3x3,
  HandHeart,
  HeartPulse,
  Hourglass,
  Library,
  LoaderCircle,
  Lock,
  Moon,
  Mountain,
  RefreshCw,
  Route,
  ScrollText,
  Search,
  ShieldHalf,
  Skull,
  Sparkles,
  Sprout,
  Star,
  Swords,
  Trees,
  Wheat,
  X
} from 'lucide-react'
import type { TactiqueState } from '../hooks/useTactique'
import type { QuestsState, TrackedQuest } from '../hooks/useQuests'
import { champIcon } from '../engine/gameData'
import { fmtNumber, tr } from '../../../shared/i18n'
import { PLAYLISTS, QUESTS } from '../quests/catalog'
import { bingoName, type QuestProgress } from '../quests/engine'
import type { LiveCond } from '../quests/live'
import { className, condText, fmtValue, objectiveLines, t as txt } from '../quests/text'
import { TIER_NAME, TIER_XP, type PlaylistId, type Quest, type Tier } from '../quests/types'
import { Card, Chip, Toggle } from './ui'
import { FeedIcon, ProofView, QuestLog } from './QuestLog'

// Onglet Quêtes (édition personnelle) : progression, quêtes du jour et de la semaine, bingo,
// contrats en sélection, némésis, playlists et profil.

const ICONS: Record<string, ReactElement> = {
  Sprout: <Sprout size={14} />,
  Swords: <Swords size={14} />,
  HeartPulse: <HeartPulse size={14} />,
  Wheat: <Wheat size={14} />,
  Eye: <Eye size={14} />,
  Castle: <Castle size={14} />,
  Trees: <Trees size={14} />,
  Route: <Route size={14} />,
  ShieldHalf: <ShieldHalf size={14} />,
  Axe: <Axe size={14} />,
  Moon: <Moon size={14} />,
  Sparkles: <Sparkles size={14} />,
  Crosshair: <Crosshair size={14} />,
  HandHeart: <HandHeart size={14} />,
  Star: <Star size={14} />,
  Compass: <Compass size={14} />,
  Skull: <Skull size={14} />,
  ScrollText: <ScrollText size={14} />,
  Library: <Library size={14} />,
  Mountain: <Mountain size={14} />,
  Lock: <Lock size={14} />
}

const TIER_STYLE: Record<Tier, string> = {
  1: 'bg-emerald-500/15 text-emerald-300',
  2: 'bg-lolblue/15 text-lolblue',
  3: 'bg-violet-500/20 text-violet-300',
  4: 'bg-orange-500/15 text-orange-300',
  5: 'bg-gold/20 text-gold'
}

function TierChip({ tier }: { tier: Tier }): ReactElement {
  return (
    <span
      className={`inline-block rounded px-1.5 py-0.5 text-[9px] font-semibold ${TIER_STYLE[tier]}`}
    >
      {txt(TIER_NAME[tier])}
    </span>
  )
}

function durationOf(q: Quest): string {
  if (q.pl === 'epopee') return tr('Épopée', 'Epic')
  const s = q.scope
  if (s.kind === 'game' && s.n === 1) return tr('Une partie', 'One game')
  if (s.kind === 'game' || s.kind === 'streak' || s.kind === 'day') return tr('Série', 'Series')
  return tr('Saga', 'Saga')
}

function Bar({
  value,
  tone = 'blue'
}: {
  value: number
  tone?: 'blue' | 'gold' | 'green'
}): ReactElement {
  const color = tone === 'gold' ? 'bg-gold' : tone === 'green' ? 'bg-emerald-400' : 'bg-lolblue'
  return (
    <div className="h-1.5 w-full overflow-hidden rounded bg-white/10">
      <div
        className={`h-full ${color}`}
        style={{ width: `${Math.round(Math.max(0, Math.min(1, value)) * 100)}%` }}
      />
    </div>
  )
}

const btn =
  'rounded bg-white/10 px-2 py-1 text-[11px] text-slate-200 hover:bg-white/20 disabled:opacity-40'

export function QuestsTab({ t, q }: { t: TactiqueState; q: QuestsState }): ReactElement {
  const [view, setView] = useState<'today' | 'playlists' | 'journal' | 'profile'>('today')
  if (q.loading || !t.gd)
    return (
      <div className="flex flex-1 items-center justify-center">
        <LoaderCircle className="animate-spin text-gold" />
      </div>
    )
  if (!q.state) return <Intro q={q} />
  if (!q.state.enabled)
    return (
      <Card title={tr('Quêtes', 'Quests')}>
        <p className="mb-2 text-[11px] text-slate-400">
          {tr(
            'Les quêtes sont en pause. Ta progression est gardée.',
            'Quests are paused. Your progress is kept.'
          )}
        </p>
        <button className={btn} onClick={() => q.setEnabled(true)}>
          {tr('Reprendre les quêtes', 'Resume quests')}
        </button>
      </Card>
    )
  if (!q.board)
    return (
      <div className="flex flex-1 items-center justify-center">
        <LoaderCircle className="animate-spin text-gold" />
      </div>
    )
  const views: { id: typeof view; label: string }[] = [
    { id: 'today', label: tr('Aujourd’hui', 'Today') },
    { id: 'playlists', label: tr('Playlists', 'Playlists') },
    { id: 'journal', label: tr('Journal', 'Log') },
    { id: 'profile', label: tr('Profil', 'Profile') }
  ]
  return (
    <div className="flex flex-col gap-3">
      <LevelHeader q={q} />
      <div className="flex gap-1 rounded-lg bg-white/[0.04] p-1">
        {views.map((v) => (
          <button
            key={v.id}
            onClick={() => setView(v.id)}
            className={`flex-1 rounded py-1 text-[10px] font-semibold uppercase tracking-wide ${view === v.id ? 'bg-lolblue/20 text-lolblue' : 'text-slate-500 hover:text-slate-300'}`}
          >
            {v.label}
          </button>
        ))}
      </div>
      {view === 'today' && <Today t={t} q={q} openLog={() => setView('journal')} />}
      {view === 'playlists' && <Playlists t={t} q={q} />}
      {view === 'journal' && <QuestLog t={t} q={q} />}
      {view === 'profile' && <Profile q={q} />}
    </div>
  )
}

function Intro({ q }: { q: QuestsState }): ReactElement {
  return (
    <Card title={tr('Quêtes', 'Quests')}>
      <div className="flex flex-col gap-2 text-[11px] leading-snug text-slate-300">
        <p>
          {tr(
            'Des objectifs secondaires pour chaque partie : plus de 450 quêtes, de la plus simple à la légendaire, vérifiées automatiquement avec les données de tes parties.',
            'Side objectives for every game: over 450 quests, from simple to legendary, checked automatically with your game data.'
          )}
        </p>
        <ul className="list-disc space-y-0.5 pl-4 text-slate-400">
          <li>
            {tr(
              'Playlists par thème, classe, poste, et un défi signature pour presque chaque champion',
              'Playlists by theme, class, position, and a signature challenge for almost every champion'
            )}
          </li>
          <li>
            {tr(
              'Quêtes du jour et de la semaine, grille de bingo, champion de la semaine',
              'Daily and weekly quests, a bingo card, a champion of the week'
            )}
          </li>
          <li>
            {tr(
              'Contrats en sélection des champions, némésis à venger, épopées en chapitres',
              'Contracts in champion select, a nemesis to avenge, epics in chapters'
            )}
          </li>
          <li>
            {tr(
              'Expérience, niveaux, titres et suivi en direct pendant la partie',
              'Experience, levels, titles and live tracking during the game'
            )}
          </li>
        </ul>
        <p className="text-slate-500">
          {tr(
            'Toutes les parties classées et normales comptent. Le bilan automatique doit rester activé.',
            'All ranked and normal games count. Automatic reviews must stay enabled.'
          )}
        </p>
        <div className="mt-1 flex flex-col gap-1.5">
          <button
            className="rounded bg-lolblue/20 px-2 py-1 text-[11px] font-semibold text-lolblue hover:bg-lolblue/30"
            onClick={() => q.activate(false)}
          >
            {tr('Commencer à zéro', 'Start from scratch')}
          </button>
          {q.history > 0 && (
            <button className={btn} onClick={() => q.activate(true)}>
              {tr(
                `Compter mes ${q.history} parties déjà enregistrées`,
                `Count my ${q.history} games already recorded`
              )}
            </button>
          )}
        </div>
      </div>
    </Card>
  )
}

function LevelHeader({ q }: { q: QuestsState }): ReactElement {
  const b = q.board!
  return (
    <section className="rounded-lg border border-gold/30 bg-gradient-to-br from-gold/10 to-transparent p-3">
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-full border-2 border-gold/70 bg-black/40">
          <span className="text-[8px] uppercase text-gold/70">{tr('niv.', 'lvl')}</span>
          <span className="-mt-0.5 font-cinzel text-base font-bold text-gold">{b.level}</span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate font-cinzel text-sm font-bold text-gold">
              {txt(b.title.name)}
            </span>
            {b.today.streak > 0 && (
              <span
                className="flex shrink-0 items-center gap-0.5 text-[11px] font-semibold text-orange-300"
                title={tr(
                  'Jours d’affilée avec une quête du jour réussie',
                  'Days in a row with a daily quest done'
                )}
              >
                <Flame size={13} /> {b.today.streak}
              </span>
            )}
          </div>
          <div className="mt-1">
            <Bar value={b.levelXp / b.levelNeed} tone="gold" />
          </div>
          <div className="mt-0.5 flex justify-between text-[9px] text-slate-500">
            <span>
              {fmtNumber(b.levelXp)} / {fmtNumber(b.levelNeed)} XP
            </span>
            <span>{tr(`${fmtNumber(b.xp)} XP au total`, `${fmtNumber(b.xp)} XP total`)}</span>
          </div>
        </div>
      </div>
    </section>
  )
}

// --- Aujourd'hui -------------------------------------------------------------------------------

function Today({
  t,
  q,
  openLog
}: {
  t: TactiqueState
  q: QuestsState
  openLog: () => void
}): ReactElement {
  const b = q.board!
  return (
    <>
      {q.live && q.live.tracked.length > 0 && <LiveCard q={q} />}
      {q.offers && <Offers t={t} q={q} />}
      {!q.offers && q.contract && (
        <Card title={tr('Contrat en cours', 'Active contract')}>
          <QuestLine
            name={txt(q.contract.contract.name)}
            lines={q.contract.contract.conds.map(condText)}
            xp={q.contract.contract.xp}
          />
          <p className="mt-1 text-[10px] text-slate-500">
            {tr(
              'Réussi si ta prochaine partie avec ce champion le prouve.',
              'Fulfilled if your next game with this champion proves it.'
            )}
          </p>
        </Card>
      )}
      <Card
        title={tr('Quêtes du jour', 'Daily quests')}
        right={
          b.today.perfect ? (
            <Chip tone="green">{tr('Journée parfaite', 'Perfect day')}</Chip>
          ) : (
            <span className="text-[9px] text-slate-500">
              {tr('+100 XP si les trois', '+100 XP for all three')}
            </span>
          )
        }
      >
        <div className="flex flex-col gap-2">
          {b.today.dailies.map((d, i) => (
            <div key={`${d.def.tpl}-${i}`} className="flex items-start gap-2">
              <Status done={d.done} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-xs ${d.done ? 'text-slate-400 line-through' : 'text-slate-100'}`}
                  >
                    {txt(d.def.name)}
                  </span>
                  <span className="shrink-0 text-[10px] text-gold">+{d.def.xp} XP</span>
                </div>
                <div className="text-[10px] text-slate-500">
                  {[
                    ...(d.def.tag ? [`${tr('Classe', 'Class')} : ${className(d.def.tag)}`] : []),
                    ...d.def.conds.map(condText),
                    ...(d.def.n
                      ? [tr(`${d.def.n} parties aujourd’hui`, `${d.def.n} games today`)]
                      : [])
                  ].join(' · ')}
                </div>
                {!d.done && d.best > 0 && (
                  <div className="mt-1">
                    <Bar value={d.best} />
                  </div>
                )}
              </div>
              {!d.done && !b.today.rerolled && (
                <button
                  title={tr(
                    'Changer cette quête (une fois par jour)',
                    'Swap this quest (once a day)'
                  )}
                  onClick={() => q.reroll(i)}
                  className="text-slate-500 hover:text-lolblue"
                >
                  <RefreshCw size={13} />
                </button>
              )}
            </div>
          ))}
          {b.today.dailies.length === 0 && <p className="text-[11px] text-slate-500">…</p>}
        </div>
      </Card>
      <Week t={t} q={q} />
      <Nemesis t={t} q={q} />
      <Bingo q={q} />
      <Feed q={q} openLog={openLog} />
    </>
  )
}

function Status({ done }: { done: boolean }): ReactElement {
  return done ? (
    <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-black">
      <Check size={11} strokeWidth={3} />
    </span>
  ) : (
    <Circle size={16} className="mt-0.5 shrink-0 text-slate-600" />
  )
}

function QuestLine({
  name,
  lines,
  xp
}: {
  name: string
  lines: string[]
  xp: number
}): ReactElement {
  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-100">{name}</span>
        <span className="shrink-0 text-[10px] text-gold">+{xp} XP</span>
      </div>
      <div className="text-[10px] text-slate-400">{lines.join(' · ')}</div>
    </div>
  )
}

function LiveCondChip({ c }: { c: LiveCond }): ReactElement {
  const [m, op] = c.cond
  const value =
    c.value !== undefined && !Number.isNaN(c.value)
      ? fmtValue(m, Math.round(c.value * 10) / 10)
      : ''
  const style =
    c.state === 'ok'
      ? 'bg-emerald-500/15 text-emerald-300'
      : c.state === 'failed'
        ? 'bg-red-500/15 text-red-300 line-through'
        : c.state === 'end'
          ? 'bg-slate-700/60 text-slate-400'
          : 'bg-lolblue/10 text-slate-200'
  return (
    <span className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[9px] ${style}`}>
      {c.state === 'end' && <Hourglass size={9} />}
      {condText(c.cond)}
      {c.state !== 'end' && op !== '=' && value && <span className="opacity-70">({value})</span>}
    </span>
  )
}

function LiveCard({ q }: { q: QuestsState }): ReactElement {
  const label: Record<TrackedQuest['source'], string> = {
    contract: tr('Contrat', 'Contract'),
    daily: tr('Du jour', 'Daily'),
    pinned: tr('Épinglée', 'Pinned'),
    signature: tr('Signature', 'Signature')
  }
  return (
    <Card
      title={tr('En partie', 'In game')}
      right={
        <span className="text-[9px] text-slate-500">
          {tr('le bilan confirme en fin de partie', 'the review confirms at the end')}
        </span>
      }
    >
      <div className="flex flex-col gap-2">
        {q.live!.tracked.map((x) => (
          <div
            key={x.key}
            className={`rounded border p-2 ${x.live.ready ? 'border-emerald-500/40 bg-emerald-500/5' : x.live.failed ? 'border-red-500/30 opacity-60' : 'border-white/10'}`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-100">
                <span className="mr-1 text-[9px] uppercase text-slate-500">{label[x.source]}</span>
                {txt(x.name)}
              </span>
              <span className="shrink-0 text-[10px] text-gold">+{x.xp}</span>
            </div>
            <div className="mt-1 flex flex-wrap gap-1">
              {x.live.conds.map((c, i) => (
                <LiveCondChip key={i} c={c} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </Card>
  )
}

function Offers({ t, q }: { t: TactiqueState; q: QuestsState }): ReactElement {
  const accepted = q.contract?.contract
  const kindLabel = {
    sig: tr('Défi', 'Challenge'),
    record: tr('Record', 'Record'),
    bet: tr('Pari', 'Bet')
  }
  return (
    <Card
      title={tr('Contrats', 'Contracts')}
      right={
        <span className="text-[9px] text-slate-500">
          {tr('un seul par partie', 'one per game')}
        </span>
      }
    >
      <p className="mb-2 text-[10px] leading-snug text-slate-400">
        {tr(
          `Choisis un objectif pour ta partie avec ${t.champ?.label ?? 'ce champion'} : réussi, il rapporte son XP en plus de tout le reste.`,
          `Pick a goal for your game with ${t.champ?.label ?? 'this champion'}: if you succeed, it pays its XP on top of everything else.`
        )}
      </p>
      <div className="flex flex-col gap-1.5">
        {q.offers!.map((o, i) => {
          const chosen =
            accepted &&
            accepted.kind === o.kind &&
            JSON.stringify(accepted.conds) === JSON.stringify(o.conds)
          return (
            <button
              key={i}
              onClick={() => q.accept(o)}
              className={`rounded border p-2 text-left transition-colors ${chosen ? 'border-gold/70 bg-gold/10' : 'border-white/10 hover:border-lolblue/50'}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-100">
                  <span className="mr-1 text-[9px] uppercase text-slate-500">
                    {kindLabel[o.kind]}
                  </span>
                  {txt(o.name)}
                </span>
                <span className="shrink-0 text-[10px] text-gold">+{o.xp} XP</span>
              </div>
              <div className="text-[10px] text-slate-400">{o.conds.map(condText).join(' · ')}</div>
              {chosen && (
                <div className="mt-1 text-[9px] font-semibold text-gold">
                  {tr('Contrat accepté', 'Contract accepted')}
                </div>
              )}
            </button>
          )
        })}
      </div>
    </Card>
  )
}

function Week({ t, q }: { t: TactiqueState; q: QuestsState }): ReactElement {
  const w = q.board!.week
  const champ = w.champ ? t.gd!.champions.get(w.champ.champ) : undefined
  return (
    <Card title={tr('Cette semaine', 'This week')}>
      <div className="flex flex-col gap-2">
        {w.quests.map((x, i) => (
          <div key={i} className="flex items-start gap-2">
            <Status done={x.done} />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`text-xs ${x.done ? 'text-slate-400 line-through' : 'text-slate-100'}`}
                >
                  {txt(x.def.name)}
                </span>
                <span className="shrink-0 text-[10px] text-gold">+{x.def.xp} XP</span>
              </div>
              <div className="mt-1 flex items-center gap-2">
                <Bar value={x.cur / x.target} />
                <span className="shrink-0 text-[9px] tabular-nums text-slate-500">
                  {fmtNumber(x.cur)}/{fmtNumber(x.target)}
                </span>
              </div>
            </div>
          </div>
        ))}
        {champ && w.champ && (
          <div className="mt-1 flex items-center gap-2 rounded border border-white/10 p-2">
            <img
              src={champIcon(t.gd!.version, champ.id)}
              alt=""
              className="h-9 w-9 rounded border border-gold/50"
            />
            <div className="min-w-0 flex-1">
              <div className="text-[9px] uppercase tracking-wide text-slate-500">
                {tr('Champion de la semaine', 'Champion of the week')}
              </div>
              <div className="text-xs font-semibold text-slate-100">{champ.label}</div>
              <div className="text-[10px] text-slate-400">
                {tr(
                  'Jamais joué : joue-le (+100 XP), gagne avec (+300 XP).',
                  'Never played: play it (+100 XP), win with it (+300 XP).'
                )}
              </div>
            </div>
            <div className="flex flex-col items-end gap-0.5 text-[9px]">
              <span className={w.champ.played ? 'text-emerald-300' : 'text-slate-600'}>
                {tr('joué', 'played')}
              </span>
              <span className={w.champ.won ? 'text-emerald-300' : 'text-slate-600'}>
                {tr('gagné', 'won')}
              </span>
            </div>
          </div>
        )}
      </div>
    </Card>
  )
}

function Nemesis({ t, q }: { t: TactiqueState; q: QuestsState }): ReactElement | null {
  const n = q.board!.nemesis
  const v = q.board!.vengeances
  if (!n && !v) return null
  const champ = n ? t.gd!.champions.get(n.champ) : undefined
  return (
    <Card
      title={tr('Némésis', 'Nemesis')}
      right={
        v > 0 ? (
          <span className="text-[9px] text-slate-500">
            {tr(`${v} vengeance(s)`, `${v} revenge(s)`)}
          </span>
        ) : undefined
      }
    >
      {champ && n ? (
        <div className="flex items-center gap-2">
          <img
            src={champIcon(t.gd!.version, champ.id)}
            alt=""
            className="h-9 w-9 rounded border border-red-500/60 grayscale-[30%]"
          />
          <p className="text-[11px] leading-snug text-slate-300">
            {tr(
              `${champ.label} t’a éliminé ${n.kills} fois dans ta dernière défaite. Élimine-le deux fois dans une prochaine partie pour te venger (+200 XP).`,
              `${champ.label} killed you ${n.kills} times in your last loss. Kill them twice in a future game to get revenge (+200 XP).`
            )}
          </p>
        </div>
      ) : (
        <p className="text-[11px] text-slate-400">
          {tr('Personne à venger pour l’instant.', 'No one to avenge for now.')}
        </p>
      )}
    </Card>
  )
}

function Bingo({ q }: { q: QuestsState }): ReactElement | null {
  const w = q.board!.week
  if (!w.bingo.length) return null
  return (
    <Card
      title={tr('Bingo de la semaine', 'Weekly bingo')}
      right={
        <span className="flex items-center gap-1 text-[9px] text-slate-500">
          <Grid3x3 size={11} />{' '}
          {tr(`${w.lines} ligne(s) · +100 XP par ligne`, `${w.lines} line(s) · +100 XP per line`)}
        </span>
      }
    >
      <div className="grid grid-cols-4 gap-1">
        {w.bingo.map((c, i) => (
          <div
            key={i}
            title={c.conds.map(condText).join(' · ')}
            className={`flex min-h-[52px] items-center justify-center rounded border p-1 text-center text-[8.5px] leading-tight ${c.done ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-200' : 'border-white/10 bg-white/[0.03] text-slate-300'}`}
          >
            {(() => {
              const name = bingoName(c.conds)
              return name ? txt(name) : c.conds.map(condText).join(' · ')
            })()}
          </div>
        ))}
      </div>
      {w.full && (
        <p className="mt-2 text-center text-[11px] font-semibold text-gold">
          {tr('Grille complète ! +600 XP', 'Full card! +600 XP')}
        </p>
      )}
    </Card>
  )
}

function Feed({ q, openLog }: { q: QuestsState; openLog: () => void }): ReactElement | null {
  const items = q.board!.feed.slice(0, 8)
  if (!items.length) return null
  return (
    <Card
      title={tr('Dernières réussites', 'Latest achievements')}
      right={
        <button onClick={openLog} className="text-[10px] text-lolblue hover:underline">
          {tr('Tout le journal', 'Full log')}
        </button>
      }
    >
      <div className="flex flex-col gap-1">
        {items.map((f) => (
          <button
            key={f.key}
            onClick={openLog}
            className="flex items-center justify-between gap-2 text-left text-[11px] hover:text-slate-100"
          >
            <span className="flex min-w-0 items-center gap-1.5 truncate text-slate-300">
              <FeedIcon kind={f.kind} size={11} />
              <span className="truncate">{txt(f.name)}</span>
            </span>
            {f.xp > 0 && <span className="shrink-0 text-[10px] text-gold">+{f.xp}</span>}
          </button>
        ))}
      </div>
    </Card>
  )
}

// --- Playlists ---------------------------------------------------------------------------------

function Playlists({ t, q }: { t: TactiqueState; q: QuestsState }): ReactElement {
  const [open, setOpen] = useState<PlaylistId | null>(null)
  if (open) return <PlaylistDetail t={t} q={q} id={open} back={() => setOpen(null)} />
  const b = q.board!
  const hide = q.state!.hideCursed
  return (
    <div className="flex flex-col gap-1.5">
      {PLAYLISTS.filter((p) => !(hide && p.id === 'maudit')).map((p) => {
        const s = b.playlists.find((x) => x.id === p.id)!
        return (
          <button
            key={p.id}
            onClick={() => setOpen(p.id)}
            className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.04] p-2 text-left hover:border-lolblue/40"
          >
            <span
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded ${s.done === s.total ? 'bg-gold/20 text-gold' : 'bg-white/5 text-lolblue'}`}
            >
              {ICONS[p.icon]}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-xs font-semibold text-slate-100">{txt(p.name)}</span>
                <span className="shrink-0 text-[10px] tabular-nums text-slate-400">
                  {s.done}/{s.total}
                </span>
              </div>
              <div className="mt-1">
                <Bar value={s.done / s.total} tone={s.done === s.total ? 'gold' : 'blue'} />
              </div>
            </div>
            <ChevronRight size={14} className="shrink-0 text-slate-600" />
          </button>
        )
      })}
    </div>
  )
}

function PlaylistDetail({
  t,
  q,
  id,
  back
}: {
  t: TactiqueState
  q: QuestsState
  id: PlaylistId
  back: () => void
}): ReactElement {
  const p = PLAYLISTS.find((x) => x.id === id)!
  const b = q.board!
  const [filter, setFilter] = useState<'todo' | 'all' | 'done'>('todo')
  const [search, setSearch] = useState('')
  const [limit, setLimit] = useState(30)
  const current = t.champ?.id
  const list = useMemo(() => {
    const needle = search.trim().toLowerCase()
    const qs = QUESTS.filter((x) => x.pl === id).filter((x) => {
      const pr = b.progress.get(x.id)!
      if (filter === 'todo' && pr.done) return false
      if (filter === 'done' && !pr.done) return false
      if (needle) {
        const names = (x.champs ?? []).map((c) => q.data?.champById(c)?.name ?? c)
        const hay = [...x.name, ...names].join(' ').toLowerCase()
        if (!hay.includes(needle)) return false
      }
      return true
    })
    // Ton champion actuel d'abord, puis les plus avancées, puis les plus faciles.
    return qs.sort((a, c) => {
      const mine = (x: Quest): number => (current && x.champs?.includes(current) ? 1 : 0)
      if (mine(a) !== mine(c)) return mine(c) - mine(a)
      if (id === 'epopee') return 0
      const pa = b.progress.get(a.id)!
      const pc = b.progress.get(c.id)!
      if (pa.done !== pc.done) return pa.done ? 1 : -1
      return pc.best - pa.best || a.tier - c.tier
    })
  }, [id, b, filter, search, current, q.data])
  return (
    <div className="flex flex-col gap-2">
      <button
        onClick={back}
        className="flex items-center gap-1 self-start text-[11px] text-slate-400 hover:text-lolblue"
      >
        <ChevronLeft size={14} /> {tr('Playlists', 'Playlists')}
      </button>
      <div>
        <h2 className="flex items-center gap-1.5 font-cinzel text-sm font-bold text-gold">
          {ICONS[p.icon]} {txt(p.name)}
        </h2>
        <p className="text-[10px] text-slate-400">{txt(p.desc)}</p>
      </div>
      <div className="flex items-center gap-1">
        {(['todo', 'all', 'done'] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`rounded px-2 py-0.5 text-[10px] ${filter === f ? 'bg-lolblue/20 text-lolblue' : 'text-slate-500 hover:text-slate-300'}`}
          >
            {f === 'todo'
              ? tr('À faire', 'To do')
              : f === 'all'
                ? tr('Toutes', 'All')
                : tr('Réussies', 'Done')}
          </button>
        ))}
      </div>
      {id === 'signature' && (
        <label className="flex items-center gap-1.5 rounded border border-white/10 bg-black/30 px-2 py-1">
          <Search size={12} className="text-slate-500" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={tr('Chercher un champion…', 'Search a champion…')}
            className="w-full bg-transparent text-[11px] text-slate-200 outline-none placeholder:text-slate-600"
          />
          {search && (
            <button onClick={() => setSearch('')} className="text-slate-500">
              <X size={12} />
            </button>
          )}
        </label>
      )}
      {list.slice(0, limit).map((x) => (
        <QuestCard key={x.id} t={t} q={q} quest={x} p={b.progress.get(x.id)!} />
      ))}
      {list.length > limit && (
        <button className={btn} onClick={() => setLimit(limit + 30)}>
          {tr(
            `Voir plus (${list.length - limit} de plus)`,
            `Show more (${list.length - limit} more)`
          )}
        </button>
      )}
      {list.length === 0 && (
        <p className="text-center text-[11px] text-slate-500">{tr('Rien ici.', 'Nothing here.')}</p>
      )}
    </div>
  )
}

function QuestCard({
  t,
  q,
  quest,
  p
}: {
  t: TactiqueState
  q: QuestsState
  quest: Quest
  p: QuestProgress
}): ReactElement {
  const hidden = quest.secret && !p.done
  const pinned = q.state!.pinned.includes(quest.id)
  const champ = quest.champs?.length === 1 ? t.gd!.championsById.get(quest.champs[0]) : undefined
  const multi = quest.scope.kind !== 'game' || quest.scope.n > 1
  return (
    <section
      className={`rounded-lg border p-2.5 ${p.done ? 'border-emerald-500/30 bg-emerald-500/[0.04]' : p.locked ? 'border-white/5 bg-white/[0.02] opacity-60' : 'border-white/10 bg-white/[0.04]'}`}
    >
      <div className="flex items-start gap-2">
        {champ ? (
          <img
            src={champIcon(t.gd!.version, champ.id)}
            alt=""
            className="h-8 w-8 shrink-0 rounded border border-gold/40"
          />
        ) : (
          <span className="mt-0.5">
            <Status done={p.done} />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <span className="text-xs font-semibold leading-tight text-slate-100">
              {hidden ? '???' : txt(quest.name)}
            </span>
            <span className="shrink-0 text-[10px] font-semibold text-gold">
              +{TIER_XP[quest.tier]} XP
            </span>
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-1">
            <TierChip tier={quest.tier} />
            <Chip>{durationOf(quest)}</Chip>
            {quest.cursed && <Chip tone="orange">{tr('mieux en normale', 'best in normals')}</Chip>}
            {quest.title && !hidden && (
              <Chip tone="blue">
                {tr('titre', 'title')} : {txt(quest.title)}
              </Chip>
            )}
            {p.done && champ && <Chip tone="green">✓</Chip>}
          </div>
        </div>
        {!p.done && !hidden && !p.locked && (
          <button
            title={
              pinned
                ? tr('Retirer du suivi en partie', 'Stop tracking in game')
                : tr('Suivre en partie', 'Track in game')
            }
            onClick={() => q.togglePin(quest.id)}
            className={pinned ? 'text-gold' : 'text-slate-600 hover:text-gold'}
          >
            <Star size={14} fill={pinned ? 'currentColor' : 'none'} />
          </button>
        )}
      </div>
      {hidden ? (
        <p className="mt-1.5 text-[10px] italic text-slate-500">
          {tr(
            'Quête secrète : réussis-la pour la découvrir.',
            'Secret quest: complete it to reveal it.'
          )}
        </p>
      ) : (
        <>
          <p className="mt-1.5 text-[10px] italic leading-snug text-slate-400">{txt(quest.lore)}</p>
          <ul className="mt-1 space-y-0.5">
            {objectiveLines(quest, q.data).map((l, i) => (
              <li key={i} className="text-[10px] text-slate-300">
                · {l}
              </li>
            ))}
          </ul>
        </>
      )}
      {p.locked && (
        <p className="mt-1 flex items-center gap-1 text-[10px] text-slate-500">
          <Lock size={10} />{' '}
          {tr(
            'Chapitre verrouillé : termine le précédent.',
            'Locked chapter: finish the previous one.'
          )}
        </p>
      )}
      {!p.done && !p.locked && !hidden && (multi || p.best > 0) && (
        <div className="mt-1.5 flex items-center gap-2">
          <Bar value={p.best} />
          <span className="shrink-0 text-[9px] tabular-nums text-slate-500">
            {multi
              ? `${fmtNumber(Math.floor(p.cur))}/${fmtNumber(p.target)}`
              : tr(
                  `meilleur essai ${Math.round(p.best * 100)} %`,
                  `best try ${Math.round(p.best * 100)}%`
                )}
          </span>
        </div>
      )}
      {p.done && p.at && <DoneLine t={t} q={q} quest={quest} at={p.at} />}
    </section>
  )
}

/** Quête réussie : quand, et comment (détails repliés). */
function DoneLine({
  t,
  q,
  quest,
  at
}: {
  t: TactiqueState
  q: QuestsState
  quest: Quest
  at: number
}): ReactElement {
  const [open, setOpen] = useState(false)
  const item = q.board!.feed.find((f) => f.key === `q:${quest.id}`)
  const when = new Date(at)
  return (
    <div className="mt-1">
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-1 text-[9px] text-emerald-300/80 hover:text-emerald-200"
      >
        {tr('Réussie le', 'Completed on')} {when.toLocaleDateString(tr('fr-FR', 'en-US'))}{' '}
        {tr('à', 'at')}{' '}
        {when.toLocaleTimeString(tr('fr-FR', 'en-US'), {
          hour: '2-digit',
          minute: '2-digit',
          hourCycle: 'h23'
        })}
        <span className="text-lolblue">
          · {open ? tr('masquer', 'hide') : tr('comment ?', 'how?')}
        </span>
      </button>
      {open && (
        <div className="mt-1">
          <ProofView t={t} q={q} proof={item?.proof} />
        </div>
      )}
    </div>
  )
}

// --- Profil ------------------------------------------------------------------------------------

function Profile({ q }: { q: QuestsState }): ReactElement {
  const b = q.board!
  const s = q.state!
  const done = [...b.progress.values()].filter((p) => p.done).length
  const contracts = b.contracts.filter((c) => c.state === 'success').length
  const stat = (label: string, value: ReactNode): ReactElement => (
    <div className="rounded bg-white/[0.04] p-2 text-center">
      <div className="text-sm font-bold text-slate-100">{value}</div>
      <div className="text-[9px] text-slate-500">{label}</div>
    </div>
  )
  return (
    <>
      <div className="grid grid-cols-3 gap-1.5">
        {stat(tr('quêtes réussies', 'quests done'), `${done}/${QUESTS.length}`)}
        {stat(tr('contrats remplis', 'contracts'), contracts)}
        {stat(tr('vengeances', 'revenges'), b.vengeances)}
        {stat(tr('parties comptées', 'games counted'), b.games)}
        {stat(tr('série de jours', 'day streak'), b.today.streak)}
        {stat(tr('niveau', 'level'), b.level)}
      </div>
      <Card title={tr('Titres', 'Titles')}>
        <div className="flex flex-wrap gap-1">
          {b.titles.map((x) => (
            <button
              key={x.id}
              onClick={() => q.setTitle(x.id)}
              className={`rounded px-2 py-0.5 text-[10px] ${b.title.id === x.id ? 'bg-gold/25 text-gold' : 'bg-white/5 text-slate-300 hover:bg-white/10'}`}
            >
              {txt(x.name)}
            </button>
          ))}
        </div>
        <p className="mt-2 text-[10px] text-slate-500">
          {tr(
            'Nouveaux titres aux niveaux 3, 5, 8, 12, 16, 20, 25, 30, 40, 50, et avec certaines quêtes.',
            'New titles at levels 3, 5, 8, 12, 16, 20, 25, 30, 40, 50, and from some quests.'
          )}
        </p>
      </Card>
      <Card title={tr('Options', 'Options')}>
        <Toggle
          label={tr('Masquer les défis maudits', 'Hide cursed challenges')}
          hint={tr(
            'Règles absurdes, à tenter plutôt en partie normale.',
            'Absurd rules, best tried in normal games.'
          )}
          checked={s.hideCursed}
          onChange={q.setHideCursed}
        />
        <Toggle
          label={tr('Quêtes activées', 'Quests enabled')}
          hint={tr(
            'En pause : rien n’est perdu, les parties continuent de compter à la reprise.',
            'Paused: nothing is lost, games count again when resumed.'
          )}
          checked={s.enabled}
          onChange={q.setEnabled}
        />
        <p className="mt-1 text-[10px] text-slate-500">
          {tr(
            'Les quêtes se vérifient avec le bilan de chaque partie : garde le bilan automatique activé (Réglages).',
            'Quests are checked with each game’s review: keep automatic reviews enabled (Settings).'
          )}
        </p>
      </Card>
    </>
  )
}
