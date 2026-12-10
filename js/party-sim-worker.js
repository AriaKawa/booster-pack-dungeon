// Use the normal simulation, with the same saved-run inputs, away from the UI thread.
importScripts(
  'party-data.js?v=rolled-shop1',
  'party-draft.js?v=starter-pick1',
  'party-camp.js?v=rolled-shop1',
  'party-monsters.js?v=bestiary1',
  'party-bosses.js?v=boss-routes1',
  'party-talents.js?v=tavern-mana1',
  'party-arenas.js?v=hand-built1',
  'party-combat-rewards.js?v=pick-one1',
  'party-relics.js?v=treasure1',
  'party-core.js?v=single-boss-route1',
  'party-movement.js?v=perf1',
  'party-locomotion.js?v=short-walk1',
  'party-battle.js?v=treasure1',
);
self.addEventListener('message',({data:{id,run}})=>{
  try { self.postMessage({id,record:ArenaParty.simulate(run)}); }
  catch { self.postMessage({id}); }
});
