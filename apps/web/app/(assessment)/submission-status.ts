import type { SubmissionResultSummary } from './types';

export interface SubmissionStatusPayload {
  completed: boolean;
  completedAt?: string;
  instrumentCodes: string[];
  result?: SubmissionResultSummary;
}

const normalizeBase = (value: string) => (value.endsWith('/') ? value.slice(0, -1) : value);

const rawServerApiBase =
  process.env.INTERNAL_API_BASE_URL ??
  process.env.NEXT_PUBLIC_API_BASE_URL ??
  'http://localhost:4000/api/v1';

const SERVER_API_BASE = normalizeBase(rawServerApiBase);

const SEVERITY_DESCRIPTIONS: Record<string, string> = {
  normal: '整体处于常态范围，可继续保持健康的生活节奏。',
  mild: '整体为轻度水平，建议保持规律作息并安排放松练习。',
  moderate: '整体呈中度水平，身心负担已明显增加，请尽快与专业人士沟通。',
  severe: '整体为重度水平，请立即联系心理或精神科专业人员获取帮助。',
};

const DIMENSION_LABEL_OVERRIDES: Record<string, string> = {
  composite_index: '综合指数',
  composite_overall: '综合指数',
  total: '总分',
  gsi: '整体症状水平',
  pst: '阳性项目数',
  psdi: '症状强度指数',
};

const DIMENSION_PREFIX_LABELS: Record<string, Record<string, string>> = {
  sas: {
    total: '焦虑总体水平',
  },
  sds: {
    total: '情绪低落水平',
  },
  scl90: {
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
    total: '总分',
    gsi: '整体症状水平',
    pst: '阳性项目数',
    psdi: '症状强度指数',
  },
};

const DIMENSION_ORDER: Record<string, number> = {
  composite_index: 0,
  sas_total: 1,
  sds_total: 2,
  scl90_gsi: 3,
};

const DEVELOPMENT_SAMPLE_RESULT: SubmissionResultSummary = {
  instrumentCode: 'MHC',
  instrumentVersion: 'MHC-2025',
  rawScore: 55,
  standardScore: 55,
  severityLevel: 'mild',
  dimensionScores: {
    composite_index: 55,
    composite_overall: 55,
    sas_total: 42,
    sds_total: 47,
    scl90_gsi: 1.9,
  },
  dimensionInterpretations: {
    composite_index: '综合指数（指数约 55.00）轻度升高，近期压力略大，建议保持规律作息与适度运动。',
    sas_total:
      '焦虑总体水平（标准分约 52）轻度升高，提示近期紧张体验略多，建议安排放松训练与适度运动。',
    sds_total:
      '情绪低落水平（标准分约 59）轻度升高，可能出现短暂低落，建议增加愉悦活动并保持支持性沟通。',
    scl90_gsi:
      '整体症状水平（平均分约 1.90）轻度升高，说明身心负担略重，可结合放松练习与睡眠管理。',
  },
  algorithmVersion: 'MHC_V1',
};

export function getSeverityDescription(level?: string): string | undefined {
  if (!level) return undefined;
  return SEVERITY_DESCRIPTIONS[level];
}

function getDimensionLabel(key: string): string {
  if (DIMENSION_LABEL_OVERRIDES[key]) {
    return DIMENSION_LABEL_OVERRIDES[key];
  }

  const [prefix, suffix] = key.split('_', 2);
  const prefixMap = DIMENSION_PREFIX_LABELS[prefix];
  if (prefixMap && suffix && prefixMap[suffix]) {
    return prefixMap[suffix];
  }

  return key;
}

export function buildInterpretationEntries(result: SubmissionResultSummary) {
  const entries = Object.entries(result.dimensionInterpretations)
    .filter(([key]) => key !== 'composite_overall')
    .map(([key, text]) => ({
      key,
      label: getDimensionLabel(key),
      text,
      order:
        DIMENSION_ORDER[key] ??
        (key.startsWith('scl90_') ? 10 + Object.keys(DIMENSION_ORDER).length : 50),
    }));

  const seenLabels = new Set<string>();
  return entries
    .filter((entry) => {
      if (seenLabels.has(entry.label)) {
        return false;
      }
      seenLabels.add(entry.label);
      return true;
    })
    .sort((a, b) => {
      if (a.order !== b.order) {
        return a.order - b.order;
      }
      return a.label.localeCompare(b.label, 'zh-CN');
    });
}

export async function fetchSubmissionStatus(
  token: string | undefined
): Promise<SubmissionStatusPayload | null> {
  if (process.env.NODE_ENV === 'development') {
    return {
      completed: true,
      completedAt: new Date().toISOString(),
      instrumentCodes: ['MHC'],
      result: DEVELOPMENT_SAMPLE_RESULT,
    };
  }

  if (!token) {
    return null;
  }

  try {
    const response = await fetch(`${SERVER_API_BASE}/submissions/me`, {
      headers: {
        Cookie: `wx_openid_token=${token}`,
      },
      cache: 'no-store',
    });

    if (!response.ok) {
      return null;
    }

    return (await response.json()) as SubmissionStatusPayload;
  } catch (error) {
    console.error('获取测评结果失败', error);
    return null;
  }
}
