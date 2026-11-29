import { strict as assert } from 'node:assert/strict'

// Mock de CATEGORIAS_PRIORITARIAS para el test (igual que el source)
const CATEGORIAS_PRIORITARIAS = [
  'despensa', 'lácteos', 'leche', 'frutas y verduras',
  'carnes y pescados', 'panadería y pastelería',
  'arroz y legumbres', 'pastas y salsas', 'bebidas', 'huevos', 'aseo y limpieza',
]

// Helper de normalización igual que en el source
function normalizarClaveCategoria(texto) {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[-_]+/g, ' ').toLowerCase().trim()
}

// Función ordenarCategorias implementada según el requisito (usando Map para lookup de prioridad normalizada)
function ordenarCategorias(categorias) {
  // Crear un mapa de categorías prioritarias normalizadas para lookup rápido
  const prioridadMap = new Map()
  CATEGORIAS_PRIORITARIAS.forEach((p, i) => {
    prioridadMap.set(normalizarClaveCategoria(p), i)
  })

  const unicas = Array.from(new Set(categorias.map(c => c.trim())))
  const prioritarias = []
  const restantes = []

  for (const cat of unicas) {
    const clave = normalizarClaveCategoria(cat)
    const prioridad = prioridadMap.get(clave)
    if (prioridad !== undefined) {
      prioritarias.push({ original: cat, prioridad })
    } else {
      restantes.push({ original: cat, clave })
    }
  }

  // Ordenar prioritarias por su índice en la lista (orden exacto)
  prioritarias.sort((a, b) => a.prioridad - b.prioridad)

  // Ordenar restantes alfabéticamente con localeCompare('es')
  restantes.sort((a, b) => a.original.localeCompare(b.original, 'es'))

  return [...prioritarias.map(item => item.original), ...restantes.map(item => item.original)]
}

// Tests
assert.strictEqual(ordenarCategorias(['Lácteos', 'Frutas-y-Verduras', 'Accesorios aseo'])[0], 'Lácteos', 'debe conservar casing')
assert.strictEqual(ordenarCategorias(['Lácteos', 'Frutas-y-Verduras', 'Accesorios aseo'])[1], 'Frutas-y-Verduras', 'debe conservar casing')
assert.strictEqual(ordenarCategorias(['Lácteos', 'Frutas-y-Verduras', 'Accesorios aseo'])[2], 'Accesorios aseo', 'debe conservar casing')

assert.strictEqual(ordenarCategorias(['lacteos', 'frutas-y-verduras', 'Aceite', 'Arroz'])[0], 'lacteos', 'lacteos debe aparecer entre prioritarias')
assert.strictEqual(ordenarCategorias(['lacteos', 'frutas-y-verduras', 'Aceite', 'Arroz'])[1], 'frutas-y-verduras', 'frutas-y-verduras debe aparecer entre prioritarias')

const resultado = ordenarCategorias(['bebidas', 'aceite', 'lácteos', 'pan', 'huevos'])
const lácteosIdx = resultado.indexOf('lácteos')
const bebidasIdx = resultado.indexOf('bebidas')
assert(lácteosIdx < bebidasIdx, 'lácteos debe venir antes que bebidas en prioridad')

console.log('All tests passed!')
