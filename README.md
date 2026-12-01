# Tactical Analyzer

A free desktop companion for League of Legends, for every role (top, jungle, mid, bot, support) and for
ARAM, ARAM: Mayhem and rotating modes (URF, ARURF, One for All…).

- **Champion select**: pick and ban suggestions ranked for the current draft (champion strength this
  patch, direct opponent, synergy with allies and matchups against picked enemies, enemy team
  composition, your mastery and your own results), and the usual early game of the enemy jungler.
  Each criterion's weight, champion strength included, is measured every night on the next day's
  games, and the draft advice is checked the same way (Settings, "Engine quality"). Wherever the
  collected games measure something, the measurement decides; hand-written rules remain only where no
  data exists (champion mastery, pick order, ARAM: Mayhem augments, champions with no data yet).
- **ARAM and other all-random modes**: your champion and the bench champions ranked for the mode, your
  allies and your mastery (no bans and no direct opponent in these modes). The app never swaps or
  rerolls for you. **ARAM: Mayhem**: Riot keeps this mode's games private, so the app uses the ARAM
  builds (same map, same items) without a rune page.
- **Runes and items**: a rune page and an item order adapted to the enemy team, sent to the client as
  the app's own rune page and item set. During the game, the suggested build keeps adapting to the
  enemy items and to your inventory (build suggestions only). Items 2 to 6 are chosen one at a time from
  the items you already have and the game state (measured at equal gold on collected games; the 2nd core
  item is only replaced once this is shown to win on the next day's games). Against a main threat (an
  enemy with far more items than their team, or the one causing most of your recent deaths), defense is
  prioritized only where collected games show it wins. Rune, boots, start and skill suggestions are also
  checked every night against the next day's games; the start,
  boots (and when to buy them), keystone and build family also account for your direct opponent and
  for your own team's damage profile. In game, each enemy's actual items progressively replace their usual
  profile (a lethality Miss Fortune is not treated as a crit threat), and the same goes for your allies;
  enemy summoner spells and keystones (shown by the Live Client Data API) count too.
  Summoner spells are suggested too, from your direct opponent's type (ranged or melee, AP or AD) and
  the game. Once the build is complete, the
  build panel can suggest replacing an item that no longer fits the game (sell value and missing gold
  shown), but only while this advice is shown to win games: it is checked every night against the next
  day's games (result shown in Settings), and is currently off on Summoner's Rift, where every sell-and-buy
  went with losing.
- **Post-game review**: farm, gold and level against your direct opponent, build compared with the
  suggestion at each purchase, deaths, objectives and vision, against benchmarks of your role and rank
  (in ARAM and the other modes: damage and gold per minute, damage share, deaths and build, against
  benchmarks of the mode; in ARAM: Mayhem, ARAM benchmarks scaled to the players of your own Mayhem
  games). Each game type is measured on its own: ranked, normal (same benchmarks, same rules),
  Swiftplay (accelerated game: benchmarks from the other players in your role in your Swiftplay games)
  and each mode. Custom games, games against AI and games smaller than 5v5 are never counted.

Statistics come from a nightly job ([tactique-meta](https://github.com/NoeLanternier/tactique-meta))
that reads ranked solo games of Master+ and Gold to Emerald players, and the ARAM and rotating-mode
games of those players and of the players they meet in these modes (ARAM: Mayhem games are not
available in the Riot API), through the official Riot API (League-V4, Match-V5) and publishes aggregated, anonymous statistics. The Riot API key is only used by
that job (GitHub Actions secret); this app never contains or uses an API key.

## Riot policies

This edition follows the [Riot Games third-party policies](https://developer.riotgames.com/policies/general):

- No timers (abilities, summoner spells, objectives), no power-spike notifications.
- No alert or message during the game that tells the player what to do based on the game state; the
  in-game panel only shows the suggested build and the enemy team composition analysis.
- No automation of gameplay; nothing is read from or written to the game process. The app uses the
  local client API (rune page, item set, champion select) and the Live Client Data API.
- Only information that players can see in the client or the game is used; no hidden information
  about other players.
- In ARAM, champion select only shows a ranking of your champion and the bench; swapping and rerolling
  stay manual. ARAM: Mayhem augments are not ranked or suggested: Riot keeps the mode's game data
  private.
- Free, no ads, no paid feature.

The source of truth for the edition is `src/shared/edition.ts` (`RIOT_COMPLIANT = true`).

## Privacy

Everything stays on your computer: settings, post-game reviews (one small JSON file per game) and the
cached meta files, and a small diagnostic log (`diagnostic.log`, at most about 1 MB). Nothing is sent
anywhere; the app only downloads the public meta files and its own updates from GitHub.

## Troubleshooting

If the panel shows but no button responds, the app repairs itself within a few seconds (window state
re-applied, panel reloaded if it stopped responding). Otherwise press **Ctrl + Shift + T**: it resets
the window and reloads the panel if it is not responding. What happened is written to
`%APPDATA%\tactical-analyzer\diagnostic.log` (attach it to a bug report).

## Development

```
npm ci
npm run dev        # development
npm run build:win  # Windows installer (dist/)
```

Each push to `main` builds and publishes a new version in the GitHub Releases (see
`.github/workflows/release.yml`); installed apps update automatically.

## Legal

Tactical Analyzer isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot
Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and
all associated properties are trademarks or registered trademarks of Riot Games, Inc.
