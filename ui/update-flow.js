/**
 * Calls back when a new service worker is installed and waiting to take over.
 *
 * @param {ServiceWorkerRegistration} registration - The page's registration.
 * @param {() => boolean} hasController - True when a worker already controls this page.
 * @param {(worker: ServiceWorker) => void} onUpdate - Called with the waiting worker.
 * @returns {void}
 * @remarks The very first install has no controller and is not an update, so it
 * stays silent. Covers both a worker that was already waiting at page load and
 * one that finishes installing while the page is open.
 * @example
 * watchForUpdate(registration, () => Boolean(navigator.serviceWorker.controller), showBanner);
 */
export function watchForUpdate(registration, hasController, onUpdate) {
  if (registration.waiting && hasController()) onUpdate(registration.waiting);

  /**
   * Starts watching the worker that was just found.
   *
   * @returns {void}
   */
  function onUpdateFound() {
    const worker = registration.installing;
    if (!worker) return;

    /**
     * Reports the worker once it has finished installing.
     *
     * @returns {void}
     */
    function onStateChange() {
      if (worker.state === 'installed' && hasController()) onUpdate(worker);
    }

    worker.addEventListener('statechange', onStateChange);
  }

  registration.addEventListener('updatefound', onUpdateFound);
}

/**
 * Tells a waiting worker to activate now.
 *
 * @param {Pick<ServiceWorker, 'postMessage'>} worker - The waiting worker.
 * @returns {void}
 * @example
 * requestActivation(registration.waiting);
 */
export function requestActivation(worker) {
  worker.postMessage({ type: 'SKIP_WAITING' });
}
