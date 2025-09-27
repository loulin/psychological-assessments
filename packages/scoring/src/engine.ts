import type { InstrumentCode, InstrumentConfig } from './config-loader';
import { loadInstrumentConfig } from './config-loader';
import type { ScoreRequest, ScoreResult, SeverityLevel } from './types';
import { interpretScore } from './interpretations';

interface DimensionAccumulator {
  sum: number;
  count: number;
  type: 'sum' | 'mean';
}

export interface BaseScoreContext {
  config: InstrumentConfig;
  request: ScoreRequest;
  rawScore: number;
  standardScore?: number;
  dimensionScores: Record<string, number>;
  adjustedResponses: Record<string, number>;
}

export function scoreLikertInstrument(
  code: InstrumentCode,
  request: ScoreRequest
): BaseScoreContext {
  const config = loadInstrumentConfig(code);

  const missingItems: string[] = [];
  const invalidItems: string[] = [];

  const dimensionAccumulators: Record<string, DimensionAccumulator> = Object.entries(
    config.dimensions
  ).reduce<Record<string, DimensionAccumulator>>((acc, [dimension, def]) => {
    acc[dimension] = {
      sum: 0,
      count: 0,
      type: def.type ?? 'sum',
    };
    return acc;
  }, {});

  const { responses } = request;
  const { min, max } = config.responseRange;
  let rawScore = 0;
  const adjustedResponses: Record<string, number> = {};

  config.items.forEach((itemId) => {
    const value = responses[itemId];

    if (value === undefined || value === null) {
      missingItems.push(itemId);
      return;
    }

    if (typeof value !== 'number' || Number.isNaN(value)) {
      invalidItems.push(itemId);
      return;
    }

    if (value < min || value > max) {
      invalidItems.push(itemId);
      return;
    }

    let adjusted = value;
    if (config.reverseSet.has(itemId)) {
      adjusted = config.responseRange.min + config.responseRange.max - value;
    }

    rawScore += adjusted;
    adjustedResponses[itemId] = adjusted;

    const dimensions = config.dimensionMap.get(itemId) ?? [];
    dimensions.forEach((dimension) => {
      const bucket = dimensionAccumulators[dimension];
      if (!bucket) return;
      bucket.sum += adjusted;
      bucket.count += 1;
    });
  });

  if (missingItems.length > 0) {
    throw new Error(`缺失题目: ${missingItems.join(', ')}`);
  }

  if (invalidItems.length > 0) {
    throw new Error(`题目取值无效: ${invalidItems.join(', ')}`);
  }

  const dimensionScores = Object.entries(dimensionAccumulators).reduce<Record<string, number>>(
    (acc, [dimension, { sum, count, type }]) => {
      acc[dimension] = type === 'mean' && count > 0 ? sum / count : sum;
      return acc;
    },
    {}
  );

  dimensionScores.total = rawScore;

  let standardScore: number | undefined;
  if (config.standardScore) {
    const { multiplier, offset = 0 } = config.standardScore;
    standardScore = rawScore * multiplier + offset;
  }

  return {
    config,
    request,
    rawScore,
    standardScore,
    dimensionScores,
    adjustedResponses,
  };
}

export function applySeverity(
  context: BaseScoreContext,
  basisOverride?: number
): SeverityLevel | undefined {
  const { config } = context;
  if (!config.severityBands || config.severityBands.length === 0) {
    return undefined;
  }

  const basisValue =
    basisOverride ??
    (config.severityBasis === 'standardScore'
      ? context.standardScore
      : config.severityBasis === 'gsi'
        ? context.dimensionScores.gsi
        : context.rawScore);

  if (basisValue === undefined) {
    return undefined;
  }

  const rounded = applyRounding(basisValue, config.severityRounding);

  return config.severityBands.find((band) => {
    const meetsMin = band.min === undefined || rounded >= band.min;
    const meetsMax = band.max === undefined || rounded <= band.max;
    return meetsMin && meetsMax;
  })?.level;
}

function applyRounding(value: number, mode: InstrumentConfig['severityRounding']) {
  switch (mode) {
    case 'nearest':
      return Math.round(value);
    case 'floor':
      return Math.floor(value);
    case 'ceil':
      return Math.ceil(value);
    default:
      return value;
  }
}

export function buildScoreResult(
  context: BaseScoreContext,
  overrides: Partial<Pick<ScoreResult, 'standardScore' | 'dimensionScores' | 'severityLevel'>> = {}
): ScoreResult {
  const { config, request, rawScore } = context;

  const dimensionScores = overrides.dimensionScores ?? context.dimensionScores;
  const standardScore = overrides.standardScore ?? context.standardScore;
  const severityLevel =
    overrides.severityLevel ?? applySeverity({ ...context, dimensionScores, standardScore });

  const dimensionInterpretations = interpretScore(context.config.code, {
    rawScore,
    standardScore,
    severityLevel,
    dimensionScores,
  });

  return {
    instrumentCode: config.code,
    instrumentVersion: request.instrumentVersion ?? config.version,
    rawScore,
    standardScore,
    dimensionScores,
    severityLevel,
    algorithmVersion: config.algorithmVersion,
    dimensionInterpretations,
  };
}
