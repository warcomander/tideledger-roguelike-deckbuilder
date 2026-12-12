// Combat engine: pure, deterministic turn logic with no DOM access, so the
// playtest bot can simulate thousands of full runs headlessly.
// Invariants it maintains: Oil never negative, hand capped at 10, piles
// always account for every card, intents shown are intents executed.

import { cardDef } from './card-catalog.js';
import { currentIntent, spawnEnemy, BOSS_PHASE2 } from './enemy-intents.js';

export const HAND_CAP = 10;
export const DRAW_PER_TURN = 5;

export class Combat {
  constructor({ deck, hp, maxHp, relics, enemies, rng }) {
    this.rng = rng;
    this.relics = new Set(relics);
    this.player = {
      hp, maxHp, block: 0, str: 0, weak: 0, vuln: 0, regen: 0,
      oil: 0, oilMax: 3 + (this.relics.has('storm-lantern') ? 1 : 0),
    };
    this.enemies = enemies;
    this.drawPile = rng.shuffle(deck.map((c) => ({ ...c })));
    this.hand = [];
    this.discardPile = [];
    this.exhaustPile = [];
    this.powers = new Set();
    this.turn = 0;
    this.log = [];
    this.over = false;
    this.won = false;
    this.phoenixUsed = false;
    // Innate cards start in hand.
    const innate = this.drawPile.filter((c) => cardDef(c).fx.innate);
    this.drawPile = this.drawPile.filter((c) => !cardDef(c).fx.innate);
    this.hand.push(...innate.slice(0, HAND_CAP));
    if (this.relics.has('oilskin')) this.player.block += 4;
    if (this.relics.has('iron-keel')) this.player.str += 1;
    if (this.relics.has('salt-pouch')) for (const e of this.enemies) e.weak += 1;
    this.startTurn(true);
  }

  say(text) {
    this.log.push(text);
    if (this.log.length > 6) this.log.shift();
  }

  livingEnemies() {
    return this.enemies.filter((e) => e.hp > 0);
  }

  drawCards(n) {
    let drawn = 0;
    while (n > 0 && this.hand.length < HAND_CAP) {
      if (!this.drawPile.length) {
        if (!this.discardPile.length) break;
        this.drawPile = this.rng.shuffle(this.discardPile);
        this.discardPile = [];
        this.say('Discard pile reshuffled into the draw pile.');
      }
      this.hand.push(this.drawPile.pop());
      drawn++;
      n--;
    }
    return drawn;
  }

  startTurn(first = false) {
    this.turn++;
    const p = this.player;
    if (!first && !this.powers.has('keepBlock')) p.block = 0;
    p.oil = p.oilMax + (first && this.relics.has('brass-compass') ? 1 : 0);
    if (p.regen > 0) this.heal(p.regen);
    let draw = DRAW_PER_TURN + (this.powers.has('draw1') ? 1 : 0);
    if (first && this.relics.has('tideglass')) draw += 1;
    if (first) draw -= this.hand.length; // innate cards already held
    this.drawCards(Math.max(0, draw));
    if (first) this.say('Read their intents. Spend your Oil wisely.');
  }

