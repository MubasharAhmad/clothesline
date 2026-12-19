// Node module hooks so command line tools can import the game's TypeScript sources the way
// Vite does: path aliases (@core/... from tsconfig.json), imports without a file extension,
// and JSON files without an import attribute. Node strips the types (--experimental-strip-types).
// See D18.
import { readFile } from 'node:fs/promises';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const tsconfig = JSON.parse(readFileSync(path.join(root, 'tsconfig.base.json'), 'utf8'));
/** [prefix, folder] pairs from tsconfig paths, e.g. ['@core/', '/repo/src/core/']. */
const aliases = Object.entries(tsconfig.compilerOptions.paths).map(([key, [target]]) => [
  key.replace(/\*$/, ''),
  path.join(root, target.replace(/\*$/, '')),
]);

function isFile(file) {
  return existsSync(file) && statSync(file).isFile();
}

/** The file a bare path points at: as written, with .ts, or a folder's index.ts. */
function findFile(file) {
  for (const candidate of [file, `${file}.ts`, path.join(file, 'index.ts')]) {
    if (isFile(candidate)) return candidate;
  }
  return undefined;
}

export async function resolve(specifier, context, nextResolve) {
  for (const [prefix, folder] of aliases) {
    if (specifier.startsWith(prefix)) {
      const file = findFile(path.join(folder, specifier.slice(prefix.length)));
      if (file !== undefined) return nextResolve(pathToFileURL(file).href, context);
    }
  }
  const parent = context.parentURL;
  if ((specifier.startsWith('./') || specifier.startsWith('../')) && parent?.startsWith('file:')) {
    const file = findFile(path.resolve(path.dirname(fileURLToPath(parent)), specifier));
    if (file !== undefined) return nextResolve(pathToFileURL(file).href, context);
  }
  return nextResolve(specifier, context);
}

export async function load(url, context, nextLoad) {
  // Vite imports JSON without `with { type: 'json' }`; serve it as a module instead.
  if (url.startsWith('file:') && url.endsWith('.json')) {
    const text = await readFile(fileURLToPath(url), 'utf8');
    return { format: 'module', source: `export default ${text};`, shortCircuit: true };
  }
  return nextLoad(url, context);
}
