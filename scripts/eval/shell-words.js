'use strict';
// Codex reports a command as its argv joined with POSIX shell quoting
// (shlex::try_join in codex-rs). Splits it back into words; null when the
// quoting is unbalanced.
function shellWords(text) {
  const words = [];
  let word = null;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (/\s/.test(c)) { if (word !== null) words.push(word); word = null; continue; }
    word ??= '';
    if (c === "'") {
      const end = text.indexOf("'", i + 1);
      if (end < 0) return null;
      word += text.slice(i + 1, end); i = end;
    } else if (c === '"') {
      for (i++; i < text.length && text[i] !== '"'; i++) {
        if (text[i] === '\\' && '$`"\\\n'.includes(text[i + 1] ?? 'x')) i++;
        word += text[i];
      }
      if (i >= text.length) return null;
    } else if (c === '\\') { if (++i >= text.length) return null; word += text[i]; }
    else word += c;
  }
  if (word !== null) words.push(word);
  return words;
}

module.exports = shellWords;
