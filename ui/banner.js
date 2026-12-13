// One persistent banner with one big recovery button (spec 5.2). A new banner
// replaces the old one: the user sees one problem at a time.

/**
 * Recovery button of a banner.
 *
 * @typedef {object} BannerAction
 * @property {string} label - Button text.
 * @property {() => void} onClick - Click handler (it is the user gesture for permission prompts).
 */

/**
 * Banner content.
 *
 * @typedef {object} BannerOptions
 * @property {string} message - Where / why / fix in plain words.
 * @property {'error'|'warn'|'info'} [tone] - Color; default 'error'.
 * @property {BannerAction|null} [action] - The one recovery button, or null for none.
 */

/**
 * Shows a banner in a region, replacing any banner there.
 *
 * @param {HTMLElement} region - Banner region element.
 * @param {BannerOptions} options - Message, tone, action.
 * @returns {HTMLElement} The banner element.
 * @example
 * showBanner(region, { message: 'Backup folder not found.', tone: 'warn', action: { label: 'Pick folder', onClick: pickFolder } });
 */
export function showBanner(region, options) {
  const { message, tone = 'error', action = null } = options;
  const doc = region.ownerDocument;
  const banner = doc.createElement('div');
  banner.className = `banner banner-${tone}`;
  banner.setAttribute('role', tone === 'info' ? 'status' : 'alert');
  const text = doc.createElement('p');
  text.className = 'banner-message';
  text.textContent = message;
  banner.append(text);
  if (action !== null) {
    const button = doc.createElement('button');
    button.type = 'button';
    button.className = 'btn btn-primary btn-big banner-action';
    button.textContent = action.label;
    button.addEventListener('click', action.onClick);
    banner.append(button);
  }
  region.replaceChildren(banner);
  return banner;
}

/**
 * Removes the banner of a region.
 *
 * @param {HTMLElement} region - Banner region element.
 * @returns {void}
 * @example
 * bus.on('backup.completed', clearBanner.bind(null, region));
 */
export function clearBanner(region) {
  region.replaceChildren();
}

/**
 * Shows the banner for an error.raised payload.
 *
 * @param {HTMLElement} region - Banner region element.
 * @param {Pick<import('../contracts/types.js').ErrorRaisedPayload, 'userMessage'|'recovery'>} payload - error.raised payload (or any EchidnaError).
 * @param {(actionId: string) => void} runRecovery - Runs a recovery action by id (the app's action table).
 * @returns {HTMLElement} The banner element.
 * @example
 * bus.on('error.raised', function show(payload) { errorBanner(region, payload, runRecovery); });
 */
export function errorBanner(region, payload, runRecovery) {
  const { label, actionId } = payload.recovery;

  /**
   * Runs the recovery action with its id only (not the click event).
   *
   * @returns {void}
   */
  function onClick() {
    runRecovery(actionId);
  }

  return showBanner(region, { message: payload.userMessage, tone: 'error', action: { label, onClick } });
}
