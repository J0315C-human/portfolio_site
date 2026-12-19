import { ColorPropsPlugin } from 'gsap/ColorPropsPlugin';
import Globals from '../globals';
import EventChannel from '../editor/EventChannel';
import Deserializer from '../editor/deserializer';
import Patterns from '../patterns';
import { pattern0 } from '../patterns/pattern0';
import { pattern0Palette } from '../patterns/palettes';
import Triangles from './triangles';
import { getAnimationRange } from './animationRange';
import { addPositionDistortion } from '../utils';

// Each triangle fades as the horizontal swipe passes its center.
const swipeFade = 0.56 * (2 / 3);

export interface PageAnimation {
  slug: string;
  progress: (scrollProgress: number) => number;
}

export function readPageAnimation(surface: HTMLElement): PageAnimation {
  const slug = surface.dataset.projectBackground || '';
  return { slug, progress: getAnimationRange(surface, slug ? 0.12 : 0) };
}

async function loadPattern(slug: string): Promise<string> {
  if (!slug) return pattern0;
  const module = await import(/* webpackChunkName: "project-[request]" */ `../patterns/projects/${slug}.ts`);
  return module.default || pattern0;
}

class BackgroundTimeline {
  globals: Globals;
  triangles: Triangles;
  canvas: HTMLCanvasElement;
  private events: EventChannel;
  private lastProgress = -1;

  constructor(public slug: string, private pattern: string) {
    this.canvas = document.createElement('canvas');
    this.globals = new Globals(true);
    this.events = new EventChannel(false);
    this.triangles = new Triangles(this.globals, this.events, this.canvas);
    new Patterns(this.globals, this.events);
    new Deserializer(this.events, this.globals);
    this.resize();
  }

  resize() {
    const surface = document.getElementById('outer');
    this.globals.pageWidth = surface.clientWidth;
    this.globals.pageHeight = surface.clientHeight;
    this.globals.getGlobalSizingFromWindow();
    this.triangles.initializeProjectCanvas(pattern0Palette.colors[0]);
    this.events.dispatch({
      type: 'load_animation_file_to_timeline',
      payload: {
        encodedSlug: this.pattern,
        palette: this.slug ? pattern0Palette.colors : undefined
      }
    });
    this.lastProgress = -1;
  }

  render(progress: number) {
    if (progress === this.lastProgress) return;
    this.globals.tl.time(progress * this.globals.tl.duration());
    this.triangles.drawCanvasTriangles();
    this.lastProgress = progress;
  }

  destroy() {
    this.globals.tl.kill();
  }
}

export class SiteBackground {
  private canvas = document.getElementById('canvas') as HTMLCanvasElement;
  private ctx = this.canvas.getContext('2d', { alpha: false });
  private active: BackgroundTimeline;
  private next: BackgroundTimeline;
  private turning = false;
  private colorPairs: { from: number[]; to: number[]; start: number }[][];
  private reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  constructor(private animation: PageAnimation, private scroller: HTMLElement) {}

  async initialize() {
    this.active = new BackgroundTimeline(
      this.animation.slug,
      await loadPattern(this.animation.slug)
    );
    this.resizeCanvas();
    this.render();
  }

  private resizeCanvas() {
    this.canvas.width = this.active.canvas.width;
    this.canvas.height = this.active.canvas.height;
  }

  private scrollProgress(animation: PageAnimation, scroller: HTMLElement) {
    const range = scroller.scrollHeight - scroller.clientHeight;
    const progress = this.reducedMotion.matches
      ? 0.25
      : range <= 0
        ? 0
        : Math.max(0, Math.min(1, scroller.scrollTop / range));
    return animation.progress(progress);
  }

  render = () => {
    if (!this.active || this.turning) return;
    this.active.render(this.scrollProgress(this.animation, this.scroller));
    this.ctx.drawImage(this.active.canvas, 0, 0);
    this.canvas.hidden = false;
  };

  resize = () => {
    if (!this.active || this.turning) return;
    this.active.resize();
    this.resizeCanvas();
    this.render();
  };

  async prepare(animation: PageAnimation) {
    if (animation.slug === this.active.slug) return;
    const pattern = await loadPattern(animation.slug);
    this.next = new BackgroundTimeline(animation.slug, pattern);
  }

  cancelPreparation() {
    if (this.next) this.next.destroy();
    this.next = undefined;
  }

  begin(animation: PageAnimation, scroller: HTMLElement, direction: number) {
    if (
      this.active.canvas.width !== document.getElementById('outer').clientWidth ||
      this.active.canvas.height !== document.getElementById('outer').clientHeight
    ) {
      this.resize();
    }
    this.render();
    this.turning = true;
    const targetProgress = this.scrollProgress(animation, scroller);
    const target = this.next || this.active;
    if (
      target.canvas.width !== this.active.canvas.width ||
      target.canvas.height !== this.active.canvas.height
    ) {
      target.resize();
    }

    const parseColor = (ColorPropsPlugin as any).parseColor as (color: string) => number[];
    const triangles = this.active.triangles;
    const globals = this.active.globals;

    // Capture the outgoing colors before seeking, including when the pages share a timeline.
    const outgoingColors = triangles.canvasTriangles.map((row) =>
      row.map((triangle) => parseColor(triangle.color))
    );
    target.render(targetProgress);
    this.colorPairs = triangles.canvasTriangles.map((row, j) =>
      row.map((triangle, i) => {
        const centroidX = (i + (triangle.isLeft ? 1 / 3 : 2 / 3)) * triangles.colWidthCanvas;
        const centroidY = j * triangles.rowHeightCanvas;
        const center = addPositionDistortion(
          centroidX,
          centroidY,
          triangles.colWidthCanvas,
          globals
        );
        const position = Math.max(0, Math.min(1, center.x / globals.pageWidth));
        const start = (direction > 0 ? position : 1 - position) * (1 - swipeFade);
        return {
          from: outgoingColors[j][i],
          to: parseColor(target.triangles.canvasTriangles[j][i].color),
          start
        };
      })
    );
  }

  turn(progress: number) {
    // The grid geometry is shared by every page, so only triangle colors change.
    const triangles = this.active.triangles;
    triangles.canvasCtx.fillStyle = pattern0Palette.colors[0];
    triangles.canvasCtx.fillRect(0, 0, this.active.canvas.width, this.active.canvas.height);
    triangles.canvasTriangles.forEach((row, j) => {
      row.forEach((triangle, i) => {
        const { from, to, start } = this.colorPairs[j][i];
        const local = Math.max(0, Math.min(1, (progress - start) / swipeFade));
        const blend = local * local * (3 - 2 * local);
        const channels = from
          .slice(0, 3)
          .map((value, channel) => Math.round(value + (to[channel] - value) * blend));
        triangle.color = `rgb(${channels.join(',')})`;
        triangle.drawnColor = '';
      });
    });
    triangles.drawCanvasTriangles();
    this.ctx.drawImage(this.active.canvas, 0, 0);
  }

  finish(animation: PageAnimation, scroller: HTMLElement) {
    if (this.next) {
      this.active.destroy();
      this.active = this.next;
      this.next = undefined;
    }
    this.colorPairs = undefined;
    this.animation = animation;
    this.scroller = scroller;
    this.turning = false;
    if (
      this.active.canvas.width !== document.getElementById('outer').clientWidth ||
      this.active.canvas.height !== document.getElementById('outer').clientHeight
    ) {
      this.resize();
    } else {
      this.render();
    }
  }
}
