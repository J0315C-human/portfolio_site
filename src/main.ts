import './assets/styles.css';
import './assets/editor.css';
import { startProjectBackground } from './dom/projectBackground';

const script = document.currentScript as HTMLScriptElement;
if (script && script.src) {
  __webpack_public_path__ = new URL('.', script.src).href;
}

const projectBackground = document.querySelector<HTMLElement>('[data-project-background]');
if (projectBackground) {
  startProjectBackground(projectBackground);
} else if (document.getElementById('rootGroup')) {
  import(/* webpackChunkName: "homepage" */ './homepageAnimation')
    .then(({ startHomepageAnimation }) => startHomepageAnimation())
    .catch((error) => console.warn('Could not load the homepage animation.', error));
}
