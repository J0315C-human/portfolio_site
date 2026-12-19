import { readPageAnimation, SiteBackground } from './siteBackground';

declare const ResizeObserver: {
  new (callback: () => void): { observe(target: Element): void; disconnect(): void };
};

const duration = 350;
const pagePath = (url: URL) => url.pathname.replace(/\/index\.html$/, '/');

function isPortfolioPage(url: URL) {
  return (
    url.origin === location.origin &&
    (pagePath(url) === '/' || /^\/projects\/[a-z0-9-]+\.html$/.test(url.pathname))
  );
}

function absolutizeLinks(face: HTMLElement, url: URL) {
  face.querySelectorAll<HTMLElement>('[href], [src]').forEach((element) => {
    ['href', 'src'].forEach((attribute) => {
      const value = element.getAttribute(attribute);
      if (value) element.setAttribute(attribute, new URL(value, url.href).href);
    });
  });
}

function scrollToLocation(face: HTMLElement, url: URL, position?: number, smooth = false) {
  if (!smooth) face.style.setProperty('scroll-behavior', 'auto');
  if (position !== undefined) {
    face.scrollTop = position;
  } else {
    let id = url.hash.slice(1);
    try {
      id = decodeURIComponent(id);
    } catch (error) {
      /* Use the literal fragment. */
    }
    const target =
      id &&
      Array.from(face.querySelectorAll<HTMLElement>('[id]')).find((element) => element.id === id);
    face.scrollTop = target
      ? target.getBoundingClientRect().top - face.getBoundingClientRect().top + face.scrollTop
      : 0;
  }
  if (!smooth) face.style.removeProperty('scroll-behavior');
}

function rotateFaces(
  stage: HTMLElement,
  outgoing: HTMLElement,
  incoming: HTMLElement,
  background: SiteBackground,
  direction: number,
  reducedMotion: boolean
) {
  if (reducedMotion) {
    background.turn(1);
    return Promise.resolve();
  }

  // The paper surfaces extend to the edges of .page-shell, including its padding.
  // Use those edges as the hinge, rather than the edges of the viewport.
  const outgoingShell = outgoing.querySelector('.page-shell');
  const incomingShell = incoming.querySelector('.page-shell');

  const positionFaces = (progress: number) => {
    // Layout widths are unaffected by the transforms and stay current during a resize.
    const outgoingWidth = parseFloat(getComputedStyle(outgoingShell).width);
    const incomingWidth = parseFloat(getComputedStyle(incomingShell).width);
    const outgoingCenter = outgoing.clientWidth / 2;
    const incomingCenter = incoming.clientWidth / 2;
    const outgoingEdge = outgoingCenter + (direction * outgoingWidth) / 2;
    const incomingEdge = incomingCenter - (direction * incomingWidth) / 2;

    outgoing.style.transformOrigin = `${outgoingEdge}px center`;
    incoming.style.transformOrigin = `${incomingEdge}px center`;

    const angle = (progress * Math.PI) / 2;
    const radius = (outgoingWidth + (incomingWidth - outgoingWidth) * progress) / 2;
    const center = outgoingCenter + (incomingCenter - outgoingCenter) * progress;
    const hingeX = center + direction * radius * (Math.cos(angle) - Math.sin(angle));
    const hingeZ = radius * (Math.cos(angle) + Math.sin(angle) - 1);

    // Both faces rotate about their own edge, translated to the same point in 3D.
    // Even when the content widths differ, the common edge stays connected.
    outgoing.style.transform = `translate3d(${hingeX -
      outgoingEdge}px, 0, ${hingeZ}px) rotateY(${-direction * 90 * progress}deg)`;
    incoming.style.transform = `translate3d(${hingeX -
      incomingEdge}px, 0, ${hingeZ}px) rotateY(${direction * 90 * (1 - progress)}deg)`;
  };
  stage.classList.add('is-turning');

  return new Promise<void>((resolve) => {
    let started: number;
    const frame = (now: number) => {
      if (started === undefined) started = now;
      const elapsed = Math.min(1, (now - started) / duration);
      const progress = elapsed * elapsed * (3 - 2 * elapsed);
      positionFaces(progress);
      background.turn(progress);
      if (elapsed < 1) {
        requestAnimationFrame(frame);
      } else {
        resolve();
      }
    };
    // Set both faces before the first paint, then animate them around the same axis.
    positionFaces(0);
    requestAnimationFrame(frame);
  });
}

