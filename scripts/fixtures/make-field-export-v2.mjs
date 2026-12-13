#!/usr/bin/env node
// Generates contracts/fixtures/field-export-v2/ with eDNALite v2.0.0's own export code.
// Reads js/ and scripts/examples/ at the tag with `git show` (read-only on eDNALite),
// links eDNALite's node_modules into the temp tree (js/db.js imports 'idb'), then runs
// generateCSV / generateSQLite exactly as eDNALite's scripts/examples/build-examples.mjs.
// Usage: node scripts/fixtures/make-field-export-v2.mjs --ednalite ../eDNABook [--ref v2.0.0]
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync,mkdirSync, writeFileSync, readFileSync, rmSync, symlinkSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

/** Time zone of eDNALite's tests and examples; collection_date carries its offset. */
const TIME_ZONE = 'America/Toronto';
/** Kit repo root. */
const KIT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
/** Output folder. */
const OUT_DIR = join(KIT_ROOT, 'contracts', 'fixtures', 'field-export-v2');
/** Fixed record timestamps (deterministic output). */
const CREATED = '2026-06-12T12:00:00.000Z';

/**
 * Reads the command-line flags.
 *
 * @param {string[]} argv - Arguments after the script path.
 * @returns {{ ednalite: string, ref: string }} eDNALite checkout path (relative to the kit root or absolute) and git ref.
 * @throws {Error} When --ednalite is missing.
 * @example
 * parseArgs(['--ednalite', '../eDNABook']); // { ednalite: '../eDNABook', ref: 'v2.0.0' }
 */
export function parseArgs(argv) {
  let ednalite = '';
  let ref = 'v2.0.0';
  for (let i = 0; i < argv.length; i += 2) {
    if (argv[i] === '--ednalite') ednalite = argv[i + 1] ?? '';
    if (argv[i] === '--ref') ref = argv[i + 1] ?? ref;
  }
  if (ednalite === '') throw new Error('Pass --ednalite <path to the eDNALite checkout>, e.g. --ednalite ../eDNABook');
  return { ednalite, ref };
}

/**
 * Builds one sample record in eDNALite's IndexedDB shape (scripts/examples/example-data.js sample()).
 *
 * @param {string} projectId - Owning project id.
 * @param {{ sampleId: string, scannedAt: string, metadata: Record<string, string>, editLog?: Array<{ at: string, field: string, from: string, to: string }> }} data - Values.
 * @returns {Record<string, unknown>} Sample record.
 */
function sampleRecord(projectId, data) {
  return {
    id: `${projectId}-${data.sampleId}`,
    projectId,
    sampleId: data.sampleId,
    scannedAt: data.scannedAt,
    latitude: 44.5601,
    longitude: -76.3202,
    gpsAccuracy: 6,
    metadata: data.metadata,
    photoFilename: null,
    editLog: data.editLog ?? [],
    createdAt: CREATED,
    updatedAt: CREATED,
  };
}

/**
 * The kit's edge-case samples appended to the aquatic example project.
 *
 * @param {string} projectId - Aquatic project id.
 * @returns {Array<Record<string, unknown>>} Free-text ID, case-only duplicate, unparseable time, two-entry edit log.
 * @example
 * extraSamples('example-aquatic').length; // 4
 */
export function extraSamples(projectId) {
  return [
    sampleRecord(projectId, {
      sampleId: 'lo 003_b',
      scannedAt: '2026-06-12T11:00',
      metadata: { samplers: 'Jo "JJ" Smith, Al', sample_type: 'Field Sample', env_medium: 'Freshwater' },
    }),
    sampleRecord(projectId, { sampleId: 'lo-001', scannedAt: '2026-06-12T11:30', metadata: { sample_type: 'Field Sample' } }),
    sampleRecord(projectId, { sampleId: 'LO-004', scannedAt: 'spring 2026', metadata: { sample_type: 'Field Sample' } }),
    sampleRecord(projectId, {
      sampleId: 'LO-005',
      scannedAt: '2026-06-13T09:00',
      metadata: { sample_type: 'Field Sample', ph: '7.2', depth_m: '1.5' },
      editLog: [
        { at: '2026-06-14T09:00:00.000Z', field: 'ph', from: '7', to: '7.2' },
        { at: '2026-06-15T10:30:00.000Z', field: 'depth_m', from: '', to: '1.5' },
      ],
    }),
  ];
}

/**
 * Reads an installed package's version from its package.json file.
 *
 * @param {string} modules - node_modules folder.
 * @param {string} name - Package name.
 * @returns {string} The version.
 * @remarks Read from disk because sql.js's exports map does not export ./package.json.
 */
function packageVersion(modules, name) {
  return JSON.parse(readFileSync(join(modules, name, 'package.json'), 'utf8')).version;
}

