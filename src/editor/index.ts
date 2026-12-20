import { FrameWithGrid, TweenBlockWithCoords, TimingFunctionName } from './typings';
import UIControls from './uiControls';
import EventChannel from './EventChannel';
import { gridCopy, retileGrid } from '../utils';
import { decodeGrid, loadEditorItem, saveWithRescue } from './storage';
import serializer from './serializer';
import Globals from '../globals';
import Elements from './elements';
import TweenBlocks from './tweenBlocks';
import UndoQueue from './undoQueue';
import { getTimingFunction } from '../patterns/timingFunctions';
import Selection from './selection';
import { ColoredPosition, getCursor, getFillRegion } from '../patterns/cursorTypes';
import constants from '../constants';
/* What this class does:
-Keeps track of past frames from animation
-keeps track of current frame:
  -colors
  -timing
  -draw state
*/
const timingFuncNames = [
  "none",
  "swipe_right_slow",
  "swipe_right",
  "swipe_right_fast",
  "swipe_left_slow",
  "swipe_left",
  "swipe_left_fast",
  "diag_1",
  "diag_2",
  "diag_3",
  "diag_4",
  "rand",
  "rand_swipe",
  "center",
  "thing",
]
class Editor {
  // for storing previous frames
  frames: FrameWithGrid[];
  // for tracking the Current Editing Frame
  triColors: number[][];
  elapsed: number;
  tweenBlocks: TweenBlocks;
  // for saving changes to be undone with "undo"
  undoQueue: UndoQueue;
  elements: Elements;
  uiControls: UIControls;
  eventChannel: EventChannel;
  g: Globals;
  isPlaying: boolean;
  private selection: Selection;
  private rescueAnimation: () => void;
  private rescueGrid: () => void;
  constructor(eventChannel: EventChannel, elements: Elements, globals: Globals) {
    this.selection = new Selection(elements.rootSvgGroup, globals);
    this.uiControls = new UIControls(eventChannel, elements, globals);
    this.undoQueue = new UndoQueue();
    this.eventChannel = eventChannel;
    this.g = globals;
    this.elements = elements;
    this.isPlaying = false;
    this.triColors = [];
    this.frames = [];
    this.setElapsed(0);
    this.tweenBlocks = new TweenBlocks(this.g);
  }

  initialize = () => {
    this.eventChannel.dispatch({ type: 'triangles_init' });
    this.uiControls.initialize();
    this.setInitialState();
    this.setBtnHandlers();
    this.setUIHandlers();
    this.setKeyHandlers();
    this.setTriangleHandlers();
    this.setOtherEventHandlers();
    this.clearScrollContents();
  }

  public setElapsed = (elapsed: number) => {
    this.elapsed = elapsed;
    this.setElapsedDisplay(elapsed);
  }
  private setElapsedDisplay = (elapsed: number) => {
    const el = this.elements.divCurrentTime;
    const curText = el.textContent;
    const newText = elapsed.toFixed(3);
    if (curText !== newText) {
      this.elements.divCurrentTime.textContent = newText;
    }
  }

  private clearScrollContents = () => {
    const el = document.getElementById('scrollOuter');
    if (el)
      el.innerHTML = "";
  }

  private setBtnHandlers = () => {
    const ec = this.eventChannel;
    const uiState = this.uiControls.state;
    ec.subscribe('btnUndo', this.undo);
    ec.subscribe('btnFrame', () => this.stashFrame(false));
    ec.subscribe('btnPlay', this.play);
    ec.subscribe('btnRestart', this.restart);
    ec.subscribe('btnSave', this.save);
    ec.subscribe('btnLoad', this.load);
    ec.subscribe('btnRecolor', this.recolor);
    ec.subscribe('btnRandom', this.random);
    ec.subscribe('btnShowFrameTiming', () => this.uiControls.switchFrameTimingVisibility());
    ec.subscribe('btnCycle', this.cycleColors);
    ec.subscribe('btnSaveGrid', this.saveGrid);
    ec.subscribe('btnLoadGrid', () => {
      const savedGrid = loadEditorItem('grid', uiState.gridName, decodeGrid);
      if (!savedGrid) return;
      this.clearRescues();
      const grid = retileGrid(savedGrid, this.g.nRows, this.g.nCols);
      this.addUndoToOldTriangleGrid();
      for (let j = 0; j < this.g.nRows; j++) {
        for (let i = 0; i < this.g.nCols; i++) {
          this.setTriangleColor(j, i, grid[j][i]);
        }
      }
    });
    ec.subscribe('btnAddAnimation', () => {
      this.eventChannel.dispatch({
        type: 'add_animation_localstorage_to_editor',
        payload: { name: this.uiControls.state.animationName },
      })
    })
  }

