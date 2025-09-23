import { describe, expect, test } from 'vitest';
import { scoreSAS } from '../src/sas';
import { scoreSDS } from '../src/sds';

const sasResponses = {
  Q1: 2,
  Q2: 2,
  Q3: 2,
  Q4: 2,
  Q5: 3,
  Q6: 2,
  Q7: 2,
  Q8: 2,
  Q9: 3,
  Q10: 2,
  Q11: 3,
  Q12: 3,
  Q13: 2,
  Q14: 3,
  Q15: 3,
  Q16: 3,
  Q17: 2,
  Q18: 3,
  Q19: 2,
  Q20: 3,
} as const;

const sdsResponses = {
  Q1: 2,
  Q2: 3,
  Q3: 2,
  Q4: 2,
  Q5: 3,
  Q6: 3,
  Q7: 2,
  Q8: 2,
  Q9: 2,
  Q10: 2,
  Q11: 2,
  Q12: 2,
  Q13: 3,
  Q14: 2,
  Q15: 3,
  Q16: 2,
  Q17: 2,
  Q18: 2,
  Q19: 3,
  Q20: 2,
} as const;

describe('SAS 评分', () => {
  test('应执行反向计分并返回标准分与严重程度', () => {
    const result = scoreSAS({
      instrumentVersion: 'CN-2020',
      responses: { ...sasResponses },
    });

    expect(result.instrumentCode).toBe('SAS');
    expect(result.instrumentVersion).toBe('CN-2020');
    expect(result.rawScore).toBe(50);
    expect(result.standardScore).toBeCloseTo(62.5, 1);
    expect(result.severityLevel).toBe('moderate');
    expect(result.dimensionScores.total).toBe(50);
    expect(result.algorithmVersion).toMatch(/^SAS_V/);
  });

  test('缺失题目时应抛出详细错误', () => {
    const partial = { ...sasResponses };
    delete partial.Q20;

    expect(() =>
      scoreSAS({
        instrumentVersion: 'CN-2020',
        responses: partial,
      })
    ).toThrowError(/缺失题目: Q20/);
  });
});

describe('SDS 评分', () => {
  test('应输出粗分、标准分及严重程度', () => {
    const result = scoreSDS({
      instrumentVersion: 'CN-2020',
      responses: { ...sdsResponses },
    });

    expect(result.instrumentCode).toBe('SDS');
    expect(result.rawScore).toBe(50);
    expect(result.standardScore).toBeCloseTo(62.5, 1);
    expect(result.severityLevel).toBe('moderate');
    expect(result.dimensionScores.total).toBe(50);
  });

  test('非法答案（超出 1-4）应抛出校验错误', () => {
    const invalid = { ...sdsResponses, Q3: 6 };

    expect(() =>
      scoreSDS({
        instrumentVersion: 'CN-2020',
        responses: invalid,
      })
    ).toThrowError(/Q3/);
  });
});