/**
 * Runs git in a repository.
 *
 * @param {string} dir - Repository path.
 * @param {string[]} args - git arguments.
 * @returns {Buffer} Standard output bytes.
 */
function git(dir, args) {
  return execFileSync('git', ['-C', dir, ...args]);
}

/**
 * Copies js/ and scripts/examples/ at a ref into a folder.
 *
 * @param {string} dir - eDNALite repository.
 * @param {string} ref - Git ref.
 * @param {string} dest - Destination folder.
 * @returns {number} Files copied.
 */
function copyTree(dir, ref, dest) {
  const names = git(dir, ['ls-tree', '-r', '--name-only', ref, '--', 'js', 'scripts/examples']).toString('utf8').split('\n');
  let count = 0;
  for (const name of names) {
    if (name === '') continue;
    const target = join(dest, name);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, git(dir, ['show', `${ref}:${name}`]));
    count += 1;
  }
  return count;
}

/**
 * Writes one fixture and returns its SHA-256.
 *
 * @param {string} name - File name inside OUT_DIR.
 * @param {string|Uint8Array} data - Content.
 * @returns {string} Lowercase hex SHA-256 of the bytes written.
 */
function writeFixture(name, data) {
  writeFileSync(join(OUT_DIR, name), data);
  return createHash('sha256').update(data).digest('hex');
}

/**
 * Deletes the scratch tree, unlinking the node_modules junction first so the recursive delete never reaches eDNALite.
 *
 * @param {string} tmp - Scratch folder.
 * @param {string} modules - The junction path inside the scratch folder.
 * @returns {void}
 * @throws {Error} When the junction cannot be unlinked (other than not existing) or is still present.
 */
function removeScratch(tmp, modules) {
  try {
    unlinkSync(modules);
  } catch (error) {
    // Only "never created" is ignorable; anything else must stop before a recursive delete.
    if (error?.code !== 'ENOENT') throw error;
  }
  if (existsSync(modules)) throw new Error(`Refusing to delete ${tmp}: the node_modules junction is still present.`);
  rmSync(tmp, { recursive: true, force: true });
}

/**
 * Generates every fixture.
 *
 * @returns {Promise<void>} Resolves when all files are written.
 */
async function main() {
  process.env.TZ = TIME_ZONE;
  const { ednalite, ref } = parseArgs(process.argv.slice(2));
  const dir = resolve(KIT_ROOT, ednalite);
  const commit = git(dir, ['rev-parse', `${ref}^{commit}`]).toString('utf8').trim();
  const tmp = mkdtempSync(join(tmpdir(), 'ednalite-v2-'));
  const modules = join(tmp, 'node_modules');
  try {
    const copied = copyTree(dir, ref, tmp);
    symlinkSync(join(dir, 'node_modules'), modules, 'junction');
    const require = createRequire(join(tmp, 'package.json'));
    globalThis.window = { Papa: require('papaparse'), initSqlJs: require('sql.js') };
    const wasm = require.resolve('sql.js/dist/sql-wasm.wasm');
    const { EXAMPLES } = await import(pathToFileURL(join(tmp, 'scripts', 'examples', 'example-data.js')).href);
    const { generateCSV, generateSQLite } = await import(pathToFileURL(join(tmp, 'js', 'export.js')).href);
    const { EXPORT_COLUMNS } = await import(pathToFileURL(join(tmp, 'js', 'export-terms.js')).href);
    mkdirSync(OUT_DIR, { recursive: true });
    const files = {};
    for (const { slug, project, samples } of EXAMPLES) {
      const all = slug === 'aquatic' ? [...samples, ...extraSamples(project.id)] : samples;
      files[`${slug}.csv`] = writeFixture(`${slug}.csv`, generateCSV(project, all));
      files[`${slug}.db`] = writeFixture(`${slug}.db`, await generateSQLite(project, all, wasm.toString.bind(wasm)));
    }
    files['export-columns.json'] = writeFixture('export-columns.json', `${JSON.stringify(EXPORT_COLUMNS, null, 2)}\n`);
    const source = {
      ednaliteRef: ref,
      ednaliteCommit: commit,
      filesReadAtRef: copied,
      timeZone: TIME_ZONE,
      papaparse: packageVersion(modules, 'papaparse'),
      sqljs: packageVersion(modules, 'sql.js'),
      generatedBy: 'scripts/fixtures/make-field-export-v2.mjs',
      sha256: files,
    };
    writeFileSync(join(OUT_DIR, 'SOURCE.json'), `${JSON.stringify(source, null, 2)}\n`);
    console.log(`field-export-v2 fixtures written from eDNALite ${ref} (${commit.slice(0, 8)})`);
  } finally {
    removeScratch(tmp, modules);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
