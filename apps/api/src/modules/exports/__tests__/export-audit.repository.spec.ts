import { describe, expect, beforeEach, test, vi } from 'vitest';
import { ExportAuditRepository } from '../export-audit.repository';
import type { PrismaService } from '../../../database/prisma.service';

const createMock = vi.fn();
const findManyMock = vi.fn();

const prismaMock = {
  exportAuditLog: {
    create: createMock,
    findMany: findManyMock,
  },
} as unknown as PrismaService;

describe('ExportAuditRepository', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('logExport 应写入审计日志', async () => {
    const repo = new ExportAuditRepository(prismaMock);
    const timestamp = new Date('2025-09-23T10:00:00Z');
    const payload = {
      executedAt: timestamp,
      executedBy: 'tester',
      rangeStart: new Date('2025-08-01T00:00:00Z'),
      rangeEnd: new Date('2025-08-31T23:59:59Z'),
      recordCount: 3,
      outputPaths: ['/tmp/export.csv'] as [string, ...string[]],
      checksum: 'abc123',
    };

    const expected = { id: 'audit-1', ...payload };
    createMock.mockResolvedValueOnce(expected);

    const result = await repo.logExport(payload);

    expect(createMock).toHaveBeenCalledWith({
      data: {
        executedAt: payload.executedAt,
        executedBy: payload.executedBy,
        rangeStart: payload.rangeStart,
        rangeEnd: payload.rangeEnd,
        recordCount: payload.recordCount,
        outputPaths: payload.outputPaths,
        checksum: payload.checksum,
        notes: undefined,
      },
    });
    expect(result).toEqual(expected);
  });

  test('logExport 缺少输出路径时抛错', async () => {
    const repo = new ExportAuditRepository(prismaMock);

    await expect(
      repo.logExport({
        executedBy: 'tester',
        rangeStart: new Date(),
        rangeEnd: new Date(),
        recordCount: 0,
        outputPaths: [],
        checksum: 'oops',
      } as never)
    ).rejects.toThrowError(/outputPaths/);
  });

  test('findRecent 按时间倒序查询', async () => {
    const repo = new ExportAuditRepository(prismaMock);
    findManyMock.mockResolvedValueOnce([]);

    await repo.findRecent(5);

    expect(findManyMock).toHaveBeenCalledWith({
      orderBy: { executedAt: 'desc' },
      take: 5,
    });
  });
});
