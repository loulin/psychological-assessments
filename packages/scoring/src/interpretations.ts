import type { InstrumentCode } from './config-loader';
import type { SeverityLevel } from './types';

interface InterpretationContext {
  rawScore: number;
  standardScore?: number;
  severityLevel?: SeverityLevel;
  dimensionScores: Record<string, number>;
}

interface Band {
  min?: number;
  max?: number;
  message: string;
}

type InterpretationResult = Record<string, string>;
type InterpretationGenerator = (context: InterpretationContext) => InterpretationResult;

type ValueFormatter = (value: number) => string;

const DEFAULT_BAND_FINDER = (value: number | undefined, bands: Band[]) => {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    return undefined;
  }
  return bands.find((band) => {
    const meetsMin = band.min === undefined || value >= band.min;
    const meetsMax = band.max === undefined || value <= band.max;
    return meetsMin && meetsMax;
  });
};

const formatStandardScore: ValueFormatter = (value) => `（标准分约 ${Math.round(value)}）`;
const formatMeanScore: ValueFormatter = (value) => `（平均分约 ${value.toFixed(2)}）`;
const formatIndexScore: ValueFormatter = (value) => `（指数约 ${value.toFixed(2)}）`;

function describeWithBands(
  label: string,
  value: number | undefined,
  bands: Band[],
  formatter?: ValueFormatter,
  bandFinder = DEFAULT_BAND_FINDER
): string | undefined {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    return undefined;
  }
  const matchedBand = bandFinder(value, bands);
  if (!matchedBand) {
    return `${label}目前缺少参考区间，请关注后续复测结果。`;
  }

  const suffix = formatter ? ` ${formatter(value)}` : '';
  return `${label}${suffix}${matchedBand.message}`;
}

const SAS_BANDS: Band[] = [
  { max: 49, message: '处于常态范围，说明目前紧张反应总体可控，请保持规律作息。' },
  {
    min: 50,
    max: 59,
    message: '轻度升高，提示近期焦虑体验略多，建议安排放松训练与适度运动。',
  },
  {
    min: 60,
    max: 69,
    message: '中度升高，持续的紧张与担忧可能影响睡眠与工作，建议尽快与专业人士沟通。',
  },
  {
    min: 70,
    message: '明显升高，可能伴随显著躯体不适或恐慌，请尽快寻求心理或精神科支持。',
  },
];

const SDS_BANDS: Band[] = [
  { max: 52, message: '处于常态范围，情绪状态总体稳定，可继续保持日常节奏。' },
  {
    min: 53,
    max: 62,
    message: '轻度升高，近期可能出现心情低落与兴趣下降，建议增加社交与愉悦活动。',
  },
  {
    min: 63,
    max: 72,
    message: '中度升高，持续的情绪低落可能影响睡眠食欲，建议联系专业人员获得支持。',
  },
  {
    min: 73,
    message: '明显升高，暗示抑郁体验显著且持续，请尽快寻求专业评估与干预。',
  },
];

const SCL90_DIMENSION_LABELS: Record<string, string> = {
  somatization: '躯体化维度',
  obsessive_compulsive: '强迫维度',
  interpersonal_sensitivity: '人际敏感维度',
  depression: '抑郁维度',
  anxiety: '焦虑维度',
  hostility: '敌对维度',
  phobic_anxiety: '恐怖维度',
  paranoid_ideation: '偏执维度',
  psychoticism: '精神病性维度',
  additional: '其他症状维度',
  gsi: '整体症状水平',
  pst: '阳性项目数',
  psdi: '症状强度指数',
  total: '总分',
};

const SCL90_COMMON_BANDS: Band[] = [
  { max: 1.49, message: '处于低水平，相关困扰对日常生活影响较小。' },
  {
    min: 1.5,
    max: 1.99,
    message: '略有上升，偶有相关不适，可记录诱因并安排放松练习。',
  },
  {
    min: 2,
    max: 2.99,
    message: '中度升高，说明该类体验持续存在，建议关注睡眠作息并考虑寻求专业建议。',
  },
  {
    min: 3,
    message: '明显升高，可能对社交与工作产生影响，请尽快咨询专业人员。',
  },
];

const SCL90_GSI_BANDS: Band[] = [
  { max: 1.49, message: '处于健康区间，整体心理状态稳定。' },
  {
    min: 1.5,
    max: 1.99,
    message: '轻度升高，近期身心负担略有加重，建议适当减压。',
  },
  {
    min: 2,
    max: 2.99,
    message: '中度升高，身心症状已较频繁出现，建议尽快安排专业评估。',
  },
  {
    min: 3,
    message: '明显升高，提示身心困扰较重，请及时联系专业机构。',
  },
];

const SCL90_PSDI_BANDS: Band[] = [
  { max: 1.49, message: '处于轻微水平，体验到的症状强度较低。' },
  {
    min: 1.5,
    max: 2.49,
    message: '中等强度，偶尔会感觉症状明显，建议关注身心放松。',
  },
  {
    min: 2.5,
    message: '较高强度，症状出现时影响显著，请寻求专业帮助。',
  },
];

