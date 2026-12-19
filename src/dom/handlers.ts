import Globals from "../globals";
import constants from "../constants";
import { getAnimationRange } from './animationRange';

const outer = document.getElementById("outer");
const svgRootGroup = document.getElementById("rootGroup");
const canvas = document.getElementById("canvas") as HTMLCanvasElement;

export default class WindowHandler {
  g: Globals;
  tid: number;
  private animationProgress = getAnimationRange(outer, constants.tlMargin, 1 - constants.tlMargin);
  constructor(globals: Globals) {
    this.g = globals;
    this.tid = 0;
  }
  // stretch background to fit resized screen
  private resizeHandler = () => {
    const newWidth = outer.clientWidth;
    const newHeight = outer.clientHeight;
    const hRatio = newWidth / this.g.pageWidth;
    const vRatio = newHeight / this.g.pageHeight;
    svgRootGroup.style.transform = `scale(${hRatio}, ${vRatio})`;
    canvas.style.transform = `scale(${hRatio}, ${vRatio})`;
  };

  // set scroll handler
  private scrollHandler = () => {
    const { tl, scrollPos } = this.g;
    tl.time(this.animationProgress(scrollPos) * tl.duration());
  };

  private scrollHandlerThrottled = (e: any) => {
    const { lastUpdate } = this.g;
    window.clearTimeout(this.tid);
    const now = Date.now();
    const sinceLastUpdate = now - lastUpdate;
    if (sinceLastUpdate < constants.throttleScrollUpdatesMS) {
      this.tid = window.setTimeout(() => {
        this.scrollHandlerThrottled(e);
      }, constants.timeoutScrollUpdatesMS);
      return;
    }
    this.g.lastUpdate = now;
    const scrollRange = e.target.scrollHeight - e.target.clientHeight;
    // Mobile overscroll can report positions outside the scrollable range.
    this.g.scrollPos =
      scrollRange <= 0 ? 0 : Math.max(0, Math.min(1, e.target.scrollTop / scrollRange));
    // kick off all the expensive rendering in a RAF
    window.requestAnimationFrame(this.scrollHandler);
  };

  setScrollAndResizeHandlers = () => {
    const scroller = document.getElementById("scrollOuter");
    scroller.onscroll = this.scrollHandlerThrottled;
    this.scrollHandlerThrottled({ target: scroller });
    window.onresize = this.resizeHandler;
  }

  setResizeHandler = () => {
    window.onresize = this.resizeHandler;
  }
}
