import EventChannel from './EventChannel';
import Elements from './elements';
import Globals from '../globals';
import { TimingFunctionName, FrameWithGrid, FrameTimingRowObject } from './typings';
import constants from '../constants';



export interface UIState {
  inputFocused: boolean;
  shiftDown: boolean;
  zDown: boolean;
  curColorIdx: number;
  curAltColorIdx: number;
  fade: number;
  wait: number;
  speed: number;
  animationName: string;
  timingFunction: TimingFunctionName;
  gridName: string;
  cursorMode: string;
  useTGroups: boolean;
}

const getTimingSelectHTML = (idx: number, tro: FrameTimingRowObject) => {
  const val = tro.timingFunc;
  return `<select 
  id="timingFunc-${idx}"
  class="editor-frame-timing-item"
  onchange="if (window.setFrameTimingVal) window.setFrameTimingVal(${idx}, [${tro.timingTypeSiblingIndexes}], 'timingFunc', this.value);"
  >
  <option value="none" ${val === 'none' ? 'selected' : ''}>none</option>
  <option value="swipe_right_slow" ${val === 'swipe_right_slow' ? 'selected' : ''}>swipe right slow</option>
  <option value="swipe_right" ${val === 'swipe_right' ? 'selected' : ''}>swipe right</option>
  <option value="swipe_right_fast" ${val === 'swipe_right_fast' ? 'selected' : ''}>swipe right fast</option>
  <option value="swipe_left_slow" ${val === 'swipe_left_slow' ? 'selected' : ''}>swipe left slow</option>
  <option value="swipe_left" ${val === 'swipe_left' ? 'selected' : ''}>swipe left</option>
  <option value="swipe_left_fast" ${val === 'swipe_left_fast' ? 'selected' : ''}>swipe left fast</option>
  <option value="diag_1" ${val === 'diag_1' ? 'selected' : ''}>diag 1</option>
  <option value="diag_2" ${val === 'diag_2' ? 'selected' : ''}>diag 2</option>
  <option value="diag_3" ${val === 'diag_3' ? 'selected' : ''}>diag 3</option>
  <option value="diag_4" ${val === 'diag_4' ? 'selected' : ''}>diag 4</option>
  <option value="rand" ${val === 'rand' ? 'selected' : ''}>rand</option>
  <option value="rand_swipe" ${val === 'rand_swipe' ? 'selected' : ''}>rand swipe</option>
  <option value="center" ${val === 'center' ? 'selected' : ''}>center</option>
  <option value="thing" ${val === 'hex_thing' ? 'selected' : ''}>hex thing</option>
  </select>`;
}

const cursorModes = [
  'normal',
  'hex',
  'quad_1',
  'quad_2',
  'quad_3',
  'line_1',
  'line_2',
  'line_3',
  'line_4',
  'large',
  'left',
  'left_2',
  'right',
  'right_2',
  'fill',
]

const timingFunctions = [
  'none',
  'swipe_right_slow',
  'swipe_right',
  'swipe_right_fast',
  'swipe_left_slow',
  'swipe_left',
  'swipe_left_fast',
  'diag_1',
  'diag_2',
  'diag_3',
  'diag_4',
  'rand',
  'rand_swipe',
  'center',
  'thing',
]
class UIControls {
  state: UIState;
  toolboxLocation: 'left' | 'right' | 'bottomLeft' | 'bottomRight';
  toolboxVisible: boolean;
  frameTimingVisible: boolean;
  eventChannel: EventChannel;
  elements: Elements;
  colors: string[];
  g: Globals;
  constructor(eventChannel: EventChannel, elements: Elements, globals: Globals) {
    this.g = globals;
    this.elements = elements;
    this.toolboxLocation = 'left';
    this.state = {
      inputFocused: false,
      shiftDown: false,
      zDown: false,
      curColorIdx: 1,
      curAltColorIdx: 2,
      timingFunction: 'none',
      wait: parseFloat(elements.inputWait.value),
      fade: parseFloat(elements.inputFade.value),
      speed: parseFloat(elements.inputSpeed.value),
      animationName: elements.inputAnimationName.value,
      gridName: elements.inputGridName.value,
      cursorMode: elements.inputCursor.value,
      useTGroups: true,
    }
    this.toolboxVisible = true;
    this.frameTimingVisible = false;
    (window as any).logUiControls = () => console.log(this);
    this.eventChannel = eventChannel;
    this.colors = constants.colors;
    (window as any).setFrameTimingVal = this.timingValChanged;
  }

