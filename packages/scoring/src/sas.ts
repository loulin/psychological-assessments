import type { ScoreRequest, ScoreResult } from './types';
import { buildScoreResult, scoreLikertInstrument } from './engine';

export function scoreSAS(request: ScoreRequest): ScoreResult {
  const context = scoreLikertInstrument('SAS', request);
  return buildScoreResult(context);
}
