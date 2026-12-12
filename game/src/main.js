// TIDELEDGER — chart your deck, read their intent.
// A roguelike deckbuilder: you are the lighthouse-keeper cartographer
// sailing a drowning archipelago. Your deck is a bundle of nautical
// charts, your energy is lamp Oil, Block is your Breakwater, and every
// enemy telegraphs its next move — so every turn is a puzzle you can
// actually solve. 15-floor branching map, 36 cards, 3 archetypes,
// 13 enemies, elites, a two-phase boss, relics, flasks, shop, rest,
// events and treasure. Fully offline, seeded, keyboard + mouse.

import { Rng } from './seeded-rng.js';
import { starterDeck, cardDef, CARD_BY_ID } from './card-catalog.js';
import { spawnEnemy, rollEncounter } from './enemy-intents.js';
import { Combat } from './combat-engine.js';
import { generateMap, availableNodes, NODE_TYPES } from './run-map.js';
import { battleReward, makeShop, rollRelic, EVENTS } from './rewards-shop-rest.js';
import { RELIC_BY_ID, FLASK_BY_ID, FLASKS } from './relic-catalog.js';
import { cardHtml, hpBarHtml } from './card-view.js';
import { combatHtml } from './renderer-combat.js';
import { mapHtml } from './renderer-map.js';
import { bindInput } from './input-controls.js';
import { sfx, setMuted, isMuted } from './audio-synth.js';

const app = document.getElementById('app');
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
const SEED_PARAM = params.get('seed');

const state = {
  screen: 'title', // title | map | combat | reward | shop | rest | event | over
  run: null,
  combat: null,
  selectedCard: null,
  overlay: null, // deck | draw | discard | exhaust | help | pause | upgrade | remove
  reward: null,
  shop: null,
  event: null,
  toast: null,
  nodeKind: 'battle',
  stats: { battles: 0, elites: 0, cardsPlayed: 0, damageDealt: 0 },
};

function newRun(seedText) {
  const seed = seedText || SEED_PARAM || String(Math.floor(Math.random() * 900000) + 100000);
  const rng = new Rng(seed);
  const map = generateMap(rng.fork('map'));
  return {
    seed, rng, map,
    hp: 80, maxHp: 80, gold: 99,
    deck: starterDeck(),
    relics: ['brass-compass'], flasks: [null, null, null],
    currentNodeId: null, floor: 0, removals: 0,
    availableIds: availableNodes(map, null).map((n) => n.id),
  };
}

function toast(text) {
  state.toast = text;
  render();
  setTimeout(() => { if (state.toast === text) { state.toast = null; render(); } }, 2600);
}

// ---------------- top bar ----------------
function topBarHtml() {
  const run = state.run;
  if (!run) return '';
  const relics = run.relics.map((id) => {
    const r = RELIC_BY_ID[id];
    return `<div class="relic" title="${r.name}: ${r.text}">${r.icon}</div>`;
  }).join('');
  const flasks = run.flasks.map((id, i) => id
    ? `<div class="flask" data-action="flask" data-index="${i}" title="${FLASK_BY_ID[id].name}: ${FLASK_BY_ID[id].text} (click to use)">${FLASK_BY_ID[id].icon}</div>`
    : `<div class="flask empty" title="Empty flask slot">·</div>`).join('');
  return `
  <div id="topbar">
    <span class="logo">🏮 TIDELEDGER</span>
    <span class="stat">${hpBarHtml(run.hp, run.maxHp)}</span>
    <span class="stat" title="Gold">🪙 ${run.gold}</span>
    <span class="stat" title="Floor">🗺️ Floor ${run.floor + 1}/15</span>
    <button data-action="toggle-deck" title="View deck (D)">🂠 Deck ${run.deck.length}</button>
    <button data-action="toggle-map" title="View map (M)">Map</button>
    <span class="relicbar">${relics}</span>
    <span class="spacer"></span>
    <span class="stat">${flasks}</span>
    <span class="stat" title="Run seed — same seed, same archipelago">Seed ${run.seed}</span>
    <button data-action="mute" title="Toggle sound">${isMuted() ? '🔇' : '🔊'}</button>
    <button data-action="help" title="How to play">?</button>
  </div>`;
}

