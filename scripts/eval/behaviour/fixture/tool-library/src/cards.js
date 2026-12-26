'use strict';
// Prints tools as index cards for the drawer at the desk.

const WIDTH = 32;

function wrap(text, width) {
  const lines = [''];
  for (const word of text.split(' ')) {
    const line = lines.at(-1);
    if (line && line.length + 1 + word.length > width) lines.push(word);
    else lines[lines.length - 1] = line ? `${line} ${word}` : word;
  }
  return lines;
}

function card(tool) {
  const edge = `+${'-'.repeat(WIDTH + 2)}+`;
  const title = tool.name.toUpperCase().padEnd(WIDTH - tool.shelf.length) + tool.shelf;
  const lines = [title, '', ...wrap(tool.notes, WIDTH)];
  return [edge, ...lines.map(line => `| ${line.padEnd(WIDTH)} |`), edge].join('\n');
}

const sheet = tools => tools.map(card).join('\n\n') + '\n';

module.exports = {card, sheet};
