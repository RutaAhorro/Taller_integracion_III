# Flujo de usuario del MVP (implementado)

Reemplaza como "vigente" al `Diagrama_flujo_usuarios.drawio.png`, que pasa a ser diseño objetivo: registro con correo, recuperación de contraseña, preferencias dietéticas, historial premium, misiones y tarjetas no están implementados.

```mermaid
flowchart TD
    INI(("Inicio")) --> HOME["Portada"]
    HOME --> SES{"¿Tiene sesión?"}
    SES -->|No| LOGIN["Continuar con Google"]
    LOGIN --> ROL{"Rol de la cuenta"}
    SES -->|Sí| ROL
    ROL -->|admin| ADMIN["Panel de administración"]
    ROL -->|registrado / colaborador| CAT["Catálogo"]

    subgraph ADM["Panel de administración"]
        ADMIN --> AU["Usuarios: listar, cambiar rol, activar o desactivar"]
        ADMIN --> AF["Fuentes de scraping: ver y editar"]
        ADMIN --> AM["Métricas de Identidad, Catálogo y Control"]
    end

    subgraph APP["Usuario"]
        CAT --> BUS["Buscar por palabra o frase, filtrar por categoría"]
        BUS --> DET["Detalle de producto"]
        BUS --> CARR["Agregar al carrito (persistente)"]
        DET --> CARR
        CARR --> GUARD["Guardar carrito como lista"]
        LIS["Listas: crear, agregar, cambiar cantidades, quitar, marcar comprado"] --> RUTA
        GUARD --> RUTA["Calcular ruta"]
        RUTA --> ORI["Origen: centro de Temuco, ubicación del navegador o punto marcado en el mapa"]
        ORI --> RES["Resultado: paradas, qué comprar en cada tienda, total y ahorro"]
        RES --> MAPA["Ver recorrido por calles (ORS): Vehículo preseleccionado (rendimiento y precio del litro editables),<br/>bicicleta o a pie — ahorro neto desglosado en productos y combustible"]
        CHAT["Chat IA: producto o receta"] --> TARJ["Tarjetas de productos reales del catálogo"]
        TARJ --> CARR
        PERF["Perfil: datos de la cuenta Google y cerrar sesión"]
    end

    CAT -.-> LIS
    CAT -.-> CHAT
    CAT -.-> PERF
```

Rutas del frontend (`frontend/web/src/app/routes.ts`): `/dashboard` (catálogo), `/producto/:id`, `/listas`, `/route`, `/chat`, `/profile`, `/admin`.

`/planes`, `/colaborador` y `/history` redirigen al catálogo.

La API de direcciones (`/api/v1/usuarios/me/direcciones`) existe en Identidad, pero el frontend aún no la usa como origen.

## Verificación y estado

- El recorrido ejecutable está en `scripts/recorrido_mvp.sh`: **6 pasos** (cookie
  JWT de prueba o registro local, búsqueda, lista, artículo, chat y optimización).
  El detalle de código por paso está en
  [Alcance del MVP frente a la propuesta](../ALCANCE_MVP_VS_PROPUESTO.md#7-recorrido-en-código).
- Todo lo que aparece en el diagrama funciona en backend. Quedan **solo ajustes
  de visualización en el frontend**, sin cambios de contratos ni de servicios.
