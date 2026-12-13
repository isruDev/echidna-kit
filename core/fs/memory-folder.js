// In-memory File System Access API fake for node tests (spec 7). Mirrors Chromium's
// swap-file writes: createWritable() adds a visible sibling <name>.crswap; the file
// changes only at close(). Fake choices that are not confirmed browser behavior are
// marked FAKE CHOICE.
import { utf8, decodeUtf8 } from '../csv/bytes.js';

/** Suffix of Chromium swap files. */
const SWAP_SUFFIX = '.crswap';

/**
 * Creates a DOMException.
 *
 * @param {string} name - DOMException name.
 * @param {string} message - Message.
 * @returns {DOMException} The exception.
 */
function domError(name, message) {
  return new DOMException(message, name);
}

/**
 * A node of the in-memory tree.
 *
 * @typedef {object} TreeNode
 * @property {'file'|'directory'} kind - Node kind.
 * @property {string} name - Entry name.
 * @property {TreeNode|null} parent - Parent directory; null for the root or a removed node.
 * @property {Map<string, TreeNode>} children - Directory entries (empty for files).
 * @property {Uint8Array} bytes - File content (empty for directories).
 * @property {number} lastModified - File modification time in ms.
 * @property {boolean} root - True for the root node.
 */

/**
 * Creates a tree node.
 *
 * @param {'file'|'directory'} kind - Node kind.
 * @param {string} name - Entry name.
 * @param {TreeNode|null} parent - Parent.
 * @returns {TreeNode} The node.
 */
function makeNode(kind, name, parent) {
  return { kind, name, parent, children: new Map(), bytes: new Uint8Array(), lastModified: 0, root: false };
}

/**
 * Shared state of one memory folder.
 *
 * @typedef {object} FolderState
 * @property {TreeNode} root - Root node.
 * @property {Map<string, string>} failures - '<path>|<op>' -> DOMException name, one shot.
 * @property {Map<string, string>} locks - Path -> DOMException name raised by close().
 * @property {import('./types.js').PermissionState} permission - Current permission state.
 * @property {boolean} grantOnRequest - requestPermission grants.
 * @property {boolean} detached - Every operation fails with NotFoundError.
 * @property {number} clock - Last lastModified handed out (epoch ms, strictly increasing).
 * @property {() => number} now - Time source in epoch ms.
 */

/**
 * Hands out the next modification time: epoch ms, strictly increasing.
 *
 * @param {FolderState} state - Folder state.
 * @returns {number} The new lastModified value.
 */
function tick(state) {
  state.clock = Math.max(state.now(), state.clock + 1);
  return state.clock;
}

/**
 * Returns a node's path from the root.
 *
 * @param {TreeNode} node - Node.
 * @returns {string} Path with '/' separators; '' for the root.
 */
function pathOf(node) {
  const parts = [];
  for (let n = node; n !== null && !n.root; n = n.parent) parts.unshift(n.name);
  return parts.join('/');
}

/**
 * Tells whether a node is still in the tree.
 *
 * @param {TreeNode} node - Node.
 * @returns {boolean} True when its parent chain reaches the root.
 */
function attached(node) {
  let n = node;
  while (n.parent !== null) n = n.parent;
  return n.root;
}

/**
 * Runs the common checks before an operation.
 *
 * @param {FolderState} state - Folder state.
 * @param {TreeNode} node - Node the operation acts on.
 * @param {import('./types.js').FakeOp} op - Operation.
 * @param {string} [childName] - Child entry name for directory operations.
 * @returns {void}
 * @throws {DOMException} NotFoundError (detached or removed), NotAllowedError (permission), or an injected failure.
 */