// ---------------- screens ----------------
function titleHtml() {
  const best = (() => { try { return localStorage.getItem('tideledger-best'); } catch { return null; } })();
  return `
  <div class="screen" style="display:flex;flex-direction:column;align-items:center;justify-content:center;padding-bottom:30px;">
    <div style="font-size:64px;">🏮</div>
    <h1 class="title">TIDELEDGER</h1>
    <div class="subtitle">Chart your deck. Read their intent. Out-sail the flood.</div>
    <p style="max-width:780px;text-align:center;font-size:19px;line-height:1.5;margin:22px 0 6px;color:#eaf6fb;">
      A roguelike deckbuilder on a drowning archipelago. Draw <b>5 charts</b> a turn,
      spend <b>3 Oil</b>, raise your <b>Breakwater</b> — and because every enemy
      <b>telegraphs its exact next move</b>, every turn is a puzzle you can solve.
      Climb the branching chart, draft new cards, and sink the Leviathan Ledger.
    </p>
    <button class="bigbtn" data-action="start">⛵ SET SAIL — NEW RUN</button>
    <div class="seedbox">Seed (optional): <input id="seedinput" placeholder="e.g. 2811" maxlength="24">
      <button class="bigbtn" style="display:inline-block;padding:8px 22px;font-size:17px;margin:0 0 0 10px;" data-action="start-seeded">Sail this seed</button>
    </div>
    <div style="margin-top:16px;font-size:16.5px;color:#cfe6ef;">
      🖱️ Click cards &amp; targets · <kbd>1</kbd>–<kbd>9</kbd> play card · <kbd>Space</kbd> end turn ·
      <kbd>M</kbd> map · <kbd>D</kbd> deck · <kbd>Esc</kbd> close
      ${best ? ` · 🏆 Best: ${best}` : ''}
    </div>
  </div>`;
}

function rewardHtml() {
  const { gold, draft, relic } = state.reward;
  const run = state.run;
  const deckList = run.deck.map((c) => {
    const def = cardDef(c);
    return `<div style="display:flex;justify-content:space-between;padding:3px 8px;border-bottom:1px solid rgba(94,67,15,.25);font-size:15.5px;">
      <span>${def.icon} ${def.name}</span><span>${def.cost === -1 ? 'X' : def.cost} Oil</span></div>`;
  }).join('');
  return `
  <div class="screen" style="display:flex;align-items:center;justify-content:center;gap:34px;">
    <div style="text-align:center;">
      <h2 style="font-size:42px;color:var(--brass2);letter-spacing:2px;text-shadow:0 3px 10px #000;">⚓ VICTORY!</h2>
      <div style="font-size:21px;margin:8px 0 4px;">Loot: <b>🪙 ${gold} gold</b>${relic ? ` · Relic: <b>${relic.icon} ${relic.name}</b>` : ''}</div>
      <div style="font-size:19px;font-style:italic;color:#cfe6ef;margin-bottom:16px;">Choose 1 chart to add to your deck — or skip to keep it lean.</div>
      <div class="choices" style="margin-top:0;">
        ${draft.map((instance, i) => cardHtml(instance, { attrs: `data-action="draft" data-index="${i}"` })).join('')}
      </div>
      <button class="bigbtn" data-action="skip-draft">Skip — keep deck lean ⏭</button>
    </div>
    <div class="panel" style="width:300px;max-height:600px;overflow:hidden;">
      <h2 style="font-size:23px;">🂠 YOUR DECK (${run.deck.length})</h2>
      <div style="overflow-y:auto;max-height:520px;margin-top:8px;">${deckList}</div>
    </div>
  </div>`;
}

