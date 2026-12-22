// Builds the shareable Package folder: renamed game file, how-to-play text and a zip of both.
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process'), { version } = require('./package.json');
require('./build.js');
const out = path.join(__dirname, 'Package'), zip = `DungeonNight_v${version}.zip`, files = ['DungeonNight.html', 'HowToPlay.txt']; fs.mkdirSync(out, { recursive: true });
fs.copyFileSync(path.join(__dirname, 'index.html'), path.join(out, files[0]));
fs.writeFileSync(path.join(out, files[1]), '\ufeff' + fs.readFileSync(path.join(__dirname, 'src/HowToPlay.txt'), 'utf8').replace('{VERSION}', version).replace(/\r?\n/g, '\r\n'));
for (const f of fs.readdirSync(out)) if (/^DungeonNight_v.*\.zip$/.test(f)) fs.unlinkSync(path.join(out, f));
const tar = process.platform === 'win32' ? path.join(process.env.SystemRoot, 'System32', 'tar.exe') : null; // Windows tar writes zip archives
if (tar) execFileSync(tar, ['-a', '-c', '-f', zip, ...files], { cwd: out }); else execFileSync('zip', ['-q', zip, ...files], { cwd: out });
console.log(`Package/${zip} ${(fs.statSync(path.join(out, zip)).size / 1024).toFixed(1)} KB`);