  private setUIHandlers = () => {
    // update 'new' tweenblocks if this frame changes
    const ec = this.eventChannel;
    const uiState = this.uiControls.state;

    this.elements.inputAnimationName.addEventListener('input', this.clearAnimationRescue);
    this.elements.inputGridName.addEventListener('input', this.clearGridRescue);
    ec.subscribe('inputAnimationName', this.clearAnimationRescue);
    ec.subscribe('inputGridName', this.clearGridRescue);
    ec.subscribe('inputWait', this.updateCurrentFrameTiming);
    ec.subscribe('inputFade', this.updateCurrentFrameTiming);
    ec.subscribe('inputTiming', this.updateCurrentFrameTiming);

    ec.subscribe('setColor', (colIdx) => uiState.curColorIdx = colIdx);
    ec.subscribe('setAltColor', (colIdx) => uiState.curAltColorIdx = colIdx);
  }

  private setKeyHandlers = () => {
    const callIfInputNotFocused = (func: () => any) => () => { if (!this.uiControls.state.inputFocused) func(); }
    const ec = this.eventChannel;
    ec.subscribe('selection_shortcut', (event: KeyboardEvent) => {
      if (this.isPlaying) return;
      const copy = event.key.toLowerCase() === 'c';
      if (copy ? !this.selection.hasSelection : !this.selection.canPaste) return;
      event.preventDefault();
      if (copy) this.selection.copy(this.triColors);
      else this.paintCells(this.selection.paste());
    });
    ec.subscribe('keydown_undo', callIfInputNotFocused(this.undo));
    ec.subscribe('keypress_f', callIfInputNotFocused(this.stashFrame));
    ec.subscribe('keypress_p', callIfInputNotFocused(this.play));
    ec.subscribe('keypress_b', callIfInputNotFocused(this.restart));
    ec.subscribe('keypress_c', callIfInputNotFocused(this.clear));
    ec.subscribe('keypress_l', callIfInputNotFocused(this.load));
    ec.subscribe('keypress_k', callIfInputNotFocused(() => {
      if (!this.rescueAnimation) this.save();
    }));
    ec.subscribe('keypress_r', callIfInputNotFocused(this.recolor));
  }

  private setOtherEventHandlers = () => {
    this.eventChannel.subscribe('editor_load_frames', this.loadFrames(true));
    this.eventChannel.subscribe('editor_add_frames', this.loadFrames(false));
    this.eventChannel.subscribe('animation_finished', this.stopPreview);
    this.eventChannel.subscribe('frame_timing_val_changed', this.handleTimingValChanged);
  }

  private recreateSvgTriangles = () => {
    this.eventChannel.dispatch({ type: 'triangles_init' })
    this.setTriangleHandlers();
    this.selection.draw();
  }

  private getLastFrame = () => this.frames[this.frames.length - 1];

  private clearCurrentFrame = () => {
    const grid = this.getLastFrame().grid;
    grid.forEach((row, j) => {
      row.forEach((colorIdx, i) => {
        this.eventChannel.dispatch({ type: 'triangle_fill', payload: { j, i, color: constants.colors[colorIdx] } });
        this.triColors[j][i] = colorIdx;
      })
    })
    this.tweenBlocks.clear();
  }

