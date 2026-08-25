# Shtus Crush 2

A TYH ("Thank You Hashem") match-3 game modeled on Candy Crush, themed on the
**No Shtus** music video (TYH Nation / Avraham Fried): a whimsical Wonka-style
candy factory where grumpy SHTUS vending machines flash discouraging nonsense —
and the player clears it away with sweetness.

## Play Contract

- **Core themes expressed by the loop** (from TYH core messaging):
  - *Divine Providence & Hidden Reality (Theme 2)* — the board is littered with
    "shtus goo" and junk. The player's repeated verb — matching sweet things —
    literally clears the fog of shtus off the board and reveals the bright
    board beneath. Sparks are redeemed by engaging with ordinary things
    (candies) with the right intention.
  - *The battle is winnable (Theme 7)* — SHTUS machines flash yetzer-hara
    one-liners ("YOU'LL NEVER WIN"). Shutting one down flips its screen to the
    truth ("HASHEM LOVES YOU!"). Machines are powered down and bounced —
    never harmed. No villains; the machines are silly, not evil.
  - *Gratitude is a verb (Themes 2–3)* — matches fill a **Thank You Hashem
    meter**. When full, the *player taps it* to shout Thank You Hashem — an
    action the player performs — releasing a joyful burst that clears shtus.
- **Audience:** kids ~7+ and families. Session: one level ≈ 2–4 minutes.
- **Fantasy:** you're a Farbrengable worker in the TYH candy factory, sweeping
  out the shtus the machines spilled everywhere.
- **Core verb:** swap two adjacent candies to match 3+; cascades, special
  candies and combos exactly in the Candy Crush idiom.
- **Success:** per-level objectives — target score, clear all shtus goo, drop
  tzedakah pushkas to the bottom, or power down a SHTUS machine by collecting
  its candy colors. 1–3 stars by score.
- **Recovery / failure:** out of moves = warm "Almost! Every try counts."
  Unlimited retries, **no lives system, no progress loss, no shame.**
  Wrong swaps bounce back gently. Auto-shuffle when no moves exist.
- **Input:** mouse drag/click-click and touch drag/tap-tap.
- **Content review:** no halachic claims anywhere. Machine flip-messages are
  generic encouragement; flag copy for a quick human read before release.
  The pushka is labeled צדקה via code-rendered text (not generated art).
- **Visual family:** No Shtus video — Wonka candy factory, plum/caramel
  palette, candy-cane pipes, gears, Edison bulbs — framed in TYH navy
  `#16224A` / electric yellow `#FFE81C` UI chrome. Thankee gummy candy is
  recolored from the locked reference
  (`brachah-match/assets/characters/cool-guide.png`).
- **Platform / budget:** static HTML/CSS/JS + canvas. 60 fps desktop, playable
  mobile. No frameworks, no build step.

## Run

```bash
cd /Users/moti/tyh-games/shtus-crush-2
python3 -m http.server 8141
# open http://localhost:8141
```

## Layout

- `index.html`, `css/`, `js/` — the game (no build step)
- `js/board.js` — pure match-3 engine (no DOM; testable in Node)
- `js/levels.js` — all level data (pure data)
- `assets/` — optimized runtime art (WebP/PNG derivatives)
- `refs/` — masters, generation references, video storyboards (not shipped)
- `tools/` — asset pipeline + headless engine tests

## Dev / debug

- `?level=N` jumps straight into level N.
- `node tools/engine-test.mjs` runs headless random-play simulations over
  every level (move validity, cascade resolution, shuffle, objectives).

## Verification status (2026-08-25)

- `node tools/engine-test.mjs` — all invariants held across all 15 levels × 3
  seeds (no empty playable cells, no unresolved runs, shuffle rescues, pushka
  delivery, machine collection, goo clearing).
- Playwright click-through (desktop 1280×800 + iPhone-ish 390×844):
  title → map → intro → gameplay swaps → Sweet Finish → win modal with star
  animation; lose modal; TYH-meter burst; machine message flip to happy state;
  goo/junk/holes/pushka levels all render and resolve; every level loads with
  zero console errors. Screenshots in `refs/shots/`.
- Audio is fully synthesized WebAudio (verified no exceptions; not audibly
  reviewed — worth one human listen).

## Asset provenance

All art generated 2026-08-25 via Higgsfield (nano-banana-pro) + background
removal, masters in `refs/gen/`, optimized WebP derivatives in `assets/`.
The Thankee gummy was generated against the locked Thankee reference
(`brachah-match/assets/characters/cool-guide.png`). Storyboard frames of the
No Shtus video used as style reference live in `refs/sb/`.

## Content review status

Encouraging copy and the Hebrew word צדקה need a qualified human read before
public release. No brachos/halacha content is present by design.
