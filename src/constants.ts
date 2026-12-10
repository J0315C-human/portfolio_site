import Globals from './globals';
import { pattern0Palette } from './patterns/palettes';

const { colors, rowShades: colorMatrix } = pattern0Palette;
const _nVariations = 19;

const getColorVariation = (colorIdx: number, row: number, g: Globals) => {
  if (colorIdx === 0 || colorIdx > 6) {
    return colors[0];
  }
  const pos = (g.nRows - row) / g.nRows;
  return colorMatrix[colorIdx - 1][Math.round(pos * _nVariations - 1)]
}

/* RGBA versions:
rgba(16, 22, 21, 0.9)
rgba(123, 98, 45, 0.9)
rgba(41, 80, 109, 0.9)
rgba(78, 122, 153, 0.9)
rgba(109, 87, 135, 0.9)
rgba(74, 53, 70, 0.9)
*/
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