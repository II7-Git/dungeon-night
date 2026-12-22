// Launch helper: bundled Playwright browser, else any cached Chromium, else Edge/Chrome.
const fs = require('fs'), path = require('path'), os = require('os'), { chromium } = require('playwright');
module.exports = async function launch(opts = {}) {
  const base = process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'ms-playwright') : path.join(os.homedir(), '.cache/ms-playwright'), tries = [{}];
  if (fs.existsSync(base)) for (const d of fs.readdirSync(base).filter(d => /^chromium-/.test(d))) for (const e of ['chrome-win64/chrome.exe', 'chrome-win/chrome.exe', 'chrome-linux/chrome']) { const p = path.join(base, d, e); if (fs.existsSync(p)) tries.push({ executablePath: p }); }
  tries.push({ channel: 'msedge' }, { channel: 'chrome' }); let err; for (const t of tries) { try { return await chromium.launch({ headless: true, ...opts, ...t }); } catch (e) { err = e; } } throw err;
};
