import Globals from '../globals';
import { Position, ColoredPosition, getCursor } from '../patterns/cursorTypes';

export default class Selection {
  private selected = new Map<string, Position>();
  private copied: ColoredPosition[] = [];
  private outline = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  private anchorParity: number;
  hover: Position;
  private stroke: { pointerId: number; adding: boolean; last: Position };

  constructor(private group: HTMLElement, private globals: Globals) {
    this.outline.id = 'editor-selection';
    group.addEventListener('pointerleave', () => {
      this.hover = undefined;
      if (this.stroke) this.stroke.last = undefined;
    });
    const endStroke = (event: PointerEvent) => {
      if (this.stroke && this.stroke.pointerId === event.pointerId) this.stroke = undefined;
    };
    window.addEventListener('pointerup', endStroke);
    window.addEventListener('pointercancel', endStroke);
    window.addEventListener('blur', () => this.stroke = undefined);
    group.addEventListener('contextmenu', event => {
      if (event.ctrlKey) event.preventDefault();
    });
  }

  handlePointer(event: PointerEvent, j: number, i: number, entering: boolean) {
    this.hover = { j, i };
    if (!entering) {
      this.stroke = undefined;
      if (!event.ctrlKey && !event.metaKey) return false;
      this.stroke = {
        pointerId: event.pointerId,
        adding: !this.selected.has(`${j},${i}`),
        last: this.hover
      };
    }

    const stroke = this.stroke;
    if (!stroke || stroke.pointerId !== event.pointerId) return event.ctrlKey || event.metaKey;
    if (entering && !event.buttons) {
      this.stroke = undefined;
      return true;
    }

    // Fast pointer movement can skip triangles along a row or column.
    const last = stroke.last;
    if (last && (last.j === j || last.i === i)) {
      const steps = Math.max(Math.abs(i - last.i), Math.abs(j - last.j));
      for (let step = 1; step < steps; step++) {
        this.setSelected(last.j + Math.sign(j - last.j) * step,
          last.i + Math.sign(i - last.i) * step, stroke.adding);
      }
    }
    this.setSelected(j, i, stroke.adding);
    stroke.last = this.hover;
    this.draw();
    return true;
  }

  private setSelected(j: number, i: number, adding: boolean) {
    const key = `${j},${i}`;
    if (!adding) this.selected.delete(key);
    else if (!this.selected.has(key)) this.selected.set(key, { j, i });
  }

  get hasSelection() {
    return this.selected.size > 0;
  }

  get canPaste() {
    return !!this.hover && this.copied.length > 0;
  }

  clear() {
    this.stroke = undefined;
    this.selected.clear();
    this.outline.remove();
  }

  draw() {
    if (!this.selected.size) {
      this.outline.remove();
      return;
    }
    const { triWidth, triHeight } = this.globals;
    const edges: string[] = [];
    this.selected.forEach(({ j, i }) => {
      const pointsRight = (j + i) % 2 === 0;
      const base = (pointsRight ? i : i + 1) * triWidth;
      const tip = (pointsRight ? i + 1 : i) * triWidth;
      const top = `${base},${(j - 1) * triHeight}`;
      const bottom = `${base},${(j + 1) * triHeight}`;
      const point = `${tip},${j * triHeight}`;
      const side = pointsRight ? i - 1 : i + 1;
      if (!this.selected.has(`${j - 1},${i}`)) edges.push(`M${top}L${point}`);
      if (!this.selected.has(`${j + 1},${i}`)) edges.push(`M${bottom}L${point}`);
      if (!this.selected.has(`${j},${side}`)) edges.push(`M${top}L${bottom}`);
    });
    this.outline.setAttribute('d', edges.join(''));
    this.group.appendChild(this.outline);
  }

  copy(grid: number[][]) {
    const cells = Array.from(this.selected.values());
    if (!cells.length) return;
    const anchor = cells[0];
    this.anchorParity = (anchor.i + anchor.j) % 2;
    this.copied = cells.map(({ j, i }) => ({
      j: j - anchor.j,
      i: i - anchor.i,
      color: grid[j][i]
    }));
  }

  paste(): ColoredPosition[] {
    if (!this.hover || !this.copied.length) return [];
    const { i, j } = this.hover;
    // Reflect across the anchor when the destination triangle faces the other way.
    const sign = (i + j) % 2 === this.anchorParity ? 1 : -1;
    return getCursor('select', j, i, this.copied, sign);
  }
}
