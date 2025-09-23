#!/usr/bin/env tsx
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { exit } from 'node:process';
import { PrismaClient } from '@prisma/client';
import { scoreInstrument, type InstrumentCode } from '../packages/scoring/src';
import { z } from 'zod';

const cliSchema = z.object({
  start: z.coerce.date().default(() => new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)),
  end: z.coerce.date().default(() => new Date()),
  format: z.enum(['csv', 'json', 'both']).default('csv'),
  outputDir: z.string().min(1),
  dryRun: z.boolean().default(false),
});

type CliOptions = z.infer<typeof cliSchema>;

const prisma = new PrismaClient();

interface ExportRecord {
  submissionId: string;
  anonymousCode: string;
  instrumentCode: InstrumentCode;
  instrumentVersion: string;
  submittedAt: Date | null;
  rawScore: number;
  standardScore?: number;
  dimensionScores: Record<string, number>;
  severityLevel?: string;
  responses: Record<string, number>;
  algorithmVersion: string;
  scoredAt?: Date;
  scoreOperator: string;
}

function parseArgs(argv: string[]): CliOptions {
  const initial = { dryRun: false } as Record<string, unknown>;

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    switch (arg) {
      case '--dry-run':
        initial.dryRun = true;
        break;
      case '--start':
        initial.start = argv[++index];
        break;
      case '--end':
        initial.end = argv[++index];
        break;
      case '--format':
        initial.format = argv[++index];
        break;
      case '--output-dir':
        initial.outputDir = argv[++index];
        break;
      default:
        if (arg.startsWith('--')) {
          throw new Error(`未知参数: ${arg}`);
        }
    }
  }

  if (!initial.outputDir) {
    throw new Error('缺少 --output-dir 参数');
  }

  return cliSchema.parse(initial);
}

async function fetchSubmissions(start: Date, end: Date) {
  return prisma.assessmentSubmission.findMany({
    where: {
      deletedAt: null,
      submittedAt: {
        gte: start,
        lte: end,
      },
    },
    include: {
      participant: true,
      scoreReport: true,
    },
  });
}

function toExportRecords(
  submissions: Awaited<ReturnType<typeof fetchSubmissions>>
): ExportRecord[] {
  return submissions.map((submission) => {
    const scoringResult = submission.scoreReport
      ? {
          instrumentCode: submission.instrumentCode as InstrumentCode,
          instrumentVersion: submission.instrumentVersion,
          rawScore: submission.scoreReport.rawScore,
          standardScore: submission.scoreReport.standardScore ?? undefined,
          dimensionScores: submission.scoreReport.dimensionScores as Record<string, number>,
          severityLevel: submission.scoreReport.severityLevel ?? undefined,
          algorithmVersion: submission.scoreReport.algorithmVersion,
          scoredAt: submission.scoreReport.scoredAt,
          scoreOperator: submission.scoreReport.scoredBy,
        }
      : scoreInstrument(submission.instrumentCode as InstrumentCode, {
          instrumentVersion: submission.instrumentVersion,
          responses: submission.responses as Record<string, number>,
        });

    return {
      submissionId: submission.id,
      anonymousCode: submission.participant.anonymousCode,
      instrumentCode: submission.instrumentCode as InstrumentCode,
      instrumentVersion: submission.instrumentVersion,
      submittedAt: submission.submittedAt,
      rawScore: scoringResult.rawScore,
      standardScore: scoringResult.standardScore,
      dimensionScores: scoringResult.dimensionScores,
      severityLevel: scoringResult.severityLevel,
      responses: submission.responses as Record<string, number>,
      algorithmVersion: scoringResult.algorithmVersion,
      scoredAt: submission.scoreReport?.scoredAt,
      scoreOperator: submission.scoreReport?.scoredBy ?? 'automated-script',
    };
  });
}

