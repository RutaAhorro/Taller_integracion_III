# Arquitectura actual (MVP, develop)

Despliegue en Kubernetes: un namespace, una instancia de PostgreSQL/PostGIS con un rol por servicio, y Redis 7.

- El Gateway solo enruta por prefijo: no valida JWT, no usa SQL ni Redis.
- Cada servicio valida por su cuenta la cookie `jwt` (HS256).
- Los nombres de token son nombres de variables; nunca valores.

Para que se lea bien, la arquitectura va en dos vistas.

## Vista 1 — Cómo llega una petición del usuario

```mermaid
flowchart LR
    USR["Usuario<br/>navegador"]

    subgraph ING["Ingress Nginx"]
        INGW["miweb-…<br/>/ y /api/v1"]
        INGA["api-…<br/>/"]
    end

    FRONT["Frontend<br/>React 19 + Nginx :3000"]
    GW["API Gateway<br/>Go :8080<br/>solo enruta"]

    subgraph SRV["Servicios de dominio"]
        IDEN["Identidad<br/>Go :8080"]
        CAT["Catálogo<br/>Go :8080"]
        MOTOR["Motor de rutas y listas<br/>Go :8001"]
        IA["IA conversacional<br/>FastAPI :8002"]
        CTRL["Control de scraping<br/>Go :8080"]
    end

    subgraph DATA["Datos"]
        PG[("PostgreSQL 15 + PostGIS<br/>esquemas api · rutas · scraper")]
        REDIS[("Redis 7")]
    end

    USR --> INGW
    USR --> INGA
    INGW -->|"/"| FRONT
    INGW -->|"/api/v1"| GW
    INGA --> GW

    GW -->|"/auth · /admin/usuarios<br/>/usuarios/me/direcciones"| IDEN
    GW -->|"/productos · /admin/productos"| CAT
    GW -->|"/listas · /rutas"| MOTOR
    GW -->|"/chat"| IA
    GW -->|"/scraper · /swagger"| CTRL

    IDEN -->|"app_identity"| PG
    CAT -->|"app_catalogo"| PG
    MOTOR -->|"app_rutas"| PG
    CTRL -->|"app_scraping"| PG
    IDEN -->|"límite de intentos"| REDIS
```

Todas las rutas públicas cuelgan de `/api/v1`. La IA no usa base de datos: consulta Catálogo por HTTP.

## Vista 2 — Dependencias entre servicios y con el exterior

| Servicio | Llama a | Para qué | Credencial (nombre) |
|---|---|---|---|
| Identidad | Google Identity | Validar el `id_token` del login | `GOOGLE_CLIENT_ID` (audiencia) |
| Identidad | Redis | Límite de intentos por IP | — |
| Motor de rutas | Catálogo `POST /internal/v1/productos/precios-comparables` | Ofertas por sucursal y equivalentes por EAN | `CATALOGO_CONSULTA_TOKEN` |
| Motor de rutas | OpenRouteService (Matrix + Directions) | Recorrido por calles, solo si el usuario lo pide | `rutas-ors-secret` |
| IA conversacional | Catálogo `GET /api/v1/productos` y `POST /internal/v1/productos/disponibilidad` | Buscar candidatos y validar precio y stock | `CATALOGO_CONSULTA_TOKEN` |
| IA conversacional | Groq, con respaldo en Gemini | Extraer filtros y redactar la explicación | `ia-conversacional-secret` |
| Control de scraping | Catálogo (rutas internas) | Leer fuentes e ingerir lotes de forma idempotente | `CATALOGO_INTERNAL_TOKEN` |
| Control de scraping | Redis Streams `scraper:jobs:stream` | Publicar trabajos desde un outbox | — |
| Scraper worker (0 réplicas en K8s, activo en Compose) | Sitios de supermercados | Extraer productos y precios | — |
| Scraper worker y Bot | Gateway → Control `/api/v1/scraper/…` | Lotes, estado y creación de trabajos | `SCRAPING_SERVICE_TOKEN` |
| Navegador | Teselas de OpenStreetMap | Fondo del mapa de la ruta | — |

### Pipeline de scraping (ingesta sin pérdidas)

```mermaid
flowchart LR
    ADM["Admin o bot"] -->|"crea trabajo"| CTRL["Control de scraping"]
    CTRL -->|"outbox en PostgreSQL"| OUT[("entregas_trabajos")]
    OUT -->|"publica"| REDIS[("Redis Streams<br/>scraper:jobs:stream")]
    REDIS -->|"consume con lease"| SCR["Scraper worker<br/>spool SQLite"]
    SCR -->|"extrae"| SUPER["Sitios de supermercados"]
    SCR -->|"lotes vía Gateway"| CTRL
    CTRL -->|"outbox entregas_ingesta"| CAT["Catálogo"]
    CAT -->|"ingesta idempotente<br/>lotes_catalogo"| PG[("PostgreSQL")]

    classDef apagado stroke-dasharray: 5 5
    class SCR apagado
```

**Notas para la defensa**

- El scraper y el bot llegan a Control **a través del Gateway** (`/api/v1/scraper/…`). El manifiesto del worker está en 0 réplicas por la cuota del namespace (2 CPU, 2 GB, 12 pods); el del bot está en 1. En Compose ambos están definidos y el worker corre por defecto. Las réplicas reales del clúster deben verificarse en vivo, no inferirse del manifiesto.
- El login local con correo y contraseña existe en el código, pero está **desactivado** (`AUTH_LOCAL_HABILITADO`, por defecto false).
- El motor llama a ORS solo con "Ver recorrido por calles". En modo estimado usa Haversine × 1,3. El precio del combustible **no se consulta a la CNE**: son supuestos editables informados en la respuesta.
- La comparación completa con la propuesta original está en [Alcance del MVP frente a la propuesta](../ALCANCE_MVP_VS_PROPUESTO.md).
