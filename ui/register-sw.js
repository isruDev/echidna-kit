// Service worker registration with the "Update ready, reload" flow. Lifted from
// eDNALabel src/pwa/register.js with the url, scope, container and reload passed
// in. The app decides when to call it (for example, not on the dev server).
import { requestActivation, watchForUpdate } from './update-flow.js';
import { showUpdateBanner } from './update-banner.js';

/**
 * Options of registerServiceWorker.
 *
 * @typedef {object} RegisterSwOptions
 * @property {string} url - Worker script URL, e.g. `${base}sw.js`.
 * @property {string} scope - Worker scope, one per major (BuildConfig.scope from config/vite-pwa.js).
 * @property {ServiceWorkerContainer|null} [container] - Default navigator.serviceWorker; null when unavailable.
 * @property {Document} [doc] - Document that shows the update banner; default document.
 * @property {() => void} [reload] - Page reload; default location.reload().
 */

/**
 * Reloads the current page.
 *
 * @returns {void}
 */
function reloadPage() {
  globalThis.location.reload();
}

/**
 * Registers the service worker and wires the update banner.
 *
 * @param {RegisterSwOptions} options - Script url, scope and the injectable browser parts.
 * @returns {Promise<ServiceWorkerRegistration|null>} The registration, or null when service workers are unavailable.
 * @remarks When the user taps the banner, the waiting worker activates and the page
 * reloads once. The controllerchange listener is added only when a worker already
 * controls the page, so the very first install never reloads, and the `reloading`
 * guard stops a reload loop when controllerchange fires more than once.
 * @example
 * await registerServiceWorker({ url: `${config.base}sw.js`, scope: config.scope });
 */
export async function registerServiceWorker(options) {
  const { url, scope, container = globalThis.navigator?.serviceWorker ?? null, doc = globalThis.document, reload = reloadPage } = options;
  if (!container) return null;
  const registration = await container.register(url, { scope });
  let reloading = false;

  /**
   * Reloads once when a new worker takes control after an update.
   *
   * @returns {void}
   */
  function onControllerChange() {
    if (reloading) return;
    reloading = true;
    reload();
  }

  /**
   * Tells whether a worker controls this page.
   *
   * @returns {boolean} True when a controller exists.
   */
  function hasController() {
    return Boolean(container.controller);
  }

  /**
   * Shows the banner for a waiting worker.
   *
   * @param {ServiceWorker} worker - The waiting worker.
   * @returns {void}
   */
  function onUpdate(worker) {
    showUpdateBanner(doc, requestActivation.bind(null, worker));
  }

  // Only registered when a controller exists, so the first install never reloads.
  if (hasController()) container.addEventListener('controllerchange', onControllerChange);
  watchForUpdate(registration, hasController, onUpdate);
  return registration;
}
