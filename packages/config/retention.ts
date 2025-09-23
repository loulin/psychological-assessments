const DAY_IN_MS = 24 * 60 * 60 * 1000;

export const DATA_RETENTION_DAYS = 30;
export const RETENTION_WINDOW_MS = DATA_RETENTION_DAYS * DAY_IN_MS;

export function getRetentionCutoff(reference = new Date()): Date {
  return new Date(reference.getTime() - RETENTION_WINDOW_MS);
}

export function isExpired(submittedAt: Date | string, reference = new Date()): boolean {
  const submissionDate = typeof submittedAt === 'string' ? new Date(submittedAt) : submittedAt;

  if (Number.isNaN(submissionDate.getTime())) {
    throw new Error('提供的时间无效，无法判断是否过期');
  }

  return submissionDate.getTime() < getRetentionCutoff(reference).getTime();
}

export function calculateDeletionWindow(reference = new Date()) {
  const cutoff = getRetentionCutoff(reference);
  return {
    rangeStart: new Date(0),
    rangeEnd: cutoff,
  };
}
