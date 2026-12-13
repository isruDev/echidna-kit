import { describe, it, expect, vi, afterEach } from 'vitest';
import { showToast } from './toast.js';
import { showBanner, clearBanner, errorBanner } from './banner.js';
import { showDialog } from './dialog.js';
import { bindThemeToggle } from './theme-toggle.js';
import { showUpdateBanner } from './update-banner.js';

/** Storage key used by the theme tests. */
const KEY = 'kit-test-theme';

afterEach(() => {
  document.body.replaceChildren();
  delete document.documentElement.dataset.theme;
  localStorage.removeItem(KEY);
});

describe('toast', () => {
  it('shows a status message that removes itself', async () => {
    const region = document.createElement('div');
    document.body.append(region);
    const el = showToast(region, 'Saved', 20);
    expect(el.hasAttribute('role')).toBe(false);
    expect(region.textContent).toBe('Saved');
    await new Promise(
      /**
       * Waits past the toast lifetime.
       *
       * @param {(value: void) => void} resolve - Resolve.
       * @returns {void}
       */
      function wait(resolve) {
        setTimeout(resolve, 40);
      },
    );
    expect(region.children).toHaveLength(0);
  });
});

describe('banner', () => {
  it('shows one banner with one recovery button and replaces it on the next call', () => {
    const region = document.createElement('div');
    document.body.append(region);
    const onAction = vi.fn();
    showBanner(region, { message: 'Backup folder not found.', tone: 'warn', action: { label: 'Pick folder', onClick: onAction } });
    showBanner(region, { message: 'Second problem.', tone: 'error', action: { label: 'Retry', onClick: onAction } });
    const banners = region.querySelectorAll('.banner');
    expect(banners).toHaveLength(1);
    expect(banners[0].classList.contains('banner-error')).toBe(true);
    expect(banners[0].getAttribute('role')).toBe('alert');
    const button = banners[0].querySelector('button.banner-action');
    expect(button.textContent).toBe('Retry');
    button.click();
    expect(onAction).toHaveBeenCalledTimes(1);
    clearBanner(region);
    expect(region.children).toHaveLength(0);
  });

  it('builds a banner from an error.raised payload', () => {
    const region = document.createElement('div');
    const run = vi.fn();
    errorBanner(region, { userMessage: 'The file is open in another program.', recovery: { label: 'Try again', actionId: 'records.retry' } }, run);
    region.querySelector('button').click();
    expect(run).toHaveBeenCalledWith('records.retry');
    expect(region.querySelector('.banner-message').textContent).toBe('The file is open in another program.');
  });
});

describe('dialog', () => {
  it('resolves with the chosen action id, or null on Escape', async () => {
    const choice = showDialog(document, { title: 'Restore backup?', message: 'Pick an empty folder.', actions: [{ id: 'cancel', label: 'Cancel' }, { id: 'go', label: 'Restore', primary: true }] });
    const dialog = document.querySelector('dialog.dialog');
    expect(dialog.open).toBe(true);
    const heading = dialog.querySelector('h2');
    expect(heading.textContent).toBe('Restore backup?');
    expect(heading.id).not.toBe('');
    expect(dialog.getAttribute('aria-labelledby')).toBe(heading.id);
    expect(document.getElementById(heading.id)).toBe(heading);
    dialog.querySelector('.btn-primary').click();
    expect(await choice).toBe('go');
    expect(document.querySelector('dialog')).toBeNull();
    const second = showDialog(document, { title: 'T', message: 'M', actions: [{ id: 'ok', label: 'OK' }] });
    expect(document.querySelector('dialog h2').id).not.toBe(heading.id);
    document.querySelector('dialog').dispatchEvent(new Event('cancel'));
    expect(await second).toBeNull();
  });
});

describe('theme toggle', () => {
  it('restores the saved theme and flips and saves on click', () => {
    localStorage.setItem(KEY, 'light');
    const button = document.createElement('button');
    document.body.append(button);
    bindThemeToggle(button, { storageKey: KEY });
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(button.getAttribute('aria-pressed')).toBe('true');
    button.click();
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(localStorage.getItem(KEY)).toBe('dark');
    expect(button.getAttribute('aria-label')).toBe('Use light theme');
  });

  it('labels the toggle from the OS theme when nothing is saved, without forcing data-theme', () => {
    const button = document.createElement('button');
    document.body.append(button);
    bindThemeToggle(button, { storageKey: KEY });
    const osLight = matchMedia('(prefers-color-scheme: light)').matches;
    expect(document.documentElement.dataset.theme).toBeUndefined();
    expect(button.getAttribute('aria-pressed')).toBe(String(osLight));
    expect(button.getAttribute('aria-label')).toBe(osLight ? 'Use dark theme' : 'Use light theme');
  });
});

describe('update banner (lifted from eDNALabel)', () => {
  it('adds one banner whose button reads "Update ready, reload"', () => {
    const onReload = vi.fn();
    showUpdateBanner(document, onReload);
    showUpdateBanner(document, onReload);
    const banners = document.querySelectorAll('.update-banner');
    expect(banners).toHaveLength(1);
    const button = banners[0].querySelector('button');
    expect(button.textContent).toBe('Update ready, reload');
    button.click();
    expect(onReload).toHaveBeenCalledTimes(1);
  });
});