function shopHtml() {
  const shop = state.shop;
  const run = state.run;
  const cardSlots = shop.cards.map((slot, i) => `
    <div>${cardHtml(slot.instance, { attrs: slot.sold ? '' : `data-action="buy-card" data-index="${i}"` })}
      <div class="price ${run.gold < slot.price ? 'cant' : ''}">${slot.sold ? 'SOLD' : `🪙 ${slot.price}`}</div></div>`).join('');
  return `
  <div class="screen" style="text-align:center;padding-top:26px;">
    <h2 style="font-size:42px;color:var(--brass2);letter-spacing:2px;">🪙 THE FLOATING MARKET</h2>
    <div style="font-size:20px;font-style:italic;color:#cfe6ef;">"Charts, relics, flasks — and I'll burn a card out of your deck, for a price." · You have 🪙 ${run.gold}</div>
    <div class="shoprow">${cardSlots}
      ${shop.relic ? `<div class="choice" style="width:210px;" ${shop.relic.sold ? '' : 'data-action="buy-relic"'}>
        <div class="ic">${shop.relic.relic.icon}</div><h3>${shop.relic.relic.name}</h3>
        <p>${shop.relic.relic.text}</p>
        <div class="price ${run.gold < shop.relic.price ? 'cant' : ''}">${shop.relic.sold ? 'SOLD' : `🪙 ${shop.relic.price}`}</div></div>` : ''}
      <div class="choice" style="width:210px;" ${shop.flask.sold ? '' : 'data-action="buy-flask"'}>
        <div class="ic">${shop.flask.flask.icon}</div><h3>${shop.flask.flask.name}</h3>
        <p>${shop.flask.flask.text}</p>
        <div class="price ${run.gold < shop.flask.price ? 'cant' : ''}">${shop.flask.sold ? 'SOLD' : `🪙 ${shop.flask.price}`}</div></div>
    </div>
    <div style="margin-top:20px;display:flex;gap:18px;justify-content:center;">
      <button class="bigbtn" style="margin:0;" data-action="shop-remove" ${shop.removeUsed ? 'disabled' : ''}>
        🔥 Remove a card — 🪙 ${shop.removePrice}${shop.removeUsed ? ' (used)' : ''}</button>
      <button class="bigbtn" style="margin:0;" data-action="leave">Leave shop ⛵</button>
    </div>
  </div>`;
}

function restHtml() {
  const run = state.run;
  const heal = Math.round(run.maxHp * 0.3);
  return `
  <div class="screen" style="display:flex;flex-direction:column;align-items:center;justify-content:center;">
    <div style="font-size:70px;">🔥</div>
    <h2 style="font-size:42px;color:var(--brass2);letter-spacing:2px;">REST — A CALM HARBOR</h2>
    <p style="font-size:20px;font-style:italic;color:#cfe6ef;margin:10px 0;">The lamp burns low. Mend the keeper, or sharpen a chart?</p>
    <div class="choices">
      <div class="choice" data-action="rest-heal"><div class="ic">🩹</div><h3>Rest</h3>
        <p>Heal <b>${heal} HP</b> (30% of max).<br>Currently ${run.hp}/${run.maxHp} HP.</p></div>
      <div class="choice" data-action="rest-upgrade"><div class="ic">⚒️</div><h3>Upgrade</h3>
        <p>Choose a card in your deck to upgrade (<b>+</b>) permanently.</p></div>
    </div>
  </div>`;
}

function eventHtml() {
  const ev = state.event;
  return `
  <div class="screen" style="display:flex;flex-direction:column;align-items:center;justify-content:center;">
    <div style="font-size:70px;">${ev.icon}</div>
    <h2 style="font-size:42px;color:var(--brass2);letter-spacing:2px;">${ev.title.toUpperCase()}</h2>
    <p style="max-width:760px;text-align:center;font-size:20px;line-height:1.5;color:#eaf6fb;margin:14px 0;">${ev.text}</p>
    <div class="choices">
      ${ev.choices.map((choice, i) => `
        <div class="choice" data-action="event-choice" data-index="${i}">
          <h3>${choice.label}</h3><p>${choice.detail}</p></div>`).join('')}
    </div>
  </div>`;
}

