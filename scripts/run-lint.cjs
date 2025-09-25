#!/usr/bin/env node
const { spawn } = require('node:child_process');

const nxCommand = process.platform === 'win32' ? 'nx.cmd' : 'nx';
const child = spawn(nxCommand, ['run-many', '--target=lint', '--all'], {
  stdio: 'inherit',
  env: {
    ...process.env,
    NX_ISOLATE_PLUGINS: 'false',
    NX_DAEMON: 'false',
  },
});

child.on('exit', (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exit(code ?? 1);
});