  initialize = () => {
    this.elements.setupForEditorMode(this.g);

    this.addToolboxDragHandler();
    this.keepToolboxInView();
    this.addColorPalette();
    this.addButtonEventSources();
    this.addInputEventSources();
    this.addFieldHandlers();
    this.toggleUseTGroups();
    this.setKeyHandlers();
    this.subscribeToEvents();
  }

  private positionToolbox = (left: number, top: number) => {
    const panel = this.elements.outerEditor;
    const maxLeft = Math.max(0, window.innerWidth - panel.offsetWidth);
    const maxTop = Math.max(0, window.innerHeight - panel.offsetHeight);
    const x = Math.max(0, Math.min(left, maxLeft));
    panel.style.left = `${x}px`;
    panel.style.top = `${Math.max(0, Math.min(top, maxTop))}px`;

    if (this.frameTimingVisible) {
      const timing = this.elements.frameTiming;
      const rightSpace = window.innerWidth - x - panel.offsetWidth;
      const showOnLeft = rightSpace < timing.offsetWidth && x > rightSpace;
      timing.style.left = showOnLeft ? 'auto' : '102%';
      timing.style.right = showOnLeft ? '102%' : 'auto';
    }
  };

  private keepToolboxInView = () => {
    if (!this.toolboxVisible) return;
    const bounds = this.elements.outerEditor.getBoundingClientRect();
    this.positionToolbox(bounds.left, bounds.top);
  };

  private addToolboxDragHandler = () => {
    const panel = this.elements.outerEditor;
    const handle = document.getElementById('editor-drag-handle');
    let drag: { pointerId: number; offsetX: number; offsetY: number };

    handle.addEventListener('pointerdown', (event: PointerEvent) => {
      if (event.button !== 0 || drag) return;
      event.preventDefault();
      const bounds = panel.getBoundingClientRect();
      drag = {
        pointerId: event.pointerId,
        offsetX: event.clientX - bounds.left,
        offsetY: event.clientY - bounds.top,
      };
      handle.setPointerCapture(event.pointerId);
    });

    handle.addEventListener('pointermove', (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.pointerId) return;
      this.positionToolbox(event.clientX - drag.offsetX, event.clientY - drag.offsetY);
    });