export async function startSiteNavigation(stage: HTMLElement, surface: HTMLElement) {
  let face = stage.querySelector<HTMLElement>('[data-page-content]');
  let currentUrl = new URL(location.href);
  let index =
    history.state && typeof history.state.portfolioIndex === 'number'
      ? history.state.portfolioIndex
      : 0;
  let busy = false;
  let pendingHistory = false;
  const positions = new Map<number, number>();
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const background = new SiteBackground(readPageAnimation(surface), face);
  let scheduled = false;

  const onScroll = () => {
    if (stage.classList.contains('is-turning')) return;
    positions.set(index, face.scrollTop);
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      background.render();
    });
  };

  const attachScroll = () => {
    face.addEventListener('scroll', onScroll, { passive: true });
    if (observer) {
      observer.disconnect();
      observer.observe(face.firstElementChild);
    }
  };
  const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onScroll) : undefined;

  const savedScroll = history.state && history.state.portfolioScroll;
  history.scrollRestoration = 'manual';
  history.replaceState({ ...history.state, portfolioIndex: index }, '', currentUrl.href);
  absolutizeLinks(face, currentUrl);
  if (currentUrl.hash || typeof savedScroll === 'number') {
    scrollToLocation(face, currentUrl, typeof savedScroll === 'number' ? savedScroll : undefined);
  }
  attachScroll();
  window.addEventListener('resize', background.resize);
  window.addEventListener('pageshow', background.render);
  window.addEventListener('pagehide', () => {
    if (location.href === currentUrl.href) {
      history.replaceState(
        { ...history.state, portfolioScroll: face.scrollTop },
        '',
        currentUrl.href
      );
    }
  });
  reducedMotion.addListener(background.render);
  const ready = background.initialize();

  function addHistory(url: URL) {
    index += 1;
    positions.forEach((_, key) => {
      if (key >= index) positions.delete(key);
    });
    history.pushState({ portfolioIndex: index }, '', url.href);
  }

  async function navigate(url: URL, historyIndex?: number) {
    const fromHistory = historyIndex !== undefined;
    if (busy) {
      if (fromHistory) pendingHistory = true;
      return;
    }

    positions.set(index, face.scrollTop);
    if (pagePath(url) === pagePath(currentUrl) && url.search === currentUrl.search) {
      if (fromHistory) index = historyIndex;
      else if (url.href !== currentUrl.href) addHistory(url);
      currentUrl = url;
      scrollToLocation(
        face,
        url,
        fromHistory ? positions.get(index) : undefined,
        !fromHistory && !reducedMotion.matches
      );
      onScroll();
      return;
    }

    busy = true;
    const direction = fromHistory
      ? historyIndex < index
        ? -1
        : 1
      : pagePath(url) === '/'
        ? -1
        : 1;

    try {
      const response = await fetch(url.href);
      if (!response.ok) throw new Error('Page could not be loaded');
      const page = new DOMParser().parseFromString(await response.text(), 'text/html');
      const content = page.querySelector<HTMLElement>('[data-page-content]');
      const targetSurface = page.getElementById('outer');
      if (!content || !targetSurface) throw new Error('Page does not support portfolio navigation');

      const targetAnimation = readPageAnimation(targetSurface);
      await ready;
      await background.prepare(targetAnimation);

      if (pendingHistory) {
        background.cancelPreparation();
        pendingHistory = false;
        Promise.resolve().then(handleHistory);
        return;
      }

      absolutizeLinks(content, url);
      const incoming = document.importNode(content, true);
      incoming.style.visibility = 'hidden';
      incoming.setAttribute('aria-hidden', 'true');
      incoming.setAttribute('inert', '');
      stage.appendChild(incoming);
      scrollToLocation(incoming, url, fromHistory ? positions.get(historyIndex) : undefined);
      // Ask the browser to load visible images before their face rotates into view.
      incoming.querySelectorAll<HTMLImageElement>('img[loading="lazy"]').forEach((image) => {
        const bounds = image.getBoundingClientRect();
        if (bounds.bottom > 0 && bounds.top < stage.clientHeight)
          image.setAttribute('loading', 'eager');
      });

      positions.set(index, face.scrollTop);
      if (!fromHistory) addHistory(url);
      else if (fromHistory) index = historyIndex;
      currentUrl = url;
      background.begin(targetAnimation, incoming, direction);
      incoming.style.visibility = '';
      face.setAttribute('inert', '');
      face.setAttribute('aria-hidden', 'true');
      await rotateFaces(stage, face, incoming, background, direction, reducedMotion.matches);

      face.remove();
      face = incoming;
      face.style.transform = '';
      face.style.transformOrigin = '';
      face.removeAttribute('aria-hidden');
      face.removeAttribute('inert');
      stage.classList.remove('is-turning');
      document.title = page.title;
      // Keep the live background configuration inspectable after a route change.
      ['projectBackground', 'animationStart', 'animationEnd'].forEach((key) => {
        const value = targetSurface.dataset[key];
        if (value === undefined) delete surface.dataset[key];
        else surface.dataset[key] = value;
      });
      background.finish(targetAnimation, face);
      attachScroll();
      (face.focus as (options: { preventScroll: boolean }) => void)({ preventScroll: true });
      document.dispatchEvent(new Event('portfolio-page-changed'));
    } catch (error) {
      console.warn('Portfolio navigation could not complete.', error);
      location.href = url.href;
      return;
    } finally {
      busy = false;
    }

    if (pendingHistory) {
      pendingHistory = false;
      handleHistory();
    } else {
      onScroll();
    }
  }

  function handleHistory() {
    const url = new URL(location.href);
    const state = history.state;
    if (!state || typeof state.portfolioIndex !== 'number' || !isPortfolioPage(url)) {
      location.reload();
      return;
    }
    navigate(url, state.portfolioIndex);
  }

  document.addEventListener('click', (event) => {
    const anchor = (event.target as Element).closest('a[href]') as HTMLAnchorElement;
    if (
      !anchor ||
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      anchor.hasAttribute('download') ||
      (anchor.target && anchor.target !== '_self')
    )
      return;
    const url = new URL(anchor.href);
    if (!isPortfolioPage(url)) return;
    event.preventDefault();
    if (!busy) navigate(url);
  });
  window.addEventListener('popstate', handleHistory);
  await ready;
}
