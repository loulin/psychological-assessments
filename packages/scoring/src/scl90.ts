import type { ScoreRequest, ScoreResult } from './types';
import { buildScoreResult, scoreLikertInstrument } from './engine';

export function scoreSCL90(request: ScoreRequest): ScoreResult {
  const context = scoreLikertInstrument('SCL90', request);
  const itemCount = context.config.items.length;

  const gsi = context.rawScore / itemCount;
  const pstThreshold = Number(context.config.metadata?.pstThreshold ?? 1);
  const pst = Object.values(context.adjustedResponses).filter(
    (value) => value > pstThreshold
  ).length;
  const psdi = pst > 0 ? context.rawScore / pst : 0;

  const dimensionScores = {
    ...context.dimensionScores,
    gsi,
    pst,
    psdi,
  };

  return buildScoreResult(context, { dimensionScores });
}
