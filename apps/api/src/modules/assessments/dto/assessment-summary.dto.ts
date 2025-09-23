import type { InstrumentCode } from '@psych-assessments/scoring';

export class AssessmentSummaryDto {
  code!: InstrumentCode;
  name!: string;
  readonly type = 'self_report';
  version!: string;
  itemCount!: number;
  estimatedMinutes!: number;
  references!: string[];
}
