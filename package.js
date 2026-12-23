// Builds Package/DungeonNight_v{version}/ and its zip, then removes every older build so only one version is ever left.
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process'), { version } = require('./package.json');
require('./build.js');
const out = path.join(__dirname, 'Package'), name = `DungeonNight_v${version}`, dir = path.join(out, name), zip = path.join(out, name + '.zip'), files = ['DungeonNight.html', 'HowToPlay.txt', 'FontLicense.txt'], drop = p => fs.rmSync(p, { recursive: true, force: true });
drop(dir); drop(zip); fs.mkdirSync(dir, { recursive: true });
fs.copyFileSync(path.join(__dirname, 'index.html'), path.join(dir, files[0]));
fs.writeFileSync(path.join(dir, files[1]), '\ufeff' + fs.readFileSync(path.join(__dirname, 'src/HowToPlay.txt'), 'utf8').replace('{VERSION}', version).replace(/\r?\n/g, '\r\n'));
fs.writeFileSync(path.join(dir, files[2]), fs.readFileSync(path.join(__dirname, 'src/FONT_LICENSE.txt'), 'utf8').replace(/\r?\n/g, '\r\n')); // The font inside the page may only be passed on together with its license
if (process.platform === 'win32') execFileSync(path.join(process.env.SystemRoot, 'System32', 'tar.exe'), ['-a', '-c', '-f', zip, ...files], { cwd: dir }); // Windows tar writes zip archives
else execFileSync('zip', ['-q', zip, ...files], { cwd: dir });
// Only names this script produces are removed; anything else in the folder is left alone
for (const f of fs.readdirSync(out)) if ((/^DungeonNight_v\d+\.\d+\.\d+(\.zip)?$/.test(f) && f !== name && f !== name + '.zip') || files.includes(f)) { drop(path.join(out, f)); console.log('removed old ' + f); }
console.log(`Package/${name}.zip ${(fs.statSync(zip).size / 1024).toFixed(1)} KB`);
