// Registers the TypeScript ESM resolver hook.
import { register } from 'node:module';
register('./ts-resolver.mjs', import.meta.url);
