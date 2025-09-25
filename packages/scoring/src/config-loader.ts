import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';
import type { SeverityLevel } from './types';

// 查找项目根目录，从当前目录向上查找
function findProjectRoot(): string {
  let currentDir = process.cwd();

  // 向上查找直到找到包含packages目录的目录
  while (currentDir !== path.dirname(currentDir)) {
    const packagesPath = path.join(currentDir, 'packages');
    try {
      if (existsSync(packagesPath)) {
        return currentDir;
      }
    } catch {
      // 继续向上查找
    }
    currentDir = path.dirname(currentDir);
  }

  // 如果没找到，使用当前目录的推断路径
  return process.cwd().includes('/apps/') ? path.resolve(process.cwd(), '../..') : process.cwd();
}

const PROJECT_ROOT = findProjectRoot();
const CONFIG_DIR = path.join(PROJECT_ROOT, 'packages/scoring/config');
const CONTENT_DIR = path.join(PROJECT_ROOT, 'packages/scoring/content');

export type InstrumentCode = 'SAS' | 'SDS' | 'SCL90' | 'MHC';

type DimensionType = 'sum' | 'mean';

type RawInstrumentConfig = {
  code: InstrumentCode;
  name: string;
  version: string;
  algorithmVersion: string;
  responseRange: {
    min: number;
    max: number;
  };
  items: string[];
  reverseItems?: string[];
  dimensions: Record<
    string,
    {
      type?: DimensionType;
      items: string[];
    }
  >;
  standardScore?: {
    multiplier: number;
    offset?: number;
  };
  severityBasis?: 'standardScore' | 'rawScore' | 'gsi';
  severityRounding?: 'nearest' | 'floor' | 'ceil';
  severityBands?: Array<{
    min?: number;
    max?: number;
    level: SeverityLevel;
  }>;
  metadata?: Record<string, unknown>;
};

export interface InstrumentConfig extends RawInstrumentConfig {
  reverseSet: Set<string>;
  dimensionMap: Map<string, string[]>;
  questions: Record<string, string>;
}

const cache = new Map<InstrumentCode, InstrumentConfig>();

export function loadInstrumentConfig(code: InstrumentCode): InstrumentConfig {
  if (cache.has(code)) {
    return cache.get(code)!;
  }

  if (code === 'MHC') {
    const composite = buildCompositeInstrumentConfig();
    cache.set(code, composite);
    return composite;
  }

  const filePath = path.join(CONFIG_DIR, `${code.toLowerCase()}.yaml`);
  const fileContent = readFileSync(filePath, 'utf-8');
  const raw = YAML.parse(fileContent) as RawInstrumentConfig;

  validateRawConfig(raw, code, filePath);

  const questions = loadQuestionContent(code);

  const config: InstrumentConfig = {
    ...raw,
    reverseSet: new Set(raw.reverseItems ?? []),
    dimensionMap: buildDimensionMap(raw.dimensions),
    questions,
  };

  cache.set(code, config);
  return config;
}

type QuestionRangeMap = Record<string, { min: number; max: number }>;

