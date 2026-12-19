import Globals from '../globals';
import EventChannel from '../editor/EventChannel';
import constants from '../constants';
import { addPositionDistortion } from '../utils';

const svgNS = "http://www.w3.org/2000/svg";
const lPath = "M119.486 125.534L17.052 66.368l102.495-58.89-.06 118.056z";
const rPath = "M121.361 10.228l102.434 59.166-102.494 58.89.06-118.056z";

export interface CanvasTriangle {
  color: string;
  drawnColor: string;
  lastDraw: number;
  isLeft: boolean;
}

export default class Triangles {
  g: Globals;
  canvas: HTMLCanvasElement;
  canvasCtx: CanvasRenderingContext2D;
  canvasTriangles: CanvasTriangle[][];
  triangles: SVGElement[][];
  rootGroup: HTMLElement;
  eventChannel: EventChannel;
  colWidthCanvas: number;
  rowHeightCanvas: number;
  leftTrianglePath: { x: number, y: number }[];
  rightTrianglePath: { x: number, y: number }[];
  constructor(globals: Globals, eventChannel: EventChannel, canvas?: HTMLCanvasElement) {
    this.g = globals;
    this.rootGroup = document.getElementById("rootGroup");
    this.canvas = canvas || document.getElementById("canvas") as HTMLCanvasElement;
    this.canvasCtx = this.canvas.getContext('2d', { alpha: false });
    this.triangles = [];
    this.canvasTriangles = [];
    this.eventChannel = eventChannel;
    this.subscribeEvents();

  }

  private initCanvasSizing = () => {

    const _widthRatio = Math.sqrt(3);
    this.rowHeightCanvas = this.g.triHeight;
    this.colWidthCanvas = _widthRatio * this.rowHeightCanvas;
    this.rightTrianglePath = [
      { x: 0, y: this.rowHeightCanvas },
      { x: this.colWidthCanvas, y: 0 },
      { x: this.colWidthCanvas, y: this.rowHeightCanvas * 2 },
      { x: 0, y: this.rowHeightCanvas },
    ]

    this.leftTrianglePath = [
      { x: 0, y: 0 },
      { x: this.colWidthCanvas, y: this.rowHeightCanvas },
      { x: 0, y: this.rowHeightCanvas * 2 },
      { x: 0, y: 0 },
    ]
  }

  initialize = () => {
    if (this.g.renderType === 'svg') {
      this.setSvgSizing();
      this.createTriangles();
    } else {
      this.setSvgSizing(); // size svg because its overlay is used
      this.initCanvasSizing();
      this.setInitialCanvasSizing();
      this.createCanvasTriangles();
      window.requestAnimationFrame(this.onCanvasFrame);
    }
  }

  initializeProjectCanvas = (background: string) => {
    this.initCanvasSizing();
    this.setInitialCanvasSizing();
    this.createCanvasTriangles(background);
    this.canvasCtx.fillStyle = background;
    this.canvasCtx.fillRect(0, 0, this.canvas.width, this.canvas.height);
  };

  setSvgSizing = () => {
    const { pageHeight, pageWidth } = this.g;
    const rootGroup = this.rootGroup;
    rootGroup.style.width = `${pageWidth}px`;
    rootGroup.style.height = `${pageHeight}px`;
  }

  setInitialCanvasSizing = () => {
    const { pageHeight, pageWidth } = this.g;
    const canvas = this.canvas;
    canvas.width = Math.floor(pageWidth);
    canvas.height = Math.floor(pageHeight);
  }

  private getLeftTriangle = (x, y) => { return this.getTriangle(lPath, this.g.config.lTriConfig)(x, y); }
  private getRightTriangle = (x, y) => { return this.getTriangle(rPath, this.g.config.rTriConfig)(x, y); }

  private getTriangle = (path, config) => (x, y) => {
    const { scaleAll, triWidth, triHeight } = this.g;
    const { colors } = constants;

    const el = document.createElementNS(svgNS, "path");
    el.classList.add('triangle');
    el.setAttribute("d", path);
    el.setAttribute("fill", colors[0]);
    el.setAttribute("strokeWidth", '0');
    el.style.transform = `translate(${config.startX +
      x * triWidth}px,${config.startY + y * triHeight}px) scale(${scaleAll})`;
    return el;
  };

  private createTriangles = () => {
    const { nRows, nCols } = this.g;
    const group = this.rootGroup;
    while (group.firstChild) { group.removeChild(group.firstChild); };
    this.triangles = [];
    for (let j = 0; j < nRows; j++) {
      const row = [];
      for (let i = 0; i < nCols; i++) {
        const evenRow = j % 2 === 0;
        const evenCol = i % 2 === 0;
        const isLeft = evenRow ? evenCol : !evenCol;
        const tri = isLeft ? this.getRightTriangle(i, j) : this.getLeftTriangle(i, j);

        group.appendChild(tri);
        row.push(tri);
      }
      this.triangles.push(row);
    }
  }