function overHtml() {
  const run = state.run;
  const won = state.won;
  return `
  <div class="screen" style="display:flex;flex-direction:column;align-items:center;justify-content:center;">
    <div style="font-size:84px;">${won ? '🏆' : '🌊'}</div>
    <h1 class="title" style="font-size:62px;">${won ? 'THE FLOOD RECEDES' : 'THE LEDGER CLOSES'}</h1>
    <div class="subtitle">${won
      ? 'The Leviathan Ledger is sunk. The archipelago is charted — by you.'
      : 'Your charts drift down to join the drowned library. The tide keeps them safe.'}</div>
    <div class="panel" style="margin-top:26px;min-width:460px;">
      <p>🗺️ Floor reached: <b>${run.floor + 1} / 15</b> &nbsp;·&nbsp; ⚔️ Battles won: <b>${state.stats.battles}</b>
      &nbsp;·&nbsp; 💀 Elites sunk: <b>${state.stats.elites}</b></p>
      <p>🂠 Final deck: <b>${run.deck.length} cards</b> &nbsp;·&nbsp; 🏮 Relics: <b>${run.relics.length}</b>
      &nbsp;·&nbsp; 🪙 Gold: <b>${run.gold}</b> &nbsp;·&nbsp; 🌱 Seed: <b>${run.seed}</b></p>
    </div>
    <button class="bigbtn" data-action="start">⛵ SAIL AGAIN</button>
    <button class="bigbtn" data-action="to-title" style="font-size:18px;padding:10px 30px;">Back to title</button>
  </div>`;
}

function overlayHtml() {
  const run = state.run;
  if (!state.overlay) return '';
  const close = `<button class="bigbtn" data-action="close-overlay" style="font-size:18px;padding:9px 30px;">Close (Esc)</button>`;
  if (state.overlay === 'help') {
    return `<div class="overlay"><div class="panel" style="width:760px;">
      <h2>🏮 HOW TO PLAY TIDELEDGER</h2>
      <div class="helpgrid">
        <div>🂠 <b>Draw 5</b> charts each turn (hand cap 10)</div>
        <div>🏮 <b>Oil 3/turn</b> pays card costs</div>
        <div>⚔️ <b>Intent badges</b> show each enemy's exact next move</div>
        <div>🛡️ <b>Block</b> absorbs damage, resets each turn</div>
        <div>💧 <b>Soaked</b> = +50% damage taken</div>
        <div>🌀 <b>Weak</b> = attacks deal 25% less</div>
        <div>🧂 <b>Brine</b> burns at the start of its turn</div>
        <div>🔥 <b>Exhaust</b> = gone for this combat</div>
        <div>🗺️ Pick glowing rooms; <b>boss ends the run</b></div>
        <div>🂠 Draft 1 of 3 after battles — or skip</div>
        <div><kbd>1</kbd>–<kbd>9</kbd> play card, click enemy to target</div>
        <div><kbd>Space</kbd> end turn · <kbd>M</kbd> map · <kbd>D</kbd> deck</div>
      </div>
      <div style="text-align:center;">${close}</div></div></div>`;
  }
  if (state.overlay === 'pause') {
    return `<div class="overlay"><div class="panel" style="width:440px;text-align:center;">
      <h2>⏸ PAUSED</h2><p>The tide waits for no one — except now.</p>${close}</div></div>`;
  }
  const piles = {
    deck: ['🂠 YOUR DECK', run ? run.deck : []],
    draw: ['🂠 DRAW PILE', state.combat ? state.combat.drawPile : []],
    discard: ['🗑 DISCARD PILE', state.combat ? state.combat.discardPile : []],
    exhaust: ['🔥 EXHAUST PILE', state.combat ? state.combat.exhaustPile : []],
    upgrade: ['⚒️ CHOOSE A CARD TO UPGRADE', run ? run.deck : []],
    remove: ['🔥 CHOOSE A CARD TO REMOVE', run ? run.deck : []],
  };
  const [title, cards] = piles[state.overlay] || ['', []];
  const action = state.overlay === 'upgrade' ? 'upgrade-card'
    : state.overlay === 'remove' ? 'remove-card' : null;
  return `<div class="overlay"><div class="panel" style="width:1060px;">
    <h2>${title} (${cards.length})</h2>
    <div class="deckgrid">
      ${cards.map((instance, i) => cardHtml(instance, {
        small: true,
        attrs: action ? `data-action="${action}" data-index="${i}"` : '',
      })).join('') || '<p style="font-size:19px;">Empty.</p>'}
    </div>
    <div style="text-align:center;">${close}</div></div></div>`;
}

