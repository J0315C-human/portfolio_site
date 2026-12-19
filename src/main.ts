import './assets/styles.css';
import './assets/editor.css';
import { startProjectBackground } from './dom/projectBackground';
import { startSiteNavigation } from './dom/navigation';

const script = document.currentScript as HTMLScriptElement;
if (script && script.src) {
  __webpack_public_path__ = new URL('.', script.src).href;
}

const projectBackground = document.querySelector<HTMLElement>('[data-project-background]');
const navigationStage = document.getElementById('navigation-stage');
if (navigationStage) {
  startSiteNavigation(navigationStage, document.getElementById('outer'))
    .catch((error) => console.warn('Could not initialize portfolio navigation.', error));
} else if (projectBackground) {
  startProjectBackground(projectBackground);
} else if (document.getElementById('rootGroup')) {
  import(/* webpackChunkName: "homepage" */ './homepageAnimation')
    .then(({ startHomepageAnimation }) => startHomepageAnimation())
    .catch((error) => console.warn('Could not load the homepage animation.', error));
}
