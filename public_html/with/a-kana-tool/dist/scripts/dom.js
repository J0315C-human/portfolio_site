export function byId(id, elementType = HTMLElement) {
    const element = document.getElementById(id);
    if (!(element instanceof elementType))
        throw new Error(`Missing or invalid element #${id}`);
    return element;
}
export function findElement(selector, root = document) {
    const element = root.querySelector(selector);
    if (!(element instanceof HTMLElement))
        throw new Error(`Missing element ${selector}`);
    return element;
}
//# sourceMappingURL=dom.js.map