function buildCsv(records: ExportRecord[]): string {
  const headers = [
    'submission_id',
    'anonymous_code',
    'instrument_code',
    'instrument_version',
    'submitted_at',
    'raw_score',
    'standard_score',
    'dimension_scores',
    'severity_level',
    'algorithm_version',
    'score_operator',
  ];

  const lines = records.map((record) => {
    const dimensionScores = JSON.stringify(record.dimensionScores);
    return [
      record.submissionId,
      record.anonymousCode,
      record.instrumentCode,
      record.instrumentVersion,
      record.submittedAt ? formatIso(record.submittedAt) : '',
      record.rawScore,
      record.standardScore ?? '',
      dimensionScores,
      record.severityLevel ?? '',
      record.algorithmVersion,
      record.scoreOperator,
    ]
      .map((value) => (typeof value === 'string' ? `"${value.replace(/"/g, '""')}"` : value))
      .join(',');
  });

  return [headers.join(','), ...lines].join('\n');
}

function buildJson(records: ExportRecord[]): string {
  return JSON.stringify(
    records.map((record) => ({
      ...record,
      submittedAt: record.submittedAt ? formatIso(record.submittedAt) : undefined,
    })),
    null,
    2
  );
}

function formatIso(date: Date): string {
  return date.toISOString().replace(/\.\d{3}Z$/, 'Z');
}

function writeOutputs(format: CliOptions['format'], outputDir: string, records: ExportRecord[]) {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  mkdirSync(outputDir, { recursive: true });

  const absoluteDir = resolve(outputDir);
  const outputs: string[] = [];

  if (format === 'csv' || format === 'both') {
    const csvPath = join(absoluteDir, `assessments-${timestamp}.csv`);
    writeFileSync(csvPath, buildCsv(records), 'utf8');
    outputs.push(csvPath);
  }

  if (format === 'json' || format === 'both') {
    const jsonPath = join(absoluteDir, `assessments-${timestamp}.json`);
    writeFileSync(jsonPath, buildJson(records), 'utf8');
    outputs.push(jsonPath);
  }

  return outputs;
}

function checksumForFiles(paths: string[]): string {
  const hash = createHash('sha256');
  paths.forEach((path) => {
    hash.update(path);
  });
  return hash.digest('hex');
}

async function recordAudit(options: CliOptions, outputs: string[], records: ExportRecord[]) {
  if (options.dryRun) {
    return;
  }

  await prisma.exportAuditLog.create({
    data: {
      executedAt: new Date(),
      executedBy: process.env.EXPORT_OPERATOR ?? 'unknown',
      rangeStart: options.start,
      rangeEnd: options.end,
      recordCount: records.length,
      outputPaths: outputs,
      checksum: checksumForFiles(outputs),
      notes: undefined,
    },
  });
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.dryRun && !process.env.MONGODB_URI) {
    console.log(
      JSON.stringify(
        {
          dryRun: true,
          range: {
            start: formatIso(options.start),
            end: formatIso(options.end),
          },
          recordCount: 0,
        },
        null,
        2
      )
    );
    return;
  }

  if (!process.env.MONGODB_URI) {
    throw new Error('EXPORT_FAILED: 缺少 MONGODB_URI，无法连接数据库');
  }

  const submissions = await fetchSubmissions(options.start, options.end);
  const records = toExportRecords(submissions);

  if (options.dryRun) {
    console.log(
      JSON.stringify(
        {
          dryRun: true,
          range: {
            start: formatIso(options.start),
            end: formatIso(options.end),
          },
          recordCount: records.length,
        },
        null,
        2
      )
    );
    return;
  }

  const outputs = writeOutputs(options.format, options.outputDir, records);
  await recordAudit(options, outputs, records);

  console.log(
    JSON.stringify(
      {
        dryRun: false,
        records: outputs.length,
        outputPaths: outputs,
      },
      null,
      2
    )
  );
}

main()
  .catch((error) => {
    console.error(JSON.stringify({ error: (error as Error).message, code: 'EXPORT_FAILED' }));
    exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
