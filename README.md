# Tactical Analyzer

A free desktop companion for League of Legends, built for **ranked**: every role (top, jungle, mid, bot,
support) on Summoner's Rift, in ranked and normal games (same rules, same statistics). ARAM, ARAM:
Mayhem, Swiftplay, rotating modes and Arena are not supported: a banner says so and the game is never
counted.

- **Champion select**: pick and ban suggestions ranked for the current draft (champion strength this
  patch, direct opponent, synergy with allies and matchups against picked enemies, enemy team
  composition, your mastery and your own results), and the usual early game of the enemy jungler.
  Each criterion's weight, champion strength included, is measured every night on the next day's
  games, and the draft advice is checked the same way (Settings, "Engine quality"). Wherever the
  collected games measure something, the measurement decides; hand-written rules remain only where no
  data exists (champion mastery, pick order, champions with no data yet).
- **Runes and items**: a rune page and an item order adapted to the enemy team, sent to the client as
  the app's own rune page and item set. During the game, the suggested build keeps adapting to the
  enemy items and to your inventory (build suggestions only). Items 2 to 6 are chosen one at a time from
  the items you already have and the game state (measured at equal gold on collected games; the 2nd core
  item is only replaced once this is shown to win on the next day's games). Each piece of that advice
  (purchase threshold, specific enemies, measured defense) is tested every night on the same purchases,
  and dropped only where the advice clearly wins more without it. Against a main threat (an
  enemy with far more items than their team, or the one causing most of your recent deaths), defense is
  prioritized only where collected games show it wins. Rune, boots, start and skill suggestions are also
  checked every night against the next day's games; the start,
  boots (and when to buy them), keystone and build family also account for your direct opponent and
  for your own team's damage profile. In game, each enemy's actual items progressively replace their usual
  profile (a lethality Miss Fortune is not treated as a crit threat), and the same goes for your allies;
  enemy summoner spells and keystones (shown by the Live Client Data API) count too.
  Kayn's two forms (Rhaast, red, filled by damage to melee champions; Shadow Assassin, blue, by damage
  to ranged champions) each get their own full build, computed from the games played in that form
  (Riot records the form in every match). Until you take your form, the app shows which one is likely
  from the enemy team (how many enemies are ranged, as measured on collected games), keeps the start and
  the 1st item shared when one item suits both forms, shows both follow-ups side by side and puts both
  in the shop item set; only the rune page, set before the game, follows the likely form. Once you have
  transformed, one click on your form (or buying an item that belongs to one form only) makes the whole
  build follow it. The item plan keeps that form's core items as they are and picks the next items from
  that form's options first (next-item measures mix both forms, so they used to suggest items from
  neither path); other items stay under "If needed". The post-game review judges your 1st item against
  the shared advice and the rest against the build of the form you took.
  Safeguards: an item only enters the plan if players of that champion actually buy it (at least 50
  purchases and 1% of them), a core item is only replaced by an item that at least 5% of that champion's
  players build at that point, the displayed 2nd and 3rd items only change when another item clearly
  beats them, the build family you started is the one where most of your gold already is (a
  component shared by two items no longer switches it), and a planned item whose components you
  all own comes first.
  Roles of both teams are assigned together (each team gets one player per role): Smite first, then
  the role given by the client (your allies, in champion select) or by the game (everyone, from the
  loading screen), then how often each champion plays each role (measured on collected games). Enemy
  roles are therefore likely during champion select (the client hides them) and certain in game; the
  Analysis tab shows them, with the probability while they are not certain.
  Summoner spells are suggested too, from your direct opponent's type (ranged or melee, AP or AD) and
  the game. Once the build is complete, the
  build panel can suggest replacing an item that no longer fits the game (sell value and missing gold
  shown), but only while this advice is shown to win games: it is checked every night against the next
  day's games (result shown in Settings), and is currently off on Summoner's Rift, where every sell-and-buy
  went with losing.
- **Post-game review**: farm, gold and level against your direct opponent, build compared with the
  suggestion at each purchase, components sold without going into any item, deaths, objectives and
  vision, against benchmarks of your role and rank.
  Ranked and normal games count together (same rules, same benchmarks; normal games are marked as such),
  so every reviewed game helps your ranked statistics. Custom games, games against AI and games smaller
  than 5v5 still get suggestions but are never counted.

Statistics come from a nightly job ([tactique-meta](https://github.com/NoeLanternier/tactique-meta))
that reads ranked solo games of Master+ and Gold to Emerald players through the official Riot API (League-V4, Match-V5) and publishes aggregated, anonymous statistics. The Riot API key is only used by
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
- Free, no ads, no paid feature.

The source of truth for the edition is `src/shared/edition.ts` (`RIOT_COMPLIANT = true`).

## Privacy

Everything stays on your computer: settings, post-game reviews (one small JSON file per game) and the
cached meta files, a small diagnostic log (`diagnostic.log`, at most about 1 MB) and a log of the advice
the app showed (`journal-conseils.jsonl`: champion, item and rune ids only, at most 8 MB), used to check
the advice against real games afterwards. Nothing is sent anywhere; the app only downloads the public
meta files and its own updates from GitHub.

## Troubleshooting

If the panel shows but no button responds, the app repairs itself within a few seconds (window state
re-applied, panel reloaded if it stopped responding). Otherwise press **Ctrl + Shift + T**: it resets
the window and reloads the panel if it is not responding. What happened is written to
`%APPDATA%\tactical-analyzer\diagnostic.log` (attach it to a bug report).

If hovering still highlights buttons but clicks do nothing (often after Windows starts, locks or turns
the screen off), a Chromium flaw hid the small window that carries the page's clicks. The calculation
that hid it is turned off, and if a click is still lost, the app notices, resizes the panel by one pixel
(which brings that window back) or reloads it if needed. **Ctrl + Shift + T** does the same.

## Development

```
npm ci
npm run dev        # development
npm test           # engine tests
npm run build:win  # Windows installer (dist/)
```

Each push to `main` builds and publishes a new version in the GitHub Releases (see
`.github/workflows/release.yml`); installed apps update automatically.

## Legal

Tactical Analyzer isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot
Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and
all associated properties are trademarks or registered trademarks of Riot Games, Inc.