  private createCanvasTriangles = (background = constants.colors[0]) => {
    const { nRows, nCols } = this.g;
    this.canvasTriangles = [];
    for (let j = 0; j < nRows; j++) {
      const row = [];
      for (let i = 0; i < nCols; i++) {
        const evenRow = j % 2 === 0;
        const evenCol = i % 2 === 0;
        const isLeft = evenRow ? evenCol : !evenCol;
        const canvasTriangle: CanvasTriangle = {
          isLeft, color: background, drawnColor: '', lastDraw: 0
        }
        row.push(canvasTriangle);
      }
      this.canvasTriangles.push(row);
    }
  }

  private fill = (payload: { j: number, i: number, color: string }) => this.triangles[payload.j][payload.i].setAttribute('fill', payload.color);

  private setOnPointerDown = (payload: { j: number, i: number, handler: (el: SVGElement) => (e: PointerEvent) => void }) => {
    const tri = this.triangles[payload.j][payload.i];
    tri.onpointerdown = payload.handler(tri);
  }

  private setOnPointerEnter = (payload: { j: number, i: number, handler: (el: SVGElement) => (e: PointerEvent) => void }) => {
    const tri = this.triangles[payload.j][payload.i];
    tri.onpointerenter = payload.handler(tri);
  }

  private applyElementToCall = (payload: { j: number, i: number, call: (el: SVGElement | CanvasTriangle) => void }) => {
    if (this.g.renderType === 'svg') {
      const tri = this.triangles[payload.j][payload.i];
      payload.call(tri);
    } else {
      const canvasTri = this.canvasTriangles[payload.j][payload.i];
      payload.call(canvasTri);
    }
  }

  private subscribeEvents = () => {
    this.eventChannel.subscribe('triangles_init', this.initialize);
    this.eventChannel.subscribe('triangle_call', this.applyElementToCall);
    // editor only:
    this.eventChannel.subscribe('triangle_fill', this.fill);
    this.eventChannel.subscribe('triangles_draw_grid', this.drawGrid);
    this.eventChannel.subscribe('triangle_set_onpointerdown', this.setOnPointerDown);
    this.eventChannel.subscribe('triangle_set_onpointerenter', this.setOnPointerEnter);
  }

  private drawGrid = (payload: { grid: number[][] }) => {
    payload.grid.forEach((row, j) => {
      row.forEach((colIdx, i) => {
        const color = constants.colors[colIdx];
        const el = this.triangles[j][i];
        el.setAttribute('fill', color);
      })
    })
  }

  drawCanvasTriangles = () => {
    const ctx = this.canvasCtx;
    const now = Date.now();
    const redrawTime = 200;
    this.canvasTriangles.forEach((row, j) => {
      row.forEach((tri, i) => {
        const startX = i * this.colWidthCanvas;
        const startY = (j - 1) * this.rowHeightCanvas;
        const diff = (now - tri.lastDraw);
        if (tri.color === tri.drawnColor && diff < redrawTime) return;
        ctx.lineWidth = 1;
        ctx.strokeStyle = tri.color;
        ctx.fillStyle = tri.color;
        if (tri.isLeft) {
          const { x: x0, y: y0 } = addPositionDistortion(startX + this.leftTrianglePath[0].x, startY + this.leftTrianglePath[0].y, this.colWidthCanvas, this.g);
          ctx.moveTo(Math.floor(x0), Math.floor(y0));
          ctx.beginPath();
          this.leftTrianglePath.forEach((point, n) => {
            if (n === 0) return;
            const { x, y } = addPositionDistortion(startX + point.x, startY + point.y, this.colWidthCanvas, this.g);
            ctx.lineTo(
              Math.floor(x), 
              Math.floor(y))
          });
        } else {
          const { x: x0, y: y0 } = addPositionDistortion(startX + this.rightTrianglePath[0].x, startY + this.rightTrianglePath[0].y, this.colWidthCanvas, this.g);
          ctx.moveTo(Math.floor(x0), Math.floor(y0));
          ctx.beginPath();
          this.rightTrianglePath.forEach((point, n) => {
            if (n === 0) return;
            const { x, y } = addPositionDistortion(startX + point.x, startY + point.y, this.colWidthCanvas, this.g);
            ctx.lineTo(
              Math.floor(x), 
              Math.floor(y))
          });
        }
        ctx.closePath();
        ctx.fill();
        tri.drawnColor = tri.color;
        tri.lastDraw = now;
      })
    })
  }

  private onCanvasFrame = () => {
    this.drawCanvasTriangles();
    window.requestAnimationFrame(this.onCanvasFrame);
  }
}