function guard(state, node, op, childName) {
  if (state.detached || !attached(node)) throw domError('NotFoundError', 'The entry was not found.');
  if (state.permission !== 'granted') throw domError('NotAllowedError', 'Permission to the folder is not granted.');
  const base = pathOf(node);
  const path = childName === undefined ? base : [base, childName].filter(Boolean).join('/');
  const key = `${path}|${op}`;
  const name = state.failures.get(key);
  if (name !== undefined) {
    state.failures.delete(key);
    throw domError(name, `Injected ${name} on ${op}.`);
  }
}

/**
 * Converts any writable chunk value to bytes.
 *
 * @param {unknown} data - String, Blob, ArrayBuffer or ArrayBuffer view.
 * @returns {Promise<Uint8Array>} Bytes.
 * @throws {TypeError} For other values.
 */
async function toBytes(data) {
  if (typeof data === 'string') return utf8(data);
  if (data instanceof Blob) return new Uint8Array(await data.arrayBuffer());
  if (data instanceof ArrayBuffer) return new Uint8Array(data);
  if (ArrayBuffer.isView(data)) return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  throw new TypeError('Writable data must be a string, Blob, ArrayBuffer or typed array.');
}

/**
 * Writes bytes into a buffer at a position, growing it.
 *
 * @param {Uint8Array} buffer - Current buffer.
 * @param {number} position - Byte offset.
 * @param {Uint8Array} bytes - Bytes to write.
 * @returns {Uint8Array} The new buffer.
 */
function writeAt(buffer, position, bytes) {
  const size = Math.max(buffer.length, position + bytes.length);
  const out = new Uint8Array(size);
  out.set(buffer);
  out.set(bytes, position);
  return out;
}

/**
 * Underlying sink of one writable.
 *
 * @typedef {object} MemorySink
 * @property {(chunk: unknown) => Promise<void>} write - Applies one chunk.
 * @property {() => void} close - Commits the buffer to the file.
 * @property {() => void} abort - Discards the buffer.
 */

/**
 * Builds the underlying sink of one writable.
 *
 * @param {FolderState} state - Folder state.
 * @param {TreeNode} node - File node.
 * @param {TreeNode} swap - Swap node, already in the parent.
 * @param {boolean} keepExistingData - Start from the file's bytes.
 * @returns {MemorySink} Sink with write, close and abort.
 */
function createSink(state, node, swap, keepExistingData) {
  const pending = { buffer: keepExistingData ? node.bytes.slice() : new Uint8Array(), position: 0 };

  /**
   * Removes the swap node from its parent.
   *
   * @returns {void}
   */
  function dropSwap() {
    if (swap.parent !== null) swap.parent.children.delete(swap.name);
    swap.parent = null;
  }

  return {
    /**
     * Applies one chunk: data, or a write/seek/truncate command.
     *
     * @param {unknown} chunk - Chunk.
     * @returns {Promise<void>} Resolves when applied.
     * @throws {DOMException} From guard; the swap file is removed (the stream is errored).
     */
    async write(chunk) {
      try {
        guard(state, node, 'write');
      } catch (err) {
        dropSwap();
        throw err;
      }
      if (typeof chunk === 'object' && chunk !== null && 'type' in chunk) {
        if (chunk.type === 'seek') {
          pending.position = chunk.position;
          return;
        }
        if (chunk.type === 'truncate') {
          pending.buffer = pending.buffer.slice(0, chunk.size);
          if (chunk.size > pending.buffer.length) pending.buffer = writeAt(pending.buffer, chunk.size - 1, new Uint8Array(1));
          pending.position = Math.min(pending.position, chunk.size);
          return;
        }
        if (typeof chunk.position === 'number') pending.position = chunk.position;
        const bytes = await toBytes(chunk.data);
        pending.buffer = writeAt(pending.buffer, pending.position, bytes);
        pending.position += bytes.length;
        swap.bytes = pending.buffer;
        return;
      }
      const bytes = await toBytes(chunk);
      pending.buffer = writeAt(pending.buffer, pending.position, bytes);
      pending.position += bytes.length;
      swap.bytes = pending.buffer;
    },

    /**
     * Replaces the file with the buffer and removes the swap file.
     *
     * @returns {void}
     * @throws {DOMException} The lock error when the file is locked (swap removed, file unchanged).
     */
    close() {
      try {
        guard(state, node, 'close');
      } catch (err) {
        dropSwap();
        throw err;
      }
      const lock = state.locks.get(pathOf(node));
      dropSwap();
      // FAKE CHOICE: a locked file fails at close(), as the research reports for Excel.
      if (lock !== undefined) throw domError(lock, 'The file is locked by another program.');
      node.bytes = pending.buffer;
      node.lastModified = tick(state);
    },

    /**
     * Discards the buffer and removes the swap file.
     *
     * @returns {void}
     */
    abort() {
      dropSwap();
    },
  };
}