  private handleTimingValChanged = (payload: { idx: number, siblingIndexes: number[], name: string, val: string }) => {
    this.clearRescues();
    let key = "";
    let value: string | number = "";
    switch (payload.name) {
      case "wait":
        key = 'wait';
        value = parseFloat(payload.val);
        this.frames[payload.idx].wait = parseFloat(payload.val);
        break;
      case "fade":
        key = 'fade';
        value = parseFloat(payload.val);
        this.frames[payload.idx].fade = parseFloat(payload.val);
        break;
      case "timingFunc":
        key = 'timingFunc';
        value = payload.val;
        this.frames[payload.idx].timingFunc = payload.val as TimingFunctionName;
        break;
    }
    this.frames[payload.idx][key] = value;

    if (this.uiControls.state.useTGroups) {

      payload.siblingIndexes.forEach(siblingIdx => {
        this.frames[siblingIdx][key] = value;
        if (key === 'timingFunc') {
          (document.getElementById('timingFunc-' + siblingIdx) as HTMLSelectElement)
            .selectedIndex = timingFuncNames.findIndex(v => v === payload.val);
        } else {
          (document.getElementById(key + '-' + siblingIdx) as HTMLInputElement).value = payload.val;
        }
      });
    }
  }

  private updateCurrentFrameTiming = () => {
    const tweenBlocksToAdd = this.tweenBlocks.newBlocks.map(tb => ({ i: tb.i, j: tb.j, color: tb.color }));
    this.clearCurrentFrame();
    // "replay" all the changes with the new timing
    tweenBlocksToAdd.forEach(tb => {
      this.setTriangleColor(tb.j, tb.i, tb.color);
    })
  }

  private setInitialState = () => {
    this.triColors = [];
    for (let j = 0; j < this.g.nRows; j++) {
      const newRow = [] as number[];
      for (let i = 0; i < this.g.nCols; i++) {
        newRow.push(0);
      }
      this.triColors.push(newRow);
    }
    this.stashFrame(true);
  }

  private setTriangleHandlers = () => {
    for (let j = 0; j < this.g.nRows; j++)
      for (let i = 0; i < this.g.nCols; i++) {
        this.eventChannel.dispatch({
          type: 'triangle_set_onpointerdown',
          payload: {
            j, i,
            handler: this.setTriangleColorClickHandler(j, i, false),
          }
        });
        this.eventChannel.dispatch({
          type: 'triangle_set_onpointerenter',
          payload: {
            j, i,
            handler: this.setTriangleColorClickHandler(j, i, true),
          }
        });
      }
  }

  private setTriangleColorClickHandler = (j: number, i: number, checkMouseDown: boolean) => (el: SVGElement) => (e: PointerEvent) => {
    if (this.selection.handlePointer(e, j, i, checkMouseDown)) return;
    if (checkMouseDown && e.buttons === 0) return;
    const { curAltColorIdx, curColorIdx, shiftDown, cursorMode } = this.uiControls.state;
    const colorIdx = shiftDown ? curAltColorIdx : curColorIdx;
    if (cursorMode === 'fill' && checkMouseDown) return;
    const cursor = cursorMode === 'fill'
      ? getFillRegion(this.triColors, j, i)
      : getCursor(cursorMode, j, i);
    this.paintCells(cursor.map(pos => ({ ...pos, color: colorIdx })));
  }

  private paintCells = (cells: ColoredPosition[]) => {
    const { zDown, curAltColorIdx } = this.uiControls.state;
    const previous: ColoredPosition[] = [];
    cells.forEach(({ j, i, color }) => {
      const old = this.triColors[j][i];
      if (old === color || (zDown && old === curAltColorIdx)) return;
      this.setTriangleColor(j, i, color);
      if (this.triColors[j][i] === color) previous.push({ j, i, color: old });
    });
    if (previous.length) {
      this.undoQueue.add(() => {
        previous.forEach(({ j, i, color }) => this.setTriangleColor(j, i, color));
      });
    }
  };

  private cycleColors = () => {
    this.addUndoToOldTriangleGrid();
    this.triColors.forEach((row, j) => {
      row.forEach((color, i) => this.setTriangleColor(j, i, (color + 1) % constants.colors.length));
    });
  };

  private setTriangleColor = (j: number, i: number, colorIdx: number) => {
    const getOffset = getTimingFunction(this.uiControls.state.timingFunction);
    const uiState = this.uiControls.state;
    const startPos = this.elapsed + uiState.wait + getOffset(j, i);
    const endPos = startPos + uiState.fade;
    const lastFrameColor = this.getLastFrame().grid[j][i];
    const oldColor = this.triColors[j][i];
    if (oldColor === colorIdx) { return; }
    if (this.tweenBlocks.checkForActiveTweens(startPos, endPos, j, i)) {
      return;
    } else {
      // remove tweenblock if it's back to the original color
      if (lastFrameColor === colorIdx) {
        this.tweenBlocks.removeTweenBlockAt(j, i);
      } else {
        this.tweenBlocks.addTweenBlock(j, i, colorIdx, {
          start: startPos,
          end: endPos,
        });
      }
    }

    this.eventChannel.dispatch({ type: 'triangle_fill', payload: { j, i, color: constants.colors[colorIdx] } })
    this.clearRescues();
    this.triColors[j][i] = colorIdx;
  }

