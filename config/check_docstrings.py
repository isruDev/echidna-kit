"""Fail when any Python module, class or function in the given paths lacks a docstring.

Usage: python config/check_docstrings.py <path> [<path> ...]
Exit code 1 and one line per missing docstring when anything is undocumented.
"""

import ast
import sys
from pathlib import Path


def missing_docstrings(source: str, filename: str) -> list[str]:
    """Return one message per module, class or function without a docstring.

    Args:
        source: Python source text.
        filename: Name used in the messages.

    Returns:
        Messages like "file.py:12 function make_png has no docstring".
    """
    tree = ast.parse(source, filename=filename)
    problems = []
    if ast.get_docstring(tree) is None:
        problems.append(f"{filename}:1 module has no docstring")
    for node in ast.walk(tree):
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
            if ast.get_docstring(node) is None:
                kind = "class" if isinstance(node, ast.ClassDef) else "function"
                problems.append(f"{filename}:{node.lineno} {kind} {node.name} has no docstring")
    return problems


def python_files(paths: list[str]) -> list[Path]:
    """Expand files and folders into a sorted list of .py files.

    Args:
        paths: Files or directories to check.

    Returns:
        Every .py file found, sorted.
    """
    found = []
    for raw in paths:
        p = Path(raw)
        found.extend(sorted(p.rglob("*.py")) if p.is_dir() else [p])
    return found


def main(argv: list[str]) -> int:
    """Check every .py file under the given paths and print problems.

    Args:
        argv: Command-line paths.

    Returns:
        Process exit code: 0 when all documented, 1 otherwise.
    """
    problems = []
    for f in python_files(argv):
        problems.extend(missing_docstrings(f.read_text(encoding="utf-8"), str(f)))
    for line in problems:
        print(line)
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:] or ["config"]))
