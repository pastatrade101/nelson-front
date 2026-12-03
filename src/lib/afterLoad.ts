// Third-party scripts that the first screen does not need (Clarity, like the
// Google tags in $lib/googleTag) wait for the page to finish loading and the
// browser to go idle, or for the visitor's first tap, key press or scroll if
// that comes sooner. Browser-only; returns a cancel function.

const FIRST_INPUT = ['pointerdown', 'keydown', 'scroll', 'touchstart'] as const;

export function afterLoad(fn: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  let done = false;
  let idleHandle: number | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const detach = () => {
    for (const type of FIRST_INPUT) window.removeEventListener(type, run, true);
    window.removeEventListener('load', whenIdle);
  };
  function run() {
    if (done) return;
    done = true;
    detach();
    fn();
  }
  function whenIdle() {
    if (typeof window.requestIdleCallback === 'function') idleHandle = window.requestIdleCallback(run, { timeout: 3000 });
    else timer = setTimeout(run, 300);
  }

  for (const type of FIRST_INPUT) window.addEventListener(type, run, { capture: true, passive: true, once: true });
  if (document.readyState === 'complete') whenIdle();
  else window.addEventListener('load', whenIdle, { once: true });

  return () => {
    done = true;
    detach();
    if (idleHandle !== undefined && typeof window.cancelIdleCallback === 'function') window.cancelIdleCallback(idleHandle);
    clearTimeout(timer);
  };
}
