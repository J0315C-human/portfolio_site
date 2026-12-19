/* Native horizontal scrolling; the background retains its vertical scroll handler. */
(function () {
  function initializeGallery(root) {
    var track = root.querySelector('#project-gallery');
    if (!track) return;
    var controls = root.querySelector('.gallery-buttons');
    var previous = controls.querySelector('[data-gallery-direction="-1"]');
    var next = controls.querySelector('[data-gallery-direction="1"]');
    var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    var scheduled = false;

    function updateControls() {
      var end = Math.max(0, track.scrollWidth - track.clientWidth);
      previous.disabled = track.scrollLeft <= 2;
      next.disabled = track.scrollLeft >= end - 2;
      scheduled = false;
    }

    function move(direction) {
      var card = track.querySelector('.gallery-item');
      var step = card.getBoundingClientRect().width + 20;
      track.scrollBy({
        left: direction * step,
        behavior: reducedMotion.matches ? 'auto' : 'smooth'
      });
    }

    controls.addEventListener('click', function (event) {
      var button = event.target.closest('button');
      if (button) move(Number(button.getAttribute('data-gallery-direction')));
    });
    track.addEventListener('keydown', function (event) {
      if (event.target !== track) return;
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        move(event.key === 'ArrowLeft' ? -1 : 1);
      }
    });
    track.addEventListener('scroll', function () {
      if (!scheduled) {
        scheduled = true;
        window.requestAnimationFrame(updateControls);
      }
    }, { passive: true });
    var observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateControls) : null;
    if (observer) observer.observe(track);
    else window.addEventListener('resize', updateControls);
    controls.hidden = false;
    updateControls();
    return function () {
      if (observer) observer.disconnect();
      else window.removeEventListener('resize', updateControls);
    };
  }

  function initializePortrait(root) {
    var portrait = root.querySelector('.hero-portrait');
    if (!portrait) return;
    var image = portrait.querySelector('img');
    var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    var photo = 0;
    var pulse;
    var photos = [image.src, 2, 3, 4, 5].map(function (source, index) {
      var preload = new Image();
      if (index > 0) preload.fetchPriority = 'low';
      preload.src = index === 0 ? source : new URL('preview/' + source + '.jpg', image.src).href;
      if (preload.decode) preload.decode().catch(function () {});
      return preload;
    });

    portrait.addEventListener('click', function () {
      photo = (photo + 1) % photos.length;
      image.src = photos[photo].src;
      if (pulse) pulse.cancel();
      if (!reducedMotion.matches && portrait.animate) {
        pulse = portrait.animate(
          [
            { transform: 'scale(1)', easing: 'ease-out' },
            { transform: 'scale(1.07)', offset: 0.08, easing: 'ease-out' },
            { transform: 'scale(1)' }
          ],
          { duration: 420 }
        );
      }
    });
  }

  var cleanup;
  function initialize() {
    if (cleanup) cleanup();
    var root = document.querySelector('[data-page-content].home-page');
    if (!root) return;
    cleanup = initializeGallery(root);
    initializePortrait(root);
  }
  document.addEventListener('portfolio-page-changed', initialize);
  initialize();
})();
