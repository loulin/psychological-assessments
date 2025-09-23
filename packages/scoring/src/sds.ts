import type { ScoreRequest, ScoreResult } from './types';
import { buildScoreResult, scoreLikertInstrument } from './engine';

export function scoreSDS(request: ScoreRequest): ScoreResult {
  const context = scoreLikertInstrument('SDS', request);
  return buildScoreResult(context);
}
