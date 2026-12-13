// The one builder of the error.raised payload, shared by the three catch points.

/**
 * Builds the error.raised payload.
 *
 * @param {import('./echidna-error.js').EchidnaError} error - The error.
 * @param {import('./types.js').ErrorOrigin} origin - Which catch point and run it came from.
 * @returns {import('../../contracts/types.js').ErrorRaisedPayload} The payload.
 * @example
 * bus.emit('error.raised', errorPayload(err, { source: 'action', actionId, correlationId }));
 */
export function errorPayload(error, origin) {
  return {
    code: error.code,
    area: error.area,
    message: error.message,
    userMessage: error.userMessage,
    recovery: { label: error.recovery.label, actionId: error.recovery.actionId },
    context: { ...error.context },
    source: origin.source,
    actionId: origin.actionId ?? null,
    event: origin.event ?? null,
    correlationId: origin.correlationId ?? null,
  };
}
