import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildGameData, type GameData } from '../../src/renderer/src/engine/gameData'
import { soldComponents, type GameFacts } from '../../src/renderer/src/engine/postgame'
import { setLang } from '../../src/shared/i18n'

/* eslint-disable @typescript-eslint/no-explicit-any */

// Erreur relevée sur de vraies parties (31 décembre 2026, Lillia et Zaahen) : le Bilan comptait
// comme « revendus » les Chaussures légèrement magiques (rune) améliorées en Sandales de Mercure,
// le Protège-bras du savant devenu Protège-bras pulvérisé, puis celui-ci terminé en Zhonya.

setLang('fr')

const item = (name: string, total: number, extra: Record<string, unknown> = {}): any => ({
  name,
  gold: { total, purchasable: true },
  maps: { '11': true },
  tags: ['SpellDamage'],
  stats: {},
  ...extra
})
const ITEMS = {
  data: {
    '1001': item('Boots', 300, { tags: ['Boots'], into: ['3111'] }),
    '1033': item('Null-Magic Mantle', 450, { tags: ['SpellBlock'], into: ['3111'] }),
    '2422': item('Slightly Magical Footwear', 300, {
      tags: ['Boots'],
      gold: { total: 300, purchasable: false },
      inStore: false,
      into: ['3111']
    }),
    '3111': item("Mercury's Treads", 1250, { tags: ['Boots'], from: ['1001', '1033'] }),
    '1052': item('Amplifying Tome', 400, { into: ['2420', '2421'] }),
    '1029': item('Cloth Armor', 300, { tags: ['Armor'], into: ['2420', '2421'] }),
    '2420': item("Seeker's Armguard", 1600, { from: ['1052', '1029', '1052'], into: ['3157'] }),
    '2421': item('Shattered Armguard', 1600, { from: ['1052', '1029', '1052'], into: ['3157'] }),
    '1058': item('Needlessly Large Rod', 1200, { into: ['3157'] }),
    '3157': item("Zhonya's Hourglass", 3250, { from: ['1058', '2420'] }),
    '3051': item('Hearthbound Axe', 1200, { tags: ['Damage'] })
  }
}
const gd: GameData = buildGameData({
  version: '16.24.1',
  championsFr: { data: {} },
  championsEn: { data: {} },
  runesEn: [],
  runesFr: [],
  itemsEn: ITEMS,
  itemsFr: ITEMS
} as any)

test('bilan : bottes de la rune, protège-bras transformé puis terminé : pas des reventes', () => {
  const facts = {
    me: 7,
    items: [
      [630, 7, 2422, 1],
      // Chaussures légèrement magiques améliorées en Sandales de Mercure.
      [687, 7, 2422, 0],
      [687, 7, 3111, 1],
      [1610, 7, 2420, 1],
      // Protège-bras du savant devenu pulvérisé (immobilisation utilisée).
      [1663, 7, 2420, 0],
      [1663, 7, 2421, 1],
      // Protège-bras pulvérisé terminé en Sablier de Zhonya.
      [1826, 7, 2421, 0],
      [1826, 7, 3157, 1]
    ]
  } as unknown as GameFacts
  assert.deepEqual(soldComponents(gd, facts), [])
})

test('bilan : une vraie revente reste comptée', () => {
  const facts = {
    me: 7,
    items: [
      [300, 7, 2420, 1],
      [301, 7, 3051, 1],
      // Protège-bras revendu seul, Hache revendue pour des bottes (sans lien de recette).
      [900, 7, 2420, 0],
      [1200, 7, 3051, 0],
      [1200, 7, 1001, 1]
    ]
  } as unknown as GameFacts
  assert.deepEqual(
    soldComponents(gd, facts).map((x) => x.item.name),
    ["Seeker's Armguard", 'Hearthbound Axe']
  )
})
