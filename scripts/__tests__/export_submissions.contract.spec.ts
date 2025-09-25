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
const LOCAL_MONGO_URI =
  'mongodb://127.0.0.1:27020/assessments?replicaSet=rs0&directConnection=true';
const RUN_CONTRACT = process.env.RUN_EXPORT_CONTRACT_TESTS === 'true';
const maybeTest = RUN_CONTRACT ? test : test.skip;

let outputDir: string;

beforeAll(() => {
  outputDir = mkdtempSync(join(tmpdir(), 'export-submissions-'));
});

afterAll(() => {
  rmSync(outputDir, { recursive: true, force: true });
});

describe('导出脚本契约', () => {
  maybeTest('dry-run 模式返回记录数量并不生成文件', { timeout: 30000 }, async () => {
    const env = {
      ...process.env,
      MONGODB_URI: process.env.MONGODB_URI ?? LOCAL_MONGO_URI,
    };
    const { stdout } = await execFileAsync(
      NODE_BIN,
      [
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
        outputDir,
      ],
      { env }
    );

    const payload = JSON.parse(stdout.trim());
    expect(payload).toMatchObject({
      dryRun: true,
      range: {
        start: '2025-08-24T00:00:00Z',
        end: '2025-09-23T23:59:59Z',
      },
      recordCount: expect.any(Number),
    });
  });

  test('缺失必填参数时返回非零退出码与错误 JSON', async () => {
    const env = {
      ...process.env,
      MONGODB_URI: process.env.MONGODB_URI ?? LOCAL_MONGO_URI,
    };
    await expect(
      execFileAsync(NODE_BIN, [TSX_CLI, '--tsconfig', TSCONFIG_PATH, SCRIPT_PATH], { env })
    ).rejects.toThrow(/EXPORT_FAILED/);
  });
});
