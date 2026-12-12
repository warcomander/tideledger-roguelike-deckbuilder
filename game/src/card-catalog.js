// Card catalog: 36 chart-cards across three archetypes that cross-pollinate.
//   Tide  — draw, retain, Oil refunds (keep the hand flowing)
//   Ember — exhaust for power, burn, X-cost finishers
//   Stone — Breakwater (block) that scales and turns into damage
// Effects are data; combat-engine.js interprets them. `up` is the upgraded
// (+) version granted at Rest sites and some events.

export const ARCHETYPES = {
  tide: { label: 'Tide', icon: '🌊' },
  ember: { label: 'Ember', icon: '🔥' },
  stone: { label: 'Stone', icon: '🪨' },
  starter: { label: 'Chart', icon: '🧭' },
};

const C = (id, name, arch, type, rarity, cost, icon, text, fx, up) =>
  ({ id, name, arch, type, rarity, cost, icon, text, fx, up });

export const CARDS = [
  // ---- starter ----
  C('strike', 'Harpoon Strike', 'starter', 'Attack', 'starter', 1, '🔱',
    'Deal <b>7</b> damage.', { dmg: 7 },
    { text: 'Deal <b>9</b> damage.', fx: { dmg: 9 } }),
  C('defend', 'Breakwater', 'starter', 'Skill', 'starter', 1, '🌊',
    'Gain <b>6</b> Block.', { block: 6 },
    { text: 'Gain <b>8</b> Block.', fx: { block: 8 } }),
  C('lamp', 'Trim the Lamp', 'starter', 'Skill', 'starter', 0, '🏮',
    'Draw <b>1</b> card. Exhaust.', { draw: 1, exhaust: true },
    { text: 'Draw <b>2</b> cards. Exhaust.', fx: { draw: 2, exhaust: true } }),

  // ---- Tide: draw / retain / refund ----
  C('undertow', 'Undertow', 'tide', 'Attack', 'common', 1, '🌀',
    'Deal <b>5</b> damage. Draw <b>1</b> card.', { dmg: 5, draw: 1 },
    { text: 'Deal <b>8</b> damage. Draw <b>1</b> card.', fx: { dmg: 8, draw: 1 } }),
  C('riptide', 'Riptide Chart', 'tide', 'Skill', 'common', 1, '🗺️',
    'Draw <b>2</b> cards.', { draw: 2 },
    { text: 'Draw <b>3</b> cards.', fx: { draw: 3 } }),
  C('soak', 'Soaking Squall', 'tide', 'Skill', 'common', 1, '🌧️',
    'Apply <b>2 Soaked</b> (takes +50% damage).', { vuln: 2 },
    { text: 'Apply <b>3 Soaked</b> to <b>ALL</b> enemies.', fx: { vuln: 3, aoe: true } }),
  C('backwash', 'Backwash', 'tide', 'Attack', 'common', 0, '💦',
    'Deal <b>4</b> damage. Gain <b>1 Oil</b> if this kills.', { dmg: 4, oilOnKill: 1 },
    { text: 'Deal <b>6</b> damage. Gain <b>1 Oil</b> if this kills.', fx: { dmg: 6, oilOnKill: 1 } }),
  C('mooring', 'Mooring Line', 'tide', 'Skill', 'common', 1, '⚓',
    'Gain <b>7</b> Block. <b>Retain</b> this card.', { block: 7, retain: true },
    { text: 'Gain <b>10</b> Block. <b>Retain</b> this card.', fx: { block: 10, retain: true } }),
  C('springtide', 'Spring Tide', 'tide', 'Skill', 'uncommon', 2, '🌕',
    'Gain <b>2 Oil</b>. Draw <b>1</b> card.', { oil: 2, draw: 1 },
    { text: 'Gain <b>3 Oil</b>. Draw <b>1</b> card.', fx: { oil: 3, draw: 1 } }),
  C('whirlpool', 'Whirlpool', 'tide', 'Attack', 'uncommon', 2, '🌪️',
    'Deal <b>7</b> damage to <b>ALL</b> enemies. Apply <b>1 Weak</b> to all.',
    { dmg: 7, aoe: true, weak: 1 },
    { text: 'Deal <b>10</b> damage to <b>ALL</b> enemies. Apply <b>2 Weak</b> to all.',
      fx: { dmg: 10, aoe: true, weak: 2 } }),
  C('secondwind', 'Second Wind', 'tide', 'Skill', 'uncommon', 1, '🍃',
    'Discard your hand. Draw that many <b>+1</b> cards.', { redraw: 1 },
    { text: 'Discard your hand. Draw that many <b>+2</b> cards.', fx: { redraw: 2 } }),
  C('highwater', 'High Water', 'tide', 'Power', 'rare', 2, '🌊',
    'At the start of your turn, draw <b>1</b> extra card.', { power: 'draw1' },
    { text: 'At the start of your turn, draw <b>1</b> extra card. <b>Innate</b>.',
      fx: { power: 'draw1', innate: true } }),
  C('tidalwave', 'Tidal Wave', 'tide', 'Attack', 'rare', 3, '🌊',
    'Deal <b>18</b> damage to <b>ALL</b> enemies.', { dmg: 18, aoe: true },
    { text: 'Deal <b>24</b> damage to <b>ALL</b> enemies.', fx: { dmg: 24, aoe: true } }),
  C('chartreuse', 'Re-Chart', 'tide', 'Skill', 'uncommon', 0, '✏️',
    'Add a copy of a random card in your hand to your hand. Exhaust.',
    { copyHand: true, exhaust: true },
    { text: 'Add a copy of a random card in your hand to your hand.',
      fx: { copyHand: true } }),

  // ---- Ember: exhaust / burn / X-cost ----
  C('kindle', 'Kindle', 'ember', 'Attack', 'common', 1, '🔥',
    'Deal <b>7</b> damage. Apply <b>2 Brine</b> (burns each turn).', { dmg: 7, brine: 2 },
    { text: 'Deal <b>10</b> damage. Apply <b>3 Brine</b>.', fx: { dmg: 10, brine: 3 } }),
  C('flare', 'Signal Flare', 'ember', 'Skill', 'common', 0, '🎆',
    'Gain <b>1 Oil</b>. Exhaust.', { oil: 1, exhaust: true },
    { text: 'Gain <b>2 Oil</b>. Exhaust.', fx: { oil: 2, exhaust: true } }),
  C('cinder', 'Cinder Toss', 'ember', 'Attack', 'common', 0, '✨',
    'Deal <b>3</b> damage. Exhaust.', { dmg: 3, exhaust: true },
    { text: 'Deal <b>5</b> damage. Exhaust.', fx: { dmg: 5, exhaust: true } }),
  C('oilspill', 'Oil Spill', 'ember', 'Skill', 'common', 1, '🛢️',
    'Apply <b>4 Brine</b> to <b>ALL</b> enemies.', { brine: 4, aoe: true },
    { text: 'Apply <b>6 Brine</b> to <b>ALL</b> enemies.', fx: { brine: 6, aoe: true } }),
  C('stoke', 'Stoke the Furnace', 'ember', 'Skill', 'uncommon', 1, '♨️',
    'Exhaust a card in your hand. Gain <b>2 Oil</b>, draw <b>1</b>.',
    { exhaustHand: true, oil: 2, draw: 1 },
    { text: 'Exhaust a card in your hand. Gain <b>2 Oil</b>, draw <b>2</b>.',
      fx: { exhaustHand: true, oil: 2, draw: 2 } }),
  C('emberrain', 'Ember Rain', 'ember', 'Attack', 'uncommon', 2, '☄️',
    'Deal <b>4</b> damage <b>3</b> times to random enemies.',
    { dmg: 4, hits: 3, randomTarget: true },
    { text: 'Deal <b>4</b> damage <b>5</b> times to random enemies.',
      fx: { dmg: 4, hits: 5, randomTarget: true } }),
  C('burnbright', 'Burn Bright', 'ember', 'Power', 'uncommon', 1, '🕯️',
    'Gain <b>2 Strength</b>. Lose <b>3 HP</b>.', { power: 'str2', selfDmg: 3 },
    { text: 'Gain <b>3 Strength</b>. Lose <b>3 HP</b>.', fx: { power: 'str3', selfDmg: 3 } }),
  C('wildfire', 'Wildfire', 'ember', 'Attack', 'rare', -1, '🔥',
    '<b>X cost.</b> Deal <b>5</b> damage <b>X+1</b> times. Exhaust.',
    { dmg: 5, xHits: 1, exhaust: true },
    { text: '<b>X cost.</b> Deal <b>7</b> damage <b>X+1</b> times. Exhaust.',
      fx: { dmg: 7, xHits: 1, exhaust: true } }),
  C('phoenix', 'Phoenix Chart', 'ember', 'Skill', 'rare', 2, '🦅',
    'Exhaust your hand. Draw <b>5</b> cards, gain <b>2 Oil</b>.',
    { exhaustAllHand: true, draw: 5, oil: 2 },
    { text: 'Exhaust your hand. Draw <b>6</b> cards, gain <b>3 Oil</b>.',
      fx: { exhaustAllHand: true, draw: 6, oil: 3 } }),
  C('ashen', 'Ashen Oath', 'ember', 'Attack', 'uncommon', 2, '🌋',
    'Deal <b>14</b> damage. Lose <b>2 HP</b>.', { dmg: 14, selfDmg: 2 },
    { text: 'Deal <b>19</b> damage. Lose <b>2 HP</b>.', fx: { dmg: 19, selfDmg: 2 } }),
  C('scorch', 'Scorch Mark', 'ember', 'Attack', 'common', 1, '💥',
    'Deal <b>5</b> damage twice.', { dmg: 5, hits: 2 },
    { text: 'Deal <b>7</b> damage twice.', fx: { dmg: 7, hits: 2 } }),

  // ---- Stone: block scaling ----
  C('reefwall', 'Reef Wall', 'stone', 'Skill', 'common', 2, '🪨',
    'Gain <b>13</b> Block.', { block: 13 },
    { text: 'Gain <b>17</b> Block.', fx: { block: 17 } }),
  C('barnacle', 'Barnacle Armor', 'stone', 'Skill', 'common', 1, '🐚',
    'Gain <b>6</b> Block. Apply <b>1 Weak</b>.', { block: 6, weak: 1 },
    { text: 'Gain <b>9</b> Block. Apply <b>1 Weak</b>.', fx: { block: 9, weak: 1 } }),
  C('anchor', 'Drop Anchor', 'stone', 'Attack', 'common', 1, '⚓',
    'Deal <b>8</b> damage. Gain <b>4</b> Block.', { dmg: 8, block: 4 },
    { text: 'Deal <b>11</b> damage. Gain <b>6</b> Block.', fx: { dmg: 11, block: 6 } }),
  C('bulwark', 'Bulwark', 'stone', 'Power', 'uncommon', 2, '🏰',
    'At the end of your turn, gain <b>4</b> Block.', { power: 'block4' },
    { text: 'At the end of your turn, gain <b>6</b> Block.', fx: { power: 'block6' } }),
  C('ram', 'Harbor Ram', 'stone', 'Attack', 'uncommon', 2, '🚢',
    'Deal damage equal to your <b>Block</b>.', { blockToDmg: 1 },
    { text: 'Deal damage equal to your <b>Block</b>. Gain <b>5</b> Block.',
      fx: { blockToDmg: 1, block: 5 } }),
  C('fortify', 'Fortify', 'stone', 'Skill', 'uncommon', 1, '🧱',
    '<b>Double</b> your Block.', { doubleBlock: true },
    { text: '<b>Double</b> your Block. Draw <b>1</b> card.',
      fx: { doubleBlock: true, draw: 1 } }),
  C('lighthouse', 'Lighthouse Beam', 'stone', 'Attack', 'rare', 3, '🔦',
    'Deal <b>10</b> damage. Gain <b>10</b> Block. Draw <b>1</b>.',
    { dmg: 10, block: 10, draw: 1 },
    { text: 'Deal <b>14</b> damage. Gain <b>14</b> Block. Draw <b>1</b>.',
      fx: { dmg: 14, block: 14, draw: 1 } }),
  C('granite', 'Granite Skin', 'stone', 'Power', 'rare', 3, '🗿',
    'Your Block no longer expires at end of turn.', { power: 'keepBlock' },
    { text: 'Your Block no longer expires. <b>Innate</b>.',
      fx: { power: 'keepBlock', innate: true } }),
  C('tidebreak', 'Tidebreak Slam', 'stone', 'Attack', 'uncommon', 2, '🌊',
    'Deal <b>11</b> damage. If you have Block, apply <b>2 Soaked</b>.',
    { dmg: 11, vulnIfBlock: 2 },
    { text: 'Deal <b>15</b> damage. If you have Block, apply <b>2 Soaked</b>.',
      fx: { dmg: 15, vulnIfBlock: 2 } }),
  C('seawall', 'Seawall', 'stone', 'Skill', 'common', 1, '🧱',
    'Gain <b>4</b> Block. Draw <b>1</b> card.', { block: 4, draw: 1 },
    { text: 'Gain <b>6</b> Block. Draw <b>1</b> card.', fx: { block: 6, draw: 1 } }),
  C('mend', 'Mend the Hull', 'stone', 'Skill', 'uncommon', 1, '🩹',
    'Heal <b>5 HP</b>. Exhaust.', { heal: 5, exhaust: true },
    { text: 'Heal <b>8 HP</b>. Exhaust.', fx: { heal: 8, exhaust: true } }),
];

export const CARD_BY_ID = Object.fromEntries(CARDS.map((c) => [c.id, c]));

export function starterDeck() {
  return [
    'strike', 'strike', 'strike', 'strike',
    'defend', 'defend', 'defend', 'defend',
    'lamp', 'undertow',
  ].map((id) => ({ id, up: false }));
}

export function cardDef(instance) {
  const base = CARD_BY_ID[instance.id];
  if (!instance.up || !base.up) return base;
  return {
    ...base,
    name: base.name + '+',
    text: base.up.text,
    fx: base.up.fx,
    cost: base.up.cost ?? base.cost,
  };
}

export function draftPool() {
  return CARDS.filter((c) => c.rarity !== 'starter');
}

export function rollDraft(rng, count = 3) {
  const pool = draftPool();
  const out = [];
  const used = new Set();
  while (out.length < count) {
    const roll = rng.next();
    const rarity = roll < 0.62 ? 'common' : roll < 0.9 ? 'uncommon' : 'rare';
    const options = pool.filter((c) => c.rarity === rarity && !used.has(c.id));
    if (!options.length) continue;
    const card = rng.pick(options);
    used.add(card.id);
    out.push({ id: card.id, up: false });
  }
  return out;
}
