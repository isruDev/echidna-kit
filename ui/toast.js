// Short status messages in the toast region (export finished, storage failed).

/** How long a toast stays, in ms. */
const TOAST_MS = 4000;

/**
 * Shows a short message that disappears by itself.
 *
 * @param {HTMLElement} region - The `#toast-region` element (aria-live polite).
 * @param {string} text - Message.
 * @param {number} [ms] - Display time in ms.
 * @returns {HTMLElement} The toast element.
 * @example
 * showToast(document.getElementById('toast-region'), 'Backup written');
 */
export function showToast(region, text, ms = TOAST_MS) {
  const el = region.ownerDocument.createElement('div');
  el.className = 'toast';
  el.setAttribute('role', 'status');
  el.textContent = text;
  region.append(el);
  setTimeout(
    /**
     * Removes the toast.
     *
     * @returns {void}
     */
    () => el.remove(),
    ms,
  );
  return el;
}
