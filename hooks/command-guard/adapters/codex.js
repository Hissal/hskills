#!/usr/bin/env node
'use strict';
// Codex's hook input does not name the shell, so on Windows the command is
// classified as both PowerShell and bash:
// https://developers.openai.com/codex/hooks#pretooluse
require('./hook').run('codex');
