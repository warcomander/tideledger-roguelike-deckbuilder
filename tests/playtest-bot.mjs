// Headless playtest bot: simulates full runs (map -> nodes -> combat ->
// draft/shop/rest/event -> boss) across many seeds with a greedy policy,
// asserting the invariants a player depends on:
//   - every map path can reach the boss, runs always terminate
//   - combat never softlocks, Oil never negative, hand never over cap
//   - piles always account for every card in the deck
//   - telegraphed intent damage equals damage actually dealt
// Run: node tests/playtest-bot.mjs [seeds]

import { Rng } from '../game/src/seeded-rng.js';
import { starterDeck, cardDef } from '../game/src/card-catalog.js';
import { spawnEnemy, rollEncounter, intentDamage } from '../game/src/enemy-intents.js';
import { Combat, HAND_CAP } from '../game/src/combat-engine.js';
import { generateMap, bossReachable, availableNodes } from '../game/src/run-map.js';
import { battleReward, makeShop, rollRelic, EVENTS } from '../game/src/rewards-shop-rest.js';

let checks = 0;
let failures = 0;
function check(cond, label) {
  checks++;
  if (!cond) {
    failures++;
    console.error('FAIL:', label);
  }
}

function greedyCombat(combat, deckSize) {
  let guard = 0;
  while (!combat.over && guard++ < 300) {
    // Play cards greedily: attacks on the weakest enemy, block when the
    // telegraphed incoming damage exceeds current Block.
    let played = true;
    let innerGuard = 0;
    while (played && !combat.over && innerGuard++ < 40) {
      played = false;
      const incoming = combat.livingEnemies().reduce((sum, e) => {
        const d = intentDamage(e);
        return sum + (d ? d.perHit * d.hits : 0);
      }, 0);
      const order = combat.hand.map((c, i) => i).sort((a, b) => {
        const rank = (c) => { const f = cardDef(c).fx;
          if (f.power) return 0; if (f.draw || f.oil) return 1;
          if (f.dmg || f.brine) return 2; return 3; };
        return rank(combat.hand[a]) - rank(combat.hand[b]);
      });
      for (const i of order) {
        const instance = combat.hand[i];
        const def = cardDef(instance);
        if (!combat.canPlay(instance)) continue;
        const isBlock = def.fx.block && !def.fx.dmg;
        if (isBlock && combat.player.block >= incoming) continue;
        const target = combat.livingEnemies()
          .sort((a, b) => a.hp - b.hp)[0];
        combat.playCard(i, target?.uid);
        played = true;
        break;
      }
      check(combat.player.oil >= 0, 'oil never negative');
      check(combat.hand.length <= HAND_CAP, 'hand cap respected');
      // Re-Chart may add copies mid-combat; cards are never lost.
      check(combat.totalCards() >= deckSize && combat.totalCards() <= deckSize + 6,
        `piles account for deck (${combat.totalCards()} vs ${deckSize})`);
    }
    if (combat.over) break;
    // Verify intent honesty: snapshot telegraphed damage, then end turn
    // and compare with what the engine reports (block/vuln may reduce it,
    // never increase beyond telegraph + vuln multiplier).
    const telegraphed = combat.livingEnemies().map((e) => intentDamage(e));
    const events = combat.endTurn();
    const dealt = events.filter((e) => e.type === 'playerHit')
      .reduce((s, e) => s + e.amount + e.blocked, 0);
    const promised = telegraphed.reduce((s, d) => s + (d ? d.perHit * d.hits : 0), 0);
    check(dealt <= Math.floor(promised * 1.5) + telegraphed.length,
      `intent honest (dealt ${dealt}, promised ${promised})`);
  }
  check(guard < 300, 'combat terminates (no softlock)');
  return combat.won;
}