function render() {
  let body = '';
  if (state.screen === 'title') body = titleHtml();
  else if (state.screen === 'map') body = `<div class="screen">${mapHtml(state.run)}</div>`;
  else if (state.screen === 'combat') body = `<div class="screen">${combatHtml(state.run, state.combat, state)}</div>`;
  else if (state.screen === 'reward') body = rewardHtml();
  else if (state.screen === 'shop') body = shopHtml();
  else if (state.screen === 'rest') body = restHtml();
  else if (state.screen === 'event') body = eventHtml();
  else if (state.screen === 'over') body = overHtml();
  app.innerHTML = `${state.screen === 'title' ? '' : topBarHtml()}${body}
    ${overlayHtml()}
    ${state.toast ? `<div class="toast">${state.toast}</div>` : ''}`;
}

// ---------------- flow ----------------
function startRun(seedText) {
  state.run = newRun(seedText);
  state.stats = { battles: 0, elites: 0, cardsPlayed: 0, damageDealt: 0 };
  state.screen = 'map';
  state.overlay = null;
  sfx.turn();
  render();
}

function enterNode(node) {
  const run = state.run;
  node.visited = true;
  run.currentNodeId = node.id;
  run.floor = node.floor;
  run.availableIds = node.next.slice();
  state.nodeKind = node.type;
  if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') {
    const enemyIds = rollEncounter(run.rng, node.floor, node.type);
    const enemies = enemyIds.map((id) => spawnEnemy(id, run.rng, Math.floor(node.floor / 3)));
    state.combat = new Combat({
      deck: run.deck, hp: run.hp, maxHp: run.maxHp,
      relics: run.relics, enemies, rng: run.rng.fork(`combat-${node.id}`),
    });
    state.selectedCard = null;
    state.screen = 'combat';
    if (node.type === 'boss') sfx.alarm();
  } else if (node.type === 'shop') {
    state.shop = makeShop(run.rng, run);
    state.screen = 'shop';
  } else if (node.type === 'rest') {
    state.screen = 'rest';
  } else if (node.type === 'treasure') {
    const relic = rollRelic(run.rng, run.relics);
    const gold = run.rng.int(40, 80);
    run.gold += gold;
    if (relic) run.relics.push(relic.id);
    const slot = run.flasks.indexOf(null);
    if (slot >= 0) run.flasks[slot] = run.rng.pick(FLASKS).id;
    state.screen = 'map';
    toast(`🧰 Treasure! +${gold} gold${relic ? ` · ${relic.icon} ${relic.name}` : ''} · flask refilled`);
    sfx.coin();
    return;
  } else if (node.type === 'event') {
    state.event = run.rng.pick(EVENTS);
    state.screen = 'event';
  }
  render();
}

function afterCombat() {
  const run = state.run;
  const combat = state.combat;
  run.hp = combat.player.hp;
  if (!combat.won) {
    state.won = false;
    state.screen = 'over';
    sfx.defeat();
    saveBest();
    render();
    return;
  }
  state.stats.battles++;
  if (state.nodeKind === 'elite') state.stats.elites++;
  if (run.relics.includes('coral-crown')) run.hp = Math.min(run.maxHp, run.hp + 3);
  if (state.nodeKind === 'boss') {
    state.won = true;
    state.screen = 'over';
    sfx.victory();
    saveBest();
    render();
    return;
  }
  const reward = battleReward(run.rng, run, state.nodeKind);
  run.gold += reward.gold;
  let relic = null;
  if (state.nodeKind === 'elite') {
    relic = rollRelic(run.rng, run.relics);
    if (relic) run.relics.push(relic.id);
  }
  const slot = run.flasks.indexOf(null);
  if (slot >= 0 && run.rng.chance(0.35)) run.flasks[slot] = run.rng.pick(FLASKS).id;
  state.reward = { ...reward, relic };
  state.screen = 'reward';
  sfx.victory();
  render();
}

function saveBest() {
  try {
    const label = state.won ? 'run won 🏆' : `floor ${state.run.floor + 1}`;
    const prev = localStorage.getItem('tideledger-best');
    if (!prev || state.won) localStorage.setItem('tideledger-best', label);
  } catch { /* storage is optional */ }
}

