# Where engine/vendor/ comes from

You don't need this folder to use ShellBits. It lets anyone check the bundled files in `engine/vendor/`.

The arcade draws with three npm packages: `ink`, `react` and `string-width`. They are bundled here so that installing the plugin never runs npm. `package-lock.json` names the exact version, download address and SHA-512 of every package that goes in. `SHA256SUMS` lists the files that come out.

## Repeat the build

With Node.js 20.3 or newer:

```bash
copy=$(mktemp -d) && cp -r vendor-build/. "$copy" && cd "$copy"
npm ci --ignore-scripts
node build.mjs out
```

npm refuses a package whose SHA-512 differs from the lockfile, and `build.mjs` stops when a result differs from `SHA256SUMS`. To check the files in the plugin itself:

```bash
cd engine/vendor && sha256sum --check ../../vendor-build/SHA256SUMS
```

## The one binary: yoga.wasm

`yoga.wasm` is the Yoga layout engine that `ink` uses. It is not built or changed by ShellBits. It is a byte-for-byte copy of `dist/yoga.wasm` in the npm package `yoga-wasm-web` 0.3.3:

- Package: <https://registry.npmjs.org/yoga-wasm-web/-/yoga-wasm-web-0.3.3.tgz>
- Package SHA-512: `N+d4UJSJbt/R3wqY7Coqs5pcV0aUj2j9IaQ3rNj9bVCLld8tTGKRa2USARjnvZJWVx1NDmQev8EknoczaOQDOA==`
- File SHA-256: `47fb4f81d274932184cd19c75ed34f902d13f0519301590789a37f7077977e27`
- Source: <https://github.com/shuding/yoga-wasm-web>, which compiles <https://github.com/facebook/yoga>

To check only this file:

```bash
npm pack yoga-wasm-web@0.3.3
tar -xOf yoga-wasm-web-0.3.3.tgz package/dist/yoga.wasm | sha256sum
```

The package does not name the commit it was compiled from, so this proves which published npm package the file is from, not how that package was compiled.
