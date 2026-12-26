// Runs tests/*.test.ts with Node's own test runner: npm test, or npm test -- goals for one file.
// The app's modules are TypeScript with imports that leave out the extension, so both are handled here.
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const EXTENSIONS = ['', '.ts', '.tsx', '.js', '/index.ts'];
registerHooks({
  resolve(specifier, context, next) {
    if (/^\.\.?\//.test(specifier) && context.parentURL?.startsWith('file:') && !context.parentURL.includes('/node_modules/'))
      for (const end of EXTENSIONS) {
        const url = new URL(specifier + end, context.parentURL);
        if (/\.\w+$/.test(url.pathname) && existsSync(fileURLToPath(url))) return { url: url.href, shortCircuit: true };
      }
    return next(specifier, context);
  },
  load(url, context, next) {
    if (url.includes('/node_modules/') || !/\.(ts|tsx|js)$/.test(url)) return next(url, context);
    const { outputText } = ts.transpileModule(readFileSync(fileURLToPath(url), 'utf8'), {
      fileName: url,
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2023, jsx: ts.JsxEmit.ReactJSX, inlineSourceMap: true },
    });
    return { format: 'module', source: outputText, shortCircuit: true };
  },
});

const wanted = process.argv[2] ?? '';
const dir = new URL('../tests/', import.meta.url);
for (const f of readdirSync(dir)) if (f.endsWith('.test.ts') && f.includes(wanted)) await import(new URL(f, dir).href);
