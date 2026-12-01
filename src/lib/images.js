// Finds /public/images/<name>.(jpg|jpeg|png|webp|avif) at build time.
import fs from 'node:fs';
import path from 'node:path';
import { url } from './site.js';

const exts = ['jpg', 'jpeg', 'png', 'webp', 'avif'];
const dir = path.join(process.cwd(), 'public', 'images');

/** Site URL of the image called `name`, or null while it doesn't exist yet. */
export function imageUrl(name) {
  const found = exts.map((e) => `${name}.${e}`).find((f) => fs.existsSync(path.join(dir, f)));
  return found ? url(`images/${found}`) : null;
}
