// Custom ESM resolver: adds .ts extension to relative imports that lack one.
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve as resolvePath } from 'node:path';

export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith('.') && !/\.[a-z]+$/i.test(specifier)) {
    const parentURL = context.parentURL ?? 'file://' + process.cwd() + '/';
    const parentPath = fileURLToPath(parentURL);
    const basePath = resolvePath(dirname(parentPath), specifier);
    for (const ext of ['.ts', '.tsx', '.js']) {
      if (existsSync(basePath + ext)) {
        return nextResolve(specifier + ext, context);
      }
    }
  }
  return nextResolve(specifier, context);
}
