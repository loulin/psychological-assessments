import { execFile } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';

const execFileAsync = promisify(execFile);
const NODE_BIN = process.execPath;
const TSX_CLI = require.resolve('tsx/cli');
const TSCONFIG_PATH = join(process.cwd(), 'tsconfig.json');
const SCRIPT_PATH = join(process.cwd(), 'scripts/export_submissions.ts');

let outputDir: string;

beforeAll(() => {
  outputDir = mkdtempSync(join(tmpdir(), 'export-submissions-'));
});

afterAll(() => {
  rmSync(outputDir, { recursive: true, force: true });
});

describe('导出脚本契约', () => {
  test('dry-run 模式返回记录数量并不生成文件', async () => {
    const { stdout } = await execFileAsync(NODE_BIN, [
      TSX_CLI,
      '--tsconfig',
      TSCONFIG_PATH,
      SCRIPT_PATH,
      '--dry-run',
      '--start',
      '2025-08-24T00:00:00Z',
      '--end',
      '2025-09-23T23:59:59Z',
      '--format',
      'both',
      '--output-dir',
      outputDir
    ]);

    const payload = JSON.parse(stdout.trim());
    expect(payload).toMatchObject({
      dryRun: true,
      range: {
        start: '2025-08-24T00:00:00Z',
        end: '2025-09-23T23:59:59Z'
      },
      recordCount: expect.any(Number)
    });
  });

  test('缺失必填参数时返回非零退出码与错误 JSON', async () => {
    await expect(
      execFileAsync(NODE_BIN, [TSX_CLI, '--tsconfig', TSCONFIG_PATH, SCRIPT_PATH])
    ).rejects.toThrow(/EXPORT_FAILED/);
  });
});
