// Modal dialog with a title, a message and buttons (styles: ui/styles/dialog.css).

/** Counter for unique heading ids (aria-labelledby). */
let dialogCount = 0;

/**
 * One dialog button.
 *
 * @typedef {object} DialogAction
 * @property {string} id - Value the dialog resolves with.
 * @property {string} label - Button text.
 * @property {boolean} [primary] - Primary style.
 */

/**
 * Dialog content.
 *
 * @typedef {object} DialogOptions
 * @property {string} title - Heading.
 * @property {string} message - Body text.
 * @property {DialogAction[]} actions - Buttons, left to right.
 */

/**
 * Shows a modal dialog and waits for a choice.
 *
 * @param {Document} doc - Document.
 * @param {DialogOptions} options - Title, message, buttons.
 * @returns {Promise<string|null>} The chosen action id, or null when dismissed (Escape).
 * @example
 * if (await showDialog(document, { title: 'Restore?', message, actions }) === 'restore') await restore();
 */
export function showDialog(doc, options) {
  const { title, message, actions } = options;
  const dialog = doc.createElement('dialog');
  dialog.className = 'dialog';
  const body = doc.createElement('div');
  body.className = 'dialog-body';
  const head = doc.createElement('div');
  head.className = 'dialog-head';
  const heading = doc.createElement('h2');
  dialogCount += 1;
  heading.id = `echidna-dialog-title-${dialogCount}`;
  heading.textContent = title;
  dialog.setAttribute('aria-labelledby', heading.id);
  head.append(heading);
  const text = doc.createElement('p');
  text.className = 'dialog-summary';
  text.textContent = message;
  const row = doc.createElement('div');
  row.className = 'dialog-actions';
  body.append(head, text, row);
  dialog.append(body);
  return new Promise(
    /**
     * Wires the buttons and opens the dialog.
     *
     * @param {(value: string|null) => void} resolve - Resolve.
     * @returns {void}
     */
    function open(resolve) {
      /**
       * Closes the dialog and resolves.
       *
       * @param {string|null} value - Chosen id, or null.
       * @returns {void}
       */
      function finish(value) {
        dialog.close();
        dialog.remove();
        resolve(value);
      }
      for (const action of actions) {
        const button = doc.createElement('button');
        button.type = 'button';
        button.className = action.primary ? 'btn btn-primary' : 'btn';
        button.textContent = action.label;
        button.addEventListener('click', finish.bind(null, action.id));
        row.append(button);
      }
      /**
       * Handles Escape (the cancel event).
       *
       * @param {Event} event - Cancel event.
       * @returns {void}
       */
      function onCancel(event) {
        event.preventDefault();
        finish(null);
      }
      dialog.addEventListener('cancel', onCancel);
      doc.body.append(dialog);
      dialog.showModal();
    },
  );
}