function buildCompositeInstrumentConfig(): InstrumentConfig {
  const baseCodes: Array<Exclude<InstrumentCode, 'MHC'>> = ['SAS', 'SDS', 'SCL90'];
  const baseConfigs = baseCodes.map((code) => ({ code, config: loadInstrumentConfig(code) }));

  const items: string[] = [];
  const reverseItems: string[] = [];
  const questionRanges: QuestionRangeMap = {};
  const questions: Record<string, string> = {};
  const dimensionMap = new Map<string, string[]>();
  const dimensions: RawInstrumentConfig['dimensions'] = {};
  const sections: Array<{ code: string; name: string; itemIds: string[] }> = [];

  baseConfigs.forEach(({ code, config }) => {
    const prefix = code;
    const sectionItemIds: string[] = [];

    config.items.forEach((itemId) => {
      const compositeId = `${prefix}_${itemId}`;
      items.push(compositeId);
      sectionItemIds.push(compositeId);
      if (config.reverseSet.has(itemId)) {
        reverseItems.push(compositeId);
      }

      questionRanges[compositeId] = { ...config.responseRange };

      const questionLabel = config.questions[itemId] ?? `题目 ${itemId}`;
      questions[compositeId] = `${config.name} · ${questionLabel}`;

      const originalDimensions = config.dimensionMap.get(itemId) ?? [];
      const mappedDimensions = originalDimensions.map((dim) => `${prefix.toLowerCase()}_${dim}`);
      dimensionMap.set(compositeId, [...mappedDimensions]);

      originalDimensions.forEach((originalDimension, index) => {
        const compositeDimensionName = mappedDimensions[index];
        const originalDimensionConfig = config.dimensions[originalDimension] ?? { items: [] };
        if (!dimensions[compositeDimensionName]) {
          dimensions[compositeDimensionName] = {
            type: originalDimensionConfig.type,
            items: [],
          };
        }
        dimensions[compositeDimensionName].items.push(compositeId);
      });
    });

    sections.push({ code: prefix, name: config.name, itemIds: sectionItemIds });
  });

  // Add composite dimension spanning all items for reference
  dimensions.composite_overall = {
    type: 'mean',
    items: [...items],
  };

  // Each item participates in composite_overall dimension
  items.forEach((compositeId) => {
    const existing = dimensionMap.get(compositeId) ?? [];
    existing.push('composite_overall');
    dimensionMap.set(compositeId, existing);
  });

  const metadata = {
    questionRanges,
    sections,
  };

  const config: InstrumentConfig = {
    code: 'MHC',
    name: '心理健康综合测评',
    version: 'MHC-2025',
    algorithmVersion: 'MHC_V1',
    responseRange: {
      min: 1,
      max: 5,
    },
    items,
    reverseItems,
    dimensions,
    metadata,
    standardScore: undefined,
    severityBands: undefined,
    severityBasis: undefined,
    severityRounding: undefined,
    reverseSet: new Set(reverseItems),
    dimensionMap,
    questions,
  };

  return config;
}

function loadQuestionContent(code: InstrumentCode): Record<string, string> {
  try {
    const filePath = path.join(CONTENT_DIR, `${code.toLowerCase()}-questions.yaml`);
    const fileContent = readFileSync(filePath, 'utf-8');
    const data = YAML.parse(fileContent) as { code: string; questions: Record<string, string> };
    return data.questions;
  } catch (error) {
    // 如果找不到题目内容文件，返回默认的题目标题
    const reason = error instanceof Error ? error.message : String(error);
    console.warn(`警告: 无法加载 ${code} 的题目内容，将使用默认标题 (${reason})`);
    return {};
  }
}

function buildDimensionMap(dimensions: RawInstrumentConfig['dimensions']): Map<string, string[]> {
  const map = new Map<string, string[]>();

  Object.entries(dimensions).forEach(([dimension, { items }]) => {
    items.forEach((item) => {
      const existing = map.get(item) ?? [];
      existing.push(dimension);
      map.set(item, existing);
    });
  });

  return map;
}

function validateRawConfig(
  raw: RawInstrumentConfig,
  expectedCode: InstrumentCode,
  filePath: string
) {
  if (raw.code !== expectedCode) {
    throw new Error(`配置 ${filePath} 的 code 不匹配预期 ${expectedCode}`);
  }

  ['version', 'algorithmVersion'].forEach((field) => {
    if (!(raw as Record<string, unknown>)[field]) {
      throw new Error(`配置 ${filePath} 缺少字段 ${field}`);
    }
  });

  if (!Array.isArray(raw.items) || raw.items.length === 0) {
    throw new Error(`配置 ${filePath} 必须定义 items 列表`);
  }

  Object.values(raw.responseRange ?? {}).forEach((value) => {
    if (typeof value !== 'number') {
      throw new Error(`配置 ${filePath} responseRange 必须为数字`);
    }
  });
}
