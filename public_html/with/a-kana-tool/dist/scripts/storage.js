export function isRecord(value) {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}
export function readStoredJson(key) {
    try {
        return JSON.parse(localStorage.getItem(key) ?? 'null');
    }
    catch {
        return null;
    }
}
//# sourceMappingURL=storage.js.map