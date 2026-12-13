// Theme toggle: data-theme on <html>, remembered in localStorage. From eDNALabel
// bindTheme (src/ui/theme-tabs.js) with the button and storage key passed in.
// Icons: .theme-toggle .icon-sun / .icon-moon (ui/styles/controls.css).

/**
 * Options of bindThemeToggle.
 *
 * @typedef {object} ThemeToggleOptions
 * @property {string} storageKey - localStorage key, one per app (e.g. 'ednahub-theme').
 */

/**
 * Reads the theme in effect: the explicit choice, else the system preference.
 *
 * @param {Document} doc - Document.
 * @returns {'light'|'dark'} Current theme.
 */
function currentTheme(doc) {
  const set = doc.documentElement.dataset.theme;
  if (set === 'light' || set === 'dark') return set;
  return doc.defaultView?.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}

/**
 * Sets the toggle's pressed state and label for the theme in effect.
 *
 * @param {HTMLElement} button - The theme toggle.
 * @param {'light'|'dark'} theme - Theme in effect.
 * @returns {void}
 */
function labelToggle(button, theme) {
  button.setAttribute('aria-pressed', String(theme === 'light'));
  button.setAttribute('aria-label', theme === 'light' ? 'Use dark theme' : 'Use light theme');
}

/**
 * Applies a theme and updates the toggle's state and label.
 *
 * @param {Document} doc - Document.
 * @param {HTMLElement} button - The theme toggle.
 * @param {'light'|'dark'} theme - Theme to show.
 * @returns {void}
 */
function applyTheme(doc, button, theme) {
  doc.documentElement.dataset.theme = theme;
  labelToggle(button, theme);
}

/**
 * Reads the saved theme.
 *
 * @param {string} key - Storage key.
 * @returns {string|null} Saved value, or null (also when storage is blocked).
 */
function readSaved(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/**
 * Wires a theme toggle button and restores the saved theme.
 *
 * @param {HTMLElement} button - The toggle (give it class "theme-toggle" for the icon rules).
 * @param {ThemeToggleOptions} options - Storage key.
 * @returns {void}
 * @example
 * bindThemeToggle(document.querySelector('.theme-toggle'), { storageKey: 'ednahub-theme' });
 */
export function bindThemeToggle(button, options) {
  const { storageKey } = options;
  const doc = button.ownerDocument;
  const saved = readSaved(storageKey);
  if (saved === 'light' || saved === 'dark') applyTheme(doc, button, saved);
  else labelToggle(button, currentTheme(doc));

  /**
   * Flips the theme and remembers it.
   *
   * @returns {void}
   */
  function onClick() {
    const next = currentTheme(doc) === 'light' ? 'dark' : 'light';
    applyTheme(doc, button, next);
    try {
      localStorage.setItem(storageKey, next);
    } catch {
      // Private mode or blocked storage: the choice lasts for this visit only.
    }
  }

  button.addEventListener('click', onClick);
}
