type SavedItemType = 'animation' | 'grid';

const storageKey = (type: SavedItemType, name: string) => `editor:${type}:${name}`;

export function saveEditorItem(type: SavedItemType, name: string, value: string) {
  window.localStorage.setItem(storageKey(type, name), value);
}

// Keep the snapshot in memory until the editor discards the rescue action.
export function saveWithRescue(type: SavedItemType, name: string, value: string) {
  const key = storageKey(type, name);
  const previous = window.localStorage.getItem(key);
  saveEditorItem(type, name, value);

  return () => {
    if (window.localStorage.getItem(key) !== value) {
      window.alert('This save changed elsewhere. The newer version has been kept.');
      return;
    }
    if (previous === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, previous);
  };
}

export function loadEditorItem<T>(
  type: SavedItemType,
  name: string,
  decode: (value: string) => T
): T | undefined {
  const key = storageKey(type, name);
  const stored = window.localStorage.getItem(key);
  const value = stored === null ? window.localStorage.getItem(name) : stored;

  if (value === null) {
    window.alert(`No saved ${type} named "${name}".`);
    return undefined;
  }

  let result: T;
  try {
    result = decode(value);
  } catch (error) {
    window.alert(`The saved item "${name}" is not a valid ${type}.`);
    return undefined;
  }

  // Copy valid legacy entries into their new namespace without removing the originals.
  if (stored === null) {
    try {
      saveEditorItem(type, name, value);
    } catch (error) {
      console.warn(`Could not migrate the saved ${type} "${name}".`, error);
    }
  }
  return result;
}

export function decodeGrid(value: string): number[][] {
  const grid = JSON.parse(value);
  if (
    !Array.isArray(grid) ||
    grid.length === 0 ||
    !Array.isArray(grid[0]) ||
    grid[0].length === 0 ||
    !grid.every(
      (row) =>
        Array.isArray(row) &&
        row.length === grid[0].length &&
        row.every((color) => Number.isInteger(color) && color >= 0 && color <= 9)
    )
  ) {
    throw new Error('Invalid grid');
  }
  return grid;
}
