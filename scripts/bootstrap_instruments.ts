#!/usr/bin/env ts-node
import { MongoClient } from 'mongodb';
import type { InstrumentCode, InstrumentConfig } from '../packages/scoring/src/config-loader';
import { loadInstrumentConfig } from '../packages/scoring/src/config-loader';

const SUPPORTED_CODES: InstrumentCode[] = ['MHC', 'SAS', 'SDS', 'SCL90'];

interface CliOptions {
  dryRun: boolean;
  database: string;
  collection: string;
  help?: boolean;
}

interface InstrumentDocument {
  code: InstrumentCode;
  name: string;
  version: string;
  algorithmVersion: string;
  responseRange: InstrumentConfig['responseRange'];
  standardScore?: InstrumentConfig['standardScore'];
  severityBasis?: InstrumentConfig['severityBasis'];
  severityRounding?: InstrumentConfig['severityRounding'];
  severityBands?: InstrumentConfig['severityBands'];
  metadata?: InstrumentConfig['metadata'];
  items: Array<{
    id: string;
    dimensions: string[];
    reverse: boolean;
  }>;
  updatedAt: Date;
}

function parseOptions(argv: string[]): CliOptions {
  const defaults: CliOptions = {
    dryRun: false,
    database: process.env.MONGODB_DB ?? 'assessments',
    collection: 'instrument_catalog'
  };

  const options = { ...defaults };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    switch (arg) {
      case '--dry-run':
        options.dryRun = true;
        break;
      case '--database':
      case '--db': {
        const value = argv[index + 1];
        if (!value) throw new Error(`${arg} 需要提供数据库名称`);
        options.database = value;
        index += 1;
        break;
      }
      case '--collection': {
        const value = argv[index + 1];
        if (!value) throw new Error(`${arg} 需要提供集合名称`);
        options.collection = value;
        index += 1;
        break;
      }
      case '--help':
      case '-h':
        options.help = true;
        break;
      default:
        throw new Error(`未知参数: ${arg}`);
    }
  }

  return options;
}

function toDocument(config: InstrumentConfig): InstrumentDocument {
  const items = config.items.map((id) => ({
    id,
    dimensions: config.dimensionMap.get(id) ?? [],
    reverse: config.reverseSet.has(id)
  }));

  return {
    code: config.code,
    name: config.name,
    version: config.version,
    algorithmVersion: config.algorithmVersion,
    responseRange: config.responseRange,
    standardScore: config.standardScore,
    severityBasis: config.severityBasis,
    severityRounding: config.severityRounding,
    severityBands: config.severityBands,
    metadata: config.metadata,
    items,
    updatedAt: new Date()
  };
}

function printUsage() {
  console.log(`用法: pnpm ts-node scripts/bootstrap_instruments.ts [选项]\n\n选项:\n  --dry-run            仅打印将写入的文档，不连接数据库\n  --database <name>    指定数据库名称 (默认: assessments)\n  --collection <name>  指定集合名称 (默认: instrument_catalog)\n  --help               显示本帮助信息`);
}

async function main() {
  const options = parseOptions(process.argv.slice(2));

  if (options.help) {
    printUsage();
    process.exit(0);
  }

  const documents = SUPPORTED_CODES.map((code) => toDocument(loadInstrumentConfig(code)));

  if (options.dryRun) {
    console.log(
      JSON.stringify(
        {
          dryRun: true,
          database: options.database,
          collection: options.collection,
          documents
        },
        null,
        2
      )
    );
    return;
  }

  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error('请在环境变量中提供 MONGODB_URI');
  }

  const client = new MongoClient(uri);

  try {
    await client.connect();
    const collection = client.db(options.database).collection<InstrumentDocument>(options.collection);

    for (const doc of documents) {
      await collection.updateOne(
        { code: doc.code },
        {
          $set: {
            ...doc,
            updatedAt: new Date()
          }
        },
        { upsert: true }
      );
      console.log(`已同步 ${doc.code} (${doc.version})`);
    }
  } finally {
    await client.close();
  }
}

main().catch((error) => {
  console.error('同步量表配置失败', error);
  process.exit(1);
});