  private clear = () => {
    this.addUndoToOldTriangleGrid();
    for (let j = 0; j < this.g.nRows; j++) {
      for (let i = 0; i < this.g.nCols; i++) {
        this.setTriangleColor(j, i, this.uiControls.state.curColorIdx);
      }
    }
  }

  private stashFrame = (instant?: boolean) => {
    const uiState = this.uiControls.state;
    const wait = instant ? 0 : uiState.wait;
    const fade = instant ? 0 : uiState.fade;
    this.setElapsed(this.elapsed + wait + fade);
    this.frames.push({
      type: 'grid',
      grid: gridCopy(this.triColors),
      wait,
      fade,
      timingFunc: uiState.timingFunction,
    });
    // for use in undoing:
    const stashedTweenBlocks = this.tweenBlocks.newBlocks
      .map(tb => ({ i: tb.i, j: tb.j, start: tb.tweenBlock.start, end: tb.tweenBlock.end }))
    this.tweenBlocks.stashTweenBlocks();
    this.undoQueue.add(this.undoStashFrame(stashedTweenBlocks));
    this.framesChanged();
  }

  private undoStashFrame = (stashedTweenBlocks: TweenBlockWithCoords[]) => () => {
    const getOffset = getTimingFunction(this.uiControls.state.timingFunction);
    const popped = this.frames.pop();
    this.framesChanged();
    const poppedDuration = popped.wait + popped.fade;
    this.setElapsed(this.elapsed - poppedDuration);
    const last = this.frames[this.frames.length - 1];
    this.tweenBlocks.clear();
    this.tweenBlocks.erasePastTweenBlocks(stashedTweenBlocks);
    for (let j = 0; j < this.g.nRows; j++)
      for (let i = 0; i < this.g.nCols; i++) {
        const newColorIdx = popped.grid[j][i];
        const offset = getOffset(j, i);
        if (last.grid[j][i] != newColorIdx) {
          this.tweenBlocks.addTweenBlock(j, i, newColorIdx, {
            start: this.elapsed + offset,
            end: this.elapsed + poppedDuration + offset,
          });
        }
      }
  }

  private recolor = () => {
    const uiState = this.uiControls.state;
    this.addUndoToOldTriangleGrid();
    const from = uiState.curAltColorIdx + 1;
    const to = uiState.curColorIdx + 1;
    const { nRows, nCols } = this.g
    if (!constants.colors[to - 1]) { return; }
    for (let j = 0; j < nRows; j++) {
      for (let i = 0; i < nCols; i++) {
        if (this.triColors[j][i] + 1 === from) {
          this.setTriangleColor(j, i, (to - 1));
        }
      }
    }
  }

  private random = () => {
    const { nRows, nCols } = this.g
    this.addUndoToOldTriangleGrid();
    const percent = 0.7;
    for (let j = 0; j < nRows; j++) {
      for (let i = 0; i < nCols; i++) {
        if (Math.random() < percent) {
          const colorIdx = Math.floor(Math.random() * constants.colors.length);
          this.setTriangleColor(j, i, colorIdx);
        }
      }
    }
  }

  private stopPreview = () => {
    this.g.tl.pause();
    this.g.tl.clear();
    this.eventChannel.dispatch({ type: 'set_frame_caret', payload: { frameIdx: -1 } });
    this.recreateSvgTriangles();
    this.redrawCurrentFrame();
    this.setElapsedDisplay(this.elapsed);
    this.isPlaying = false;
  }

  private undo = () => {
    if (this.isPlaying) {
      this.stopPreview();
    } else {
      this.undoQueue.undo();
    }
  }

  private restart = () => {
    if (this.isPlaying) {
      this.stopPreview();
    }
    this.play();
  }