function floatNumbers(events) {
  for (const ev of events) {
    if (ev.type === 'hit' && ev.amount > 0) {
      const el = document.querySelector(`[data-uid="${ev.uid}"]`);
      if (el) spawnFloat(el, `-${ev.amount}`, ev.brine ? '#7fe8d8' : '#ffd95e');
      state.stats.damageDealt += ev.amount;
      sfx.hit();
    }
    if (ev.type === 'playerHit') {
      const hero = document.getElementById('hero');
      if (hero) {
        hero.classList.add('hit');
        spawnFloat(hero, ev.amount > 0 ? `-${ev.amount}` : 'BLOCKED', ev.amount > 0 ? '#ff8a70' : '#a8e6ff');
      }
      if (ev.amount > 0) sfx.hurt(); else sfx.block();
    }
  }
}

function spawnFloat(anchor, text, color) {
  const rect = anchor.getBoundingClientRect();
  const appRect = app.getBoundingClientRect();
  const div = document.createElement('div');
  div.className = 'floatnum';
  div.textContent = text;
  div.style.color = color;
  div.style.left = `${rect.left - appRect.left + rect.width / 2 - 24}px`;
  div.style.top = `${rect.top - appRect.top + 30}px`;
  app.appendChild(div);
  setTimeout(() => div.remove(), 1100);
}

function playSelectedAt(targetUid) {
  const combat = state.combat;
  const index = state.selectedCard;
  state.selectedCard = null;
  const events = combat.playCard(index, targetUid);
  state.stats.cardsPlayed++;
  sfx.card();
  render();
  floatNumbers(events);
  if (combat.over) setTimeout(afterCombat, 900);
}

function tryPlayCard(index) {
  const combat = state.combat;
  if (!combat || state.screen !== 'combat' || combat.over) return;
  const instance = combat.hand[index];
  if (!instance) return;
  if (!combat.canPlay(instance)) {
    toast('🏮 Not enough Oil for that chart.');
    return;
  }
  if (combat.needsTarget(instance) && combat.livingEnemies().length > 1) {
    state.selectedCard = state.selectedCard === index ? null : index;
    sfx.click();
    render();
    return;
  }
  state.selectedCard = index;
  playSelectedAt(combat.livingEnemies()[0]?.uid || null);
}

