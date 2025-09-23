import { describe, expect, test } from 'vitest';
import { scoreSCL90 } from '../src/scl90';

const FACTOR_KEYS = [
  'somatization',
  'obsessive_compulsive',
  'interpersonal_sensitivity',
  'depression',
  'anxiety',
  'hostility',
  'phobic_anxiety',
  'paranoid_ideation',
  'psychoticism',
];

const buildUniformResponses = (value: number) =>
  Object.fromEntries(Array.from({ length: 90 }, (_, index) => [`Q${index + 1}`, value] as const));

describe('SCL-90 评分', () => {
  test('全 3 分时应返回平均分 3 及关键指标', () => {
    const responses = buildUniformResponses(3);

    const result = scoreSCL90({
      instrumentVersion: 'CN-2015',
      responses,
    });

    expect(result.instrumentCode).toBe('SCL90');
    expect(result.rawScore).toBe(270);
    FACTOR_KEYS.forEach((key) => {
      expect(result.dimensionScores[key]).toBeCloseTo(3, 5);
    });
    expect(result.dimensionScores.gsi).toBeCloseTo(3, 5);
    expect(result.dimensionScores.pst).toBe(90);
    expect(result.dimensionScores.psdi).toBeCloseTo(3, 5);
  });

  test('存在 0 分或 6 分等非法答案应抛出错误', () => {
    const responses = buildUniformResponses(3);
    responses.Q10 = 0;
    responses.Q20 = 6;

    expect(() =>
      scoreSCL90({
        instrumentVersion: 'CN-2015',
        responses,
      })
    ).toThrowError(/Q10|Q20/);
  });
});
