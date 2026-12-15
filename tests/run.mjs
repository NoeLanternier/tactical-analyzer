// Lance les tests compilés (npm test) : tous les fichiers *.test.js de out/test/tests.
import { readdirSync } from 'fs'
import { join } from 'path'
import { spawnSync } from 'child_process'

const root = join('out', 'test', 'tests')
const files = readdirSync(root, { recursive: true })
  .map(String)
  .filter((name) => name.endsWith('.test.js'))
  .map((name) => join(root, name))
const res = spawnSync(process.execPath, ['--test', ...files], { stdio: 'inherit' })
process.exit(res.status ?? 1)