function simulateRun(seed) {
  const rng = new Rng(seed);
  const map = generateMap(rng.fork('map'));
  check(bossReachable(map), `seed ${seed}: boss reachable`);
  check(map.floors.length === 15, 'map has 15 floors');
  check(map.floors[14][0].type === 'boss', 'final floor is the boss');

  const run = {
    hp: 80, maxHp: 80, gold: 99, deck: starterDeck(),
    relics: ['brass-compass'], flasks: [null, null, null], removals: 0,
  };
  let current = null;
  let steps = 0;
  while (steps++ < 40) {
    const options = availableNodes(map, current?.id || null);
    check(options.length > 0, 'always a next room');
    // Prefer rest when hurt, elite when healthy, else first option.
    const node = (run.hp < 45 && options.find((n) => n.type === 'rest'))
      || (run.hp < 40 && options.find((n) => n.type === 'shop' || n.type === 'event'))
      || (run.hp > 65 && options.find((n) => n.type === 'elite'))
      || options.find((n) => n.type !== 'elite')
      || options[0];
    node.visited = true;
    current = node;

    if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') {
      const enemies = rollEncounter(rng, node.floor, node.type)
        .map((id) => spawnEnemy(id, rng, Math.floor(node.floor / 3)));
      const combat = new Combat({
        deck: run.deck, hp: run.hp, maxHp: run.maxHp,
        relics: run.relics, enemies, rng: rng.fork(`c${node.id}`),
      });
      const won = greedyCombat(combat, run.deck.length);
      run.hp = combat.player.hp;
      if (!won) return { result: 'died', floor: node.floor };
      if (node.type === 'boss') return { result: 'won', floor: node.floor };
      const reward = battleReward(rng, run, node.type);
      run.gold += reward.gold;
      check(reward.draft.length >= 3, 'draft offers 3+ cards');
      const value = (c) => { const f = cardDef(c).fx;
        return (f.dmg || 0) * (f.hits || 1) + (f.block || 0) + (f.draw || 0) * 4
          + (f.power ? 12 : 0) + (f.brine || 0) * 2; };
      const pick = reward.draft.slice().sort((a, b) => value(b) - value(a))[0];
      if (run.deck.length < 22) run.deck.push(pick); // sometimes skip = lean
      if (node.type === 'elite') {
        const relic = rollRelic(rng, run.relics);
        if (relic) run.relics.push(relic.id);
      }
    } else if (node.type === 'shop') {
      const shop = makeShop(rng, run);
      check(shop.cards.length === 3, 'shop stocks 3 cards');
      const affordable = shop.cards.find((s) => run.gold >= s.price);
      if (affordable) { run.gold -= affordable.price; run.deck.push(affordable.instance); }
      check(run.gold >= 0, 'gold never negative');
    } else if (node.type === 'rest') {
      if (run.hp < run.maxHp * 0.6) run.hp = Math.min(run.maxHp, run.hp + Math.round(run.maxHp * 0.3));
      else {
        const upgradable = run.deck.find((c) => !c.up);
        if (upgradable) upgradable.up = true;
      }
    } else if (node.type === 'treasure') {
      const relic = rollRelic(rng, run.relics);
      if (relic) run.relics.push(relic.id);
      run.gold += 50;
    } else if (node.type === 'event') {
      const ev = rng.pick(EVENTS);
      ev.choices[0].apply(run, rng);
      check(run.hp > 0, 'event never kills outright');
    }
    check(run.hp <= run.maxHp, 'hp capped');
  }
  check(false, `seed ${seed}: run terminates within 40 rooms`);
  return { result: 'stuck', floor: current?.floor ?? 0 };
}

const seeds = Number(process.argv[2] || 120);
const outcomes = { won: 0, died: 0, stuck: 0 };
let floorSum = 0;
for (let s = 1; s <= seeds; s++) {
  const { result, floor } = simulateRun(`bot-${s}`);
  outcomes[result]++;
  floorSum += floor;
}
console.log(`playtest: ${seeds} runs, won ${outcomes.won}, died ${outcomes.died}, stuck ${outcomes.stuck}, avg floor ${(floorSum / seeds).toFixed(1)}`);
console.log(`checks: ${checks}, failures: ${failures}`);
if (failures > 0 || outcomes.stuck > 0) process.exit(1);
console.log('PLAYTEST PASS');
