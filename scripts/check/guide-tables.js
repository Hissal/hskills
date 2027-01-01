'use strict';
function tableRows(lines) {
  const rows = [];
  let header = null;
  let fence = null;
  lines.forEach((raw, i) => {
    const f = raw.match(/^\s{0,3}(`{3,}|~{3,})/);
    if (f) {
      if (!fence) fence = f[1][0];
      else if (f[1][0] === fence) fence = null;
      header = null;
      return;
    }
    if (fence) return;
    const cells = raw.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((v) => v.trim());
    if (cells.length < 2) { header = null; return; }
    if (!header) { header = cells; return; }
    if (!cells.every((v) => /^:?-+:?$/.test(v))) rows.push({ header, cells, index: i });
  });
  return rows;
}
function needsTables(skill) {
  return tableRows(skill.body)
    .filter(({ header, cells }) => header.length === 2 && /^need$/i.test(header[0]) && /^target$/i.test(header[1]) && cells.length === 2)
    .map(({ cells, index }) => ({ need: cells[0], target: cells[1], line: skill.bodyLine + index }));
}
function routeCells(text) {
  return tableRows(text.split(/\r?\n/)).flatMap(({ header, cells, index }) => cells
    .filter((_, i) => /^(recommend|invocation)$/i.test(header[i]))
    .map((cell) => ({ cell, line: index + 1 })));
}
module.exports = { needsTables, routeCells };
