// Test unitario para esSaludoSimple y normalizarParaComparar.
// Usa node:test, node:assert/strict y typescript transpilando useChatbot.ts.
// Patrón adaptado para compatibilidad con Node.js v26.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import ts from 'typescript';

// Helper para crear un módulo virtual con código base64 embebido
const crearUrlModulo = codigo => `data:text/javascript;base64,${Buffer.from(codigo).toString('base64')}`;

// Mocks de React y useAuth para poder transpilizar useChatbot.ts
const urlReact = crearUrlModulo(`
  'use strict';
  const estados = [];
  let indiceEstado = 0;
  export function prepararRender(reiniciar = false) {
    indiceEstado = 0;
    indiceReferencia = 0;
    if (reiniciar) { estados.length = 0; referencias.length = 0; }
  }
  export function useState(inicial) {
    const indice = indiceEstado++;
    if (indice === estados.length) estados.push(typeof inicial === 'function' ? inicial() : inicial);
    return [estados[indice], valor => { estados[indice] = valor; }];
  }
  export function useRef(inicial) {
    return { current: inicial };
  }
  export const useEffect = () => {};
`);

const urlAuth = crearUrlModulo(`
  'use strict';
  export const sesion = { isGuest: false };
  export function useAuth() { return sesion; }
`);

// Leer y transformar el source de useChatbot.ts
const codigoFuente = await (async () => {
  const { readFile } = await import('node:fs/promises');
  return await readFile(new URL('../src/features/chat/useChatbot.ts', import.meta.url), 'utf8');
})();

// Reemplazar imports externos por mocks locales - USAR CommonJS para compatibilidad Node v26
const codigoTransformado = codigoFuente
  .replace("from 'react'", `from '${urlReact}'`)
  .replace("from '@/features/autenticacion/useAuth'", `from '${urlAuth}'`)
  .replace('import.meta.env.VITE_API_URL', '"/api/v1/"');

// Transpilar con TypeScript en formato ESM para importarlo vía data URL.
const { outputText: codigoTranspilado } = ts.transpileModule(
  codigoTransformado,
  { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 } },
);

// Importar el módulo transpilado usando data:url
const modulo = await import(`data:text/javascript;base64,${Buffer.from(codigoTranspilado).toString('base64')}`);

const { esSaludoSimple, normalizarParaComparar } = modulo;

// --- Tests para esSaludoSimple ---

test('esSaludoSimple retorna true para saludos puros', async () => {
  // Casos que DEBERÍAN ser saludos simples
  assert.strictEqual(esSaludoSimple('Hola'), true, 'Hola debe ser saludo simple');
  assert.strictEqual(esSaludoSimple('¡Buenos días!'), true, '¡Buenos días! debe ser saludo simple');
  assert.strictEqual(esSaludoSimple('Buenas tardes'), true, 'Buenas tardes debe ser saludo simple');
  assert.strictEqual(esSaludoSimple('hey'), true, 'hey debe ser saludo simple');
  assert.strictEqual(esSaludoSimple('holi'), true, 'holi debe ser saludo simple');
  assert.strictEqual(esSaludoSimple('buenas'), true, 'buenas debe ser saludo simple');
  assert.strictEqual(esSaludoSimple('buenos dias'), true, 'buenos dias debe ser saludo simple');
  assert.strictEqual(esSaludoSimple('buenas noches'), true, 'buenas noches debe ser saludo simple');
});

test('esSaludoSimple retorna false para consultas reales', async () => {
  // Casos que NO deberían ser saludos simples (consultas reales)
  assert.strictEqual(esSaludoSimple('Hola, busco leche por menos de $2.000'), false, 'Hola, busco leche... no debe ser saludo simple');
  assert.strictEqual(esSaludoSimple('Buenas tardes quiero arroz'), false, 'Buenas tardes quiero arroz no debe ser saludo simple');
  assert.strictEqual(esSaludoSimple('Hey qué fideos hay'), false, 'Hey qué fideos hay no debe ser saludo simple');
  assert.strictEqual(esSaludoSimple('Hola, ¿cómo estás?'), false, 'Hola, ¿cómo estás? no debe ser saludo simple');
  assert.strictEqual(esSaludoSimple('Buenos días, qué tal'), false, 'Buenos días, qué tal no debe ser saludo simple');
});

test('esSaludoSimple es insensible a mayúsculas y acentos', async () => {
  assert.strictEqual(esSaludoSimple('HOLA'), true, 'HOLA debe ser saludo simple');
  assert.strictEqual(esSaludoSimple('buenas DÍAS'), true, 'buenas Días debe ser saludo simple');
  assert.strictEqual(esSaludoSimple('Hey'), true, 'Hey debe ser saludo simple');
});

// --- Tests para normalizarParaComparar ---

test('normalizarParaComparar preserva letras acentuadas como base', async () => {
  // NFD + remover diéresis debe preservar la letra base acentuada
  assert.strictEqual(normalizarParaComparar('Buenos días'), 'buenos dias', 'Buenos días debe normalizarse a "buenos dias"');
  assert.strictEqual(normalizarParaComparar('Hola'), 'hola', 'Hola debe normalizarse a "hola"');
  assert.strictEqual(normalizarParaComparar('¡Hola!'), 'hola', '¡Hola! debe normalizarse a "hola"');
});

test('normalizarParaComparar remueve signos de puntuación', async () => {
  assert.strictEqual(normalizarParaComparar('Hola,'), 'hola', 'Hola, debe quitar la coma');
  assert.strictEqual(normalizarParaComparar('Hola.'), 'hola', 'Hola. debe quitar el punto');
});

test('normalizarParaComparar con entradas variadas', async () => {
  assert.strictEqual(normalizarParaComparar('  Hola   Mundo  '), 'hola mundo', 'Debe compactar espacios y minúsculas');
  assert.strictEqual(normalizarParaComparar(''), '', 'Cadena vacía debe quedarse vacía');
});
