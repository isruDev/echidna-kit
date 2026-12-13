#!/usr/bin/env node
// Cross-platform Python launcher for npm scripts: tries python3, python, then py (the
// Windows launcher), and runs the first that works. Usage: node scripts/run-python.mjs <args...>
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

/** Interpreter commands in the order they are tried. */
export const PYTHON_COMMANDS = Object.freeze(['python3', 'python', 'py']);

/**
 * Tells whether a command starts a working Python 3 interpreter.
 *
 * @param {string} command - Executable name.
 * @returns {boolean} True when `<command> -c "import sys"` exits 0 (Windows Store stubs exit non-zero).
 * @example
 * probePython('python3');
 */
export function probePython(command) {
  const result = spawnSync(command, ['-c', 'import sys'], { stdio: 'ignore' });
  return !result.error && result.status === 0;
}

/**
 * Picks the first working interpreter command.
 *
 * @param {(command: string) => boolean} [probe] - Check for one command; defaults to probePython.
 * @returns {string|null} The command, or null when none works.
 * @example
 * resolvePython(); // 'python3' on macOS and Linux, 'python' or 'py' on Windows
 */
export function resolvePython(probe = probePython) {
  for (const command of PYTHON_COMMANDS) {
    if (probe(command)) return command;
  }
  return null;
}

/**
 * Runs Python with the given arguments.
 *
 * @param {string[]} args - Arguments for the interpreter.
 * @param {'inherit'|'ignore'} [stdio] - Child stdio; defaults to 'inherit'.
 * @param {(command: string) => boolean} [probe] - Interpreter check; defaults to probePython.
 * @returns {number} Exit status of the child, or 127 when no interpreter was found.
 * @example
 * process.exitCode = runPython(['config/check_docstrings.py', 'config']);
 */
export function runPython(args, stdio = 'inherit', probe = probePython) {
  const command = resolvePython(probe);
  if (command === null) {
    if (stdio === 'inherit') console.error(`No Python found: tried ${PYTHON_COMMANDS.join(', ')}. Install Python 3.`);
    return 127;
  }
  const result = spawnSync(command, args, { stdio });
  return result.status ?? 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = runPython(process.argv.slice(2));
}
