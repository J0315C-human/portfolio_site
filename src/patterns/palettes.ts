const baseColors = [
  '#101615',
  '#5a4a23',
  '#24445b',
  '#3c5f78',
  '#544566',
  '#3e2f3c',
  '#142735',
  '#2b270d',
  '#173c36',
  '#081e1a',
];

// Median tint strengths fitted to the original six gradients.
const green = [0, 255, 0];
const rose = [255, 0, 102];

function createRowShades(base: string, colorIndex: number): string[] {
  const rgb = [1, 3, 5].map(offset => parseInt(base.slice(offset, offset + 2), 16));

  function tint(target: number[], amount: number) {
    const channels = rgb.map((value, index) => {
      const mixed = Math.round(value + (target[index] - value) * amount);
      return (mixed < 16 ? '0' : '') + mixed.toString(16);
    });
    return '#' + channels.join('');
  }

  return Array.from({ length: 19 }, (_, index) => {
    if (colorIndex === 0) return base; // Meant as the universal BG color: black
    if (index < 6) return tint(green, 0.104 * (6 - index) / 6);
    if (index > 11) return tint(rose, 0.122 * (index - 11) / 7);
    return base;
  });
}

export const sitePalette = {
  colors: baseColors,
  rowShades: baseColors.map(createRowShades),
};
