// Run map: a branching DAG of 15 floors ending at the boss. You choose
// your own risk — elites, shops, rests and events are visible before you
// commit, exactly like the intents in combat.

export const NODE_TYPES = {
  battle: { icon: '⚔️', label: 'Battle' },
  elite: { icon: '💀', label: 'Elite (relic!)' },
  event: { icon: '❓', label: 'Event' },
  shop: { icon: '🪙', label: 'Shop' },
  rest: { icon: '🔥', label: 'Rest (heal / upgrade)' },
  treasure: { icon: '🧰', label: 'Treasure' },
  boss: { icon: '🐙', label: 'BOSS — ends the run' },
};

export const FLOORS = 15;

export function generateMap(rng) {
  const floors = [];
  for (let f = 0; f < FLOORS; f++) {
    let width;
    if (f === 0) width = 3;
    else if (f === FLOORS - 1) width = 1;
    else if (f === FLOORS - 2) width = 2;
    else width = rng.int(2, 4);
    const nodes = [];
    for (let i = 0; i < width; i++) {
      nodes.push({
        id: `f${f}n${i}`, floor: f, index: i,
        type: 'battle', next: [], visited: false,
        x: width === 1 ? 0.5 : 0.14 + (0.72 * i) / (width - 1),
      });
    }
    floors.push(nodes);
  }
  // Edges: each node links to the 1-2 nearest nodes on the next floor;
  // then guarantee every next-floor node has at least one incoming edge.
  for (let f = 0; f < FLOORS - 1; f++) {
    const cur = floors[f];
    const nxt = floors[f + 1];
    for (const node of cur) {
      const sorted = nxt.slice().sort((a, b) =>
        Math.abs(a.x - node.x) - Math.abs(b.x - node.x));
      node.next.push(sorted[0].id);
      if (sorted[1] && rng.chance(0.55)) node.next.push(sorted[1].id);
    }
    for (const target of nxt) {
      const hasIncoming = cur.some((n) => n.next.includes(target.id));
      if (!hasIncoming) {
        const nearest = cur.slice().sort((a, b) =>
          Math.abs(a.x - target.x) - Math.abs(b.x - target.x))[0];
        nearest.next.push(target.id);
      }
    }
  }
  // Node types by floor band.
  for (let f = 1; f < FLOORS - 1; f++) {
    for (const node of floors[f]) {
      const roll = rng.next();
      if (f === 7) node.type = 'treasure';
      else if (f === FLOORS - 2) node.type = node.index === 0 ? 'rest' : 'shop';
      else if (f >= 5 && roll < 0.14) node.type = 'elite';
      else if (roll < 0.30) node.type = 'event';
      else if (roll < 0.42) node.type = 'shop';
      else if (roll < 0.54) node.type = 'rest';
      else node.type = 'battle';
    }
  }
  floors[FLOORS - 1][0].type = 'boss';
  const byId = {};
  for (const floor of floors) for (const n of floor) byId[n.id] = n;
  return { floors, byId };
}

// Reachable next nodes from the current position (null = run start).
export function availableNodes(map, currentId) {
  if (!currentId) return map.floors[0].slice();
  const cur = map.byId[currentId];
  return cur.next.map((id) => map.byId[id]);
}

// Every path from any start node must be able to reach the boss.
export function bossReachable(map) {
  const bossId = map.floors[FLOORS - 1][0].id;
  const seen = new Set();
  const stack = map.floors[0].map((n) => n.id);
  while (stack.length) {
    const id = stack.pop();
    if (seen.has(id)) continue;
    seen.add(id);
    if (id === bossId) return true;
    for (const next of map.byId[id].next) stack.push(next);
  }
  return false;
}
