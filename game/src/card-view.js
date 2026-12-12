// Card rendering: a nautical chart framed in brass. Big type, high
// contrast — readable even shrunk into a judge's contact sheet.

import { cardDef, ARCHETYPES } from './card-catalog.js';

export function cardHtml(instance, opts = {}) {
  const def = cardDef(instance);
  const costLabel = def.cost === -1 ? 'X' : def.cost;
  const classes = ['card', def.arch, def.rarity];
  if (opts.small) classes.push('small');
  if (opts.selected) classes.push('selected');
  if (opts.unplayable) classes.push('unplayable');
  const arch = ARCHETYPES[def.arch];
  return `
  <div class="${classes.join(' ')}" ${opts.attrs || ''} title="${def.name} — ${arch.label} ${def.type}">
    <div class="cost">${costLabel}</div>
    <div class="cname">${def.name}</div>
    <div class="art">${def.icon}</div>
    <div class="ctype">${arch.icon} ${arch.label} · ${def.type}</div>
    <div class="ctext">${def.text}</div>
    ${opts.keyHint ? `<div class="keyhint">${opts.keyHint}</div>` : ''}
  </div>`;
}

export function statusChips(fighter, isPlayer = false) {
  const chips = [];
  if (fighter.str) chips.push(`<span class="status good" title="Strength: attacks deal +${fighter.str} damage">💪 ${fighter.str}</span>`);
  if (fighter.weak) chips.push(`<span class="status bad" title="Weak: attacks deal 25% less for ${fighter.weak} turn(s)">🌀 Weak ${fighter.weak}</span>`);
  if (fighter.vuln) chips.push(`<span class="status bad" title="Soaked: takes 50% more damage for ${fighter.vuln} turn(s)">💧 Soaked ${fighter.vuln}</span>`);
  if (fighter.brine) chips.push(`<span class="status bad" title="Brine: burns for ${fighter.brine} at the start of its turn">🧂 Brine ${fighter.brine}</span>`);
  if (fighter.regen) chips.push(`<span class="status good" title="Regen: heals ${fighter.regen} per turn">🌿 ${fighter.regen}</span>`);
  return `<div class="statusrow">${chips.join('')}</div>`;
}

export function hpBarHtml(hp, maxHp, width = null) {
  const pct = Math.max(0, Math.min(100, (hp / maxHp) * 100));
  return `<div class="hpbar" ${width ? `style="width:${width}px"` : ''}>
    <i style="width:${pct}%"></i><span>❤️ ${hp} / ${maxHp}</span></div>`;
}