// ---------------- actions ----------------
function onAction(action, data) {
  const run = state.run;
  switch (action) {
    case 'start': startRun(null); break;
    case 'start-seeded': {
      const value = document.getElementById('seedinput')?.value.trim();
      startRun(value || null);
      break;
    }
    case 'to-title': state.screen = 'title'; render(); break;
    case 'node': {
      const node = run.map.byId[data.id];
      if (node && run.availableIds.includes(node.id)) { sfx.click(); enterNode(node); }
      break;
    }
    case 'card': tryPlayCard(Number(data.index)); break;
    case 'target': {
      if (state.selectedCard !== null) playSelectedAt(data.uid);
      break;
    }
    case 'end-turn': {
      if (state.screen !== 'combat' || !state.combat || state.combat.over) break;
      state.selectedCard = null;
      const events = state.combat.endTurn();
      run.hp = state.combat.player.hp;
      sfx.turn();
      render();
      floatNumbers(events);
      if (state.combat.over) setTimeout(afterCombat, 900);
      break;
    }
    case 'flask': {
      const index = Number(data.index);
      const flaskId = run.flasks[index];
      if (!flaskId) break;
      if (state.screen === 'combat' && state.combat && !state.combat.over) {
        run.flasks[index] = null;
        const events = state.combat.useFlask(flaskId);
        run.hp = state.combat.player.hp;
        sfx.heal();
        render();
        floatNumbers(events);
        if (state.combat.over) setTimeout(afterCombat, 900);
      } else if (flaskId === 'heal') {
        run.flasks[index] = null;
        run.hp = Math.min(run.maxHp, run.hp + 12);
        sfx.heal();
        toast('🍲 Healed 12 HP.');
      } else {
        toast('That flask is for combat.');
      }
      break;
    }
    case 'draft': {
      run.deck.push(state.reward.draft[Number(data.index)]);
      sfx.coin();
      state.screen = 'map';
      render();
      break;
    }
    case 'skip-draft': state.screen = 'map'; render(); break;
    case 'buy-card': {
      const slot = state.shop.cards[Number(data.index)];
      if (slot.sold || run.gold < slot.price) { toast('🪙 Not enough gold.'); break; }
      run.gold -= slot.price;
      slot.sold = true;
      run.deck.push(slot.instance);
      sfx.coin();
      render();
      break;
    }
    case 'buy-relic': {
      const slot = state.shop.relic;
      if (!slot || slot.sold || run.gold < slot.price) { toast('🪙 Not enough gold.'); break; }
      run.gold -= slot.price;
      slot.sold = true;
      run.relics.push(slot.relic.id);
      sfx.coin();
      render();
      break;
    }
    case 'buy-flask': {
      const slot = state.shop.flask;
      const empty = run.flasks.indexOf(null);
      if (slot.sold || run.gold < slot.price) { toast('🪙 Not enough gold.'); break; }
      if (empty < 0) { toast('Flask slots are full (3).'); break; }
      run.gold -= slot.price;
      slot.sold = true;
      run.flasks[empty] = slot.flask.id;
      sfx.coin();
      render();
      break;
    }
    case 'shop-remove': {
      if (state.shop.removeUsed) break;
      if (run.gold < state.shop.removePrice) { toast('🪙 Not enough gold.'); break; }
      state.overlay = 'remove';
      render();
      break;
    }
    case 'remove-card': {
      run.gold -= state.shop.removePrice;
      run.removals++;
      state.shop.removeUsed = true;
      const [removed] = run.deck.splice(Number(data.index), 1);
      state.overlay = null;
      toast(`🔥 ${cardDef(removed).name} removed. Deck thinned!`);
      break;
    }
    case 'leave': state.screen = 'map'; render(); break;
    case 'rest-heal': {
      run.hp = Math.min(run.maxHp, run.hp + Math.round(run.maxHp * 0.3));
      sfx.heal();
      state.screen = 'map';
      toast('🩹 Rested. The lamp burns brighter.');
      break;
    }
    case 'rest-upgrade': state.overlay = 'upgrade'; render(); break;
    case 'upgrade-card': {
      const card = run.deck[Number(data.index)];
      if (card.up) { toast('That chart is already upgraded.'); break; }
      card.up = true;
      state.overlay = null;
      state.screen = 'map';
      sfx.coin();
      toast(`⚒️ ${cardDef(card).name} — upgraded!`);
      break;
    }
    case 'event-choice': {
      const choice = state.event.choices[Number(data.index)];
      const result = choice.apply(run, run.rng);
      sfx.coin();
      state.screen = 'map';
      toast(`❓ ${result}`);
      break;
    }
    case 'toggle-deck': state.overlay = state.overlay === 'deck' ? null : 'deck'; render(); break;
    case 'toggle-map': {
      if (state.screen === 'combat') { toast('🗺️ Finish the fight first — or peek with the floor counter.'); break; }
      if (state.screen !== 'map' && state.screen !== 'title') state.screen = 'map';
      render();
      break;
    }
    case 'view-draw': state.overlay = 'draw'; render(); break;
    case 'view-discard': state.overlay = 'discard'; render(); break;
    case 'view-exhaust': state.overlay = 'exhaust'; render(); break;
    case 'help': state.overlay = 'help'; render(); break;
    case 'mute': setMuted(!isMuted()); render(); break;
    case 'close-overlay': state.overlay = null; render(); break;
    default: break;
  }
}

bindInput({
  onAction,
  onCardKey: (i) => tryPlayCard(i),
  onEndTurn: () => onAction('end-turn', {}),
  onToggleMap: () => onAction('toggle-map', {}),
  onToggleDeck: () => onAction('toggle-deck', {}),
  onEscape: () => {
    if (state.overlay) { state.overlay = null; render(); }
    else if (state.selectedCard !== null) { state.selectedCard = null; render(); }
  },
  onPause: () => { state.overlay = state.overlay === 'pause' ? null : 'pause'; render(); },
  onSeedSubmit: () => onAction('start-seeded', {}),
});

