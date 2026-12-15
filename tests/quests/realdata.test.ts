import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'fs'
import { join } from 'path'
import { repairStoredRoles, type GameFacts } from '../../src/renderer/src/engine/postgame'
import { gameTypeOf } from '../../src/shared/queues'
import { isLane } from '../../src/renderer/src/engine/role'
import { QUESTS } from '../../src/renderer/src/quests/catalog'
import { evaluate, newState, prepareGames, ensureState } from '../../src/renderer/src/quests/engine'
import { objectiveLines } from '../../src/renderer/src/quests/text'
import { ALL_CHAMPS, DATA } from './helpers'

// Vraies parties : QUEST_REPORTS=<dossier des bilans> npm test. Toutes les quêtes sont évaluées sur
// toutes les parties enregistrées (comme si les quêtes avaient été activées avant la première).

const dir = process.env.QUEST_REPORTS

test('quêtes sur les vraies parties', { skip: !dir }, () => {
  const facts: GameFacts[] = []
  for (const name of readdirSync(dir!)) {
    if (!name.endsWith('.json')) continue
    const f = JSON.parse(readFileSync(join(dir!, name), 'utf-8'))
    if (f?.v !== 1 || !gameTypeOf(f.queueId) || (f.role != null && !isLane(f.role))) continue
    facts.push(repairStoredRoles(f))
  }
  const t0 = Date.now()
  const games = prepareGames(facts, DATA, [])
  const now = Math.max(...facts.map((f) => f.createdAt)) + 3600 * 1000
  const state = ensureState({ ...newState(0) }, games, now, { owned: ALL_CHAMPS })
  const b = evaluate(state, games, now)
  const ms = Date.now() - t0
  const done = QUESTS.filter((q) => b.progress.get(q.id)!.done)
  const byTier = [1, 2, 3, 4, 5].map((tier) => {
    const all = QUESTS.filter((q) => q.tier === tier)
    const tried = all.filter((q) => b.progress.get(q.id)!.tries > 0)
    return {
      tier,
      total: all.length,
      tried: tried.length,
      done: all.filter((q) => b.progress.get(q.id)!.done).length
    }
  })
  console.log(`${facts.length} parties, ${games.length} évaluées en ${ms} ms`)
  console.log(
    `${done.length} quêtes réussies, niveau ${b.level} (${b.xp} XP), titre : ${b.title.name[0]}`
  )
  for (const x of byTier)
    console.log(`  difficulté ${x.tier} : ${x.done} réussies / ${x.tried} tentées / ${x.total}`)
  for (const p of b.playlists) console.log(`  ${p.id} : ${p.done}/${p.total}`)
  console.log('  Réussies :', done.map((q) => q.id).join(', '))
  const near = QUESTS.filter(
    (q) => !b.progress.get(q.id)!.done && b.progress.get(q.id)!.best >= 0.85
  )
  console.log(
    '  Presque :',
    near.map((q) => `${q.id} (${Math.round(b.progress.get(q.id)!.best * 100)} %)`).join(', ')
  )
  for (const q of done.slice(0, 5))
    console.log(`  ${q.id} : ${objectiveLines(q, DATA).join(' · ')}`)
  assert.ok(ms < 3000, `évaluation trop lente : ${ms} ms`)
  // Les difficultés se suivent : on réussit plus souvent les faciles que les légendaires.
  const rate = (x: (typeof byTier)[number]): number => (x.tried ? x.done / x.tried : 0)
  assert.ok(rate(byTier[0]) >= rate(byTier[2]))
  assert.ok(rate(byTier[2]) >= rate(byTier[4]))
  assert.ok(rate(byTier[4]) < 0.35, 'quêtes légendaires trop faciles')
})
