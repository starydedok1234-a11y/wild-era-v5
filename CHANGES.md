# Wild Era — Economy, Defuse & Weapon Finish Update

## Changes
- Crystal wallet displays infinity; cases and upgrades do not consume crystals.
- Added Headshot, No Scope and Kill in Air image badges to the kill feed.
- Bomb roles are now explicit: Blue defends and defuses; Red attacks and plants.
- E starts defusing within range. Base defuse time is 7 seconds; a purchased defuse kit reduces it to 4 seconds.
- Added defuse kit to the equipment buy menu for $400.
- Reduced bomb explosion voice volume and reduced ticking-loop volume / removed pitch ramp.
- Round transition fades to black for 3 seconds before the next round.
- Bomb-mode player starts with a pistol only; other weapons must be purchased during the buy phase.
- Starting cash is $800; round reward adds $3,250, capped at $16,000.
- Weapon hotkeys: 1 knife, 2 pistol, 3 rifle, 4 sniper, 5 grenade.
- Default weapon models use a dark/black finish. Equipped skin materials vary brightness, roughness and procedural abrasion based on saved Float.
- Inventory shows individual dropped skin instances with their wear metadata.

## Included user images
- assets/ui/headshot.png
- assets/ui/no_scope.png
- assets/ui/kill_in_air.png

## Validation
- JavaScript syntax checked with Node.js.
- ZIP integrity checked after packaging.
- Full browser / multiplayer / physical mobile playtest has not been performed.


## Major Update — Wild Era
- Reframed all pistols: smaller, raised and farther from the camera; Tec-9 reduced further.
- Repositioned and reduced the knife to keep the first-person hands more visible.
- Added player bullet tracers; bot tracers remain supported.
- Fixed no-scope state capture before AWP auto-unscopes and added airborne kill markers.
- Improved AUG / SG 553 scoped overlay and airborne weapon pose.
- Reworked skin upgrader: choose source and exact target skin, four chances (12/22/34/48%), and wheel / arrow / bar animations.
- Slowed upgrade animation and added decelerating synthetic roll clicks to upgrades and cases.
- Strengthened float-based scratches and wear on equipped skin textures.
- Increased kill medal visibility and improved inventory float labels.

## UI / Presentation Update (this build)

### Navigation
- Main navigation moved to a **horizontal top bar** beside the WILD ERA brand:
  PLAY · ARSENAL · SKINS · CASES · UPGRADER · SETTINGS (no vertical sidebar).
- Active section highlighted with a lime underline and tinted background; hover states are animated.
  The bar wraps and scrolls on narrow screens, so no section is ever cut off.

### Cases
- The case grid now shows the six supplied transparent case PNGs
  (`assets/cases/starter|warrior|strike|silver|apex|great.png`), unmodified, at their own aspect ratio.
- Prices are exactly as specified: Starter 10 · Warrior 25 · Strike 35 · Silver 45 · Apex 75 · Great 100.
- Grid is responsive (`auto-fill`), so all six cases fit on one row on desktop.

### Viewmodel customisation (Settings → ОТОБРАЖЕНИЕ ОРУЖИЯ)
- Position X/Y/Z, rotation X/Y/Z (degrees) and scale sliders, each with a live numeric readout.
- Presets: По умолчанию / По центру / Слева / Справа / Компактно / Своё.
- Reset button and a canvas preview showing the offset against the eye line.
- Applied through one `vmOffset` group between the camera and the whole arms+weapon rig,
  so the gun and hands move together. **Purely visual**: collision, movement, camera aim,
  damage, accuracy and hit detection are untouched.
- Saved in `prefs.viewmodel` (localStorage) and restored on the next launch.
  A custom setup is never overwritten by a preset unless a preset is clicked.

### Validation performed in this build
- Page boots with 0 console errors and 0 page errors (Chromium, SwiftShader GL).
- Cases tab: 6 cards, all 6 artwork images load at their native 677×369.
- Prices read back from the DOM: 10 / 25 / 35 / 45 / 75 / 100.
- Viewmodel: selecting "Слева" writes `{x:-0.16,ry:0.06,preset:'left'}` to localStorage;
  after deploying into a match the offset group reads position `(-0.16, 0, 0.02)` and
  rotation `(0, 0.00105, 0)` rad — the rig transform matches the saved setting.
- Match starts, HUD, kill feed and bot AI run unchanged.
- Full multiplayer / physical-mobile playtest has not been performed.

## Update 2 — Skin shop restored, STRACE mobile UI + customisation

### Skin shop (was blocked)
- The SKINS tab is a real shop again. Every card has **ОСМОТР** (inspect the model in 3D)
  and **КУПИТЬ / НАДЕТЬ**; nothing is a dead end any more.
- Filter bar: free-text search, weapon chips (all + one per weapon), and a status filter
  (все / в инвентаре / только из кейсов). Empty result shows a hint instead of a blank panel.
- Balance is shown (∞) and the buy action adds the skin to `prefs.ownedSkins` and equips it.
- The old "ЭТОТ СКИН МОЖНО ТОЛЬКО ВЫБИТЬ ИЗ КЕЙСА" block was replaced by the purchase path.

### STRACE mobile UI (default)
- In-game touch HUD now follows the reference sketch: round **3 / 1 · 0 / 2 / shield** cluster
  top-centre, **◀ weapon ▶** switch panel top-right, joystick bottom-left, fire + scope + jump
  bottom-right. The two number rings are live (weapon slot / round).