/** Writable file stream of the fake (a WritableStream, so pipeTo works). */
class MemoryWritable extends WritableStream {
  /**
   * Wraps a sink.
   *
   * @param {MemorySink} sink - Sink from createSink.
   */
  constructor(sink) {
    super(sink);
  }

  /**
   * Writes data or a command through the stream.
   *
   * @param {unknown} data - Data or {type, position, data, size} command.
   * @returns {Promise<void>} Resolves when written.
   */
  async write(data) {
    const writer = this.getWriter();
    try {
      await writer.write(data);
    } finally {
      writer.releaseLock();
    }
  }

  /**
   * Moves the write position.
   *
   * @param {number} position - Byte offset.
   * @returns {Promise<void>} Resolves when done.
   */
  async seek(position) {
    await this.write({ type: 'seek', position });
  }

  /**
   * Resizes the pending content.
   *
   * @param {number} size - New size in bytes.
   * @returns {Promise<void>} Resolves when done.
   */
  async truncate(size) {
    await this.write({ type: 'truncate', size });
  }
}

/** Base of both handle kinds. */
class MemoryHandle {
  /**
   * Wraps a node.
   *
   * @param {FolderState} state - Folder state.
   * @param {TreeNode} node - Node.
   */
  constructor(state, node) {
    this.state = state;
    this.node = node;
  }

  /**
   * Entry kind.
   *
   * @returns {'file'|'directory'} The kind.
   */
  get kind() {
    return this.node.kind;
  }

  /**
   * Entry name.
   *
   * @returns {string} The name.
   */
  get name() {
    return this.node.name;
  }

  /**
   * Compares two handles.
   *
   * @param {MemoryHandle} other - Other handle.
   * @returns {Promise<boolean>} True when both wrap the same node.
   */
  async isSameEntry(other) {
    return other instanceof MemoryHandle && other.node === this.node;
  }

  /**
   * Reads the permission state.
   *
   * @returns {Promise<import('./types.js').PermissionState>} The folder permission state.
   */
  async queryPermission() {
    return this.state.permission;
  }

  /**
   * Requests permission (a user gesture in the browser).
   *
   * @returns {Promise<import('./types.js').PermissionState>} 'granted' when grantOnRequest was set for a 'prompt' state, else the state.
   */
  async requestPermission() {
    if (this.state.permission === 'prompt' && this.state.grantOnRequest) this.state.permission = 'granted';
    return this.state.permission;
  }
}

/** File handle of the fake. */
class MemoryFileHandle extends MemoryHandle {
  /**
   * Reads the file.
   *
   * @returns {Promise<File>} Snapshot of the content.
   * @throws {DOMException} From guard.
   */
  async getFile() {
    guard(this.state, this.node, 'getFile');
    return new File([this.node.bytes], this.node.name, { lastModified: this.node.lastModified });
  }

