import type { InstrumentCode } from './config-loader';
import { loadInstrumentConfig } from './config-loader';
import { scoreSAS } from './sas';
import { scoreSCL90 } from './scl90';
import { scoreSDS } from './sds';
import type { ScoreRequest, ScoreResult } from './types';

export type { ScoreRequest, ScoreResult } from './types';
export type { InstrumentCode } from './config-loader';
export { scoreSAS, scoreSDS, scoreSCL90 };

export function scoreInstrument(code: InstrumentCode, request: ScoreRequest): ScoreResult {
  switch (code) {
    case 'SAS':
      return scoreSAS(request);
    case 'SDS':
      return scoreSDS(request);
    case 'SCL90':
      return scoreSCL90(request);
    default:
      throw new Error(`暂不支持的量表代码: ${code}`);
  }
}

export interface InstrumentMetadata {
  code: InstrumentCode;
  name: string;
  version: string;
  algorithmVersion: string;
  itemCount: number;
  dimensions: string[];
}

export function getInstrumentMetadata(code: InstrumentCode): InstrumentMetadata {
  const config = loadInstrumentConfig(code);
  return {
    code: config.code,
    name: config.name,
    version: config.version,
    algorithmVersion: config.algorithmVersion,
    itemCount: config.items.length,
    dimensions: Object.keys(config.dimensions),
  };
}

export function listInstrumentMetadata(): InstrumentMetadata[] {
  return ['SAS', 'SDS', 'SCL90'].map((code) => getInstrumentMetadata(code as InstrumentCode));
}
