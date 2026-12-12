// Combat renderer: hero left, enemies right with intent badges (icon +
// exact number) floating above their heads, hand of chart-cards below,
// Oil orb, and draw/discard/exhaust piles with live counters.

import { cardHtml, statusChips, hpBarHtml } from './card-view.js';
import { INTENT_ICON, currentIntent, intentLabel, intentTooltip } from './enemy-intents.js';

const HERO_SVG = `
<svg width="190" height="230" viewBox="0 0 190 230">
  <ellipse cx="95" cy="218" rx="72" ry="10" fill="rgba(0,0,0,.45)"/>
  <path d="M55 215 L70 108 Q95 88 120 108 L135 215 Z" fill="#12506e" stroke="#c9973f" stroke-width="3"/>
  <path d="M70 108 Q95 88 120 108 L124 150 Q95 134 66 150 Z" fill="#f3e5c3"/>
  <circle cx="95" cy="72" r="30" fill="#e8b98a" stroke="#8a6420" stroke-width="2.5"/>
  <path d="M58 66 Q95 18 132 66 L140 74 Q95 52 50 74 Z" fill="#0d3a52" stroke="#c9973f" stroke-width="3"/>
  <rect x="88" y="22" width="14" height="22" rx="3" fill="#f2b63c" stroke="#5e430f" stroke-width="2"/>
  <circle cx="95" cy="33" r="5" fill="#fff3c4"/>
  <circle cx="84" cy="72" r="3.4" fill="#2c2110"/><circle cx="106" cy="72" r="3.4" fill="#2c2110"/>
  <path d="M84 88 Q95 95 106 88" stroke="#8a4a2a" stroke-width="3" fill="none" stroke-linecap="round"/>
  <path d="M126 118 L162 84" stroke="#e8b98a" stroke-width="11" stroke-linecap="round"/>
  <g transform="translate(158,52)">
    <rect x="-13" y="0" width="26" height="36" rx="5" fill="#2c2110" stroke="#c9973f" stroke-width="3"/>
    <circle cx="0" cy="18" r="9" fill="#ffd95e"/>
    <circle cx="0" cy="18" r="17" fill="rgba(255,217,94,.28)"/>
  </g>
  <path d="M64 118 L38 152" stroke="#e8b98a" stroke-width="11" stroke-linecap="round"/>
  <rect x="18" y="146" width="34" height="44" rx="4" transform="rotate(-12 35 168)" fill="#f3e5c3" stroke="#8a6420" stroke-width="2.5"/>
  <path d="M24 158 Q35 150 46 158 M24 170 Q35 162 46 170" stroke="#12506e" stroke-width="2" fill="none"/>
</svg>`;

function enemySprite(enemy) {
  const size = enemy.tier === 'boss' ? 250 : enemy.tier === 'elite' ? 205 : 168;
  return `<div class="sprite" style="font-size:${size * 0.72}px; line-height:1.05;">${enemy.icon}</div>`;
}

export function combatHtml(run, combat, ui) {
  const p = combat.player;
  const enemies = combat.enemies.map((enemy) => {
    const move = currentIntent(enemy);
    const dead = enemy.hp <= 0;
    const targetable = ui.selectedCard !== null && !dead;
    return `
    <div class="fighter ${dead ? 'dead' : ''} ${targetable ? 'targetable' : ''}"
         data-action="target" data-uid="${enemy.uid}">
      ${dead ? '' : `<div class="intent ${move.kind}" title="${intentTooltip(enemy)}">
        <span class="ic">${INTENT_ICON[move.kind]}</span><span>${intentLabel(enemy)}</span></div>`}
      ${enemySprite(enemy)}
      <div class="nameplate">${enemy.name}${enemy.phase2 ? ' ⚡PHASE 2' : ''}</div>
      ${hpBarHtml(enemy.hp, enemy.maxHp, enemy.tier === 'boss' ? 230 : 180)}
      ${enemy.block > 0 ? `<div class="blockchip" title="Block absorbs damage first">🛡️${enemy.block}</div>` : ''}
      ${statusChips(enemy)}
    </div>`;
  }).join('');

  const hand = combat.hand.map((instance, i) => cardHtml(instance, {
    selected: ui.selectedCard === i,
    unplayable: !combat.canPlay(instance),
    keyHint: i < 9 ? String(i + 1) : '',
    attrs: `data-action="card" data-index="${i}"`,
  })).join('');

  const powers = [...combat.powers].map((power) => {
    const label = { draw1: '🌊 High Water: +1 draw', block4: '🏰 Bulwark: +4 Block/turn',
      block6: '🏰 Bulwark+: +6 Block/turn', keepBlock: '🗿 Granite Skin: Block kept' }[power] || power;
    return `<span class="status good">${label}</span>`;
  }).join('');

  return `
  <div id="arena">
    <div id="combatlog">${combat.log[combat.log.length - 1] || ''}</div>
    <div id="hero" class="fighter">
      ${HERO_SVG}
      <div class="nameplate">THE KEEPER · Turn ${combat.turn}</div>
      ${hpBarHtml(p.hp, p.maxHp, 190)}
      ${p.block > 0 ? `<div class="blockchip" title="Block absorbs damage, resets each turn">🛡️${p.block}</div>` : ''}
      ${statusChips(p, true)}
      ${powers ? `<div class="statusrow">${powers}</div>` : ''}
    </div>
    <div id="enemies">${enemies}</div>
  </div>
  <div id="handbar">
    <div class="pile" id="drawpile" data-action="view-draw" title="Your draw pile">
      <div class="n">${combat.drawPile.length}</div><div class="lbl">🂠 DRAW</div>
    </div>
    <div id="oil" title="Oil: your energy. Cards cost Oil; it refills each turn.">
      <div class="n">${p.oil}/${p.oilMax}</div><div class="lbl">🏮 OIL</div>
    </div>
    <div id="hand">${hand}</div>
    <button id="endturn" data-action="end-turn" title="End turn (Space)">END TURN ⏭</button>
    <div class="pile" id="discardpile" data-action="view-discard" title="Your discard pile (reshuffles when draw runs out)">
      <div class="n">${combat.discardPile.length}</div><div class="lbl">🗑 DISCARD</div>
    </div>
    <div class="pile" id="exhaustpile" data-action="view-exhaust" title="Exhausted cards are gone for this combat">
      <div class="n">${combat.exhaustPile.length}</div><div class="lbl">🔥 EXHAUST</div>
    </div>
  </div>`;
}