  /**
   * Opens a writable through a swap file.
   *
   * @param {{ keepExistingData?: boolean }} [options] - keepExistingData: start from the current bytes.
   * @returns {Promise<MemoryWritable>} Writable stream.
   * @throws {DOMException} From guard.
   */
  async createWritable(options = {}) {
    const { keepExistingData = false } = options;
    // FAKE CHOICE: createWritable on a removed handle throws NotFoundError. Measured on Chromium
    // OPFS: it succeeds. The kit never writes through a removed handle.
    guard(this.state, this.node, 'createWritable');
    const parent = this.node.parent;
    // FAKE CHOICE: two open writables on one file share one swap node. Chromium likely names the
    // second swap file <name>.1.crswap (unverified).
    const swap = makeNode('file', `${this.node.name}${SWAP_SUFFIX}`, parent);
    swap.bytes = keepExistingData ? this.node.bytes.slice() : new Uint8Array();
    parent.children.set(swap.name, swap);
    return new MemoryWritable(createSink(this.state, this.node, swap, keepExistingData));
  }

  /**
   * Moves or renames the file.
   *
   * @param {MemoryDirectoryHandle|string} destOrName - Destination directory, or the new name.
   * @param {string} [newName] - New name when a directory is given.
   * @returns {Promise<void>} Resolves when moved.
   * @throws {DOMException} From guard; InvalidModificationError when the target name is a directory (FAKE CHOICE).
   */
  async move(destOrName, newName) {
    guard(this.state, this.node, 'move');
    // FAKE CHOICE: a locked source (Excel) rejects move() with the configured lock error.
    const lock = this.state.locks.get(pathOf(this.node));
    if (lock !== undefined) throw domError(lock, 'The file is locked by another program.');
    const target = typeof destOrName === 'string' ? this.node.parent : destOrName.node;
    const name = typeof destOrName === 'string' ? destOrName : newName ?? this.node.name;
    guard(this.state, target, 'getFileHandle', name);
    // Measured on Chromium OPFS: move onto an existing file replaces it (no error).
    // FAKE CHOICE: a directory at the target name rejects.
    const existing = target.children.get(name);
    if (existing !== undefined && existing.kind === 'directory') {
      throw domError('InvalidModificationError', 'A directory with that name exists.');
    }
    if (existing !== undefined) existing.parent = null;
    this.node.parent.children.delete(this.node.name);
    this.node.name = name;
    this.node.parent = target;
    target.children.set(name, this.node);
  }
}

/** Directory handle of the fake. */
class MemoryDirectoryHandle extends MemoryHandle {
  /**
   * Gets or creates a child.
   *
   * @param {string} name - Child name.
   * @param {'file'|'directory'} kind - Wanted kind.
   * @param {boolean} create - Create when absent.
   * @returns {TreeNode} Child node.
   * @throws {DOMException} From guard; NotFoundError when absent; TypeMismatchError on the wrong kind.
   */
  child(name, kind, create) {
    guard(this.state, this.node, kind === 'file' ? 'getFileHandle' : 'getDirectoryHandle', name);
    let node = this.node.children.get(name);
    if (node === undefined) {
      if (!create) throw domError('NotFoundError', `${name} was not found.`);
      node = makeNode(kind, name, this.node);
      node.lastModified = tick(this.state);
      this.node.children.set(name, node);
    }
    if (node.kind !== kind) throw domError('TypeMismatchError', `${name} is not a ${kind}.`);
    return node;
  }

  /**
   * Gets a child directory.
   *
   * @param {string} name - Name.
   * @param {{ create?: boolean }} [options] - create: make it when absent.
   * @returns {Promise<MemoryDirectoryHandle>} Handle.
   * @throws {DOMException} From child().
   */
  async getDirectoryHandle(name, options = {}) {
    return new MemoryDirectoryHandle(this.state, this.child(name, 'directory', options.create === true));
  }

  /**
   * Gets a child file.
   *
   * @param {string} name - Name.
   * @param {{ create?: boolean }} [options] - create: make it (empty) when absent.
   * @returns {Promise<MemoryFileHandle>} Handle.
   * @throws {DOMException} From child().
   */
  async getFileHandle(name, options = {}) {
    return new MemoryFileHandle(this.state, this.child(name, 'file', options.create === true));
  }

