# Booster Pack Dungeon

Recruit a four-hero party, equip it at camp, and send it into an eight-room dungeon. In a fight, heroes move and act automatically on a top-down tile map. Positioning, terrain, team roles, gear, and target priorities determine how the fight plays out.

## Play

[Play the AriaKawa build](https://ariakawa.github.io/booster-pack-dungeon/) or double-click `index.html` in a desktop browser. The game uses plain HTML, CSS, JavaScript, and Web Audio. Local progress is stored separately for each browser origin under `booster-pack-dungeon-party-v1`. Settings carry over from the earlier card game if a save exists.

## Controls

- At camp, open **Packs**, pick a hero's party slot, or inspect and move gear at the **Armory**.
- Click a lit room on the route. Select a party member and click a spot in the deployment zone or use the arrow keys. Then choose **Start battle**.
- Click **Pause** or press **Space** during a fight. Use **1×**, **2×**, **4×**, or **Skip replay**.
- Press **M** to mute all audio. **Options** controls music, quick reveals, and battle speed.

## Progression

The roster has 50 heroes across Tanks, Fighters, Rangers, Mages, and Supports. Each has a distinct skill. There are 120 items across 12 gear families and 10 material or enchantment variants. Each hero can equip one item: a weapon, an armor piece, or a charm. Some gear grants combat effects, and Longbows fit Rangers, Mages and Supports. Rarer heroes start with more HP and attack.

Three recruit packs and an Armory pack begin in your stash. Each pack gives one Rare-or-better reward. Common recruits and gear are available through crafting. An Epic or better is guaranteed after seven packs without one, tracked separately for recruit and Armory packs. Duplicate finds convert to shards. Choose a locked hero or item in the full catalog to recruit or forge it directly with shards.

Room rewards are banked immediately. Winning a fight restores 20% HP. Campfires offer a 60% rest or +6 attack for the run, supply caches drop Armory packs, and shrines trade 15% HP for +25 Shield in every later battle or heal 30%. Defeating the boss awards bonus packs. Bosses always drop an unowned relic and elites sometimes do. Veteran opens after a Delver boss win or at player level 6, and Nightmare after a Veteran boss win or at level 12. Heroes reach their final level 8 after several expeditions. Ward effects, HP, and training reset with each expedition. If you reload during a fight, its deterministic replay starts again from the saved deployment.

## Test

Run `node tests/party.test.cjs` to check the roster, gear, pack guarantees, persistence, movement, room choices, difficulty unlocks, and run outcomes.
