// Runs only the checks that cover what changed since a base commit. Everything runs before a release (npm test).
//   node tests/feature.js [base, default origin/dev] [--list]
// A file that is not in the table, or a change to the shared test tools, runs everything: guessing wrong must cost time, not miss a bug.
const { execFileSync, spawnSync } = require('child_process'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
const args = process.argv.slice(2), list = args.includes('--list'), base = args.find(a => !a.startsWith('--')) || 'origin/dev', git = (...a) => execFileSync('git', ['-c', 'core.quotepath=off', ...a], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28 });

// bundle: groups of verify_bundle.js by the first word of their names; run: whole scripts.
// Left out on purpose, so they run everything: engine/core.js, game/main.js, game/state.js, data/world.js (loop, stats and rules that every group leans on)
const BOSS = ['bosses1', 'bosses2', 'bosses3', 'bosses4', '09', '10', '20', '21', '22', '23', 'B'], MAP = [
  [/^data\/items\.js$/, ['every', '05', '06', '09', '10', '11', '12', '15', '16', '18', '19', '22', '24', 'A', 'B', 'D', 'ui'], ['weapon_power', 'dodge_check']],
  [/^data\/art_palettes\.js$/, ['every', ...BOSS, '17', '19', '24', 'ui'], []],
  [/^engine\/(actor_art|boss_art|rig|weapon_art)\.js$/, ['every', ...BOSS, '19', 'ui'], []],
  [/^engine\/(env_art|pixel|ui_art)\.js$/, ['every', ...BOSS, '01', '03', '13', '19', 'C', 'ui'], []],
  [/^engine\/(audio|settings)\.js$/, ['14', '17', '24', 'ui'], []],
  [/^game\/combat\.js$/, ['every', ...BOSS, '01', '04', '05', '06', '08', '12', '13', '14', '15', '16', '17', '18', '19', '24', 'A', 'D', 'E'], ['dodge_check', 'weapon_power']],
  [/^game\/ai\.js$/, ['every', ...BOSS, '04', '08', '12', '13', '15', '16', '17', '19', '24', 'D'], ['dodge_check']],
  [/^game\/boss_ai\.js$/, [...BOSS, '12', '15', '16', '17'], ['dodge_check']],
  [/^game\/dungeon\.js$/, ['every', '17', '19', '24', '01', '02', '03', '04', '06', '07', '08', '09', '11', '12', '13', '15', '16', '18', '20', '22', 'A', 'C', 'D', 'ui'], []],
  [/^game\/render\.js$/, ['every', ...BOSS, '13', '14', '17', '19', '24', 'ui'], []],
  [/^(game\/ui\.js|src\/(style\.css|template\.html))$/, ['04', '06', '09', '12', '13', '14', '15', '17', '18', 'D', 'E', 'ui'], []],
  [/^docs\/design\/GAME_DESIGN\.md$/, [], ['weapon_power']], // its grade ranges are what the scores are held against
  [/^tests\/dodge_check\.js$/, [], ['dodge_check']], [/^tests\/weapon_power\.js$/, [], ['weapon_power']], 
  // Rule, value and pose checks always run; the rest are tools that no check depends on, or are run by hand
  [/^(index\.html|.*\.md|Package\/.*|src\/HowToPlay\.txt|\.gitignore|\.githooks\/.*|\.github\/.*|\.claude\/.*|package\.js|tests\/(guard_check|design_check|pose_check|final_run|perf|fuzz|scenes|motion_sheet|pose_sheet|capture_preview)\.js|tests\/(art_preview\.html|needs_tests\.sh))$/, [], []]
];

const blocks = text => { const out = {}; let k = '(shared)'; for (const l of text.replace(/\r\n/g, '\n').split('\n')) { const m = l.match(/^  '([^']+)': \(\) =>/); if (m) k = m[1].split(/[ :]/)[0]; else if (/^\S/.test(l)) k = '(shared)'; out[k] = (out[k] || '') + l + '\n'; } return out; };
function select() {
  let from; try { from = git('merge-base', base, 'HEAD').trim(); } catch (e) { return { all: `no common commit with ${base}` }; }
  const files = [...new Set([...git('diff', '--no-renames', '--name-only', from).split('\n'), ...git('ls-files', '--others', '--exclude-standard').split('\n')])].filter(Boolean), bundle = new Set(), run = new Set(); let game = false;
  for (const f of files) {
    if (f === 'tests/verify_bundle.js') { let old; try { old = blocks(git('show', `${from}:${f}`)); } catch (e) { return { all: f }; } const now = blocks(fs.readFileSync(path.join(root, f), 'utf8')); for (const k in now) if (now[k] !== old[k]) { if (k === '(shared)') return { all: 'the shared part of ' + f }; bundle.add(k); } for (const k in old) if (!(k in now)) return { all: `a removed group in ${f}: ${k}` }; continue; }
    if (f === 'package.json') { const strip = t => { const j = JSON.parse(t); delete j.version; delete j.scripts; return JSON.stringify(j); }; if (strip(git('show', `${from}:${f}`)) !== strip(fs.readFileSync(path.join(root, f), 'utf8'))) return { all: f }; continue; }
    if (f === 'tests/feature.js') continue;
    const m = MAP.find(q => q[0].test(f)); if (!m) return { all: f }; m[1].forEach(k => bundle.add(k)); m[2].forEach(k => run.add(k)); game = game || /^(data|engine|game|src)\//.test(f) && f !== 'src/HowToPlay.txt';
  }
  if (game) bundle.add('data'); return { files, bundle: [...bundle].sort(), run: [...run] };
}

const s = select(), node = (f, ...a) => ['node', `tests/${f}.js`, ...a];
if (s.all) console.log(`FULL: ${s.all} can affect anything`); else console.log(`FEATURE: ${s.files.length} changed files\n  bundle: ${s.bundle.join(' ') || 'static only'}\n  checks: guard_check design_check pose_check ${s.run.join(' ')}`);
if (!list) {
  const jobs = [['node', 'build.js'], node('guard_check'), node('design_check'), node('pose_check'), ...(s.all ? [node('verify_bundle'), node('dodge_check'), node('weapon_power')] : [...s.run.map(k => node(k)), node('verify_bundle', '--only=' + s.bundle.join(','))])];
  for (const [, ...a] of jobs) if (spawnSync(process.execPath, a, { cwd: root, stdio: 'inherit' }).status !== 0) { console.log('FEATURE CHECKS FAIL: ' + a.join(' ')); process.exit(1); }
  console.log('FEATURE CHECKS PASS');
}
