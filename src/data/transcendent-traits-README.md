# Transcendent weapon traits — `transcendent-traits.json`

Data for the Arche Oculus app's **color-coded Transcendent ability descriptions**.
Built 2026-12-02. Covers all 13 Transcendent (Tier4) weapons.

## Source

- Trait names and key phrases are taken from **Nexon's public weapon metadata**
  (`https://open.api.nexon.com/static/tfd/meta/en/weapon.json`, 109 weapons),
  specifically each Transcendent weapon's `weapon_perk_ability_description`.
  The description sentences themselves name the traits (e.g. Sparky's "Zap"
  describes "Electric Skill Power Amplification Rate", "Tingle" and
  "Tingling Shock" in order), so the key phrases are the distinctive effect
  names as written by Nexon. Nothing was invented.
- Cross-checked against GamesLantern build pages, which list the same three
  traits per weapon (e.g. Sparky: "Electric Skill Power Amplification Rate",
  "On hitting an enemy inflicted with Tingle", "Tingling Shock" —
  `tfd.gameslantern.com`). The trait order (1/2/3) matches the in-game point
  allocation order and the `TRAIT_COLORS` order in `ui.js` (gold, purple,
  green).

## File format

```json
{
  "Sparky": {
    "ability": "Zap",
    "traits": [
      { "name": "Electric Skill Power Amplification Rate", "keys": ["Electric Skill Power Amplification Rate"] },
      { "name": "Tingle", "keys": ["Tingle"] },
      { "name": "Tingling Shock", "keys": ["Tingling Shock"] }
    ]
  }
}
```

- Keyed by weapon name (as it appears in the profile). `ability` is the
  Transcendent ability name, for reference only.
- Each trait has a `name` (display label) and `keys` — the distinctive
  phrases that identify that trait's sentences in the ability description.
  Keys are the specific effect names, NOT generic words: e.g. trait 2 of
  Nightmare Launcher is keyed on "Purple Nightmare", not "Nightmare", so
  the trait-3 sentence "grants Enemies' Nightmare to self" does not match
  it. Likewise "Emperor's Guard Lance" is deliberately NOT a key (it appears
  in several traits' sentences); trait 1 of that weapon is keyed on
  "Preview Mode" only.
- A weapon not in this file (e.g. a future Transcendent weapon) falls back
  to the plain uncolored description — never color the wrong text.

## Matching rule (implemented in `ui.js` `colorAbilityDescription`)

1. Split the ability description into sentences (on sentence-ending
   punctuation and newlines).
2. A sentence containing "does not affect other skill effects" is the
   disclaimer — it is never colored and does not change the current trait.
3. Sentences run in trait order, so the matcher keeps a "current trait"
   pointer: for each sentence it finds the highest-index trait whose key
   phrase appears in the sentence, and advances the pointer to it if that
   is later than the current trait — it never goes back. A sentence naming
   an earlier trait is naming it as a condition, not as its effect (e.g.
   ATR-0 "When defeating an enemy with a Non-Attribute Skill or Arche
   Energy Bullets, there is a chance to trigger Arche Explosion" is trait
   3, even though the trait-2 phrase appears first; Unleashed Instinct
   "Inflicting Excessive Bleeding grants Hunting Instinct to self." is
   trait 3 for the same reason).
4. A sentence matching no trait inherits the color of the most recently
   colored trait (it continues/modifies that trait's effect, e.g.
   Nightmare Launcher "Decreases the Additional Damage as the number of
   targets hit increases." inherits trait 2, and "Additionally, grants
   Enemies' Nightmare to self..." inherits trait 3). If no trait has been
   colored yet, it stays the default color.
5. Colors are `TRAIT_COLORS` from `ui.js`: trait 1 gold `#f8c938`,
   trait 2 purple `#dd61ff`, trait 3 green `#6ae196` — the same colors as
   the point-distribution bar and legend, so the description and the bar
   agree.

## Known judgment calls

- ARMIS "On Multi-Hit, launches an additional Interceptor Missile and
  decreases Countdown." colors as trait 2 (it follows the trait-2
  sentence and the matcher never goes back), even though it names the
  trait-1 Interceptor Missile. It is a hybrid sentence — the missile
  launch is trait 1, the Countdown decrease is the trait-2 mechanic —
  so trait 2 is defensible.
- EXCAVA Pulsar "Dealing a critical hit adds more to the shot count of
  Pulse Bolt and the Compressed Round." colors as trait 3 (the later
  trait named). It is a shared mechanic for both, so either color is
  defensible.
