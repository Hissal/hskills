'use strict';

// In memory until the storage is chosen.
function createFindings() {
  const bySite = new Map();
  return {
    add(site, text) { bySite.set(site, [...(bySite.get(site) || []), { text }]); },
    of: (site) => bySite.get(site) || [],
  };
}

module.exports = { createFindings };