  private play = () => {
    if (this.isPlaying) {
      if (this.g.tl.paused()) {
        this.g.tl.play();
      } else {
        this.g.tl.pause();
      }
      return;
    }
    this.eventChannel.dispatch({
      type: 'load_animation_editor_to_timeline',
      payload: { frames: this.frames },
    })
    this.g.tl.timeScale(this.uiControls.state.speed);
    let t = 0;
    while (t < this.g.tl.totalDuration()) {
      this.g.tl.add(() => this.setElapsedDisplay(this.g.tl.time()), t);
      t += 0.1;
    }
    this.g.tl.eventCallback("onComplete", () => {
      this.eventChannel.dispatch({ type: 'animation_finished' });
    });
    this.setElapsedDisplay(0);
    this.isPlaying = true;
    this.g.tl.play(0);
  }

  // private drawFrame = (idx: number) => {
  //   if (this.frames[idx]) {
  //     const grid = this.frames[idx].grid;
  //     grid.forEach((row, j) => {
  //       row.forEach((colIdx, i) => {
  //         const color = this.g.config.colors[colIdx];
  //         this.eventChannel.dispatch({ type: 'triangle_fill', payload: { j, i, color } });
  //       })
  //     })
  //   }
  // }

  private redrawCurrentFrame = () => {
    this.eventChannel.dispatch({
      type: 'triangles_draw_grid',
      payload: { grid: this.triColors }
    });
  }

  private addUndoToOldTriangleGrid = () => {
    const { nRows, nCols } = this.g
    const oldGrid = gridCopy(this.triColors);
    this.undoQueue.add(() => {
      for (let j = 0; j < nRows; j++) {
        for (let i = 0; i < nCols; i++) {
          this.setTriangleColor(j, i, oldGrid[j][i]);
        }
      }
    })
  }

  private clearAnimationRescue = () => {
    if (!this.rescueAnimation) return;
    this.rescueAnimation = undefined;
    this.elements.btnSave.textContent = 'save';
  };

  private clearGridRescue = () => {
    if (!this.rescueGrid) return;
    this.rescueGrid = undefined;
    this.elements.btnSaveGrid.textContent = 'save grid';
  };

  private clearRescues = () => {
    this.clearAnimationRescue();
    this.clearGridRescue();
  };

  private framesChanged = () => {
    this.clearRescues();
    this.uiControls.createFrameTimingTable(this.frames);
    const empty = this.frames.length <= 1;
    this.elements.btnSave.setAttribute('aria-disabled', String(empty));
    this.elements.btnSave.title = empty ? 'Commit a frame before saving' : '';
  };

  private save = () => {
    if (this.frames.length <= 1) return;
    if (this.rescueAnimation) {
      this.rescueAnimation();
      this.clearAnimationRescue();
      return;
    }
    this.rescueAnimation = serializer.saveToLocalStorage(this.frames, this.uiControls.state.animationName);
    this.elements.btnSave.textContent = 'unsave';
  };

  private saveGrid = () => {
    if (this.rescueGrid) {
      this.rescueGrid();
      this.clearGridRescue();
      return;
    }
    this.rescueGrid = saveWithRescue('grid', this.uiControls.state.gridName, JSON.stringify(this.triColors));
    this.elements.btnSaveGrid.textContent = 'unsave grid';
  };

  private load = () => {
    this.eventChannel.dispatch({
      type: 'load_animation_localstorage_to_editor',
      payload: { name: this.uiControls.state.animationName },
    })
  }

  private loadFrames = (replace: boolean) => (payload: { frames: FrameWithGrid[] }) => {
    const oldTriColors = gridCopy(this.triColors);
    const oldFrames = this.frames;
    this.triColors = gridCopy(payload.frames[payload.frames.length - 1].grid);
    this.frames = replace
      ? payload.frames
      : this.frames.concat(payload.frames.slice(1));
    const finalPosition = this.tweenBlocks.loadFromFrames(this.frames);
    this.setElapsed(finalPosition);
    this.redrawCurrentFrame();
    // undo: remove all the frames and reset to that point
    this.undoQueue.add(() => {
      this.triColors = oldTriColors;
      this.frames = oldFrames;
      this.framesChanged();
      const finalPosition = this.tweenBlocks.loadFromFrames(this.frames);
      this.setElapsed(finalPosition);
      this.redrawCurrentFrame();
    })
    this.selection.clear();
    this.framesChanged();
  }

}

export default Editor;