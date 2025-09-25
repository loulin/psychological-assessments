#!/usr/bin/env node
const { spawn } = require('node:child_process');
const path = require('node:path');

const nxBin = require.resolve('nx/bin/nx');
const args = process.argv.slice(2);

const child = spawn(process.execPath, [nxBin, ...args], {
  stdio: 'inherit',
  env: {
    ...process.env,
    NX_DAEMON: process.env.NX_DAEMON ?? 'false',
    NX_ISOLATE_PLUGINS: process.env.NX_ISOLATE_PLUGINS ?? 'false',
  },
});

child.on('exit', (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exit(code ?? 1);
});
