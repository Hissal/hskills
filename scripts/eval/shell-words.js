'use strict';
// Codex reports a command as its argv joined by the Rust crate shlex:
// https://github.com/openai/codex/blob/6ff1e1ca3b30fc8b914720681fcf5fe62e95f856/codex-rs/shell-command/src/parse_command.rs#L10-L13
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
