import { describe, it, expect } from 'vitest';
import { PYTHON_COMMANDS, resolvePython, runPython } from './run-python.mjs';

/**
 * Builds a probe that records the commands it sees.
 *
 * @param {string[]} tried - Receives each probed command.
 * @param {string|null} works - The one command that passes, or null for none.
 * @returns {(command: string) => boolean} The probe.
 */
function recordingProbe(tried, works) {
  /**
   * Records the command and reports whether it is the working one.
   *
   * @param {string} command - Probed command.
   * @returns {boolean} True for the working command.
   */
  return function probe(command) {
    tried.push(command);
    return command === works;
  };
}

/**
 * A probe that finds nothing.
 *
 * @returns {boolean} Always false.
 */
function noPython() {
  return false;
}

describe('resolvePython', () => {
  it('tries python3, then python, then py, and returns the first that works', () => {
    const tried = [];
    expect(PYTHON_COMMANDS).toEqual(['python3', 'python', 'py']);
    expect(resolvePython(recordingProbe(tried, 'py'))).toBe('py');
    expect(tried).toEqual(['python3', 'python', 'py']);
  });

  it('stops at the first working command', () => {
    const tried = [];
    expect(resolvePython(recordingProbe(tried, 'python3'))).toBe('python3');
    expect(tried).toEqual(['python3']);
  });

  it('returns null when none work', () => {
    expect(resolvePython(noPython)).toBeNull();
  });
});

describe('runPython', () => {
  it('runs the real interpreter and returns its exit status', () => {
    expect(runPython(['-c', 'import sys; sys.exit(3)'], 'ignore')).toBe(3);
  });

  it('returns 127 when no interpreter is found', () => {
    expect(runPython(['-c', 'pass'], 'ignore', noPython)).toBe(127);
  });
});
