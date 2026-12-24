export function createIncidentId(prefix = 'err') {
    const timestamp = Date.now().toString(36);
    const random = Math.random().toString(36).slice(2, 8);
    return `${prefix}_${timestamp}_${random}`;
}
export function describeUnknownError(error) {
    if (error instanceof Error) {
        return {
            errorMessage: error.message,
            errorName: error.name,
            ...(error.stack ? { errorStack: error.stack } : {}),
            ...readRecordField(error, 'code', 'errorCode'),
            ...readRecordField(error, 'model', 'errorModel'),
            ...readRecordField(error, 'status', 'errorStatus'),
        };
    }
    if (typeof error === 'object' && error !== null) {
        const record = error;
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
function readRecordField(record, sourceKey, targetKey) {
    const value = record[sourceKey];
    if (typeof value !== 'string' && typeof value !== 'number') {
        return {};
    }
    return { [targetKey]: value };
}
//# sourceMappingURL=errors.js.map