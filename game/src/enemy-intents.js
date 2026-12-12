// Enemy roster: reef spirits and tide-wardens. Every enemy telegraphs its
// next move as an intent (icon + exact number) above its head — the whole
// game is a full-information puzzle: read the intent, spend your Oil.
//
// Move kinds: attack (dmg x hits), defend (block), buff (strength/regen),
// debuff (weak/soaked on the player), summon (call a minion).

export const INTENT_ICON = {
  attack: '⚔️', defend: '🛡️', buff: '⬆️', debuff: '🌀', summon: '🐚',
};

const E = (id, name, icon, hp, tier, pattern, flavor) =>
  ({ id, name, icon, hp, tier, pattern, flavor });

export const ENEMIES = [
  E('crab', 'Reef Crab', '🦀', [24, 29], 'normal',
    [{ kind: 'attack', dmg: 6 }, { kind: 'defend', block: 8 }, { kind: 'attack', dmg: 7 }],
    'It guards a chart it cannot read.'),
  E('jelly', 'Lantern Jelly', '🪼', [20, 26], 'normal',
    [{ kind: 'debuff', weak: 1 }, { kind: 'attack', dmg: 7 }, { kind: 'attack', dmg: 5, hits: 2 }],
    'Its light is beautiful. Its sting is paperwork.'),
  E('gull', 'Storm Gull', '🕊️', [19, 23], 'normal',
    [{ kind: 'attack', dmg: 4, hits: 2 }, { kind: 'attack', dmg: 8 }, { kind: 'buff', str: 1 }],
    'It has stolen three lunches and one prophecy.'),
  E('urchin', 'Brine Urchin', '🦔', [27, 34], 'normal',
    [{ kind: 'defend', block: 10 }, { kind: 'attack', dmg: 8 }, { kind: 'debuff', vuln: 1 }],
    'A pincushion with a grudge against hulls.'),
  E('siren', 'Siren of the Shallows', '🧜‍♀️', [31, 37], 'normal',
    [{ kind: 'debuff', weak: 2 }, { kind: 'attack', dmg: 9 }, { kind: 'buff', str: 2 }],
    'Her song is just the tide, harmonized.'),
  E('krakenling', 'Krakenling', '🦑', [34, 41], 'normal',
    [{ kind: 'attack', dmg: 6, hits: 3 }, { kind: 'defend', block: 12 }, { kind: 'attack', dmg: 12 }],
    'Eight arms, all of them reaching for your ledger.'),
  E('wraith', 'Drowned Cartographer', '👻', [32, 39], 'normal',
    [{ kind: 'attack', dmg: 10 }, { kind: 'debuff', vuln: 2 }, { kind: 'attack', dmg: 7, hits: 2 }],
    'He mapped the flood. Then he joined it.'),
  E('turtle', 'Bastion Turtle', '🐢', [44, 53], 'normal',
    [{ kind: 'defend', block: 16 }, { kind: 'attack', dmg: 11 }, { kind: 'defend', block: 10 }, { kind: 'attack', dmg: 14 }],
    'A fortress that naps between sieges.'),
  E('eel', 'Glass Eel', '🐍', [26, 31], 'normal',
    [{ kind: 'attack', dmg: 5, hits: 2 }, { kind: 'buff', str: 2 }, { kind: 'attack', dmg: 10 }],
    'Transparent, except for its intentions.'),
  E('angler', 'Ledger Angler', '🐡', [37, 46], 'normal',
    [{ kind: 'buff', str: 2 }, { kind: 'attack', dmg: 13 }, { kind: 'debuff', weak: 1 }, { kind: 'attack', dmg: 8, hits: 2 }],
    'It audits ships. The fee is the ship.'),
  E('sentinel', 'Tide Sentinel', '🗿', [58, 68], 'elite',
    [{ kind: 'attack', dmg: 14 }, { kind: 'defend', block: 20 }, { kind: 'attack', dmg: 8, hits: 2 }, { kind: 'buff', str: 2 }],
    'Elite. Carved to hold back a sea that learned to climb.'),
  E('widow', 'Widow of the Wreck', '🕷️', [53, 63], 'elite',
    [{ kind: 'debuff', vuln: 2 }, { kind: 'attack', dmg: 11, hits: 2 }, { kind: 'summon', minion: 'crab' }, { kind: 'attack', dmg: 17 }],
    'Elite. She collects figureheads. Yours would do.'),
  E('leviathan', 'THE LEVIATHAN LEDGER', '🐙', [143, 143], 'boss',
    [{ kind: 'attack', dmg: 14 }, { kind: 'debuff', weak: 2 }, { kind: 'attack', dmg: 8, hits: 3 }, { kind: 'defend', block: 24 }],
    'Boss. Every drowned chart is a page of it.'),
];

