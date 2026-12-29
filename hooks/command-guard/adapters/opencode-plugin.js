// OpenCode skips a plugin file it cannot load, so everything that can fail is
// loaded inside the try below, where a failure denies:
// https://github.com/anomalyco/opencode/blob/df63a72da4b84c9983b6ddca46cd19f10caf4575/packages/core/src/plugin/supervisor.ts#L59-L67
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';

const home = process.env.COMMAND_GUARD_HOME || path.join(os.homedir(), '.agents', 'command-guard');
let guard = null;
let loadError = null;
try {
  guard = createRequire(import.meta.url)(path.join(home, 'adapters', 'opencode.js'));
} catch (e) {
  loadError = e;
}

function check(sessionID, cwd, command, opts) {
  if (guard) return guard.check(sessionID, cwd, command, opts);
  return 'Command guard: the guard could not be loaded (' + (loadError && loadError.message) + '), so shell calls are stopped. Report this error to the user. Do not disable the guard or work around it: the user stops the session, repairs or disables the guard, and restarts.';
}

export default {
  id: 'command-guard',
  setup: async (ctx) => {
    const cwd = (ctx.location && ctx.location.directory) || null;
    await ctx.tool.hook('execute.before', async (event) => {
      const command = event.input && event.input.command;
      if (typeof command !== 'string') return;
      const reason = check(event.sessionID, cwd, command);
      if (reason) throw new Error(reason);
    });
    await ctx.permission.hook('evaluate', async (event) => {
      if (event.action !== 'shell') return;
      for (const command of event.resources || []) {
        const reason = check(event.sessionID, cwd, String(command), { reflection: false });
        if (reason) {
          event.effect = 'deny';
          event.message = reason;
          return;
        }
      }
    });
  },
};
