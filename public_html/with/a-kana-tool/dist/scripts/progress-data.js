import { fontOptions } from './quiz-fonts.js';
import { isQuizMode, isScript } from './quiz-types.js';
import { isRecord, readStoredJson } from './storage.js';
function isMistake(value) {
    return isRecord(value) && isQuizMode(value.mode) && isScript(value.script) &&
        typeof value.kana === 'string' && typeof value.answer === 'string' &&
        typeof value.expected === 'string' && typeof value.time === 'number';
}
function isResponse(value) {
    return isRecord(value) && isQuizMode(value.mode) && isScript(value.script) &&
        typeof value.prompt === 'string' && typeof value.answer === 'string' &&
        typeof value.correct === 'boolean' && typeof value.timeToAnswer === 'number' &&
        Array.isArray(value.symbols) && value.symbols.length > 0 &&
        value.symbols.every((symbol) => typeof symbol === 'string');
}
function readSummary(value) {
    const data = isRecord(value) ? value : {};
    const stats = {};
    if (isRecord(data.stats)) {
        for (const [kana, counts] of Object.entries(data.stats)) {
            if (isRecord(counts) && typeof counts.correct === 'number' && typeof counts.total === 'number') {
                stats[kana] = { correct: counts.correct, total: counts.total };
            }
        }
    }
    return {
        stats,
        attempts: typeof data.attempts === 'number' ? data.attempts : 0,
        correct: typeof data.correct === 'number' ? data.correct : 0,
        streak: typeof data.streak === 'number' ? data.streak : 0,
        best: typeof data.best === 'number' ? data.best : 0,
        history: Array.isArray(data.history) ? data.history.filter(isMistake) : []
    };
}
export function readProgress(key) {
    const saved = readStoredJson(key);
    const data = isRecord(saved) ? saved : {};
    const byScript = isRecord(data.byScript) ? data.byScript : {};
    return {
        ...readSummary(data),
        byScript: {
            hiragana: readSummary(byScript.hiragana),
            katakana: readSummary(byScript.katakana)
        },
        analysis: data.analysis,
        responses: Array.isArray(data.responses) ? data.responses.filter(isResponse).map(response => ({
            ...response,
            font: typeof response.font === 'string' && fontOptions.has(response.font) ? response.font : null
        })) : []
    };
}
//# sourceMappingURL=progress-data.js.map