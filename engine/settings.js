// Player preferences. Stored apart from the meta save so wiping progress never touches them.
(function (DN) {
  'use strict';
  const KEY = 'dungeon_night_settings_v1', { SafeStorage } = DN.Core, listeners = [];
  // [default, min, max, step] for numbers, [default] for switches. Numbers are percentages
  const SPEC = { sound: [true], master: [100, 0, 100, 10], music: [100, 0, 100, 10], sfx: [100, 0, 100, 10], shake: [true], numbers: [true], calm: [false], mapOpacity: [60, 0, 100, 10], mapSize: [100, 75, 150, 25] };
  const clean = (k, v) => { const [d, min, max, step] = SPEC[k]; if (typeof d === 'boolean') return typeof v === 'boolean' ? v : d; if (typeof v !== 'number' || !isFinite(v)) return d; return Math.max(min, Math.min(max, min + Math.round((v - min) / step) * step)); };
  const Settings = DN.Settings = { SPEC, v: {} }, notify = () => { for (const fn of listeners) fn(Settings.v); };
  const fill = src => { for (const k in SPEC) Settings.v[k] = clean(k, src[k]); };
  Settings.load = () => { let p = null; try { p = JSON.parse(SafeStorage.get(KEY)); } catch (e) { p = null; } fill(p && typeof p === 'object' ? p : {}); notify(); };
  Settings.set = (k, v) => { if (!SPEC[k]) return; Settings.v[k] = clean(k, v); SafeStorage.set(KEY, JSON.stringify(Settings.v)); notify(); };
  Settings.reset = () => { fill({}); SafeStorage.set(KEY, JSON.stringify(Settings.v)); notify(); };
  Settings.onChange = fn => { listeners.push(fn); fn(Settings.v); };
  Settings.load();
})(window.DungeonNight = window.DungeonNight || {});
