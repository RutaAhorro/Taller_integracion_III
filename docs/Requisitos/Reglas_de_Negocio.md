# Reglas de negocio

Políticas y cálculos que el sistema debe respetar. Los identificadores `RN-xx`
son los de la especificación formal del Sprint 0 (v1.3) y los usan los issues
de Linear: **no se renumeran**. Los valores umbral (frescura, máximo de
paradas, ahorro mínimo, monto mínimo) son **configurables**, nunca fijos en el
código.

Los estados son respecto del MVP vigente (29-11-2026): **Implementado**,
**Parcial**, **Diferido** o **Fuera de alcance**. La comparación con la propuesta
original y los recortes justificados están en
[Alcance del MVP frente a la propuesta](../ALCANCE_MVP_VS_PROPUESTO.md).

## Regla central

| ID | Regla | Definición | Estado |
| --- | --- | --- | --- |
| RN-00 | Mejor alternativa | La mejor alternativa de compra minimiza `Costo total = Precio de los productos + Costo de desplazamiento`, con stock confirmado y según el medio de transporte del usuario. El presupuesto y las restricciones dietéticas quedan fuera de alcance | Implementado (hasta 3 tiendas, con umbral de ahorro y comparación contra la mejor tienda sola) |

## Catálogo de reglas

| ID | Regla | Definición | Estado |
| --- | --- | --- | --- |
| RN-01 | Vigencia de precios | Un precio vale durante el período de frescura configurado; después se oculta y no se usa en cálculos | Implementado con `CATALOGO_DISPONIBILIDAD_ANTIGUEDAD_MAXIMA=2160h` (90 días), necesario para la instantánea de demo. La propuesta original de 48 h requiere scraping fresco ([OBJETIVO_MVP](../OBJETIVO_MVP.md)) |
| RN-02 | Tratamiento del stock | Sin stock, el producto se excluye de la ruta y se muestra una alerta visual; no se elimina en silencio | Implementado ([contrato de artículos](../Contratos/CONTRATO_ARTICULOS_LISTA.md)) |
| RN-06 | Validación de la IA | El backend detecta la falta de stock antes de que la IA redacte, para que no recomiende lo que no existe | Implementado: patrón anti-alucinación en tres pasos |
| RN-07 | Límite de locales | La ruta tiene un máximo configurable de tiendas | Implementado: `RUTAS_MAX_PARADAS=3` ([contrato del motor](../Contratos/CONTRATO_MOTOR_RUTAS.md)) |
| RN-08 | Umbral de rentabilidad | Solo se sugiere una ruta con varias tiendas si el ahorro neto supera el umbral configurado | Implementado: `RUTAS_UMBRAL_AHORRO=500` CLP, comparando totales con traslado |
| RN-11 | Control de acceso | Invitado (solo lectura), registrado y colaborador. Una acción protegida de un invitado lo lleva a iniciar sesión | Implementado (roles `registrado`, `colaborador`, `admin`). La cuota de IA por rol queda fuera de alcance |
| RN-14 | Capacidad de proceso | El motor rechaza listas que superen la capacidad máxima configurada | Implementado: `RUTAS_MAX_ARTICULOS=30` |
| RN-20 | Monto mínimo | La ruta solo se calcula si el subtotal supera el monto mínimo; si no, se sugiere agregar productos | Diferido: fuera del MVP ([contrato del motor](../Contratos/CONTRATO_MOTOR_RUTAS.md), sección 7) |
| RN-22 | Medio de transporte | El cálculo exige saber cómo viaja el usuario para convertir distancia en dinero | Implementado de forma acotada: `vehiculo`, `bicicleta` y `pie`. En vehículo se usan 12 km/L y $1.300/L como supuestos editables. La tarifa real de CNE y el transporte público quedan como propuesta |
| RN-25 / RN-26 | Misiones de colaborador | Puntos y tokens de IA por validar precios | Fuera de alcance (crowdsourcing) |

## Políticas de operación

### Patrón anti-alucinación (IA)

1. **Extracción:** la IA convierte el texto del usuario en filtros y entidades.
2. **Filtrado:** el backend consulta Catálogo con esos filtros, por HTTP. Si no
   hay resultados, **corta** y responde un mensaje local, sin gastar otra
   llamada al proveedor.
3. **Redacción:** la IA redacta solo con los datos validados en el paso 2. Nunca
   consulta la base de datos ni inventa precios, stock o tiendas.

### Costo de desplazamiento

- **Vehículo particular:**
  `Costo de desplazamiento = (Distancia ÷ Rendimiento km/L) × Precio del combustible`,
  sobre la distancia de ida y regreso, redondeado al peso al terminar.
- **Precio del combustible:** **no se obtiene de la CNE**. El motor usa 12 km/L y
  $1.300/L por defecto, editable en la solicitud e informado en
  `parametros.combustible`. La consulta a Energía Abierta/CNE queda como
  propuesta, con respaldo configurable.
- **Distancia:** en el modo por defecto se estima con Haversine y un factor
  declarado (`RUTAS_FACTOR_DISTANCIA=1,3`). Con `medio_transporte` y sin
  `recorrido_estimado`, se usa Matrix de OpenRouteService; `Directions` solo
  aporta la geometría del orden ya elegido ([D11](../Decisiones/11_Motor_de_rutas_en_Go.md),
  [contrato del motor](../Contratos/CONTRATO_MOTOR_RUTAS.md)).
- **Transporte público:** basado en tiempos de OpenTripPlanner, excluyendo
  tramos menores al umbral de caminata, con tarifa base configurable. **Fuera
  de alcance del MVP.**

### Sesión y acceso

- Sesión con JWT HS256 en la cookie HttpOnly `jwt`, válida 24 h. No hay refresh
  token (SUP-235 y SUP-236 se cancelaron). La especificación original preveía
  access token de 15 min y refresh de 7 días.
- Ingreso con Google; el login local existe en el código pero está desactivado
  por defecto (`AUTH_LOCAL_HABILITADO=false`).
- Cada servicio autoriza sus rutas por rol; el Gateway no valida JWT.

## Cambios respecto de la especificación original

| Tema | Original (v1.3) | MVP vigente |
| --- | --- | --- |
| Motor de cálculo | OpenTripPlanner + OpenStreetMap + Google OR-Tools | Haversine con prueba de combinaciones (máx. 3 paradas) en Go, con Matrix/Directions de ORS como modo vial opcional |
| Sesión | Access token 15 min + refresh 7 días | JWT de 24 h sin refresh |
| RN-00 | Incluía presupuesto y restricciones dietéticas | Fuera de alcance |
| RN-22 y combustible | Precio semanal de CNE con caché | Supuesto editable, sin consulta externa |
| RN-01 | Frescura de 48 h | 2160 h por la instantánea de datos de demo |

Versión formal completa: Drive del equipo e historial de git (antes del PR #89).
