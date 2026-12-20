import Globals from './globals';
import { pattern0Palette } from './patterns/palettes';

const { colors, rowShades } = pattern0Palette;

const getColorVariation = (colorIdx: number, row: number, g: Globals) => {
  const shades = rowShades[colorIdx];
  if (!shades) {
    return colors[0];
  }
  const pos = (g.nRows - row) / g.nRows;
  return shades[Math.max(0, Math.round(pos * shades.length - 1))];
}

const throttleScrollUpdatesMS = 80;
const timeoutScrollUpdatesMS = 80;
const tlMargin = 0;
const tlActiveArea = 1 - 2 * tlMargin;
const maxCols = 30;
const maxRows = 44;
const centerX = maxCols / 2;
const centerY = maxRows / 2;
// scale the canvas down for performance
const constants = {
  throttleScrollUpdatesMS,
  timeoutScrollUpdatesMS,
  colors,
  getColorVariation,
  tlMargin,
  tlActiveArea,
  triangleRelWidth: 101.8,
  triangleRelHeight: 58.3,
  minCols: 1,
  maxCols,
  maxRows,
  centerX,
  centerY,
  maxUndoChanges: 1500,
}

export const getCenterX = () => constants.centerX;
export const getCenterY = () => constants.centerY;
export default constants;