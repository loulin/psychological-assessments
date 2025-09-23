import { readFileSync } from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';
import type { SeverityLevel } from './types';

const CONFIG_DIR = path.join(process.cwd(), 'packages/scoring/config');

export type InstrumentCode = 'SAS' | 'SDS' | 'SCL90';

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
}

const cache = new Map<InstrumentCode, InstrumentConfig>();

export function loadInstrumentConfig(code: InstrumentCode): InstrumentConfig {
  if (cache.has(code)) {
    return cache.get(code)!;
  }

  const filePath = path.join(CONFIG_DIR, `${code.toLowerCase()}.yaml`);
  const fileContent = readFileSync(filePath, 'utf-8');
  const raw = YAML.parse(fileContent) as RawInstrumentConfig;

  validateRawConfig(raw, code, filePath);

  const config: InstrumentConfig = {
    ...raw,
    reverseSet: new Set(raw.reverseItems ?? []),
    dimensionMap: buildDimensionMap(raw.dimensions),
  };

  cache.set(code, config);
  return config;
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
