// Pruebas unitarias del núcleo de tema claro/oscuro importando las utilidades reales de useTheme.ts.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import ts from "typescript";

// ===== Carga del módulo real =====

const crearModulo = (codigo) =>
  `data:text/javascript;base64,${Buffer.from(codigo).toString("base64")}`;

const fuenteTema = await readFile(
  new URL("../src/lib/useTheme.ts", import.meta.url),
  "utf8",
);

const { outputText } = ts.transpileModule(fuenteTema, {
  compilerOptions: {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ES2022,
  },
});

const { CLAVE_TEMA, resolverTemaInicial, aplicarTemaDocumento } = await import(
  crearModulo(
    outputText.replaceAll("'react'", JSON.stringify(import.meta.resolve("react"))),
  )
);

// ===== Resolución de tema inicial =====

test("la clave persistente de tema coincide con el script anti-FOUC", () => {
  assert.equal(CLAVE_TEMA, "rutaahorro-tema");
});

test("la preferencia guardada prevalece sobre la preferencia del sistema", () => {
  assert.equal(resolverTemaInicial("dark", false), "dark");
  assert.equal(resolverTemaInicial("light", true), "light");
});

test("sin preferencia válida usa la preferencia del sistema operativo", () => {
  assert.equal(resolverTemaInicial(null, true), "dark");
  assert.equal(resolverTemaInicial(null, false), "light");
  assert.equal(resolverTemaInicial("invalido", true), "dark");
  assert.equal(resolverTemaInicial("invalido", false), "light");
});

// ===== Aplicación sobre el documento =====

test("aplicarTemaDocumento activa o desactiva la clase dark y tolera raíz nula", () => {
  const llamadas = [];
  const raizSimulada = {
    classList: {
      toggle(nombreClase, activo) {
        llamadas.push([nombreClase, activo]);
      },
    },
  };

  aplicarTemaDocumento(raizSimulada, "dark");
  aplicarTemaDocumento(raizSimulada, "light");
  aplicarTemaDocumento(null, "dark");

  assert.deepEqual(llamadas, [
    ["dark", true],
    ["dark", false],
  ]);
});
