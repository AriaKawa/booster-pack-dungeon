# Booster Pack Dungeon

A single-player pixel-art dungeon crawler and deckbuilder for desktop browsers. Open booster packs,
build a 12-card deck, explore a short branching dungeon, and come back stronger.

No build step, no dependencies, no network: plain HTML/CSS/JS. All art is drawn in code from
original pixel sprites, and all sound is synthesized with WebAudio.

## Launch

Either:

- Double-click `index.html` (Chrome, Edge and Firefox all work from `file://`), or
- Serve the folder and open http://127.0.0.1:5270:

  ```powershell
  python -m http.server 5270 --bind 127.0.0.1 --directory G:\Projects\Playground\booster-pack-dungeon
  ```

Progress saves automatically to the browser's localStorage (key `booster-pack-dungeon-save-v1`).
The save is per browser and per origin, so `file://` and `http://127.0.0.1:5270` keep separate
saves. Use **Reset save** on the title screen to start over.

## Controls

| Where | Action |
|---|---|
| Pack opening | Drag across the top of the pack to tear it, or just click it. Click cards to flip them, or press **Reveal all**. **Quick reveal** skips the tear and flips everything at once. |
| Combat | Click a card to play it. For single-target cards, click an enemy next, or drag the card onto an enemy. |
| Combat keys | **1–9** pick a card · **←/→** or **Tab** cycle targets · **Enter** confirm · **Esc** or right-click cancel · **E** / **Space** end turn |
| Anywhere | **M** mute · **?** button opens the guide and keyword list · hover anything for a tooltip |
| Collection | Click a card to add it to your deck, click a deck entry to remove it, **Craft** buttons spend shards. |

## What's in it

- **Loop:** main menu → pack shop → collection & deck editor → difficulty → dungeon → rewards → main menu.
- **Main menu:** one animated scene (hero by the fire, monsters at the cave) with Play / Options / How to play, and Packs / Collection / Rewards along the bottom.
- **24 cards** in three packs (8 each: 3 Common, 2 Rare, 2 Epic, 1 Legendary):
  - **Bulwark** (level 1): Block, Thorns, and attacks that scale with your Block.
  - **Blight** (unlocks at level 3): stacking Poison, Weak, poison payoff cards.
  - **Ember** (unlocks at level 5): Charge, Vulnerable, area damage and big finishers.
- **Packs:** 5 cards, at least one Rare-or-better. Odds are shown in the shop. Pity counter: after
  7 packs in a row with no Epic-or-better, the 8th pack guarantees one. Cards are revealed
  lowest rarity first, and Epic and Legendary pulls get special effects.
- **Duplicates:** you keep the first 2 copies of each card. Extra copies turn into shards
  (Common 5, Rare 15, Epic 40, Legendary 120). You can craft cards from any unlocked pack
  (30 / 90 / 220 / 520 shards).
- **Deck:** exactly 12 cards, max 2 copies, and only cards you own. You start with a valid starter
  deck and 3 free Bulwark packs. You can only edit the deck between runs.
- **Combat:** 3 energy and 5 cards each turn. Unplayed cards are discarded at end of turn. The
  discard pile reshuffles into the draw pile when it runs out. Enemy intents are shown before
  you act. Statuses: Block, Poison, Thorns, Weak, Vulnerable, Strength, Charge, plus the Power
  cards' effects.
- **Enemies:** Cave Rat, Bog Slime, Skeleton Guard, Fungal Shaman, Ember Imp, and Crypt Knight
  (elite). There are two bosses with phase changes at half HP:
  - **The Hollow King** summons a Skeleton Guard and starts a frenzy.
  - **Brood Matriarch** lays rat swarms, then molts for Block and Thorns.
- **Dungeon:** 8 floors on a branching map. The map is randomized every run with battles,
  mystery events, treasure (gold plus a run-only blessing), an elite floor, a campfire floor
  (rest or train), and a boss.
- **Progression:** gold, XP and packs are banked after every room, so you keep them if you lose.
  Every level grants a free pack or shards, and the Rewards screen lists the whole track. Elites drop a pack.
  The boss gives a big reward plus 1, 2 or 3 bonus packs on Normal, Hard or Nightmare. Hard
  unlocks at level 4 or after beating Normal, Nightmare at level 6 or after beating Hard, with
  ×1.5 and ×2 gold and XP.

## Feel and feedback

- Cards in your hand show live attack numbers (Strength, Charge, Weak and the target's Vulnerable
  included). Hover a target while aiming to see the exact damage. Green means boosted, red means
  reduced.
- An **INCOMING** badge over Wren adds up every enemy attack this turn and shows what gets
  through your Block.
- Played cards fly to their target. Hits show slash streaks, shake and floating numbers. Block
  shows rings, and Poison shows rising bubbles.
- Flickering wall torches, drifting dust and fades between screens.
- A procedural chiptune soundtrack (menu, shop, dungeon, battle, boss). Use **♪** to toggle
  music and **🔊** / **M** to toggle all sound.
- Packs never repeat a card within one pack when they can avoid it. Cards you own fewer than 2
  of are 3× as likely within their rarity.

## Art and fonts

- **Pixel art.** The packs, characters, card illustrations, UI frames, props and backgrounds were
  generated with ChatGPT image generation, then forced onto a true low-resolution grid by
  `tools/pixelize.py`. That script keys out the magenta background, samples the dominant colour of
  each grid cell, and reduces the palette without dithering. Raw sources are in `art-source/` (not
  shipped). The cleaned PNGs are in `assets/art/`, and `python -I tools/build_artdata.py` embeds them
  into `js/artdata.js`, so the game still runs from `file://`. If an asset is missing, the hand-coded
  fallback art in `js/art.js` is used.
- **Fonts.** The game uses Jersey 10, Jersey 15 (The Soft Type Project Authors) and Silkscreen
  (The Silkscreen Project Authors), all under the SIL Open Font License 1.1. Their licenses are in
  `assets/fonts/`.

## Tests





```powershell
node tests/run-tests.js   # 33 logic tests: packs, odds, pity, shards, crafting, deck rules, combat, bosses, map, rewards, save/load
node tests/balance.js 200 # autoplays whole runs with a simple bot and prints win rates per deck and difficulty
node scripts/qa-shots.mjs <outDir> <path-to-playwright>  # full-size screenshot walkthrough (server must be running; set PW_CHANNEL=chrome to use installed Chrome)
```

## Files

- `js/data.js`: cards, packs, enemies, encounters, blessings, events, tuning.
- `js/core.js`: profile, levels, packs, pity, shards, crafting, deck rules, save/load.
- `js/combat.js`: the turn-based combat engine. Its state is plain JSON, so fights save mid-turn.
- `js/dungeon.js`: map generation, rooms, rewards, and the autoplayer used by tests.
- `js/art.js`: palette, fallback sprites and icons, generated-asset loader, card and pack art, backdrops, pixel font.
- `js/artdata.js`: generated pixel art embedded as data URIs (built by `tools/build_artdata.py`).
- `js/audio.js`: synthesized sound effects.
- `js/music.js`: procedural chiptune soundtrack.
- `js/ui.js`: main menu, options, rewards track, difficulty select, shop, pack opening, collection and deck editor.
- `js/pack-tear.js`, `foil.css`: foil-seal pack opening.
- `js/play.js`: dungeon map, combat screen, room modals, victory and defeat screens.
