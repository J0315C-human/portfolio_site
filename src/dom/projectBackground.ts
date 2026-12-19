import EventChannel from '../editor/EventChannel';
import Globals from '../globals';
import Deserializer from '../editor/deserializer';
import Patterns from '../patterns';
import { pattern0 } from '../patterns/pattern0';
import { pattern0Palette } from '../patterns/palettes';
import Triangles from './triangles';
import { getAnimationRange } from './animationRange';

declare const ResizeObserver: {
  new (callback: () => void): { observe(target: Element): void };
};

export async function startProjectBackground(surface: HTMLElement) {
  const animationProgress = getAnimationRange(surface, 0.12);
  const palette = pattern0Palette.colors;
  const slug = surface.dataset.projectBackground;
  let pattern: string;
  try {
    const animation = await import(/* webpackChunkName: "project-[request]" */ `../patterns/projects/${slug}.ts`);
    pattern = animation.default || pattern0;
  } catch (error) {
    console.warn(`Could not load the background animation for ${slug}.`, error);
    return;
  }

  const globals = new Globals(true);
  globals.distortType = 'none';
  const events = new EventChannel(false);
  const triangles = new Triangles(globals, events);
  if (!triangles.canvasCtx) return;

  new Patterns(globals, events);
  new Deserializer(events, globals);

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const scroller = document.scrollingElement || document.documentElement;
  let pending = false;
  let initialized = false;
  let lastProgress = -1;

  const render = () => {
    pending = false;
    const width = surface.clientWidth;
    const height = surface.clientHeight;
    if (!width || !height) return;

    if (!initialized || width !== globals.pageWidth || height !== globals.pageHeight) {
      globals.pageWidth = width;
      globals.pageHeight = height;
      globals.getGlobalSizingFromWindow();
      triangles.initializeProjectCanvas(palette[0]);
      events.dispatch({
        type: 'load_animation_file_to_timeline',
        payload: { encodedSlug: pattern, palette }
      });
      lastProgress = -1;
      initialized = true;
    }

    const scrollRange = scroller.scrollHeight - scroller.clientHeight;
    const progress =
      reducedMotion.matches || scrollRange <= 0
        ? 0.25
        : Math.max(0, Math.min(1, scroller.scrollTop / scrollRange));
    if (progress === lastProgress) return;
    lastProgress = progress;

    const time = animationProgress(progress) * globals.tl.duration();
    globals.tl.time(time);
    triangles.drawCanvasTriangles();
    triangles.canvas.hidden = false;
  };

  const scheduleRender = () => {
    if (pending) return;
    pending = true;
    window.requestAnimationFrame(render);
  };

  window.addEventListener('scroll', scheduleRender, { passive: true });
  window.addEventListener('resize', scheduleRender);
  window.addEventListener('pageshow', scheduleRender);
  reducedMotion.addListener(scheduleRender);
  window.addEventListener('load', scheduleRender);
  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(scheduleRender).observe(document.body);
  }
  scheduleRender();
}
