import { describe, expect, test } from 'vitest';
import { scoreInstrument, type InstrumentCode } from '../../packages/scoring/src';
import { loadInstrumentConfig } from '../../packages/scoring/src/config-loader';

describe('Scoring performance', () => {
  test('处理 1000 份 SAS 提交耗时低于 90 秒', () => {
    const responses = buildResponses('SAS');
    const start = performance.now();

    for (let i = 0; i < 1000; i += 1) {
      scoreInstrument('SAS', {
        instrumentVersion: 'CN-2020',
        responses
      });
    }

    const durationMs = performance.now() - start;
    // 留有充足裕度，整体应远低于 90 秒。
    expect(durationMs).toBeLessThan(90_000);
  });
});

function buildResponses(code: InstrumentCode) {
  const config = loadInstrumentConfig(code);
  return Object.fromEntries(
    config.items.map((id, index) => [id, ((index % 4) + 1) as number])
  );
}
