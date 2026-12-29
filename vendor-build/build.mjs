#!/usr/bin/env node
/**
 * Makes engine/vendor/: the npm packages the arcade draws with, bundled so that
 * nobody has to run npm to use the plugin. The same input always gives the same
 * files. See README.md here for how to repeat and check it.
 *
 *   npm ci --ignore-scripts && node build.mjs out
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const VENDOR = ['ink', 'react', 'string-width'];
const LOCK = JSON.parse(fs.readFileSync(path.join(here, 'package-lock.json'), 'utf8')).packages;
const sha256 = (file) => createHash('sha256').update(fs.readFileSync(file)).digest('hex');

/** `modules`: an installed node_modules folder. */
export async function buildVendor({ modules, out, licenses }) {
  const repo = path.dirname(modules);
  const require = createRequire(path.join(repo, 'package.json'));
  const { build } = await import(pathToFileURL(require.resolve('esbuild')));
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'shellbits-vendor-'));
  try {
    const names = Object.keys(require('react')).filter((n) => /^[A-Za-z]\w*$/.test(n));
    const src = path.join(work, 'vendor');
    fs.mkdirSync(src);
    fs.writeFileSync(path.join(src, 'react.js'), `import R from 'react';\nexport default R;\nexport const { ${names.join(', ')} } = R;\n`);
    fs.writeFileSync(path.join(src, 'ink.js'), `export * from 'ink';\n`);
    fs.writeFileSync(path.join(src, 'string-width.js'), `export { default } from 'string-width';\n`);
    // Unminified, with React's development tools left out
    const packed = await build({
      absWorkingDir: repo, nodePaths: [modules],
      entryPoints: VENDOR.map((n) => path.join(src, `${n}.js`)), outdir: out,
      bundle: true, splitting: true, metafile: true, platform: 'node', format: 'esm', logLevel: 'error', legalComments: 'inline',
      minifySyntax: true, // drops branches that can never run, such as the development-only ones
      define: { 'process.env.NODE_ENV': '"production"', 'process.env.DEV': '"false"' },
      banner: { js: "import { createRequire as __createRequire } from 'node:module';\nconst require = __createRequire(import.meta.url);" },
      plugins: [{
        name: 'no-devtools',
        setup(b) {
          b.onResolve({ filter: /devtools/ }, (a) => ({ path: a.path, namespace: 'none' }));
          b.onLoad({ filter: /.*/, namespace: 'none' }, () => ({ contents: 'export default {};' }));
          // Ink asks for DEV in a way `define` does not see
          b.onLoad({ filter: /ink\/build\/reconciler\.js$/ }, (a) => ({ contents: fs.readFileSync(a.path, 'utf8').replaceAll("process.env['DEV']", '"false"') }));
        },
      }],
    });
    // Leave the random temp folder out, so the same source always gives the same build
    for (const f of fs.readdirSync(out)) {
      const file = path.join(out, f);
      fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replaceAll(/^\/\/ .*shellbits-vendor-[^/]+\//gm, '// '));
    }
    // The one binary: copied as it is in the npm package
    fs.copyFileSync(require.resolve('yoga-wasm-web/dist/yoga.wasm'), path.join(out, 'yoga.wasm'));

    const used = [...new Set(Object.keys(packed.metafile.inputs)
      .map((f) => f.match(/^(.*node_modules\/(?:@[^/]+\/)?[^/]+)\//)?.[1]).filter(Boolean))].sort();
    const notices = used.map((dir) => {
      const pkg = JSON.parse(fs.readFileSync(path.join(repo, dir, 'package.json'), 'utf8'));
      const locked = LOCK[dir];
      if (locked?.version !== pkg.version) throw new Error(`${dir} is ${pkg.version}, the lockfile says ${locked?.version}`);
      const file = fs.readdirSync(path.join(repo, dir)).find((f) => /^(licen[cs]e|copying)/i.test(f));
      const text = file ? fs.readFileSync(path.join(repo, dir, file), 'utf8').trim() : `License: ${pkg.license} (the package ships no license file)`;
      return `${pkg.name} ${pkg.version} (${pkg.license})\nSource: ${locked.resolved}\nIntegrity: ${locked.integrity}\n${'-'.repeat(60)}\n${text}\n`;
    });
    if (licenses) fs.writeFileSync(licenses, `ShellBits includes these npm packages in engine/vendor/.\n\n${notices.join('\n\n')}`);
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
}

/** Throws unless the folder holds exactly the files in SHA256SUMS. */
export function checkVendor(out) {
  const wanted = fs.readFileSync(path.join(here, 'SHA256SUMS'), 'utf8');
  const got = listSums(out);
  if (got !== wanted) throw new Error(`engine/vendor differs from vendor-build/SHA256SUMS:\n${got}`);
}

export const listSums = (out) => fs.readdirSync(out).sort().map((f) => `${sha256(path.join(out, f))}  ${f}\n`).join('');

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const out = path.resolve(process.argv[2] ?? 'out');
  if (fs.existsSync(out) && fs.readdirSync(out).length) throw new Error(`${out} is not empty`);
  await buildVendor({ modules: path.join(here, 'node_modules'), out });
  checkVendor(out);
  console.log(`${out} matches SHA256SUMS`);
}