// ---------------- deterministic screenshot scenes ----------------
function setupShot(kind) {
  const run = newRun(SEED_PARAM || '2811');
  state.run = run;
  run.relics = ['brass-compass', 'ember-heart', 'tideglass'];
  run.flasks = ['bomb', 'heal', null];
  run.gold = 164;
  run.deck = [
    ...starterDeck(),
    { id: 'kindle', up: true }, { id: 'whirlpool', up: false },
    { id: 'reefwall', up: false }, { id: 'springtide', up: false },
    { id: 'scorch', up: true }, { id: 'soak', up: false },
  ];
  if (kind === 'cover' || kind === 'boss') {
    run.floor = kind === 'boss' ? 14 : 5;
    run.hp = kind === 'boss' ? 34 : 58;
    const rng = run.rng.fork('shot');
    const enemies = kind === 'boss'
      ? [spawnEnemy('leviathan', rng), spawnEnemy('jelly', rng)]
      : [spawnEnemy('krakenling', rng), spawnEnemy('siren', rng)];
    state.combat = new Combat({
      deck: run.deck, hp: run.hp, maxHp: run.maxHp,
      relics: run.relics, enemies, rng,
    });
    const combat = state.combat;
    if (kind === 'boss') {
      const boss = combat.enemies[0];
      boss.hp = 64; boss.phase2 = true; boss.str = 2; boss.brine = 4; boss.vuln = 2;
      boss.pattern = [{ kind: 'attack', dmg: 12, hits: 2 }];
      boss.moveIndex = 0;
      combat.enemies[1].hp = 17;
      combat.player.block = 11;
      combat.player.str = 2;
      combat.powers.add('keepBlock');
      combat.turn = 6;
      combat.say('Phase 2: the Ledger attacks 14×2 — your Breakwater holds 11.');
    } else {
      combat.enemies[0].hp = 31; combat.enemies[0].brine = 3; combat.enemies[0].vuln = 1;
      combat.enemies[0].pattern = [{ kind: 'attack', dmg: 12 }];
      combat.enemies[0].moveIndex = 0;
      combat.enemies[1].hp = 33; combat.enemies[1].maxHp = 38;
      combat.enemies[1].pattern = [{ kind: 'defend', block: 12 }];
      combat.enemies[1].moveIndex = 0;
      combat.player.block = 8;
      combat.turn = 3;
      combat.say('Krakenling will hit for 12 — Soaked, it takes +50%. Read, then strike.');
    }
    combat.hand = [
      { id: 'kindle', up: true }, { id: 'whirlpool', up: false },
      { id: 'reefwall', up: false }, { id: 'undertow', up: false },
      { id: 'scorch', up: true },
    ];
    combat.drawPile = run.deck.slice(0, 6).map((c) => ({ ...c }));
    combat.discardPile = run.deck.slice(6, 9).map((c) => ({ ...c }));
    combat.exhaustPile = [{ id: 'flare', up: false }];
    combat.player.oil = 2;
    state.nodeKind = kind === 'boss' ? 'boss' : 'battle';
    state.screen = 'combat';
  } else if (kind === 'map') {
    // Walk a plausible path so the inked route + glowing choices show.
    let node = run.map.floors[0][1];
    for (let f = 0; f < 6; f++) {
      node.visited = true;
      run.currentNodeId = node.id;
      run.floor = node.floor;
      run.availableIds = node.next.slice();
      node = run.map.byId[node.next[0]];
    }
    run.hp = 57;
    state.screen = 'map';
  } else if (kind === 'draft') {
    run.floor = 4;
    run.hp = 61;
    state.reward = {
      gold: 27, relic: null,
      draft: [{ id: 'tidalwave', up: false }, { id: 'stoke', up: false }, { id: 'bulwark', up: false }],
    };
    state.screen = 'reward';
  }
  render();
}

if (SHOT) setupShot(SHOT);
else render();

// Handle for the headless playtest driver.
window.__tideledger = state;
window.__tideledgerActions = { onAction, startRun, enterNode, tryPlayCard };