export const ENEMY_BY_ID = Object.fromEntries(ENEMIES.map((e) => [e.id, e]));

// Boss phase 2 (below 50% HP): angrier pattern + summons.
export const BOSS_PHASE2 = [
  { kind: 'attack', dmg: 10, hits: 2 },
  { kind: 'summon', minion: 'jelly' },
  { kind: 'attack', dmg: 20 },
  { kind: 'buff', str: 3 },
];

export function spawnEnemy(id, rng, floorScale = 0) {
  const def = ENEMY_BY_ID[id];
  const hp = rng.int(def.hp[0], def.hp[1]) + floorScale;
  return {
    uid: Math.random().toString(36).slice(2, 9),
    id, name: def.name, icon: def.icon, tier: def.tier, flavor: def.flavor,
    hp, maxHp: hp, block: 0, str: 0, weak: 0, vuln: 0, brine: 0, regen: 0,
    pattern: def.pattern, moveIndex: rng.int(0, def.pattern.length - 1),
    phase2: false,
  };
}

export function currentIntent(enemy) {
  return enemy.pattern[enemy.moveIndex % enemy.pattern.length];
}

// Exact damage the player will take per hit, after Strength/Weak.
export function intentDamage(enemy) {
  const move = currentIntent(enemy);
  if (move.kind !== 'attack') return null;
  let dmg = move.dmg + enemy.str;
  if (enemy.weak > 0) dmg = Math.floor(dmg * 0.75);
  return { perHit: Math.max(0, dmg), hits: move.hits || 1 };
}

export function intentLabel(enemy) {
  const move = currentIntent(enemy);
  switch (move.kind) {
    case 'attack': {
      const d = intentDamage(enemy);
      return d.hits > 1 ? `${d.perHit}×${d.hits}` : `${d.perHit}`;
    }
    case 'defend': return `${move.block}`;
    case 'buff': return move.str ? `+${move.str} STR` : 'BUFF';
    case 'debuff': return move.weak ? `${move.weak} WEAK` : `${move.vuln} SOAK`;
    case 'summon': return 'SUMMON';
    default: return '?';
  }
}

export function intentTooltip(enemy) {
  const move = currentIntent(enemy);
  switch (move.kind) {
    case 'attack': {
      const d = intentDamage(enemy);
      return `Will attack for ${d.perHit}${d.hits > 1 ? ` damage ${d.hits} times` : ' damage'}.`;
    }
    case 'defend': return `Will gain ${move.block} Block.`;
    case 'buff': return `Will gain ${move.str || 0} Strength (its attacks hit harder).`;
    case 'debuff':
      return move.weak
        ? `Will apply ${move.weak} Weak to you (your attacks deal 25% less).`
        : `Will apply ${move.vuln} Soaked to you (you take 50% more damage).`;
    case 'summon': return 'Will summon a minion.';
    default: return '';
  }
}

// Encounter tables by floor band. Returns list of enemy ids.
export function rollEncounter(rng, floor, kind) {
  if (kind === 'boss') return ['leviathan'];
  if (kind === 'elite') return [rng.pick(['sentinel', 'widow'])];
  const early = [['crab'], ['jelly'], ['gull', 'gull'], ['crab', 'jelly']];
  const mid = [['urchin', 'eel'], ['siren'], ['krakenling'], ['gull', 'crab'], ['wraith']];
  const late = [['angler', 'jelly'], ['turtle'], ['wraith', 'eel'], ['krakenling', 'gull'], ['siren', 'urchin']];
  if (floor <= 3) return rng.pick(early).slice();
  if (floor <= 8) return rng.pick(mid).slice();
  return rng.pick(late).slice();
}