  heal(n) {
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + n);
  }

  damagePlayer(amount, source) {
    const p = this.player;
    let dmg = amount;
    if (p.vuln > 0) dmg = Math.floor(dmg * 1.5);
    const blocked = Math.min(p.block, dmg);
    p.block -= blocked;
    const through = dmg - blocked;
    p.hp -= through;
    if (p.hp <= 0) {
      if (this.relics.has('phoenix-feather') && !this.phoenixUsed) {
        this.phoenixUsed = true;
        p.hp = 1;
        this.say('The Phoenix Feather burns — you survive at 1 HP!');
      } else {
        p.hp = 0;
        this.over = true;
        this.won = false;
      }
    }
    return { blocked, through };
  }

  // Damage one enemy; returns HP actually lost. Handles Soaked/Weak/Strength.
  damageEnemy(enemy, base, { fromCard = true } = {}) {
    if (enemy.hp <= 0) return 0;
    let dmg = base + (fromCard ? this.player.str : 0);
    if (fromCard && this.player.weak > 0) dmg = Math.floor(dmg * 0.75);
    if (enemy.vuln > 0) dmg = Math.floor(dmg * 1.5);
    dmg = Math.max(0, dmg);
    const blocked = Math.min(enemy.block, dmg);
    enemy.block -= blocked;
    const through = dmg - blocked;
    enemy.hp -= through;
    if (enemy.hp <= 0) {
      enemy.hp = 0;
      this.say(`${enemy.name} is charted and sunk.`);
      this.checkWin();
    } else if (enemy.tier === 'boss' && !enemy.phase2 && enemy.hp <= enemy.maxHp / 2) {
      enemy.phase2 = true;
      enemy.pattern = BOSS_PHASE2;
      enemy.moveIndex = 0;
      enemy.str += 2;
      this.say('THE LEVIATHAN LEDGER turns its final page — phase 2!');
    }
    return through;
  }

  checkWin() {
    if (this.livingEnemies().length === 0 && !this.over) {
      this.over = true;
      this.won = true;
    }
  }

  cardCost(instance) {
    const def = cardDef(instance);
    return def.cost; // -1 means X cost
  }

  canPlay(instance) {
    if (this.over) return false;
    const cost = this.cardCost(instance);
    return cost === -1 ? this.player.oil >= 0 : this.player.oil >= cost;
  }

  needsTarget(instance) {
    const fx = cardDef(instance).fx;
    return Boolean((fx.dmg || fx.brine || fx.vuln || fx.weak || fx.blockToDmg)
      && !fx.aoe && !fx.randomTarget);
  }

  // Play hand[index] at target enemy (or null). Returns event list for UI FX.
  playCard(index, targetUid = null) {
    const events = [];
    if (this.over || index < 0 || index >= this.hand.length) return events;
    const instance = this.hand[index];
    const def = cardDef(instance);
    const fx = def.fx;
    const cost = def.cost;
    if (!this.canPlay(instance)) return events;
    const xValue = cost === -1 ? this.player.oil : 0;
    this.player.oil -= cost === -1 ? this.player.oil : cost;
    this.hand.splice(index, 1);

    const living = this.livingEnemies();
    let target = living.find((e) => e.uid === targetUid) || living[0] || null;
    const targets = fx.aoe ? living : (target ? [target] : []);

    if (fx.selfDmg) {
      this.damagePlayer(fx.selfDmg, def.name);
      events.push({ type: 'selfDmg', amount: fx.selfDmg });
    }
    if (fx.power) {
      if (fx.power === 'str2') this.player.str += 2;
      else if (fx.power === 'str3') this.player.str += 3;
      else this.powers.add(fx.power);
      events.push({ type: 'power', name: def.name });
    }
    const hits = fx.xHits ? xValue + fx.xHits : (fx.hits || 1);
    if (fx.dmg || fx.blockToDmg) {
      for (let h = 0; h < hits; h++) {
        const pool = fx.randomTarget ? this.livingEnemies() : targets;
        if (!pool.length) break;
        const victims = fx.aoe ? pool : [fx.randomTarget ? this.rng.pick(pool) : pool[0]];
        for (const victim of victims) {
          const base = fx.blockToDmg ? this.player.block : fx.dmg;
          const before = victim.hp;
          this.damageEnemy(victim, base);
          events.push({ type: 'hit', uid: victim.uid, amount: before - victim.hp });
          if (fx.oilOnKill && before > 0 && victim.hp <= 0) this.player.oil += fx.oilOnKill;
        }
      }
    }
    for (const victim of targets) {
      if (fx.brine) victim.brine += fx.brine;
      if (fx.vuln) victim.vuln += fx.vuln;
      if (fx.weak) victim.weak += fx.weak;
      if (fx.vulnIfBlock && this.player.block > 0) victim.vuln += fx.vulnIfBlock;
    }
    if (fx.doubleBlock) this.player.block *= 2;
    if (fx.block) this.player.block += fx.block;
    if (fx.oil) this.player.oil += fx.oil;
    if (fx.heal) this.heal(fx.heal);
    if (fx.copyHand && this.hand.length && this.hand.length < HAND_CAP) {
      this.hand.push({ ...this.rng.pick(this.hand) });
    }
    if (fx.exhaustHand && this.hand.length) {
      const i = this.rng.int(0, this.hand.length - 1);
      this.exhaustPile.push(this.hand.splice(i, 1)[0]);
    }
    if (fx.exhaustAllHand) {
      this.exhaustPile.push(...this.hand);
      this.hand = [];
    }
    if (fx.redraw) {
      const n = this.hand.length + fx.redraw;
      this.discardPile.push(...this.hand);
      this.hand = [];
      this.drawCards(n);
    }
    if (fx.draw) this.drawCards(fx.draw);

    if (def.type === 'Power' || fx.exhaust) this.exhaustPile.push(instance);
    else this.discardPile.push(instance);
    this.say(`You play ${def.name}.`);
    this.checkWin();
    return events;
  }

  useFlask(flaskId) {
    const events = [];
    if (this.over) return events;
    if (flaskId === 'heal') this.heal(12);
    if (flaskId === 'oil') this.player.oil += 2;
    if (flaskId === 'draw') this.drawCards(3);
    if (flaskId === 'block') this.player.block += 14;
    if (flaskId === 'bomb') {
      for (const e of this.livingEnemies()) {
        const before = e.hp;
        this.damageEnemy(e, 14, { fromCard: false });
        events.push({ type: 'hit', uid: e.uid, amount: before - e.hp });
      }
    }
    this.checkWin();
    return events;
  }

  // End player turn: discard (minus retained), powers tick, enemies act
  // exactly as their intents promised, statuses tick, new turn begins.
  endTurn() {
    const events = [];
    if (this.over) return events;
    const kept = [];
    for (const card of this.hand) {
      // Retain cards stay in hand at end of turn instead of discarding.
      if (cardDef(card).fx.retain) kept.push(card);
      else this.discardPile.push(card);
    }
    if (this.relics.has('anchor-chain') && this.discardPile.length && kept.length < HAND_CAP) {
      // retain one card that was just discarded this turn, if any
      const idx = this.discardPile.length - 1;
      if (this.hand.length > kept.length) kept.push(this.discardPile.splice(idx, 1)[0]);
    }
    this.hand = kept;
    if (this.powers.has('block4')) this.player.block += 4;
    if (this.powers.has('block6')) this.player.block += 6;

    for (const enemy of this.livingEnemies()) {
      if (this.over) break;
      // Brine burns at the start of the enemy's turn.
      if (enemy.brine > 0) {
        const burn = enemy.brine + (this.relics.has('ember-heart') ? 1 : 0);
        const before = enemy.hp;
        enemy.hp = Math.max(0, enemy.hp - burn);
        events.push({ type: 'hit', uid: enemy.uid, amount: before - enemy.hp, brine: true });
        enemy.brine = Math.max(0, enemy.brine - 1);
        if (enemy.hp <= 0) { this.say(`${enemy.name} dissolves in brine.`); this.checkWin(); continue; }
      }
      enemy.block = 0;
      const move = currentIntent(enemy);
      if (move.kind === 'attack') {
        const hits = move.hits || 1;
        for (let h = 0; h < hits && !this.over; h++) {
          let dmg = move.dmg + enemy.str;
          if (enemy.weak > 0) dmg = Math.floor(dmg * 0.75);
          const res = this.damagePlayer(Math.max(0, dmg), enemy.name);
          events.push({ type: 'playerHit', amount: res.through, blocked: res.blocked, from: enemy.name });
        }
        this.say(`${enemy.name} attacks as telegraphed.`);
      } else if (move.kind === 'defend') {
        enemy.block += move.block;
        this.say(`${enemy.name} braces behind ${move.block} Block.`);
      } else if (move.kind === 'buff') {
        enemy.str += move.str || 0;
        this.say(`${enemy.name} grows stronger (+${move.str || 0} Strength).`);
      } else if (move.kind === 'debuff') {
        if (move.weak) this.player.weak += move.weak;
        if (move.vuln) this.player.vuln += move.vuln;
        this.say(`${enemy.name} curses your charts.`);
      } else if (move.kind === 'summon') {
        if (this.livingEnemies().length < 3) {
          const minion = spawnEnemy(move.minion, this.rng);
          this.enemies.push(minion);
          this.say(`${enemy.name} summons a ${minion.name}!`);
        }
      }
      enemy.moveIndex++;
      if (enemy.weak > 0) enemy.weak--;
      if (enemy.vuln > 0) enemy.vuln--;
      if (enemy.regen > 0) enemy.hp = Math.min(enemy.maxHp, enemy.hp + enemy.regen);
    }
    if (this.player.weak > 0) this.player.weak--;
    if (this.player.vuln > 0) this.player.vuln--;
    if (!this.over) this.startTurn();
    return events;
  }

  totalCards() {
    return this.drawPile.length + this.hand.length
      + this.discardPile.length + this.exhaustPile.length;
  }
}
