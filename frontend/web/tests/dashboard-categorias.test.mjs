// Valida la función real ordenarCategorias importada desde formatters.ts contra mutaciones de casing, NFD y orden.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import ts from 'typescript';

const fuente = await readFile(
  new URL('../src/features/catalogo/formatters.ts', import.meta.url),
  'utf8',
);
const { outputText } = ts.transpileModule(fuente, {
  compilerOptions: {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ES2022,
  },
});
const { ordenarCategorias } = await import(
  `data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`
);

test('ordenarCategorias conserva el casing exacto del catálogo para categoria_exacta', () => {
  const resultado = ordenarCategorias([
    'Accesorios aseo',
    'Frutas-y-Verduras',
    'Lácteos',
  ]);
  assert.deepEqual(resultado, [
    'Lácteos',
    'Frutas-y-Verduras',
    'Accesorios aseo',
  ]);
});

test('ordenarCategorias empareja slugs sin tilde y respeta el orden exacto de prioridad', () => {
  const resultado = ordenarCategorias([
    'Ambientadores',
    'bebidas',
    'Huevos',
    'frutas-y-verduras',
    'lacteos',
    'Despensa',
    'Accesorios aseo',
  ]);
  assert.deepEqual(resultado, [
    'Despensa',
    'lacteos',
    'frutas-y-verduras',
    'bebidas',
    'Huevos',
    'Accesorios aseo',
    'Ambientadores',
  ]);
});