    const endDrag = (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.pointerId) return;
      drag = undefined;
      const bounds = panel.getBoundingClientRect();
      const right = bounds.left + bounds.width / 2 > window.innerWidth / 2;
      const bottom = bounds.top + bounds.height / 2 > window.innerHeight / 2;
      this.toolboxLocation = bottom
        ? (right ? 'bottomRight' : 'bottomLeft')
        : (right ? 'right' : 'left');
    };
    handle.addEventListener('pointerup', endDrag);
    handle.addEventListener('pointercancel', endDrag);
    handle.addEventListener('lostpointercapture', endDrag);
    window.addEventListener('resize', this.keepToolboxInView);
  };

  addColorPalette = () => {
    const { colorButtons } = this.elements;
    // create color buttons
    colorButtons.forEach((btn, n) => {
      btn.onclick = this.colorClickHandler(n);
      btn.style.backgroundColor = this.colors[n];
      if (n === 1) {
        btn.classList.add('editor-color-selected');
      }
    });
  }

  addButtonEventSources = () => {
    const ec = this.eventChannel;
    const el = this.elements;
    ec.addButtonEventSource('btnUndo', el.btnUndo);
    ec.addButtonEventSource('btnFrame', el.btnFrame);
    ec.addButtonEventSource('btnPlay', el.btnPlay);
    ec.addButtonEventSource('btnRestart', el.btnRestart);
    ec.addButtonEventSource('btnSave', el.btnSave);
    ec.addButtonEventSource('btnLoad', el.btnLoad);
    ec.addButtonEventSource('btnRecolor', el.btnRecolor);
    ec.addButtonEventSource('btnRandom', el.btnRandom);
    ec.addButtonEventSource('btnCycle', el.btnCycle);
    ec.addButtonEventSource('btnSaveGrid', el.btnSaveGrid);
    ec.addButtonEventSource('btnLoadGrid', el.btnLoadGrid);
    ec.addButtonEventSource('btnShowFrameTiming', el.btnShowFrameTiming);
    ec.addButtonEventSource('btnAddAnimation', el.btnAddAnimation);
  }

  addInputEventSources = () => {
    const ec = this.eventChannel;
    const el = this.elements;
    ec.addInputEventSource('inputWait', el.inputWait);
    ec.addInputEventSource('inputFade', el.inputFade);
    ec.addInputEventSource('inputSpeed', el.inputSpeed);
    ec.addInputEventSource('inputAnimationName', el.inputAnimationName);
    ec.addInputEventSource('inputGridName', el.inputGridName);
    ec.addInputEventSource('inputTiming', el.inputTiming);
    ec.addInputEventSource('inputCursor', el.inputCursor);
    ec.addInputEventSource('useTGroups', el.useTGroups);
  }

  subscribeToEvents = () => {
    const ec = this.eventChannel;
    // const el = this.elements;
    ec.subscribe('set_frame_caret', (payload: { frameIdx: number }) => this.setFrameTimingCaret(payload.frameIdx));
  }
  colorClickHandler = (n: number) => () => {
    if (this.state.inputFocused) return;
    if (this.state.shiftDown) {
      this.setColorActiveAlt(n);
    } else {
      this.setColorActive(n);
    }
  }

  setColorActive = (idx: number) => {
    const { colorButtons } = this.elements;
    colorButtons.forEach((btn, i) => {
      if (i === idx) {
        btn.classList.add('editor-color-selected');
        btn.classList.remove('editor-color-selected-alt');
      } else {
        btn.classList.remove('editor-color-selected');
      }
    })
    this.state.curColorIdx = idx;
    this.eventChannel.dispatch({
      type: 'setColor',
      payload: idx,
    })
  }

  setColorActiveAlt = (idx: number) => {
    const { colorButtons } = this.elements;
    colorButtons.forEach((btn, i) => {
      if (i === idx) {
        btn.classList.add('editor-color-selected-alt');
        btn.classList.remove('editor-color-selected');
      } else {
        btn.classList.remove('editor-color-selected-alt');
      }
    })
    this.state.curAltColorIdx = idx;
    this.eventChannel.dispatch({
      type: 'setAltColor',
      payload: idx,
    })
  }


  addFieldHandlers = () => {
    const setInputFocused = (focused: boolean) => () => this.state.inputFocused = focused;

    const ec = this.eventChannel;
    this.elements.inputs.forEach(input => {
      input.onfocus = () => this.eventChannel.dispatch({ type: 'input_focus', payload: { input } });
      input.onblur = () => this.eventChannel.dispatch({ type: 'input_blur', payload: { input } });
    })

    ec.subscribe('input_focus', setInputFocused(true));
    ec.subscribe('input_blur', setInputFocused(false));
    ec.subscribe('inputWait', (payload) => this.state.wait = parseFloat(payload.value));
    ec.subscribe('inputFade', (payload) => this.state.fade = parseFloat(payload.value));
    ec.subscribe('inputSpeed', (payload) => this.state.speed = parseFloat(payload.value));
    ec.subscribe('inputAnimationName', (payload) => this.state.animationName = payload.value);
    ec.subscribe('inputGridName', (payload) => this.state.gridName = payload.value);
    ec.subscribe('inputTiming', (payload) => this.state.timingFunction = payload.value);
    ec.subscribe('inputCursor', (payload) => this.state.cursorMode = payload.value);
    ec.subscribe('useTGroups', this.toggleUseTGroups);
  }

  toggleUseTGroups = () => {
    this.state.useTGroups = this.elements.useTGroups.checked;
    this.elements.frameTiming.classList.toggle('show-tgroups', this.state.useTGroups);
  }

  setKeyHandlers = () => {
    const ec = this.eventChannel;

    ec.subscribe('keypress_a', this.switchToolboxVisibility);
    ec.subscribe('keypress_t', this.switchToolboxLocation);
    for (let i = 0; i <= 9; i++) {
      ec.subscribe(`keypress_${i}`, this.colorClickHandler(i));
    }

    ec.subscribe('keydown_shift', () => this.state.shiftDown = true);
    ec.subscribe('keyup_shift', () => this.state.shiftDown = false);

    ec.subscribe('keydown_z', () => this.state.zDown = true);
    ec.subscribe('keyup_z', () => this.state.zDown = false);

    ec.subscribe('keypress_q', this.selectNextOption(this.elements.inputCursor, cursorModes, 'inputCursor'));
    ec.subscribe('keypress_w', this.selectNextOption(this.elements.inputTiming, timingFunctions, 'inputTiming'));
  }

  private selectNextOption = (input: HTMLSelectElement, options: string[], actionType: string) => () => {
    if (this.state.inputFocused) return;
    const shift = this.state.shiftDown ? -1 : 1;
    const newIdx = options.findIndex(v => v === input.value) + shift;
    const newVal = this.state.shiftDown ?
      (newIdx < 0 ?
        options[options.length - 1] : options[newIdx])
      : (newIdx > (options.length - 1) ?
        options[0] : options[newIdx]);
    input.value = newVal;
    this.eventChannel.dispatch({ type: actionType, payload: { value: newVal } });
  }

  switchToolboxLocation = () => {
    if (this.state.inputFocused) return;
    if (this.toolboxLocation === 'left') {
      this.elements.outerEditor.style.top = '10vh';
      this.elements.outerEditor.style.left = '60vw';
      this.toolboxLocation = 'right';
    } else if (this.toolboxLocation === 'right') {
      this.elements.outerEditor.style.top = '50vh';
      this.elements.outerEditor.style.left = '60vw';
      this.toolboxLocation = 'bottomRight';
    }
    else if (this.toolboxLocation === 'bottomRight') {
      this.elements.outerEditor.style.top = '50vh';
      this.elements.outerEditor.style.left = '10vw';
      this.toolboxLocation = 'bottomLeft';
    }
    else if (this.toolboxLocation === 'bottomLeft') {
      this.elements.outerEditor.style.top = '10vh';
      this.elements.outerEditor.style.left = '10vw';
      this.toolboxLocation = 'left';
    }
    this.keepToolboxInView();
  }

  switchToolboxVisibility = () => {
    if (this.state.inputFocused) return;
    if (this.toolboxVisible) {
      this.elements.outerEditor.style.display = 'none';
      this.toolboxVisible = false;
    } else {
      this.elements.outerEditor.style.display = 'block';
      this.toolboxVisible = true;
      this.keepToolboxInView();
    }
  }

  switchFrameTimingVisibility = () => {
    if (this.frameTimingVisible) {
      this.elements.frameTiming.style.display = 'none';
      this.frameTimingVisible = false;
    } else {
      this.elements.frameTiming.style.display = 'block';
      this.frameTimingVisible = true;
      this.keepToolboxInView();
    }
  }


  getSingleFrameTimingRow = (tro: FrameTimingRowObject, idx: number, group: number) => {
    return `<div class="editor-frame-timing-row" id="frame-timing-row-${idx}">
      <input class="editor-frame-timing-item" type="text" value="${tro.wait}" 
        id="wait-${idx}"
        onchange="if (window.setFrameTimingVal) 
        window.setFrameTimingVal(${idx}, [${tro.timingTypeSiblingIndexes}], 'wait', this.value);"/>
      <input class="editor-frame-timing-item" type="text" value="${tro.fade}"
        id="fade-${idx}"
        onchange="if (window.setFrameTimingVal) 
        window.setFrameTimingVal(${idx}, [${tro.timingTypeSiblingIndexes}], 'fade', this.value);"/>
      ${getTimingSelectHTML(idx, tro)}
      <span class="timing-dot" style="background: ${['blue', 'red', 'yellow'][group % 3]}"
        title="Timing group ${group + 1}"></span>
    </div>`;
  }

  getFrameTimingRowObjects = (frames: FrameWithGrid[]) => {
    const tros = [] as FrameTimingRowObject[];
    let firstOfTypeIdx = 0;
    frames.forEach((f, i) => {
      if (i === 0) {
        // first frame
        tros.push({
          ...f,
          isFirstOfTimingType: true,
          timingTypeSiblingIndexes: [],
        });
      } else {
        const prev = tros[i - 1];
        if (f.fade === prev.fade && f.wait === prev.wait && f.timingFunc === prev.timingFunc) {
          // it's a repeat
          tros.push({
            ...f,
            isFirstOfTimingType: false,
            timingTypeSiblingIndexes: [],
          });
          tros[firstOfTypeIdx].timingTypeSiblingIndexes.push(i);
        } else { // it's first of type
          tros.push({
            ...f,
            isFirstOfTimingType: true,
            timingTypeSiblingIndexes: [],
          });
          firstOfTypeIdx = i;
        }
      }
    })
    return tros;
  }
  createFrameTimingTable = (frames: FrameWithGrid[]) => {
    const inner = document.getElementById('editor-frame-timing-inner');
    const minimap = document.getElementById('editor-frame-timing-minimap');
    const frameTimingObjects = this.getFrameTimingRowObjects(frames);
    if (inner) {
      let group = -1;
      inner.innerHTML = `<div class="editor-frame-timing-row">
      <div class="editor-frame-timing-itemlabel">wait</div>
      <div class="editor-frame-timing-itemlabel">fade</div>
      <div class="editor-frame-timing-itemlabel">timingfunc</div>
    </div>` + frameTimingObjects.map((row, idx) => {
        if (row.isFirstOfTimingType) group++;
        return this.getSingleFrameTimingRow(row, idx, group);
      }).join('');
    }
    if (minimap) {
      const percentEach = ((1 / frames.length) * 100).toFixed(4);
      minimap.innerHTML = frames.map((_, n) => {
        return `<div 
        class="editor-frame-timing-minimap-part" 
        id="frame-timing-minimap-part-${n}" style="width: ${percentEach}%"></div>`;
      }).join('');
    }
  }

  setFrameTimingCaret = (frameIdx: number) => {
    if (frameIdx === -1) { // clear all frame carets
      const rows = document.getElementsByClassName('editor-frame-timing-row');
      const parts = document.getElementsByClassName('editor-frame-timing-minimap-part');
      for (let i = 0; i < rows.length; i++) {
        (rows.item(i) as HTMLDivElement).style.backgroundColor = 'inherit';
      }
      for (let i = 0; i < parts.length; i++) {
        (parts.item(i) as HTMLDivElement).style.backgroundColor = 'inherit';
      }
    } else {
      const row = document.getElementById('frame-timing-row-' + frameIdx);
      const part = document.getElementById('frame-timing-minimap-part-' + frameIdx);
      if (row) {
        row.style.backgroundColor = '#333';
      }
      if (part) {
        part.style.backgroundColor = '#333';
      }
    }
  }

  timingValChanged = (idx: number, siblingIndexes: number[], name: string, val: any) => {
    this.eventChannel.dispatch({
      type: 'frame_timing_val_changed',
      payload: { idx, siblingIndexes, name, val }
    })
  }
}

export default UIControls;
