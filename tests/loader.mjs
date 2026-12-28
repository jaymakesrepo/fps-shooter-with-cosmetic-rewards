// Lets Node run the game's own modules: 'three' is the copy in vendor/, and every .js file here is a module.
const ROOT = new URL('..', import.meta.url).href;
export async function resolve(spec, ctx, next) {
  if (spec === 'three') return { url: ROOT + 'vendor/three.module.js', shortCircuit: true, format: 'module' };
  return next(spec, ctx);
}
export async function load(url, ctx, next) {
  return next(url, url.startsWith(ROOT) ? { ...ctx, format: 'module' } : ctx);
}
