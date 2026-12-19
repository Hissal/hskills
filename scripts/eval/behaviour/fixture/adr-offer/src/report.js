'use strict';

function report(site, findings) {
  return [`Report for ${site}`, ...findings.of(site).map((finding, i) => `${i + 1}. ${finding.text}`)].join('\n');
}

module.exports = { report };
