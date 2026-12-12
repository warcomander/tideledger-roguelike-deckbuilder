// Rewards, shop, rest and event content: the between-fight decisions that
// turn a pile of starter charts into a deck with a plan.

import { rollDraft } from './card-catalog.js';
import { RELICS, FLASKS } from './relic-catalog.js';

export function battleReward(rng, run, kind) {
  const base = kind === 'elite' ? rng.int(35, 55) : kind === 'boss' ? 0 : rng.int(16, 30);
  const gold = run.relics.includes('golden-ink') ? Math.round(base * 1.25) : base;
  const choices = run.relics.includes('deep-chart') ? 4 : 3;
  return { gold, draft: rollDraft(rng, choices) };
}

export function rollRelic(rng, owned) {
  const options = RELICS.filter((r) => !owned.includes(r.id));
  return options.length ? rng.pick(options) : null;
}

export function makeShop(rng, run) {
  const cards = rollDraft(rng, 3).map((instance) => ({
    instance,
    price: { common: 45, uncommon: 75, rare: 130 }[
      // rarity lookup kept tiny to avoid a catalog import cycle of names
      instance.id ? rarityOf(instance.id) : 'common'] + rng.int(-6, 10),
    sold: false,
  }));
  const relic = rollRelic(rng, run.relics);
  const flask = rng.pick(FLASKS);
  return {
    cards,
    relic: relic ? { relic, price: 150 + rng.int(0, 40), sold: false } : null,
    flask: { flask, price: flask.price, sold: false },
    removePrice: 75 + run.removals * 25,
    removeUsed: false,
  };
}

import { CARD_BY_ID } from './card-catalog.js';
function rarityOf(id) {
  return CARD_BY_ID[id]?.rarity || 'common';
}

export const EVENTS = [
  {
    id: 'shrine', icon: '🗿', title: 'Shrine of the Drowned',
    text: 'A stone keeper holds out two hands: one full of gold, one holding a lit candle over your charts.',
    choices: [
      { label: 'Take the gold', detail: 'Gain 80 gold.', apply: (run) => { run.gold += 80; return '+80 gold'; } },
      { label: 'Light a chart', detail: 'Upgrade a random card in your deck.',
        apply: (run, rng) => {
          const options = run.deck.filter((c) => !c.up);
          if (!options.length) { run.gold += 40; return '+40 gold (nothing to upgrade)'; }
          const card = rng.pick(options);
          card.up = true;
          return 'A card was upgraded!';
        } },
    ],
  },
  {
    id: 'wreck', icon: '🚢', title: 'The Upside-Down Wreck',
    text: 'A hull hangs in the rigging of a drowned bell tower. Something glints in the captain\'s cabin, far below the waterline.',
    choices: [
      { label: 'Dive for it', detail: 'Lose 8 HP. Gain a relic.',
        apply: (run, rng) => {
          run.hp = Math.max(1, run.hp - 8);
          const relic = rollRelic(rng, run.relics);
          if (relic) { run.relics.push(relic.id); return `Gained ${relic.name}!`; }
          run.gold += 90; return '+90 gold';
        } },
      { label: 'Sail on', detail: 'Heal 10 HP in the calm.',
        apply: (run) => { run.hp = Math.min(run.maxHp, run.hp + 10); return 'Healed 10 HP'; } },
    ],
  },
  {
    id: 'gambler', icon: '🎲', title: 'The Tide Gambler',
    text: '"Double or nothing, keeper. The sea always pays its debts. Eventually. To someone."',
    choices: [
      { label: 'Bet 50 gold', detail: '50% to gain 110 gold.',
        apply: (run, rng) => {
          if (run.gold < 50) return 'You cannot afford the bet.';
          run.gold -= 50;
          if (rng.chance(0.5)) { run.gold += 110; return 'You win! +60 gold net'; }
          return 'The sea keeps your 50 gold.';
        } },
      { label: 'Decline politely', detail: 'Nothing happens.',
        apply: () => 'You sail on, richer in caution.' },
    ],
  },
  {
    id: 'library', icon: '📚', title: 'Sunken Library',
    text: 'Waterlogged charts drift between shelves. One of them is still legible — and it is not in your handwriting. Yet.',
    choices: [
      { label: 'Copy the chart', detail: 'Add a random rare card to your deck.',
        apply: (run, rng) => {
          const draft = rollDraft(rng, 3);
          const card = draft.find((c) => rarityOf(c.id) === 'rare') || draft[0];
          run.deck.push(card);
          return 'A new card joins your deck!';
        } },
      { label: 'Burn it for warmth', detail: 'Heal 14 HP, gain a flask.',
        apply: (run, rng) => {
          run.hp = Math.min(run.maxHp, run.hp + 14);
          const slot = run.flasks.indexOf(null);
          if (slot >= 0) run.flasks[slot] = rng.pick(FLASKS).id;
          return 'Healed 14 HP, flask gained';
        } },
    ],
  },
  {
    id: 'forge', icon: '⚒️', title: 'The Reef Forge',
    text: 'A hermit crab the size of a wardrobe works a forge of coral and spite. "One chart, keeper. I make it sing, or I melt it down."',
    choices: [
      { label: 'Upgrade a card', detail: 'Upgrade a random card.',
        apply: (run, rng) => {
          const options = run.deck.filter((c) => !c.up);
          if (!options.length) { run.gold += 40; return '+40 gold'; }
          rng.pick(options).up = true;
          return 'A card was upgraded!';
        } },
      { label: 'Melt a card down', detail: 'Remove a random starter card, gain 60 gold.',
        apply: (run, rng) => {
          const idx = run.deck.findIndex((c) => rarityOf(c.id) === 'starter');
          if (idx >= 0) run.deck.splice(idx, 1);
          run.gold += 60;
          return 'Deck thinned, +60 gold';
        } },
    ],
  },
];
