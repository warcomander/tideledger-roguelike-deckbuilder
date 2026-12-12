// Relics: passive rule-benders collected from elites, shops, events and
// treasure rooms. Flasks: one-use consumables in 3 slots.

export const RELICS = [
  { id: 'brass-compass', name: 'Brass Compass', icon: '🧭', text: 'Start each combat with 1 extra Oil on turn 1.' },
  { id: 'oilskin', name: 'Oilskin Coat', icon: '🧥', text: 'Gain 4 Block at the start of each combat.' },
  { id: 'tideglass', name: 'Tideglass', icon: '🔭', text: 'Draw 1 extra card on turn 1.' },
  { id: 'ember-heart', name: 'Ember Heart', icon: '❤️‍🔥', text: 'Your Brine deals +1 damage.' },
  { id: 'anchor-chain', name: 'Anchor Chain', icon: '⛓️', text: 'Retain 1 random card each turn instead of discarding it.' },
  { id: 'golden-ink', name: 'Golden Ink', icon: '🖋️', text: 'Gain 25% more gold from battles.' },
  { id: 'storm-lantern', name: 'Storm Lantern', icon: '🏮', text: '+1 max Oil every turn.' },
  { id: 'coral-crown', name: 'Coral Crown', icon: '👑', text: 'Heal 3 HP after each battle.' },
  { id: 'deep-chart', name: 'Deep Chart', icon: '🗺️', text: 'Card rewards offer 4 choices instead of 3.' },
  { id: 'iron-keel', name: 'Iron Keel', icon: '⚙️', text: 'Start each combat with 1 Strength.' },
  { id: 'salt-pouch', name: 'Salt Pouch', icon: '🧂', text: 'Enemies start combat with 1 Weak.' },
  { id: 'phoenix-feather', name: 'Phoenix Feather', icon: '🪶', text: 'Once per run, survive lethal damage at 1 HP.' },
];

export const RELIC_BY_ID = Object.fromEntries(RELICS.map((r) => [r.id, r]));

export const FLASKS = [
  { id: 'heal', name: 'Flask of Broth', icon: '🍲', text: 'Heal 12 HP.', price: 45 },
  { id: 'oil', name: 'Flask of Oil', icon: '🫙', text: 'Gain 2 Oil this turn.', price: 40 },
  { id: 'bomb', name: 'Flask of Greek Fire', icon: '🧪', text: 'Deal 14 damage to ALL enemies.', price: 55 },
  { id: 'draw', name: 'Flask of Coffee', icon: '☕', text: 'Draw 3 cards.', price: 40 },
  { id: 'block', name: 'Flask of Tar', icon: '🛢️', text: 'Gain 14 Block.', price: 40 },
];

export const FLASK_BY_ID = Object.fromEntries(FLASKS.map((f) => [f.id, f]));
