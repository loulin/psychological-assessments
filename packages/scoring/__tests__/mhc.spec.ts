import { describe, expect, test } from 'vitest';
import { loadInstrumentConfig, scoreInstrument } from '../src';

describe('MHC composite scoring', () => {
  test('scores combined instrument with consistent outputs', () => {
    const config = loadInstrumentConfig('MHC');
    const responses: Record<string, number> = {};

    config.items.forEach((itemId) => {
      const [prefix] = itemId.split('_', 2);
      // 简单设置：SCL90 采用中性值 3，其余量表按 2 计分
      responses[itemId] = prefix === 'SCL90' ? 3 : 2;
    });

    const result = scoreInstrument('MHC', {
      instrumentVersion: config.version,
      responses,
    });

    expect(result.instrumentCode).toBe('MHC');
    expect(result.dimensionScores).toHaveProperty('composite_index');
    expect(result.dimensionScores).toHaveProperty('sas_total');
    expect(result.dimensionScores).toHaveProperty('sds_total');
    expect(result.dimensionScores).toHaveProperty('scl90_gsi');
    expect(result.severityLevel).toBeDefined();

    const compositeIndex = result.dimensionScores.composite_index;
    expect(typeof compositeIndex).toBe('number');
    expect(compositeIndex).toBeGreaterThanOrEqual(0);
    expect(compositeIndex).toBeLessThanOrEqual(100);
  });
});
