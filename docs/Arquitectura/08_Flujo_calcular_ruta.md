# Flujo real de "Calcular ruta" (implementado)

Complementa el diagrama objetivo `Diagrama_flujo_optim_rutas.drawio.png`, que describe planes, horarios, transporte público, tarjetas e historial: nada de eso existe hoy. Este es el flujo que corre en develop.

## Secuencia

```mermaid
sequenceDiagram
    actor U as Navegador
    participant G as Gateway
    participant M as Motor de rutas
    participant DB as PostgreSQL (app_rutas)
    participant C as Catálogo
    participant O as OpenRouteService

    U->>G: POST /api/v1/rutas/optimizar {lista_id, origen?, medio_transporte?}
    G->>M: Reenvía
    M->>M: Valida la cookie jwt (HS256)
    M->>DB: Lee los artículos pendientes de la lista del usuario
    M->>C: POST /internal/v1/productos/precios-comparables (hasta 10 sucursales en 10 km)
    C-->>M: Ofertas por sucursal: mismo producto y equivalentes por EAN, precio vigente y stock
    M->>M: Prueba todos los conjuntos de 1 a 3 tiendas y asigna cada artículo a su oferta más barata
    opt Se pidió recorrido por calles (vehículo, bicicleta o a pie)
        M->>O: Matrix (distancias reales entre origen y tiendas)
        M->>O: Directions (geometría del recorrido elegido)
    end
    M->>M: Orden de visita de menor distancia y umbral de ahorro ($500)
    M-->>U: 200 {ruta, paradas, tramos, base_una_tienda, ahorro, no_cubiertos}
```

## Decisión del cálculo

```mermaid
flowchart TD
    A["Artículos de la lista + ofertas con stock"] --> B{"¿Algún artículo sin oferta?"}
    B -->|Sí| B1["Sale del cálculo y se informa en no_cubiertos"]
    B -->|No| C
    B1 --> C["Conjuntos de 1 a 3 sucursales que venden algo de la lista"]
    C --> D{"¿Algún conjunto cubre todos los artículos?"}
    D -->|Sí| E["Costo de cada conjunto: precio más barato por artículo × cantidad"]
    D -->|No| D1["Compra parcial: conjuntos de mayor cobertura;<br/>los faltantes salen como fuera_del_maximo_de_paradas"]
    D1 --> E
    E --> F["Orden: menor total → menos paradas → menor distancia → menor ID"]
    F --> G{"¿La ganadora tiene varias tiendas<br/>y ahorra $500 o menos frente a la mejor tienda sola?"}
    G -->|Sí| H["Recomienda la tienda sola"]
    G -->|No| I["Recomienda la ganadora"]
    H --> J["Ruta con paradas, subtotales y ahorro"]
    I --> J
```

**Lo que hoy no hace** (para decirlo en la defensa):

- El costo de traslado vale $0: el combustible está fijado en 0 en `httpapi/rutas.go:373-374`. La distancia solo desempata.
- No guarda historial: las tablas `rutas.ejecuciones_optimizacion` y siguientes no se usan.
- No hay límite por plan, horarios ni transporte público.
- Cada cadena tiene una sola sucursal con precios.

**Verificación (29/11):** 50.000 casos sintéticos contra fuerza bruta sin discrepancias; 20/20 listas reales contra un oráculo independiente; 5/5 en modo ORS.
