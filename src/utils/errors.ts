export interface ErrorDetails {
  readonly errorCode?: string | number;
  readonly errorMessage?: string;
  readonly errorModel?: string;
  readonly errorName?: string;
  readonly errorStack?: string;
  readonly errorStatus?: string | number;
}

export function createIncidentId(prefix = 'err'): string {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).slice(2, 8);

  return `${prefix}_${timestamp}_${random}`;
}

export function describeUnknownError(error: unknown): ErrorDetails {
  if (error instanceof Error) {
    return {
      errorMessage: error.message,
      errorName: error.name,
      ...(error.stack ? { errorStack: error.stack } : {}),
      ...readRecordField(error as Error & Record<string, unknown>, 'code', 'errorCode'),
      ...readRecordField(error as Error & Record<string, unknown>, 'model', 'errorModel'),
      ...readRecordField(error as Error & Record<string, unknown>, 'status', 'errorStatus'),
    };
  }

  if (typeof error === 'object' && error !== null) {
    const record = error as Record<string, unknown>;

    return {
      ...readRecordField(record, 'code', 'errorCode'),
      ...readRecordField(record, 'message', 'errorMessage'),
      ...readRecordField(record, 'model', 'errorModel'),
      ...readRecordField(record, 'name', 'errorName'),
      ...readRecordField(record, 'status', 'errorStatus'),
    };
  }

  return { errorMessage: String(error) };
}

function readRecordField(
  record: Record<string, unknown>,
  sourceKey: string,
  targetKey: keyof ErrorDetails,
): ErrorDetails {
  const value = record[sourceKey];

  if (typeof value !== 'string' && typeof value !== 'number') {
    return {};
  }

  return { [targetKey]: value };
}
