// Protocol QR JSON (spec 4.7): eDNALabel v2 output, eDNALite v3 input. Hard cap of
// 350 characters of minified JSON; the eDNALabel v2 spec may lower it after a
// bench-light scan test.
import { ContractError } from '../core/errors/echidna-error.js';
import { isPrefixedId, ID_PREFIXES } from './ids.js';

/** Longest minified payload, in characters. */
export const PROTOCOL_QR_MAX_CHARS = 350;
/** Current contract version. */
export const PROTOCOL_QR_VERSION = 1;
/** Keys a payload may have. */
const KEYS = new Set(['t', 'v', 'id', 'n', 'rgt', 'eqp', 'off', 'rem']);
/** Keys the offshoot prompt may have. */
const OFF_KEYS = new Set(['n', 'p', 'l']);
/** Keys every payload must have. */
const REQUIRED = Object.freeze(['t', 'v', 'id', 'n', 'rgt', 'eqp', 'rem']);

/**
 * Throws the contract error.
 *
 * @param {string} reason - Reason code.
 * @returns {never} Never returns.
 * @throws {ContractError} Always, CONTRACT_ROW_INVALID.
 */
function invalid(reason) {
  throw new ContractError('CONTRACT_ROW_INVALID', { context: { contract: 'protocol-qr', reason } });
}

/**
 * Tells whether a value is an array of strings.
 *
 * @param {unknown} value - Value.
 * @returns {boolean} True for string[].
 */
function isStringArray(value) {
  if (!Array.isArray(value)) return false;
  for (const item of value) if (typeof item !== 'string') return false;
  return true;
}

/**
 * Checks a parsed payload against the contract.
 *
 * @param {Record<string, unknown>} p - Parsed payload.
 * @returns {import('./types.js').ProtocolQr} The payload.
 * @throws {ContractError} CONTRACT_ROW_INVALID on any violation.
 */
function checkPayload(p) {
  for (const key of Object.keys(p)) if (!KEYS.has(key)) invalid('unknown_key');
  for (const key of REQUIRED) if (!(key in p)) invalid('missing_key');
  if (p.t !== 'SOP') invalid('bad_t');
  if (!Number.isInteger(p.v) || Number(p.v) < 1) invalid('bad_v');
  if (typeof p.id !== 'string' || !p.id.startsWith('SOP-') || !isPrefixedId(p.id)) invalid('bad_id');
  if (typeof p.n !== 'string' || p.n === '') invalid('bad_n');
  if (!isStringArray(p.rgt) || !isStringArray(p.eqp)) invalid('bad_hints');
  if (p.rem !== 0 && p.rem !== 1) invalid('bad_rem');
  if ('off' in p) {
    const off = p.off;
    if (typeof off !== 'object' || off === null) invalid('bad_off');
    for (const key of Object.keys(off)) if (!OFF_KEYS.has(key)) invalid('bad_off');
    const { n, p: prefix, l } = off;
    if (!Number.isInteger(n) || n < 1 || typeof prefix !== 'string' || !Object.hasOwn(ID_PREFIXES, prefix)
      || typeof l !== 'string' || l === '') invalid('bad_off');
  }
  if (JSON.stringify(p).length > PROTOCOL_QR_MAX_CHARS) invalid('over_budget');
  return p;
}

/**
 * Parses and validates a scanned Protocol QR payload.
 *
 * @param {string} text - Scanned text.
 * @returns {import('./types.js').ProtocolQr} The payload.
 * @throws {ContractError} CONTRACT_ROW_INVALID for bad JSON, a broken rule or more than 350 minified characters.
 * @example
 * parseProtocolQr('{"t":"SOP","v":1,"id":"SOP-X","n":"X","rgt":[],"eqp":[],"rem":0}');
 */
export function parseProtocolQr(text) {
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    invalid('not_json');
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) invalid('not_object');
  return checkPayload(parsed);
}

/**
 * Validates a payload and writes its minified JSON (what eDNALabel prints).
 *
 * @param {import('./types.js').ProtocolQr} payload - Payload.
 * @returns {string} Minified JSON, at most 350 characters.
 * @throws {ContractError} CONTRACT_ROW_INVALID when the payload breaks the contract.
 * @example
 * encodeProtocolQr({ t: 'SOP', v: 1, id: 'SOP-X', n: 'X', rgt: [], eqp: [], rem: 0 });
 */
export function encodeProtocolQr(payload) {
  return JSON.stringify(checkPayload({ ...payload }));
}
