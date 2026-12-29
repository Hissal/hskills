'use strict';

const { decide, failureMessage } = require('./hook');

function check(sessionID, cwd, command, opts) {
  try {
    return decide({ session_id: 'opencode:' + sessionID, cwd, tool_input: { command } }, 'opencode', opts);
  } catch (e) {
    return failureMessage(e);
  }
}

module.exports = { check };
