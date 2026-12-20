export type UIInputSubscriber = (newValue: string) => void;
export type UIButtonSubscriber = () => void;
export type UIControlSubscriber = UIInputSubscriber | UIButtonSubscriber;

export interface Action {
  type: string;
  payload?: any;
}

export type ActionHandler = (payload: any) => void;
export interface ActionSubscriber {
  type: string;
  handler: ActionHandler;
}

class EventChannel {
  subscribers: ActionSubscriber[];
  eventsSubscribed: string[];

  constructor(listenForKeys = true) {
    this.subscribers = [];
    if (listenForKeys) this.addKeyEventSources();
    this.eventsSubscribed = [];
  }

  subscribe = (actionType: string | string[], handler: ActionHandler) => {
    if (typeof actionType === 'string') {
      this.subscribers.push({ type: actionType, handler });
      if (!this.eventsSubscribed.includes(actionType)) {
        this.eventsSubscribed.push(actionType);
      }
    } else {
      actionType.forEach(type => {
        this.subscribers.push({ type, handler });
        if (!this.eventsSubscribed.includes(type)) {
          this.eventsSubscribed.push(type);
        }
      });
    }

  }

  subscribeAll = (actionHandler: { action: string, handler: ActionHandler }[]) => {
    actionHandler.forEach(actionHandler => this.subscribe(actionHandler.action, actionHandler.handler));
  }

  dispatch = (action: Action) => {
    if (!this.eventsSubscribed.includes(action.type)) return;
    this.subscribers.forEach(subscriber => {
      if (action.type === subscriber.type) {
        subscriber.handler(action.payload);
      }
    })
  }

  addInputEventSource = (name: string, el: HTMLInputElement | HTMLSelectElement) => {
    el.onchange = (event: any) => {
      const value = event.target.value;
      this.dispatch({ type: name, payload: { value, element: el } });
    }
  }

  addButtonEventSource = (name: string, el: HTMLElement) => {
    el.onclick = () => this.dispatch({ type: name, payload: { element: el } });
  }

  private addKeyEventSources = () => {
    document.onkeypress = (e) => {
      if (e.ctrlKey || e.metaKey) return;
      this.dispatch({ type: `keypress_${e.key.toLowerCase()}` });
    }

    document.onkeydown = (e) => {
      const key = e.key.toLowerCase();
      if ((key === 'c' || key === 'v') && (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey) {
        const focused = document.activeElement as HTMLElement;
        if (focused && (focused.matches('input, textarea') || focused.isContentEditable)) return;
        this.dispatch({ type: 'selection_shortcut', payload: e });
        return;
      }
      if (key === 'z' && (e.ctrlKey || e.metaKey)) {
        const focused = document.activeElement as HTMLElement;
        const editingText = focused &&
          (focused.matches('input, textarea, select') || focused.isContentEditable);
        if (!e.shiftKey && !e.altKey && !editingText && this.eventsSubscribed.includes('keydown_undo')) {
          e.preventDefault();
          this.dispatch({ type: 'keydown_undo' });
        }
        return;
      }
      this.dispatch({ type: `keydown_${key}` });
    }

    document.onkeyup = (e) => {
      this.dispatch({ type: `keyup_${e.key.toLowerCase()}` });
    }
  }
}

export default EventChannel;
