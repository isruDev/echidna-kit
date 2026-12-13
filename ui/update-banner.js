// "Update ready, reload" banner. Styles: ui/styles/feedback.css (.update-banner).

/** Text of the banner button. */
export const UPDATE_BANNER_TEXT = 'Update ready, reload';

/**
 * Shows the "Update ready, reload" banner. Calling it again adds no second banner.
 *
 * @param {Document} doc - The document to append the banner to.
 * @param {() => void} onReload - Called when the user taps the button.
 * @returns {HTMLElement} The banner element.
 * @example
 * showUpdateBanner(document, () => requestActivation(worker));
 */
export function showUpdateBanner(doc, onReload) {
  const existing = doc.querySelector('.update-banner');
  if (existing instanceof HTMLElement) return existing;
  const banner = doc.createElement('div');
  banner.className = 'update-banner';
  banner.setAttribute('role', 'status');
  const button = doc.createElement('button');
  button.type = 'button';
  button.textContent = UPDATE_BANNER_TEXT;

  /**
   * Disables the button (one tap only) and runs the reload callback.
   *
   * @returns {void}
   */
  function onClick() {
    button.disabled = true;
    onReload();
  }

  button.addEventListener('click', onClick);
  banner.append(button);
  doc.body.append(banner);
  return banner;
}
