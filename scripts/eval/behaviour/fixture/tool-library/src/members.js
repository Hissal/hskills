'use strict';
const store = require('./store.js');

function join(dir, {name, phone}) {
  return store.update(dir, 'members', members => {
    const member = {number: members.length + 1, name, phone};
    members.push(member);
    return member;
  });
}

module.exports = {join};
