// Reads a zip back (verify and restore). fflate Unzip delivers all data inside push().
import { Unzip, UnzipInflate } from 'fflate';
import { concatBytes } from '../csv/bytes.js';

/**
 * Reads every entry of a zip.
 *
 * @param {Uint8Array} bytes - Whole archive.
 * @returns {import('./types.js').ArchiveEntry[]} Entries in zip order.
 * @throws {Error} When fflate cannot read the archive.
 * @example
 * const entries = readArchive(new Uint8Array(await (await target.read(name)).arrayBuffer()));
 */
export function readArchive(bytes) {
  const out = [];
  let failure = null;
  const unzip = new Unzip(
    /**
     * Starts one entry.
     *
     * @param {import('fflate').UnzipFile} file - Entry.
     * @returns {void}
     */
    function onFile(file) {
      const parts = [];
      /**
       * Collects entry data.
       *
       * @param {Error|null} err - fflate error.
       * @param {Uint8Array} chunk - Data.
       * @param {boolean} final - Last chunk.
       * @returns {void}
       */
      file.ondata = function onData(err, chunk, final) {
        if (err) {
          failure = err;
          return;
        }
        parts.push(chunk);
        if (final) out.push({ path: file.name, bytes: concatBytes(parts) });
      };
      file.start();
    },
  );
  unzip.register(UnzipInflate);
  unzip.push(bytes, true);
  if (failure !== null) throw failure;
  return out;
}
