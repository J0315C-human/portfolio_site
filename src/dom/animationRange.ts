export function getAnimationRange(surface: HTMLElement, defaultStart = 0, defaultEnd = 1) {
  const readPoint = (value: string | undefined, fallback: number) => {
    if (value === undefined || value.trim() === '') return fallback;
    const point = Number(value);
    return Number.isFinite(point) ? Math.max(0, Math.min(1, point)) : fallback;
  };

  const start = readPoint(surface.dataset.animationStart, defaultStart);
  const end = readPoint(surface.dataset.animationEnd, defaultEnd);
  return (progress: number) => start + (end - start) * progress;
}
