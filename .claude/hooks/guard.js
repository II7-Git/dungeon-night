// Claude Code PreToolUse hook: stops git commands this project forbids before they run.
// Catches mistakes, not deliberate evasion. Exit code 2 blocks the call and shows the reason to Claude.
const SEPARATORS = new Set([';', '&', '|', '\n', '(', ')', '{', '}']), LEADERS = new Set(['if', 'then', 'else', 'elif', 'do', 'while', 'until', '!', 'time', 'command', 'exec']);

// Splits a script into simple commands. Quoted text and heredoc bodies stay data, so writing about a command is not running it
function commands(script) {
  const text = script.replace(/\r\n/g, '\n').replace(/<<-?\s*(['"]?)(\w+)\1([^\n]*)\n[\s\S]*?\n\s*\2(?=\n|$)/g, ' $3').replace(/@(['"])\n[\s\S]*?\n\1@/g, ' TEXT ');
  const out = []; let words = [], word = null, quote = null;
  const endWord = () => { if (word !== null) words.push(word); word = null; }, endCommand = () => { endWord(); if (words.length) out.push(words); words = []; };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    // "C:\dir\" is a finished PowerShell string, not an escaped quote, when the quote is followed by a gap
    const closes = c === '\\' && text[i + 1] === '"' && /^(\s|[;&|)]|$)/.test(text.slice(i + 2, i + 3)) && !text.slice(i + 2).split('\n')[0].includes('"');
    if (quote) { if (c === '\\' && quote === '"' && !closes && '"\\$`'.includes(text[i + 1])) word += text[++i]; else if (c === quote) quote = null; else word += c; }
    else if (c === '"' || c === "'") { quote = c; word = word || ''; }
    else if ((c === '\\' || c === '`') && text[i + 1] === '\n') i++;
    else if (c === '#' && word === null) { while (i + 1 < text.length && text[i + 1] !== '\n') i++; }
    else if (SEPARATORS.has(c)) endCommand();
    else if (/\s/.test(c)) endWord();
    else word = (word || '') + c;
  }
  endCommand(); return out;
}

function problem(words) {
  let i = 0; while (i < words.length && (LEADERS.has(words[i]) || /^\w+=/.test(words[i]))) i++;
  if (!/^(.*[\\/])?git(\.exe)?$/i.test(words[i] || '')) return null;
  for (i++; i < words.length && words[i].startsWith('-'); i++) if (['-C', '-c', '--git-dir', '--work-tree'].includes(words[i])) i++;
  const sub = words[i], args = words.slice(i + 1), end = args.indexOf('--'), flags = end < 0 ? args : args.slice(0, end), short = f => flags.some(a => /^-[a-zA-Z]+$/.test(a) && a.includes(f));
  if (sub === 'add' && (flags.includes('--all') || short('A') || args.some(a => ['.', './', '.\\', '*', ':/'].includes(a)))) return 'Stage files by path. "git add -A" and "git add ." are not allowed (CLAUDE.md).';
  if ((['commit', 'push', 'merge'].includes(sub) && flags.includes('--no-verify')) || (sub === 'commit' && flags.some(a => /^-[aeiopqsvz]*n/.test(a)))) return 'Git hooks protect dev and main. Do not skip them with --no-verify.';
  return null;
}

module.exports = { commands, problem };
if (require.main === module) {
  let input = ''; process.stdin.on('data', d => { input += d; }).on('end', () => {
    let script = ''; try { script = String(JSON.parse(input).tool_input.command || ''); } catch (e) { process.exit(0); }
    for (const words of commands(script)) { const p = problem(words); if (p) { console.error('Blocked: ' + p); process.exit(2); } }
  });
}