- The score bar and objective moved down so nothing overlaps the STRACE cluster.
- ⚙ button (top-left, under the layout label) opens the **phone settings sheet** with three
  tabs: РАСКЛАДКА / ИГРА / ВИД. It fits inside a 844×390 landscape viewport.

### Customisation (both places)
- SETTINGS → МОБИЛЬНОЕ УПРАВЛЕНИЕ and the in-game ⚙ sheet share one config:
  presets **STRACE / КЛАССИКА / ЛЕВША / МИНИМУМ**, button size, opacity, stick size,
  stick dead-zone, per-button opacity sliders, per-button reset, "РАССТАВИТЬ КНОПКИ"
  (drag to move), and СБРОС.
- Layout, opacity, size and positions are saved in `prefs.touch` / `prefs.touchLayout`
  and restored on the next launch. Purely presentational — no gameplay values touched.
- The ⚙ sheet's ИГРА tab writes the same `prefs.sensitivity` / `prefs.fx` as the menu sliders
  (verified: setting 2.2 in the sheet landed in storage), and ВИД tab edits the viewmodel offset.

### Validation
- Desktop: 35 skin cards, 35 buy buttons, 10 weapon chips, balance ∞; search "puppy" → 1 card;
  buy → `ownedSkins` 0 → 1, preview button reads "КУПИТЬ · 60 CR".
- Mobile landscape 844×390, `hasTouch`: STRACE cluster renders, no overlap with score bar,
  ⚙ sheet 560×313 and the ИГРА/ВИД tabs 560×198 / 560×246 — all inside the viewport,
  `scrollWidth === innerWidth` (no horizontal overflow).
- 0 page errors on both.

---

# Major Update 3 — Profile, Radar, Crosshair & Mini-Games

## New
- **PROFILE tab** (`config/achievements.js`): level badge, 8 ranks by XP, XP bar, 12 live statistics (kills, headshots, deaths, K/D, matches, wins, rounds, accuracy, best streak, cases, skins, plants/defuses) and 20 achievements with progress bars and crystal rewards. Two-step "СБРОСИТЬ СТАТИСТИКУ" reset.
- **GAMES tab (mini-games to earn crystals)**: РЕАКЦИЯ (wait for the green signal, click fast — x6/x4/x2/x1 by speed), ТИР · ПРИЦЕЛ (10 targets, shrinking and faster), ПАМЯТЬ КОДА (repeat the shown sequence). Adjustable bet 5–200 CR, last win and per-game record. With the infinite wallet no crystals are ever deducted.
- **Crosshair customiser** in SETTINGS: 6 presets (КЛАССИК / ТОЧКА / ПЛОТНЫЙ / ШИРОКИЙ / T-ОБРАЗНЫЙ / КРУГ), length, gap, thickness, 7 colours, centre dot, dynamic spread, and a live preview drawn over a map-like backdrop. Applies to the real in-game crosshair immediately.
- **Radar upgrade**: the minimap now rotates with your view, has a forward view cone, range rings, an animated sweep, ally blips, and enemies drawn filled when in your line of sight and hollow when only heard/known.
- **Visible drop odds**: every case card shows the chance of a legendary drop for that tier (6% → 36%); every skin card shows its exact per-case chance.
- **Rarity-weighted loot**: the roll now picks a rarity first (weights per case tier) and then a skin inside that rarity, so a rare skin really is rarer. Rarity table corrected to numeric tiers (common / rare / epic / legendary).
- **Realistic surfaces** (all procedural, no downloads): concrete/brick/panel wall textures with mortar and stains, sand/asphalt/snow/grass ground textures with pebbles and cracks, a roughness map plus bump map on the ground, and a generated PMREM environment map so metals and skins pick up sky reflections. Fog and lighting tuned per map.
- **Menu agent idle animation**: the character in the main menu now breathes, sways and moves the weapon slightly instead of standing frozen.

## Fixed
- **Black screen when the bomb is on**: the round blackout is now transient (auto-clears after 1.8 s) and is cleared on match start and round reset — no more permanently dark screen.
- **Skin shop odds** showed 0.23% for every skin: the rarity lookup used string ids against numeric rarity indices. Fixed, each skin now reports its own chance.
- **Case odds** showed the chance of one specific legendary instead of any legendary; now shows the tier's legendary chance.
- Crosshair settings previously had no visible effect; they now drive the live HUD crosshair and the preview canvas.
- Touch HUD no longer appears in PC mode (only after choosing "Телефон" or on a real touch device).

## Files touched
- `game.js` — profile/stats/achievements, mini-games, crosshair system, radar, loot rarity, procedural materials, menu animation, blackout fix.
- `index.html` — PROFILE and GAMES tabs, crosshair settings block, profile markup.
- `styles.css` — profile, mini-games, crosshair preview, radar, settings form styling.
- `config/achievements.js` — new file (achievements, ranks, progress helpers).
- `CHANGES.md` — this file.

## Validation
- `node --check` equivalent (new Function parse) passes on `game.js` after every edit.
- Headless Chromium (SwiftShader WebGL) run: 0 page errors on the menu, PROFILE (12 stat cards, 20 achievements), CASES (6 cards with odds), SKINS (35 cards with per-skin odds), GAMES (reaction round scored 231 ms → +40 CR, aim and memory games render), SETTINGS (crosshair presets/colours apply, preview redraws), and a live training match (radar blips, ground/wall textures, weapon viewmodel).
- Full manual playtest on a physical phone has not been performed.
