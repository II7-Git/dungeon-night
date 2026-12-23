// Run / meta state, stat layers, room and floor transitions, loot, revival and settlement.
(function (DN) {
  'use strict';
  const { SafeStorage, Pool, Input, findSafePlacement, box, hit } = DN.Core, W = DN.World, I = DN.Items, D = DN.Dungeon, KEY = 'dungeon_night_meta_v1';
  const S = DN.state = { state: 'MENU', prev: null, modal: null, currentFloor: 1, currentRoom: null, dungeon: null, activeBoss: null, run: null, player: null, meta: null, stats: { ...W.BASE }, enemies: [], zones: [], pickups: [], projs: new Pool(() => ({ t: 0 }), 420), parts: new Pool(() => ({}), 520), texts: new Pool(() => ({}), 80), frags: [], cam: { x: 0, y: 0 }, time: 0, hitstop: 0, slow: 0, shake: 0, banner: null, toast: null, pendingFloor: 0, pendingEnd: null, clearT: 0, report: null, focus: null, ult: null, transitions: 0 };
  const G = DN.Game = {}, sfx = id => DN.Audio.play(id), Art = DN.Art;

  // ---------- meta ----------
  const freshMeta = () => ({ version: 2, bloodShards: 0, stats: { maxHp: 0, maxStamina: 0, attackPower: 0, defense: 0, moveSpeed: 0 }, traits: {}, utils: {}, covenants: {}, runs: 0, clears: 0 });
  // Saves before version 2 kept a plain list of sworn ids; each becomes level 1
  const cleanCovenants = c => { const out = {}; for (const q of W.COVENANTS) { const l = Array.isArray(c) ? +c.includes(q.id) : Math.floor(+(c && c[q.id])) || 0; if (l > 0) out[q.id] = Math.min(q.max, l); } return out; };
  G.loadMeta = () => { let m = freshMeta(); try { const raw = SafeStorage.get(KEY); if (raw) { const p = JSON.parse(raw); m = { ...m, ...p, stats: { ...m.stats, ...(p.stats || {}) }, traits: { ...(p.traits || {}) }, utils: { ...(p.utils || {}) }, version: 2, covenants: cleanCovenants(p.covenants) }; m.bloodShards = Math.max(0, Math.floor(+m.bloodShards || 0)); } } catch (e) { m = freshMeta(); } S.meta = m; return m; };
  G.saveMeta = () => SafeStorage.set(KEY, JSON.stringify(S.meta));
  G.resetMeta = () => { S.meta = freshMeta(); G.saveMeta(); };
  G.trait = id => !!(S.meta && S.meta.traits[id]); G.util = id => !!(S.meta && S.meta.utils[id]);
  G.covenant = id => (S.run && S.run.covenants[id]) || 0;
  G.mod = key => { let v = 1; for (const c of W.COVENANTS) if (c.mod[key]) v *= 1 + c.mod[key] * G.covenant(c.id); return v; };
  G.settleRate = () => 1 + W.COVENANTS.reduce((a, c) => a + c.bonus * G.covenant(c.id), 0);
  G.weaponCap = () => I.RANK.length - 1 - G.covenant('rusted_oath');
  G.floorLimit = () => W.COVENANTS.find(c => c.limit).limit[G.covenant('last_sand')] * 60;
  G.restockCost = () => Math.round(40 * (W.GOLD.rise[0] + W.GOLD.rise[1] * S.currentFloor) * G.mod('price'));

  // ---------- six stat layers, always summed from scratch ----------
  G.equipped = () => { const r = S.run; return r ? [r.weapons[r.wi], r.armor.helm, r.armor.chest, r.armor.boots, r.accessory].filter(Boolean) : []; };
  // Special effects add up over the weapon in hand, the armour and the accessory
  G.effect = k => { let v = 0; for (const e of G.equipped()) v += (e.effects && e.effects[k]) || 0; return v; };
  G.recalculateStats = () => {
    const base = W.BASE, flat = {}, pct = {}, add = o => { for (const k in o || {}) { if (k.endsWith('Pct')) pct[k.slice(0, -3)] = (pct[k.slice(0, -3)] || 0) + o[k]; else flat[k] = (flat[k] || 0) + o[k]; } };
    add(base); for (const s of W.STATS) add({ [s.key]: s.step * (S.meta ? S.meta.stats[s.id] : 0) }); for (const t of W.TRAITS) if (G.trait(t.id)) add(t.stats);
    for (const c of W.COVENANTS) for (const k in c.stats || {}) add({ [k]: c.stats[k] * G.covenant(c.id) }); for (const e of G.equipped()) add(e.stats); if (S.run) for (const b of S.run.buffs) add(b.stats);
    const out = {}; for (const k in base) out[k] = Math.max(0, (flat[k] || 0) * (1 + (pct[k] || 0))); out.maxHp = Math.max(1, Math.round(out.maxHp)); out.maxStamina = Math.max(20, Math.round(out.maxStamina)); out.critChance = Math.min(0.85, out.critChance); out.moveSpeed = Math.max(60, out.moveSpeed); out.maxLives = Math.round(out.maxLives); S.stats = out;
    const p = S.player; if (p) { p.hp = Math.max(p.dead ? 0 : 1, Math.min(p.hp, out.maxHp)); p.st = Math.min(p.st, out.maxStamina); } return out;
  };
  G.addBuff = (id, stats, dur, o = {}) => { const b = S.run.buffs, old = b.find(x => x.id === id); if (old && !o.stack) { old.t = Math.max(old.t, dur); old.stats = stats; Object.assign(old, o); } else b.push({ id, stats, t: dur, ...o }); G.recalculateStats(); };
  G.hasBuff = id => S.run && S.run.buffs.some(b => b.id === id);

  // ---------- run lifecycle ----------
  const cleanFloor = () => { S.enemies.length = 0; S.zones.length = 0; S.pickups.length = 0; S.frags.length = 0; S.projs.clear(); S.parts.clear(); S.texts.clear(); if (S.activeBoss && S.currentRoom) S.currentRoom.boss = null; S.activeBoss = null; S.ult = null; S.focus = null; S.hitstop = 0; S.slow = 0; };
  G.cleanTransient = cleanFloor;
  G.newHub = (seed) => {
    cleanFloor(); Art.clearRoomArtCache(); S.pendingFloor = 0; S.pendingEnd = null; S.clearT = 0; S.report = null; S.banner = null; S.modal = null; S.currentFloor = 1; const M = S.meta; M.runs++;
    S.run = { weapons: [null, null], wi: 0, armor: { helm: null, chest: null, boots: null }, accessory: null, potion: I.make('pot_ash_chalice'), gold: 0, remainingLives: 2, selfReviveUsed: false, pendingBloodShards: 0, shardCarry: 0, floorT: 0, drainT: 0, covenants: { ...M.covenants }, buffs: [], checkpoint: null, settled: false, departed: false, kills: 0, rooms: 0, time: 0, chosen: G.trait('chosen_arms') ? Math.floor(Math.random() * 3) : -1 };
    if (G.util('extra_chalice')) { S.run.potion.maxCharges++; S.run.potion.charges++; }
    S.player = DN.Combat.makePlayer(); G.recalculateStats(); S.run.remainingLives = S.stats.maxLives; S.player.hp = S.stats.maxHp; S.player.st = S.stats.maxStamina;
    S.dungeon = D.generate(1, seed || (Math.random() * 1e9) | 0); S.state = 'HUB'; G.enterRoom(S.dungeon.startRoom); G.saveMeta();
  };
  G.depart = () => { const r = S.run, h = S.dungeon.startRoom; if (r.departed) return; r.departed = true; r.covenants = { ...S.meta.covenants }; r.floorT = G.floorLimit(); for (let i = 0; i < 2; i++) if (r.weapons[i] && I.RANK.indexOf(r.weapons[i].rarity) > G.weaponCap()) r.weapons[i] = I.make(r.weapons[i].id); if (G.util('travel_funds')) r.gold += 60; G.recalculateStats(); r.remainingLives = S.stats.maxLives; S.player.hp = S.stats.maxHp; S.player.st = S.stats.maxStamina; h.type = 'start'; h.furnished = false; G.setCheckpoint(h); S.state = 'PLAYING'; };
  G.setCheckpoint = room => { S.run.checkpoint = { roomId: room.id, floor: S.currentFloor, hp: Math.max(S.player.hp, S.stats.maxHp * 0.5), charges: S.run.potion ? S.run.potion.charges : 0 }; };
  G.addShards = n => { const v = Math.max(0, Math.round(n)); S.run.pendingBloodShards += v; return v; };
  // Fractions carry over so small kills still add up on the early floors
  G.earnShards = n => { const r = S.run, raw = r.shardCarry + n * W.SHARD_RATE[S.currentFloor], v = Math.floor(raw + 1e-9); r.shardCarry = raw - v; return G.addShards(v); };

  G.endRun = kind => {
    const r = S.run; if (!r || r.settled) return; r.settled = true; const pending = r.pendingBloodShards, rate = G.settleRate(), gain = Math.floor(pending * rate + 1e-6); S.meta.bloodShards += gain; r.pendingBloodShards = 0; if (kind === 'clear') S.meta.clears++; G.saveMeta();
    const room = S.currentRoom; if (room && room.eventState === 'ACTIVE') { room.eventState = 'RESOLVED'; room.eventTimer = 0; } S.report = { kind, pending, rate, gain, floor: S.currentFloor, kills: r.kills, rooms: r.rooms, time: r.time, total: S.meta.bloodShards, covenants: Object.values(r.covenants).reduce((a, l) => a + l, 0) }; cleanFloor(); if (room) room.boss = null; S.modal = null; S.pendingFloor = 0; S.state = 'RUN_SUMMARY';
  };
  G.abandon = () => { G.showBanner('나아갈 뜻이 꺾였다', '#a89f92', 2.4); G.endRun('abandon'); };
  G.showBanner = (text, color, dur = 2.6, sub = '') => { S.banner = { text, color, t: dur, dur, sub }; };
  G.say = (text, dur = 2) => { S.toast = { text, t: dur }; };
  G.text = (x, y, text, color, size = 14) => S.texts.spawn({ x, y, vy: -46, text: String(text), color, size, t: 0, life: 0.85 });
  G.damageText = (x, y, text, color, size) => { if (DN.Settings.v.numbers) G.text(x, y, text, color, size); };
  G.spark = (x, y, n, cols, sp, up = 70) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = sp * (0.3 + Math.random()); S.parts.spawn({ x, y, z: 10 + Math.random() * 22, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6, vz: up * (0.3 + Math.random()), l: 0.3 + Math.random() * 0.45, c: cols[i % cols.length], s: Math.random() < 0.3 ? 4 : 2, g: 260 }); } };

  // ---------- rooms ----------
  G.isFight = r => r.spawns.length > 0;
  G.doorsOpen = () => { const r = S.currentRoom; if (!r) return false; if (r.type === 'hub' && !S.run.weapons[0]) return false; if (S.activeBoss) return false; return r.cleared && !S.pendingFloor; };
  G.enterRoom = (room, from) => {
    cleanFloor(); const p = S.player; if (room.type === 'boss' && !room.cleared) { room.broken = {}; room.furnished = false; room.killedEnemyIds = []; } if (!room.furnished) D.furnish(room);
    S.currentRoom = room; if (!room.visited) { room.visited = true; if (S.run.departed) S.run.rooms++; } room.drops = room.drops || []; for (const d of room.drops) if (!room.reserved.includes(d.spot)) room.reserved.push(d.spot);
    if (from) { const d = D.DIR[from][2], cx = room.w / 2, cy = room.h / 2; p.x = d === 'west' ? 52 : d === 'east' ? room.w - 52 : cx; p.y = d === 'north' ? 66 : d === 'south' ? room.h - 28 : cy + 10; } else { const q = findSafePlacement(room, room.w / 2, room.h / 2 + 90, 40, { reserve: false }); p.x = q.x; p.y = q.y; }
    p.act = null; p.buffer = null; p.pull = null; p.kx = p.ky = 0; p.doorT = 0.3; p.iframe = Math.max(p.iframe, 0.4);
    if (!room.cleared) for (const s of room.spawns) if (!room.killedEnemyIds.includes(s.id)) S.enemies.push(DN.AI.makeEnemy(s, room)); room.reserved = room.reserved.filter(q => q.tag !== 'spawn');
    if (room.type === 'boss') { if (!room.cleared) { room.boss = S.activeBoss = DN.AI.makeBoss(S.currentFloor, room); S.enemies.push(S.activeBoss); G.showBanner(S.activeBoss.name, '#d9bd72', 2.2, S.activeBoss.title); sfx('roar'); } }
    else if (!room.cleared && !S.enemies.length) { room.cleared = true; if (room.eventType === 'time_attack') { room.eventState = 'RESOLVED'; room.eventTimer = 0; } }
    if (room.type === 'event' && room.eventState === 'IDLE') { if (room.eventType === 'time_attack' || room.eventType === 'double_elite') room.eventState = 'ACTIVE'; if (room.eventType === 'time_attack') { room.eventTimer = W.EVENTS.time_attack.timer; sfx('warn'); } G.say(W.EVENTS[room.eventType].name, 2.2); }
    if (room.hasMerchant && !room.stock) G.fillStock(room); if (S.enemies.length && room.type !== 'boss') sfx('door'); Art.getRoomArt(room); DN.Render && DN.Render.snap();
  };
  G.useDoor = dir => { const r = S.currentRoom, id = r.doors[dir]; if (!id || !G.doorsOpen()) return false; if (!S.run.departed) G.depart(); G.enterRoom(S.dungeon.byId[id], dir); return true; };
  G.useDoorBlocked = () => { if (S.currentRoom.type === 'hub' && !S.run.weapons[0] && !(S.toast && S.toast.t > 0.5)) { G.say('무구를 쥐지 않은 자, 어둠에 들지 못하리라', 2.4); sfx('deny'); } };

  // Atomic floor switch. Run data (gear, lives, shards, gold, covenants) is never touched here
  G.requestFloor = n => { if (S.pendingFloor || n > W.LAST_FLOOR) return false; S.pendingFloor = n; return true; };
  G.transitionToFloor = n => {
    cleanFloor(); Art.clearRoomArtCache(); const p = S.player; p.act = null; p.buffer = null; Input.clear(); S.run.buffs = S.run.buffs.filter(b => !b.floorOnly);
    S.currentFloor = n; S.dungeon = D.generate(n, (Math.random() * 1e9) | 0); S.transitions++; S.run.floorT = G.floorLimit(); G.recalculateStats(); G.enterRoom(S.dungeon.startRoom); G.setCheckpoint(S.dungeon.startRoom); G.showBanner(`제${n}층 · ${DN.THEME[n].name}`, '#cfe3f5', 3); sfx('toll');
  };
  G.breakSolid = s => {
    if (s.gone) return; s.gone = true; const room = S.currentRoom; if (s.id) room.broken[s.id] = true; const mat = { urn: 'clay', barrel: 'wood', candles: 'ivory', pillar: DN.THEME[room.floor].stone, powder: 'iron', needle: 'bone' }[s.kind] || 'clay'; Art.stampDecal(room, { kind: 'debris', x: s.x, y: s.y - 8, seed: s.x | 0, mat }); const ramp = DN.MAT[mat].ramp; G.spark(s.x, s.y - 8, 14, [ramp[2], ramp[3], ramp[4]], 130); sfx('smash'); room.reserved = room.reserved.filter(q => !(q.x === s.x && q.y === s.y));
    if (s.kind === 'needle') return; if (s.kind === 'pillar') { S.shake = 8; room.props.push({ kind: 'rubble', x: s.x, y: s.y }); } else if (s.explosive) DN.Combat.explode(s.x, s.y - 6, 96, 34 * W.FLOOR_SCALE[room.floor].dmg, 'n'); else { const q = Math.random(); if (q < 0.4) G.pickup('gold', s.x, s.y, G.goldFor('clutter', room.floor)); else if (q < 0.5) G.pickup('heal', s.x, s.y, 6 + room.floor * 2); }
  };
  G.pickup = (type, x, y, v) => S.pickups.push({ type, x, y, v, t: 0, vx: (Math.random() - 0.5) * 90, vy: (Math.random() - 0.5) * 60 });

  G.goldFor = (k, floor) => W.GOLD[k][0] + W.GOLD[k][1] * floor;

  // ---------- loot ----------
  const WEIGHT = { 1: [50, 37, 12, 1, 0], 2: [24, 42, 26, 7.5, 0.5], 3: [11, 36, 34, 15, 4], 4: [5, 29, 38, 21, 7] };
  G.rollItem = (o = {}) => { const w = [...WEIGHT[o.floor || S.currentFloor]]; if (G.trait('greedy_eye')) { w[0] *= 0.6; w[2] *= 1.3; w[3] *= 1.5; w[4] *= 1.5; } const min = o.min || 0; for (let i = 0; i < 5; i++) w[i] = i < min ? 0 : w[i] * Math.pow(o.lift || 1, i); let r = Math.random() * w.reduce((a, b) => a + b, 0), k = 0; while (k < 4 && (r -= w[k]) > 0) k++; const slots = o.slots || ['weapon', 'weapon', 'weapon', 'helm', 'chest', 'boots', 'accessory', 'accessory', 'potion'], own = [...S.run.weapons, ...Object.values(S.run.armor), S.run.accessory, S.run.potion].filter(Boolean).map(i => i.id);
    for (let t = 0; t < 40; t++) { const sl = slots[Math.floor(Math.random() * slots.length)], rank = Math.min(Math.max(min, k), sl === 'weapon' ? G.weaponCap() : 4), c = I.ALL.filter(i => i.slot === sl && i.rarity === I.RANK[rank] && !i.bossOnly && !i.starter && !own.includes(i.id) && !(o.not || []).includes(i.id)); if (c.length) return I.make(c[Math.floor(Math.random() * c.length)].id); if (t === 20) k = Math.max(min, k - 1); } return I.make('acc_oak_ring'); };
  G.bossItem = id => { const it = I.make(id); return it.slot === 'weapon' && I.RANK.indexOf(it.rarity) > G.weaponCap() ? G.rollItem({ slots: ['weapon'], min: 4 }) : it; };
  // The boss's own weapon, or another weapon from better odds than the floor gives
  G.bossWeapon = id => { const { signature, min, lift } = W.BOSS_LOOT; return Math.random() < signature ? G.bossItem(id) : G.rollItem({ slots: ['weapon'], min, lift }); };
  // A legendary or unique piece rings out once, the first time it falls; gear put back down stays quiet
  function announce(d) { const g = I.RANK.indexOf(d.item.rarity) - 3; if (g < 0 || d.item.found) return; d.item.found = true; const c = DN.RARITY[d.item.rarity]; S.zones.push({ kind: 'blast', x: d.x, y: d.y - 8, r: g ? 150 : 80, t: 0, life: g ? 0.6 : 0.4, color: c, owner: 'fx' }); G.spark(d.x, d.y - 16, g ? 34 : 16, [c, '#fff5e0'], g ? 220 : 130, 170); if (g) S.shake = Math.max(S.shake, 5); sfx(g ? 'lootRed' : 'lootGold'); }
  G.drop = (item, x, y) => { const room = S.currentRoom, spot = findSafePlacement(room, x, y, 56, { half: 16, tag: 'drop' }), d = { kind: 'drop', item, x: spot.x, y: spot.y, spot, t: 0, born: S.time }; room.drops.push(d); announce(d); return d; };
  G.removeDrop = d => { const r = S.currentRoom; r.drops = r.drops.filter(q => q !== d); r.reserved = r.reserved.filter(q => q !== d.spot); };
  G.fillStock = room => { const ids = []; room.stock = Array.from({ length: room.stallSize }, (_, i) => { const it = G.rollItem({ slots: i === 0 ? ['potion'] : i === 1 ? ['weapon'] : ['helm', 'chest', 'boots', 'accessory', 'weapon'], not: ids }); ids.push(it.id); return { item: it, price: Math.round(W.GOLD.price[it.rarity] * (W.GOLD.rise[0] + W.GOLD.rise[1] * room.floor) * G.mod('price')), sold: false }; }); };
  // Swaps gear in; returns what came out. Never raises current HP
  G.equip = (item, slotIndex) => { item.found = true; const r = S.run, p = S.player, hp = p.hp; let old = null; DN.Combat.cancelAct(p); if (item.slot === 'weapon') { let i = slotIndex !== undefined ? slotIndex : !r.weapons[1] && r.weapons[0] ? 1 : r.wi; old = r.weapons[i]; r.weapons[i] = item; r.wi = i; } else if (item.slot === 'accessory') { old = r.accessory; r.accessory = item; } else if (item.slot === 'potion') { old = r.potion; r.potion = item; item.charges = Math.max(0, Math.min(item.charges, item.maxCharges)); } else { old = r.armor[item.slot]; r.armor[item.slot] = item; } G.recalculateStats(); p.hp = Math.max(1, Math.min(hp, S.stats.maxHp)); sfx('equip'); return old; };
  const SHARD = { Common: 1, Rare: 2, Epic: 4, Legendary: 6, Unique: 9 };
  G.dismantle = d => { if (!G.util('dismantle') || !d || d.kind !== 'drop' || !S.currentRoom.drops.includes(d)) return false; G.removeDrop(d); const n = G.addShards(Math.max(1, SHARD[d.item.rarity] * W.SALVAGE_RATE[S.currentFloor])); G.text(d.x, d.y - 30, `피의 조각 +${n}`, '#ff7a6b'); G.spark(d.x, d.y, 14, ['#dc2626', '#f9703e', '#ffbf7a'], 110); sfx('smash'); return true; };

  // ---------- interaction: one nearest target only ----------
  G.interactables = () => { const room = S.currentRoom, out = []; if (!room) return out; for (const f of room.fixtures) { if (f.kind === 'altar' || f.kind === 'covenant' || f.kind === 'rack' || f.kind === 'bonfire') out.push(f); else if (f.kind === 'chest' && !f.open) out.push(f); else if (f.kind === 'shrine' && room.eventState !== 'RESOLVED') out.push(f); else if (f.kind === 'stand' && room.stock && room.stock[f.index] && !room.stock[f.index].sold) out.push(f); else if (f.kind === 'restock' && G.util('restock') && !room.restocked) out.push(f); } out.push(...room.drops); if (room.portal && !room.portal.used) out.push(room.portal); return out; };
  G.nearest = () => { const p = S.player; if (!p || p.dead || S.enemies.length) { if (!p || p.dead) return null; } let best = null, bd = 74; for (const f of G.interactables()) { if (f.kind !== 'drop' && S.enemies.length) continue; const d = Math.hypot(f.x - p.x, (f.y - p.y)); if (d < bd) { bd = d; best = f; } } return best; };
  G.itemOf = f => !f ? null : f.kind === 'drop' ? f.item : f.kind === 'stand' ? S.currentRoom.stock[f.index].item : f.kind === 'rack' ? G.rackItem(f) : null;
  G.rackItem = f => { if (!f.item) { f.item = I.make(f.weaponId); const i = ['wpn_dawn_sword', 'wpn_ember_pistol', 'wpn_worn_greatsword'].indexOf(f.weaponId); if (S.run.chosen === i) Object.assign(f.item, { rarity: 'Rare', name: '벼려진 ' + f.item.name, damage: Math.round(f.item.damage * 1.25), poiseDamage: Math.round(f.item.poiseDamage * 1.2) }); } return f.item; };
  G.interact = f => {
    f = f || G.nearest(); if (!f || S.pendingFloor) return false; const room = S.currentRoom, r = S.run, p = S.player;
    switch (f.kind) {
      case 'altar': G.openModal('altar'); return true; case 'covenant': G.openModal('covenant'); return true;
      case 'rack': G.equip({ ...G.rackItem(f) }, 0); r.wi = 0; G.recalculateStats(); G.say(`${f.item.name}을(를) 손에 쥐었다`.replace('을(를)', (f.item.name.charCodeAt(f.item.name.length - 1) - 44032) % 28 ? '을' : '를'), 1.6); return true;
      case 'drop': { G.removeDrop(f); const old = G.equip(f.item); if (old) G.drop(old, f.x, f.y); return true; }
      case 'stand': { const s = room.stock[f.index]; if (s.sold) return false; if (r.gold < s.price) { G.say('골드가 모자라다', 1.4); sfx('deny'); return false; } r.gold -= s.price; s.sold = true; sfx('buy'); const old = G.equip(s.item); if (old) G.drop(old, f.x, f.y + 60); return true; }
      case 'restock': { if (room.restocked || !G.util('restock')) return false; const cost = G.restockCost(); if (r.gold < cost) { G.say('골드가 모자라다', 1.4); sfx('deny'); return false; } r.gold -= cost; room.restocked = true; G.fillStock(room); sfx('buy'); return true; }
      case 'chest': { const q = W.CHESTS[f.tier]; f.open = true; sfx('pickup'); G.spark(f.x, f.y - 16, 22, ['#ffcf4a', '#fff5c4', '#cc8f30'], 120, 120); const n = 1 + (Math.random() < 0.35 ? 1 : 0); for (let i = 0; i < n; i++) G.drop(G.rollItem({ min: q.min, lift: q.lift, slots: i ? ['potion', 'accessory'] : undefined }), f.x + (i ? 70 : 0), f.y + 62); G.pickup('gold', f.x, f.y + 20, G.goldFor('chest', room.floor)); if (room.fixtures.every(o => o.kind !== 'chest' || o.open)) room.eventState = 'RESOLVED'; return true; }
      case 'shrine': { if (room.eventState === 'RESOLVED') return false; const q = W.SHRINES[f.tier]; room.eventState = 'RESOLVED'; p.hp = Math.max(1, p.hp - p.hp * q.cost); f.used = true; S.shake = 6; sfx('ult'); G.spark(f.x, f.y - 30, 30, ['#dc2626', '#8f1020', '#ffbf7a'], 160, 140); if (Math.random() < q.item) { G.drop(G.rollItem({ min: q.min, lift: q.lift }), f.x, f.y + 70); G.say('성소가 피에 답했다', 2); } else { G.addBuff('shrine', { attackPowerPct: q.blessing }, 1e9, { floorOnly: true, name: '성소의 축복' }); G.say(`성소가 힘을 빌려준다 · 이 층에서 공격력 +${Math.round(q.blessing * 100)}%`, 2.4); } return true; }
      case 'bonfire': G.rest(f); return true;
      case 'portal': if (f.used) return false; f.used = true; sfx('portal'); G.requestFloor(S.currentFloor + 1); return true;
    } return false;
  };
  G.rest = f => { const r = S.run, p = S.player, room = S.currentRoom; if (!room.rested) { room.rested = true; const h = Math.round(S.stats.maxHp * 0.6); p.hp = Math.min(S.stats.maxHp, p.hp + h); if (r.potion) r.potion.charges = Math.min(r.potion.maxCharges, r.potion.charges + Math.ceil(r.potion.maxCharges / 2)); G.say('온기가 상처를 감싼다. 쓰러져도 이곳에서 다시 일어서리라', 2.6); G.spark(f.x, f.y - 20, 24, ['#ffcf4a', '#ff8a3c', '#fff5c4'], 90, 150); sfx('rest'); } else { G.say('화로는 이미 제 온기를 내어 주었다', 1.8); sfx('ui'); } G.setCheckpoint(room); };

  // ---------- death and revival ----------
  G.playerDown = () => {
    const p = S.player, r = S.run; if (p.dead) return; p.hp = 0; if (G.trait('unyielding') && !r.selfReviveUsed) { r.selfReviveUsed = true; p.hp = Math.max(1, Math.round(S.stats.maxHp * 0.25)); p.iframe = 2.5; p.act = null; S.shake = 8; S.slow = 0.6; G.text(p.x, p.y - 90, '불굴의 의지', '#ffcf4a', 18); G.spark(p.x, p.y, 36, ['#ffcf4a', '#fff5c4', '#dc2626'], 210, 160); sfx('tollGold'); return; }
    p.dead = true; p.act = null; p.deadT = 0; const room = S.currentRoom; if (room.eventState === 'ACTIVE') { room.eventState = 'RESOLVED'; room.eventTimer = 0; } S.ult = null; G.showBanner('어둠에 삼켜졌다', '#c2262c', 3); sfx('toll'); S.shake = 6;
  };
  G.retry = () => { const r = S.run, p = S.player; if (S.state !== 'DEATH_CHOICE' || r.remainingLives < 1) return false; r.remainingLives--; if (G.floorLimit()) r.floorT = Math.max(r.floorT, W.LIMIT_RULE.grace); const c = r.checkpoint || { roomId: S.dungeon.startRoom.id, hp: S.stats.maxHp, charges: 0 }, room = S.dungeon.byId[c.roomId] || S.dungeon.startRoom; p.dead = false; p.act = null; r.buffs = r.buffs.filter(b => b.floorOnly); G.recalculateStats(); p.hp = Math.max(1, Math.min(c.hp, S.stats.maxHp)); p.st = S.stats.maxStamina; if (r.potion) r.potion.charges = Math.min(r.potion.maxCharges, Math.max(r.potion.charges, c.charges, 1)); S.state = 'PLAYING'; S.banner = null; G.enterRoom(room); p.iframe = 1.2; return true; };

  // ---------- kills and room completion ----------
  G.onKill = e => {
    const r = S.run, room = S.currentRoom; if (e.master) { DN.Combat.killEffects(e); return; } /* called into the fight, so worth nothing */ r.kills++; if (e.id && !room.killedEnemyIds.includes(e.id)) room.killedEnemyIds.push(e.id); if (G.trait('blood_drinker')) G.heal(3, true); DN.Combat.killEffects(e); DN.AI.onDeath(e); const n = e.elite ? 12 : 0.4; const q = e.extra ? 0 : G.earnShards(n * (0.7 + 0.3 * room.floor)); if (e.elite) { if (q) G.text(e.x, e.y - 80, `피의 조각 +${q}`, '#ff7a6b'); G.drop(G.rollItem({ min: room.eventType === 'double_elite' ? 2 : 1 }), e.x, e.y); } if (!e.extra) G.pickup('gold', e.x, e.y, G.goldFor(e.elite ? 'elite' : 'foe', room.floor)); if (Math.random() < 0.08) G.pickup('heal', e.x, e.y, 8 + room.floor * 3);
    Art.stampDecal(room, { kind: 'blood', x: e.x, y: e.y, seed: (e.x * 7 + e.y) | 0, angle: e.lastA || 0 });
  };
  G.checkClear = () => { const room = S.currentRoom; if (!room || room.cleared || room.type === 'boss' || !G.isFight(room) || S.enemies.length || !room.spawns.every(s => room.killedEnemyIds.includes(s.id))) return; room.cleared = true; const f = room.floor, cx = room.w / 2, cy = room.h / 2, won = room.eventState === 'ACTIVE'; if (room.type === 'event') { room.eventState = 'RESOLVED'; room.eventTimer = 0; }
    let n = 4 + f * 2; if (room.eventType === 'time_attack' && won) { n += 14 + 5 * f; G.drop(G.rollItem({ min: 2 }), cx, cy); G.say('모래보다 먼저 시련을 끝냈다', 2); } else if (room.eventType === 'double_elite') { n += 24 + 6 * f; G.say('두 강자가 흙으로 돌아갔다', 2); } else if (room.type === 'combat' && Math.random() < (G.trait('greedy_eye') ? 0.7 : 0.5)) G.drop(G.rollItem(), cx, cy); const got = G.earnShards(n); if (got) G.text(S.player.x, S.player.y - 96, `피의 조각 +${got}`, '#ff7a6b'); sfx('door'); S.zones = S.zones.filter(z => z.owner === 'p' || z.owner === 'fx'); S.projs.sweep(q => q.owner === 'p'); };
  G.finishBoss = b => { // end of the death sequence: the body leaves every list and only the floor stain remains
    const room = S.currentRoom, f = S.currentFloor; S.enemies = S.enemies.filter(e => e !== b); S.activeBoss = null; room.boss = null; room.cleared = true; S.ult = null; S.run.kills++; S.zones.length = 0; S.projs.clear(); Art.stampDecal(room, { kind: 'blood', x: b.x, y: b.y, seed: 9 }); Art.stampDecal(room, { kind: 'scorch', x: b.x, y: b.y, seed: 4 }); G.text(b.x, b.y - 120, `피의 조각 +${G.earnShards(35 + 40 * f)}`, '#ff7a6b', 18); G.pickup('gold', b.x, b.y, G.goldFor('boss', f));
    if (f < W.LAST_FLOOR) { const cx = room.w / 2, cy = room.h / 2, q = findSafePlacement(room, cx, cy, 72, { half: 30, tag: 'portal' }); room.portal = { kind: 'portal', x: q.x, y: q.y, used: false, floor: f, t: 0 }; G.drop(G.bossWeapon(b.def.signatureDropId), cx - 130, cy + 60); G.drop(G.rollItem({ min: W.BOSS_LOOT.min, lift: W.BOSS_LOOT.lift, slots: ['chest', 'helm', 'boots', 'accessory'] }), cx + 130, cy + 60); sfx('portal'); }
    else { G.drop(G.bossWeapon(b.def.signatureDropId), b.x, b.y); S.state = 'GAME_CLEAR'; S.clearT = 0; }
  };
  G.heal = (v, quiet) => { const p = S.player; if (p.dead) return; const h = Math.min(S.stats.maxHp - p.hp, v); if (h <= 0) return; p.hp += h; if (!quiet || h >= 3) G.text(p.x, p.y - 84, '+' + Math.round(h), '#84e36b'); };

  // ---------- modals ----------
  G.openModal = id => { if (!['PLAYING', 'HUB'].includes(S.state)) return; S.prev = S.state; S.state = 'MODAL'; S.modal = id; DN.Combat.cancelAct(S.player); Input.release(); sfx('ui'); };
  G.closeModal = () => { if (S.state !== 'MODAL') return; S.state = S.prev || 'HUB'; S.modal = null; Input.clear(); };
  G.pause = () => { if (!['PLAYING', 'HUB'].includes(S.state)) return; S.prev = S.state; S.state = 'PAUSED'; Input.release(); }; G.resume = () => { if (S.state === 'PAUSED') { S.state = S.prev || 'PLAYING'; Input.clear(); } };
  G.costOf = (type, id) => { const M = S.meta; if (type === 'stat') { const s = W.STATS.find(q => q.id === id); return M.stats[id] >= s.max ? Infinity : s.cost + Math.round(s.cost * 0.7 * M.stats[id]); } const l = type === 'trait' ? W.TRAITS : W.UTILS, o = type === 'trait' ? M.traits : M.utils; return o[id] ? Infinity : l.find(q => q.id === id).cost; };
  G.purchase = (type, id) => { const c = G.costOf(type, id), M = S.meta; if (!isFinite(c) || M.bloodShards < c) { sfx('deny'); return false; } M.bloodShards -= c; if (type === 'stat') M.stats[id]++; else (type === 'trait' ? M.traits : M.utils)[id] = true; if (S.run && !S.run.departed) { if (id === 'extra_chalice') { S.run.potion.maxCharges++; S.run.potion.charges++; } if (id === 'chosen_arms') { S.run.chosen = Math.floor(Math.random() * 3); for (const f of S.currentRoom.fixtures) f.item = null; } G.recalculateStats(); S.player.hp = S.stats.maxHp; S.player.st = S.stats.maxStamina; S.run.remainingLives = S.stats.maxLives; } G.saveMeta(); sfx('buy'); return true; };
  G.setCovenant = (id, level) => { const q = W.COVENANTS.find(c => c.id === id), c = S.meta.covenants; if (!q) return; const l = Math.max(0, Math.min(q.max, Math.floor(level) || 0)); if (l) c[id] = l; else delete c[id]; G.applyCovenants(); };
  G.clearCovenants = () => { S.meta.covenants = {}; G.applyCovenants(); };
  G.applyCovenants = () => { if (S.run && !S.run.departed) { S.run.covenants = { ...S.meta.covenants }; G.recalculateStats(); S.run.remainingLives = S.stats.maxLives; } G.saveMeta(); };

  // ---------- floor time limit: rests with the player at shelters and merchants, and ends with the floor's boss ----------
  G.limitRunning = () => { const room = S.currentRoom, b = S.activeBoss; return !!G.floorLimit() && S.state === 'PLAYING' && room.type !== 'sanctuary' && room.eventType !== 'merchant' && !(b && b.dying) && !S.dungeon.rooms.some(r => r.type === 'boss' && r.cleared); };
  const limitUpdate = dt => { const r = S.run; if (S.player.dead || !G.limitRunning()) return; if (r.floorT > 0) { r.floorT -= dt; if (r.floorT <= 0) { r.floorT = 0; r.drainT = 0; G.say('모래가 다했다. 어둠이 살을 파먹는다', 3); sfx('warn'); } return; } r.drainT += dt; if (r.drainT >= W.LIMIT_RULE.every) { r.drainT -= W.LIMIT_RULE.every; DN.Combat.trueDamage(S.stats.maxHp * W.LIMIT_RULE.drain); } };

  // ---------- frame ----------
  G.update = raw => {
    const real = Math.min(raw, 0.05); S.time += real; if (S.banner && (S.banner.t -= real) <= 0) S.banner = null; if (S.toast && (S.toast.t -= real) <= 0) S.toast = null; const st = S.state;
    if (st === 'PLAYING' || st === 'HUB' || st === 'GAME_CLEAR') {
      if (st !== 'GAME_CLEAR' && Input.take('Escape')) { G.pause(); return; }
      let dt = real; if (S.hitstop > 0) { S.hitstop -= real; dt = real * 0.04; } else if (S.slow > 0) { S.slow -= real; dt = real * 0.35; } S.shake = Math.max(0, S.shake - real * 22); if (st === 'PLAYING') S.run.time += real;
      if (S.run.buffs.length) { let ch = false; for (const b of S.run.buffs) { b.t -= dt; if (b.regen) G.heal(S.stats.maxHp * b.regen * dt, true); if (b.t <= 0) ch = true; } if (ch) { S.run.buffs = S.run.buffs.filter(b => b.t > 0); G.recalculateStats(); } }
      DN.Combat.update(dt, real); DN.AI.update(dt); const p = S.player, room = S.currentRoom;
      if (p.dead) { p.deadT += real; if (p.deadT > 1.9 && S.state === 'PLAYING') { S.activeBoss = null; room.boss = null; S.enemies = S.enemies.filter(e => !e.boss); if (S.run.remainingLives >= 1) { S.state = 'DEATH_CHOICE'; Input.release(); } else G.endRun('death'); } }
      else if (st === 'PLAYING' && room.eventState === 'ACTIVE' && room.eventType === 'time_attack') { room.eventTimer -= dt; if (room.eventTimer <= 0) { room.eventTimer = 0; room.eventState = 'RESOLVED'; G.say('모래가 다했다. 저주가 살을 파고든다', 2.4); DN.Combat.trueDamage(S.stats.maxHp * 0.2); } }
      limitUpdate(dt); if (!p.dead) G.checkClear(); if (S.state === 'GAME_CLEAR') { S.clearT += real; if (S.clearT > 4.2) G.endRun('clear'); }
      if (S.pendingFloor) { const n = S.pendingFloor; S.pendingFloor = 0; G.transitionToFloor(n); }
      S.focus = S.state === 'PLAYING' || S.state === 'HUB' ? G.nearest() : null;
    } else if (st === 'MENU') { if (Input.take('Escape')) DN.UI.back(); } else if (st === 'PAUSED') { if (Input.take('Escape') && !DN.UI.back()) G.resume(); } else if (st === 'MODAL') { if ((Input.take('Escape') || Input.take('KeyE')) && !DN.UI.back()) G.closeModal(); }
    Input.clear();
  };
})(window.DungeonNight = window.DungeonNight || {});