const SCL90_PST_BANDS: Band[] = [
  { max: 30, message: '涉及的阳性项目较少，总体困扰较轻。' },
  {
    min: 31,
    max: 59,
    message: '阳性项目数量偏多，提示多种症状同时出现，应持续关注。',
  },
  {
    min: 60,
    message: '阳性项目数较高，说明困扰范围广泛，建议尽快与专业人士讨论。',
  },
];

const SAS_INTERPRETER: InterpretationGenerator = (context) => {
  const interpretation = describeWithBands(
    '焦虑总体水平',
    context.standardScore ?? context.dimensionScores.total,
    SAS_BANDS,
    formatStandardScore
  );
  const result: InterpretationResult = {};
  if (interpretation) {
    result.total = interpretation;
  }
  return result;
};

const SDS_INTERPRETER: InterpretationGenerator = (context) => {
  const interpretation = describeWithBands(
    '情绪低落水平',
    context.standardScore ?? context.dimensionScores.total,
    SDS_BANDS,
    formatStandardScore
  );
  const result: InterpretationResult = {};
  if (interpretation) {
    result.total = interpretation;
  }
  return result;
};

const SCL90_INTERPRETER: InterpretationGenerator = (context) => {
  const results: InterpretationResult = {};
  const { dimensionScores } = context;

  const dimensionKeys = [
    'somatization',
    'obsessive_compulsive',
    'interpersonal_sensitivity',
    'depression',
    'anxiety',
    'hostility',
    'phobic_anxiety',
    'paranoid_ideation',
    'psychoticism',
    'additional',
  ];

  dimensionKeys.forEach((key) => {
    const label = SCL90_DIMENSION_LABELS[key];
    const interpretation = describeWithBands(
      label,
      dimensionScores[key],
      SCL90_COMMON_BANDS,
      formatMeanScore
    );
    if (interpretation) {
      results[key] = interpretation;
    }
  });

  const gsiInterpretation = describeWithBands(
    SCL90_DIMENSION_LABELS.gsi,
    dimensionScores.gsi,
    SCL90_GSI_BANDS,
    formatMeanScore
  );
  if (gsiInterpretation) {
    results.gsi = gsiInterpretation;
  }

  const pstInterpretation = describeWithBands(
    SCL90_DIMENSION_LABELS.pst,
    dimensionScores.pst,
    SCL90_PST_BANDS,
    (value) => `（共 ${Math.round(value)} 项）`
  );
  if (pstInterpretation) {
    results.pst = pstInterpretation;
  }

  const psdiInterpretation = describeWithBands(
    SCL90_DIMENSION_LABELS.psdi,
    dimensionScores.psdi,
    SCL90_PSDI_BANDS,
    formatMeanScore
  );
  if (psdiInterpretation) {
    results.psdi = psdiInterpretation;
  }

  const totalInterpretation = describeWithBands(
    SCL90_DIMENSION_LABELS.total,
    dimensionScores.total,
    [
      { max: 160, message: '总分处于常态水平，整体困扰较为有限。' },
      {
        min: 161,
        max: 220,
        message: '总分略高于常模，提示需要关注持续的身心负担。',
      },
      {
        min: 221,
        max: 300,
        message: '总分中度升高，建议结合各维度情况寻求专业评估。',
      },
      {
        min: 301,
        message: '总分明显升高，建议尽快获得专业支持以减轻困扰。',
      },
    ],
    (value) => `（合计约 ${Math.round(value)} 分）`
  );
  if (totalInterpretation) {
    results.total = totalInterpretation;
  }

  return results;
};

const MHC_INTERPRETER: InterpretationGenerator = (context) => {
  const results: InterpretationResult = {};

  const compositeInterpretation = describeWithBands(
    '综合指数',
    context.standardScore ?? context.rawScore,
    [
      { max: 49.99, message: '处于健康区间，整体状态较为平衡。' },
      {
        min: 50,
        max: 59.99,
        message: '轻度升高，近期压力略大，建议保持规律作息与适度运动。',
      },
      {
        min: 60,
        max: 74.99,
        message: '中度升高，身心负担已对生活产生影响，建议尽快寻求专业支持。',
      },
      {
        min: 75,
        message: '明显升高，提示身心困扰较重，请立即联系专业人员获取帮助。',
      },
    ],
    formatIndexScore
  );

  if (compositeInterpretation) {
    results.composite_index = compositeInterpretation;
    results.composite_overall = compositeInterpretation;
  }

  return results;
};

const INTERPRETERS: Record<InstrumentCode, InterpretationGenerator> = {
  SAS: SAS_INTERPRETER,
  SDS: SDS_INTERPRETER,
  SCL90: SCL90_INTERPRETER,
  MHC: MHC_INTERPRETER,
};

export function interpretScore(
  code: InstrumentCode,
  context: InterpretationContext
): InterpretationResult {
  const generator = INTERPRETERS[code];
  if (!generator) {
    return {};
  }
  return generator(context);
}
