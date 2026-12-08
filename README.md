# Booster Pack Dungeon

Recruit a four-hero party, equip it at camp, and send it into an eight-room dungeon. In a fight, heroes move and act automatically on a top-down tile map. Positioning, terrain, team roles, gear, and target priorities determine how the fight plays out.

## Play

[Play the AriaKawa build](https://ariakawa.github.io/booster-pack-dungeon/) or double-click `index.html` in a desktop browser. The game uses plain HTML, CSS, JavaScript, and Web Audio. Local progress is stored separately for each browser origin under `booster-pack-dungeon-party-v1`. Settings carry over from the earlier card game if a save exists.

## Controls

- At camp, open **Packs**, click the seated hero to choose your starter, inspect gear in the **Armory**, or spend points in **Upgrades**.
- Click a lit room on the route. On the deployment screen, click an enemy portrait to see its stats and skill. Select a party member and click a spot in the deployment zone or use the arrow keys. Then choose **Start battle**.
- Click **Pause** or press **Space** during a fight. Use **1×**, **2×**, **4×**, or **Skip replay**.
- Press **M** to mute all audio. **Options** controls music, quick reveals, and battle speed.

## Progression

The roster has 56 heroes across Tanks, Fighters, Rangers, Mages, and Supports. Each hero's kit is an Ability on a cooldown, a Passive that triggers on attacks, kills, timers, low HP or deaths, or both; ten heroes run on a Passive alone. Six non-human Legendaries (the Living Sword, Dolly, the Rat King, the Necromancer, the Plant Spirit and the Goblin King) bring stances, raised minions and cheat-death. Every hero has a personal upgrade tree: a body branch of stats and passives, an ability branch that changes how the ability works, and a final choice between two capstones. The Necromancer's first pick decides whether it raises warriors or archers, and a capstone can turn them into a single colossus. There are 120 items across 12 gear families and 10 material or enchantment variants. Each hero can equip one item: a weapon, an armor piece, or a charm. Some gear grants combat effects, and Longbows fit Rangers, Mages and Supports. Rarer heroes start with more HP and attack. Two heroes of one role unlock that role's team synergy (Shield Wall, Bloodlust, Crossfire, Resonance, Sanctuary), and four different roles unlock Full Company.

Choose an unlocked Common starter in Party, with the other three slots available for allies during the expedition. Drag an owned item onto your starter in the Armory. Start with that gear or choose one of three compatible Common items from a free Starter Equipment Pack. Starter Recruit Packs cost 55 gold before Camp discounts and unlock one new starter each. The starter enters alone with the chosen equipment. Add recruited allies through Party or the deployment bench. The free gear is available for that expedition. Every two cleared rooms and each boss win grant a Camp Point. Spend points between expeditions to advance five independent Camp tracks from top to bottom. Gain combat and recovery bonuses, choose a recruit focus, or unlock Arcana, Wilds, Weapons, Armor, and Charms packs. Every pack reveals three cards and lets you keep one. A standard recruit or equipment pack includes one Rare-or-better option. An Epic or better is guaranteed after seven packs without one, tracked separately for recruit and equipment packs. A duplicate you pick grants shards, and a duplicate recruit also grants XP to that hero. Choose a locked hero or item in the full catalog to recruit or forge it directly with shards, or spend shards to study an owned hero for XP.

You start each expedition with three lives. A lost fight costs one life, leaves a broken heart on the map, and opens the next floor with your pre-fight health. The final boss can be retried while you have lives. The third loss ends the expedition.

Each combat awards a three-card Equipment Pack or Stat Boost Pack. Choose one equipment item for the permanent collection or one boost for the expedition. Chosen duplicate equipment turns into shards. Assign boosts from the reveal or the party screen. Each boost applies to one hero for the current expedition, and some trade one stat for another. Crit raises basic attack damage on a successful roll, and ability haste lowers cooldowns or Mana and Energy costs.

Room rewards are banked immediately. Winning a fight restores 20% HP. Campfires offer a 60% rest or +6 attack for the run, supply caches drop equipment from unlocked pools or a recruit pack, and shrines trade 15% HP for +25 Shield in every later battle or heal 30%. Defeating the boss awards bonus packs. Bosses always offer a choice of three unowned relics, and elites sometimes do. Veteran opens after a Delver boss win or at player level 6, and Nightmare after a Veteran boss win or at level 12. Heroes reach their final level 8 after several expeditions. Ward effects, HP, and training reset with each expedition. Every fight ends with a per-hero report of damage, healing and Shield given, and damage taken. If you reload during a fight, its deterministic replay starts again from the saved deployment.

## Test

Run `node tests/party.test.cjs` to check the roster, gear, pack guarantees, persistence, movement, room choices, difficulty unlocks, and run outcomes.