  /**
   * Removes a child.
   *
   * @param {string} name - Name.
   * @param {{ recursive?: boolean }} [options] - recursive: allow a non-empty directory.
   * @returns {Promise<void>} Resolves when removed.
   * @throws {DOMException} From guard; NotFoundError; InvalidModificationError for a non-empty directory; the lock error for a locked file.
   */
  async removeEntry(name, options = {}) {
    guard(this.state, this.node, 'removeEntry', name);
    const node = this.node.children.get(name);
    if (node === undefined) throw domError('NotFoundError', `${name} was not found.`);
    if (node.kind === 'directory' && node.children.size > 0 && options.recursive !== true) {
      throw domError('InvalidModificationError', `${name} is not empty.`);
    }
    const lock = this.state.locks.get(pathOf(node));
    if (lock !== undefined) throw domError(lock, 'The file is locked by another program.');
    this.node.children.delete(name);
    node.parent = null;
  }

  /**
   * Iterates [name, handle] pairs in insertion order.
   *
   * @yields {[string, MemoryHandle]} One [name, handle] pair per entry.
   * @returns {AsyncGenerator<[string, MemoryHandle]>} Entries.
   * @throws {DOMException} From guard.
   */
  async *entries() {
    guard(this.state, this.node, 'getDirectoryHandle');
    for (const node of [...this.node.children.values()]) {
      const handle = node.kind === 'file' ? new MemoryFileHandle(this.state, node) : new MemoryDirectoryHandle(this.state, node);
      yield [node.name, handle];
    }
  }

  /**
   * Iterates names.
   *
   * @yields {string} One name per entry.
   * @returns {AsyncGenerator<string>} Names.
   */
  async *keys() {
    for await (const [name] of this.entries()) yield name;
  }

  /**
   * Iterates handles.
   *
   * @yields {MemoryHandle} One handle per entry.
   * @returns {AsyncGenerator<MemoryHandle>} Handles.
   */
  async *values() {
    for await (const [, handle] of this.entries()) yield handle;
  }

  /**
   * Async iteration equals entries().
   *
   * @returns {AsyncGenerator<[string, MemoryHandle]>} Entries.
   */
  [Symbol.asyncIterator]() {
    return this.entries();
  }
}

/**
 * Finds or creates the node at a path (control use; no guards).
 *
 * @param {FolderState} state - Folder state.
 * @param {string} path - File path.
 * @param {boolean} create - Create the file and its parents.
 * @returns {TreeNode|null} The node, or null when absent and not created.
 */
function nodeAt(state, path, create) {
  const parts = path.split('/').filter(Boolean);
  let node = state.root;
  for (let i = 0; i < parts.length; i += 1) {
    let next = node.children.get(parts[i]);
    if (next === undefined) {
      if (!create) return null;
      next = makeNode(i === parts.length - 1 ? 'file' : 'directory', parts[i], node);
      node.children.set(parts[i], next);
    }
    node = next;
  }
  return node;
}

/**
 * Collects every file of a subtree as text.
 *
 * @param {TreeNode} node - Directory node.
 * @param {Record<string, string>} out - Accumulator.
 * @returns {void}
 */
function collectText(node, out) {
  for (const child of node.children.values()) {
    if (child.kind === 'file') out[pathOf(child)] = decodeUtf8(child.bytes);
    else collectText(child, out);
  }
}

/**
 * Builds the test control of a folder.
 *
 * @param {FolderState} state - Folder state.
 * @returns {import('./types.js').MemoryFolderControl} Control.
 */
