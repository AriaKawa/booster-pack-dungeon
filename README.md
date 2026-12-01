# Booster Pack Dungeon

Recruit a four-hero party, equip it at camp, and send it into an eight-room dungeon. In a fight, heroes move and act automatically on a top-down tile map. Positioning, terrain, team roles, gear, and target priorities determine how the fight plays out.

## Play

[Play the AriaKawa build](https://ariakawa.github.io/booster-pack-dungeon/) or double-click `index.html` in a desktop browser. The game uses plain HTML, CSS, JavaScript, and Web Audio. Local progress is stored separately for each browser origin under `booster-pack-dungeon-party-v1`. Settings carry over from the earlier card game if a save exists.

## Controls

- At camp, open **Packs**, pick a hero's party slot, or inspect and move gear at the **Armory**.
- Click a lit room on the route. Select a party member and click a teal deployment tile or use the arrow keys. Then choose **Start battle**.
- Click **Pause** or press **Space** during a fight. Use **1×**, **2×**, **4×**, or **Skip replay**.
- Press **M** to mute all audio. **Options** controls music, quick reveals, and battle speed.

## Progression

The roster has 50 heroes across Tanks, Fighters, Rangers, Mages, and Supports. Each has a distinct skill. There are 120 items across 12 gear families and 10 material or enchantment variants. Each hero can equip one weapon, one armor piece, and one charm. Some gear grants combat effects, and some weapons fit specific roles.

Three recruit packs and an Armory pack begin in your stash. Each pack gives one Rare-or-better reward. Common recruits and gear are available through crafting. An Epic or better is guaranteed after seven packs without one, tracked separately for recruit and Armory packs. Duplicate finds convert to shards. Choose a locked hero or item in the full catalog to recruit or forge it directly with shards.

Room rewards are banked immediately. Campfires offer healing or training, supply caches drop Armory packs, and shrines offer tradeoffs. Defeating the boss awards bonus packs. Both harder difficulties can unlock through levels or wins. Ward effects, HP, and training reset with each expedition. If you reload during a fight, its deterministic replay starts again from the saved deployment.

## Test

Run `node tests/party.test.cjs` to check the roster, gear, pack guarantees, persistence, movement, and run outcomes.
