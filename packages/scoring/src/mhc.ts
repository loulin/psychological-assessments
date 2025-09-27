import { loadInstrumentConfig, type InstrumentCode } from './config-loader';
import type { ScoreRequest, ScoreResult, SeverityLevel } from './types';
import { scoreSAS } from './sas';
import { scoreSDS } from './sds';
import { scoreSCL90 } from './scl90';
import { interpretScore } from './interpretations';

const SECTION_CODES: Array<Exclude<InstrumentCode, 'MHC'>> = ['SAS', 'SDS', 'SCL90'];

function normalizeStandardScore(score: ScoreResult): number {
  if (typeof score.standardScore === 'number' && Number.isFinite(score.standardScore)) {
    return Math.min(Math.max(score.standardScore / 100, 0), 1);
  }
  // fall back to raw score normalized by total dimension if available
  const total = score.dimensionScores.total ?? score.rawScore;
  if (!total || !Number.isFinite(total)) {
    return 0;
  }
  return Math.min(Math.max(total / (score.dimensionScores.total ?? total), 0), 1);
}

function normalizeScl90Gsi(score: ScoreResult): number {
  const gsi = score.dimensionScores.gsi;
  if (typeof gsi !== 'number' || Number.isNaN(gsi)) {
    return 0;
  }
  // GSI 取值通常在 1-5 之间，转换到 0-1 区间
  return Math.min(Math.max((gsi - 1) / 4, 0), 1);
}

function determineSeverity(indexScore: number): SeverityLevel {
  if (indexScore >= 75) {
    return 'severe';
  }
  if (indexScore >= 60) {
    return 'moderate';
  }
  if (indexScore >= 50) {
    return 'mild';
  }
  return 'normal';
}

export function scoreMHC(request: ScoreRequest): ScoreResult {
  const compositeConfig = loadInstrumentConfig('MHC');
  const questionRanges = (compositeConfig.metadata?.questionRanges ?? {}) as Record<
    string,
    { min: number; max: number }
  >;

  const responsesBySection: Record<Exclude<InstrumentCode, 'MHC'>, Record<string, number>> = {
    SAS: {},
    SDS: {},
    SCL90: {},
  };

  const missingItems: string[] = [];
  const invalidItems: string[] = [];

  compositeConfig.items.forEach((compositeId) => {
    const value = request.responses[compositeId];
    if (value === undefined || value === null) {
      missingItems.push(compositeId);
      return;
    }

    if (typeof value !== 'number' || Number.isNaN(value)) {
      invalidItems.push(compositeId);
      return;
    }

    const [prefix, originalId] = compositeId.split('_', 2);
    const sectionCode = prefix as Exclude<InstrumentCode, 'MHC'>;
    if (!SECTION_CODES.includes(sectionCode)) {
      invalidItems.push(compositeId);
      return;
    }

    const range = questionRanges[compositeId];
    const min = range?.min ?? compositeConfig.responseRange.min;
    const max = range?.max ?? compositeConfig.responseRange.max;
    if (value < min || value > max) {
      invalidItems.push(compositeId);
      return;
    }

    responsesBySection[sectionCode][originalId] = value;
  });

  if (missingItems.length > 0) {
    throw new Error(`缺失题目: ${missingItems.join(', ')}`);
  }

  if (invalidItems.length > 0) {
    throw new Error(`题目取值无效: ${invalidItems.join(', ')}`);
  }

  const sasConfig = loadInstrumentConfig('SAS');
  const sdsConfig = loadInstrumentConfig('SDS');
  const scl90Config = loadInstrumentConfig('SCL90');

  const sasScore = scoreSAS({
    instrumentVersion: sasConfig.version,
    responses: responsesBySection.SAS,
  });
  const sdsScore = scoreSDS({
    instrumentVersion: sdsConfig.version,
    responses: responsesBySection.SDS,
  });
  const scl90Score = scoreSCL90({
    instrumentVersion: scl90Config.version,
    responses: responsesBySection.SCL90,
  });

  const dimensionScores: Record<string, number> = {
    sas_raw_score: sasScore.rawScore,
    sds_raw_score: sdsScore.rawScore,
    scl90_raw_score: scl90Score.rawScore,
  };

  if (typeof sasScore.standardScore === 'number') {
    dimensionScores.sas_standard_score = sasScore.standardScore;
  }
  if (typeof sdsScore.standardScore === 'number') {
    dimensionScores.sds_standard_score = sdsScore.standardScore;
  }
  if (typeof scl90Score.standardScore === 'number') {
    dimensionScores.scl90_standard_score = scl90Score.standardScore;
  }

  Object.entries(sasScore.dimensionScores).forEach(([key, value]) => {
    dimensionScores[`sas_${key}`] = value;
  });
  Object.entries(sdsScore.dimensionScores).forEach(([key, value]) => {
    dimensionScores[`sds_${key}`] = value;
  });
  Object.entries(scl90Score.dimensionScores).forEach(([key, value]) => {
    dimensionScores[`scl90_${key}`] = value;
  });

  const normalizedScores: number[] = [
    normalizeStandardScore(sasScore),
    normalizeStandardScore(sdsScore),
    normalizeScl90Gsi(scl90Score),
  ];

  const compositeIndex =
    Math.round((normalizedScores.reduce((sum, value) => sum + value, 0) / 3) * 10000) / 100;
  dimensionScores.composite_index = compositeIndex;
  dimensionScores.composite_overall = compositeIndex;

  const severityLevel = determineSeverity(compositeIndex);

  const dimensionInterpretations: Record<string, string> = interpretScore('MHC', {
    rawScore: compositeIndex,
    standardScore: compositeIndex,
    severityLevel,
    dimensionScores,
  });

  const appendPrefixedInterpretations = (
    prefix: string,
    interpretations: Record<string, string>
  ) => {
    Object.entries(interpretations).forEach(([key, value]) => {
      dimensionInterpretations[`${prefix}_${key}`] = value;
    });
  };

  appendPrefixedInterpretations('sas', sasScore.dimensionInterpretations);
  appendPrefixedInterpretations('sds', sdsScore.dimensionInterpretations);
  appendPrefixedInterpretations('scl90', scl90Score.dimensionInterpretations);

  return {
    instrumentCode: 'MHC',
    instrumentVersion: request.instrumentVersion ?? compositeConfig.version,
    rawScore: compositeIndex,
    standardScore: compositeIndex,
    dimensionScores,
    severityLevel,
    algorithmVersion: compositeConfig.algorithmVersion,
    dimensionInterpretations,
  };
}
