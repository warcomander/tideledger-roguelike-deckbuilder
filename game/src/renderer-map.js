// Map renderer: the full branching chart of 15 floors, boss at the peak.
// Visited path is inked green, reachable next rooms glow amber.

import { NODE_TYPES, FLOORS } from './run-map.js';

export function mapHtml(run) {
  const W = 1280;
  const H = 668;
  const top = 66;
  const bottom = H - 44;
  const pos = (node) => ({
    x: 320 + node.x * 520,
    y: bottom - (node.floor / (FLOORS - 1)) * (bottom - top),
  });
  const available = new Set(run.availableIds);
  let edges = '';
  let nodes = '';
  for (const floor of run.map.floors) {
    for (const node of floor) {
      const a = pos(node);
      for (const nextId of node.next) {
        const b = pos(run.map.byId[nextId]);
        const walked = node.visited && run.map.byId[nextId].visited;
        edges += `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"
          stroke="${walked ? '#57b368' : 'rgba(201,151,63,.55)'}"
          stroke-width="${walked ? 5 : 2.5}" stroke-dasharray="${walked ? '0' : '7 6'}"/>`;
      }
    }
  }
  for (const floor of run.map.floors) {
    for (const node of floor) {
      const { x, y } = pos(node);
      const type = NODE_TYPES[node.type];
      const isCurrent = run.currentNodeId === node.id;
      const isNext = available.has(node.id);
      const cls = isCurrent ? 'current' : isNext ? 'next' : node.visited ? 'done' : 'locked';
      const r = node.type === 'boss' ? 34 : node.type === 'elite' ? 25 : 21;
      nodes += `
      <g class="mapnode ${cls}" ${isNext ? `data-action="node" data-id="${node.id}"` : ''}>
        <title>Floor ${node.floor + 1}: ${type.label}</title>
        <circle class="ring" cx="${x}" cy="${y}" r="${r}"/>
        <text x="${x}" y="${y + 1}">${node.visited && !isCurrent ? '✓' : type.icon}</text>
        ${node.type === 'boss' ? `<text class="floorlbl" x="${x}" y="${y - r - 10}" style="font-size:16px;fill:#ffb84d;font-weight:bold;">🐙 BOSS — END OF RUN</text>` : ''}
      </g>`;
    }
  }
  const legend = Object.values(NODE_TYPES)
    .map((t) => `<div>${t.icon} ${t.label}</div>`).join('');
  return `
  <div id="mapwrap">
    <svg id="mapsvg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
      ${edges}${nodes}
    </svg>
    <div id="maphint">🗺️ <b>Chart your course.</b> Glowing rooms are reachable — pick your risk. The Leviathan Ledger waits at the peak; reaching it ends the run, one way or another.</div>
    <div id="legend"><h3>LEGEND</h3>${legend}
      <div style="margin-top:6px;color:#9fc6d8;">Floor ${run.floor + 1} of ${FLOORS} · Seed ${run.seed}</div>
    </div>
  </div>`;
}