function createControl(state) {
  return {
    /**
     * Fails the next matching operation.
     *
     * @param {string} path - File or directory path ('' for the root).
     * @param {import('./types.js').FakeOp} op - Operation.
     * @param {string} [errorName] - DOMException name.
     * @returns {void}
     */
    failNext(path, op, errorName = 'InvalidStateError') {
      state.failures.set(`${path}|${op}`, errorName);
    },
    /**
     * Locks a file.
     *
     * @param {string} path - File path.
     * @param {string} [errorName] - DOMException name raised by close().
     * @returns {void}
     */
    lock(path, errorName = 'NoModificationAllowedError') {
      state.locks.set(path, errorName);
    },
    /**
     * Unlocks a file.
     *
     * @param {string} path - File path.
     * @returns {void}
     */
    unlock(path) {
      state.locks.delete(path);
    },
    /**
     * Sets the permission state.
     *
     * @param {import('./types.js').PermissionState} permission - New state.
     * @param {import('./types.js').PermissionOptions} [options] - grantOnRequest.
     * @returns {void}
     */
    setPermission(permission, options = {}) {
      state.permission = permission;
      state.grantOnRequest = options.grantOnRequest === true;
    },
    /**
     * Detaches the folder.
     *
     * @returns {void}
     */
    detach() {
      state.detached = true;
    },
    /**
     * Reattaches the folder.
     *
     * @returns {void}
     */
    reattach() {
      state.detached = false;
    },
    /**
     * Writes a text file directly.
     *
     * @param {string} path - File path.
     * @param {string} text - Content.
     * @returns {void}
     */
    writeText(path, text) {
      const node = nodeAt(state, path, true);
      node.bytes = utf8(text);
      // Like a real external edit: the modified time moves forward.
      node.lastModified = tick(state);
    },
    /**
     * Writes a binary file directly.
     *
     * @param {string} path - File path.
     * @param {Uint8Array} bytes - Content.
     * @returns {void}
     */
    writeBytes(path, bytes) {
      const node = nodeAt(state, path, true);
      node.bytes = bytes.slice();
      node.lastModified = tick(state);
    },
    /**
     * Reads a text file directly.
     *
     * @param {string} path - File path.
     * @returns {string|null} Text, or null when absent.
     */
    readText(path) {
      const node = nodeAt(state, path, false);
      return node === null || node.kind !== 'file' ? null : decodeUtf8(node.bytes);
    },
    /**
     * Reads a binary file directly.
     *
     * @param {string} path - File path.
     * @returns {Uint8Array|null} Bytes, or null when absent.
     */
    readBytes(path) {
      const node = nodeAt(state, path, false);
      return node === null || node.kind !== 'file' ? null : node.bytes.slice();
    },
    /**
     * Tells whether an entry exists.
     *
     * @param {string} path - Path.
     * @returns {boolean} True when present.
     */
    exists(path) {
      return nodeAt(state, path, false) !== null;
    },
    /**
     * Lists every file as text.
     *
     * @returns {Record<string, string>} Path -> text, sorted by path.
     */
    snapshot() {
      const out = {};
      collectText(state.root, out);
      return Object.fromEntries(Object.entries(out).sort(compareEntryKeys));
    },
  };
}

/**
 * Sort callback: orders [key, value] pairs by key.
 *
 * @param {[string, string]} a - First pair.
 * @param {[string, string]} b - Second pair.
 * @returns {number} Negative, zero or positive.
 */
function compareEntryKeys(a, b) {
  return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0;
}

/**
 * Creates an empty in-memory folder with full permission.
 *
 * @param {import('./types.js').MemoryFolderOptions} [options] - Root name.
 * @returns {import('./types.js').MemoryFolder} Root handle and control.
 * @example
 * const { root, control } = createMemoryFolder();
 * control.lock('records/used_ids.csv');
 */
export function createMemoryFolder(options = {}) {
  const { name = 'lab', now = Date.now } = options;
  const rootNode = makeNode('directory', name, null);
  rootNode.root = true;
  const state = { root: rootNode, failures: new Map(), locks: new Map(), permission: 'granted', grantOnRequest: false, detached: false, clock: 0, now };
  return { root: new MemoryDirectoryHandle(state, rootNode), control: createControl(state) };
}
