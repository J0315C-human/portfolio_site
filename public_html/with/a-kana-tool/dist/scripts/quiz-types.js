export const kanaCategories = ['gojuon', 'dakuon', 'combo', 'extended'];
export function isScript(value) {
    return value === 'hiragana' || value === 'katakana';
}
export function isQuizMode(value) {
    return value === 'character' || value === 'word';
}
export function isKanaCategory(value) {
    return kanaCategories.some(category => category === value);
}
//# sourceMappingURL=quiz-types.js.map