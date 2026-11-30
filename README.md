# RutaAhorro

Plataforma académica de comparación de precios de supermercados, desarrollada
para Taller de Integración III de la Universidad Católica de Temuco. Permite
consultar productos y precios obtenidos mediante scraping, administrar usuarios
y fuentes, pedir recomendaciones al asistente IA y calcular la ruta de compra más
barata. Backend y rutas de API están integrados; queda **solo ajuste visual en el
frontend**.

## Estado del proyecto

Después del refactor, el backend se divide por dominio; ya no hay una API
monolítica que reúna autenticación, catálogo y coordinación de scraping.

| Componente | Tecnología | Responsabilidad |
| --- | --- | --- |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS; Nginx en producción | Catálogo, carrito, listas, ruta, chat, perfil y administración |
| Gateway | Go, `net/http` | Proxy HTTP por dominio, sin SQL, Redis ni lógica de negocio |
| Identidad | Go, Gin, GORM | Login con Google, perfil, direcciones y administración de usuarios |
| Catálogo | Go, Gin, GORM | Productos, precios, fuentes, equivalencias por EAN e ingesta privada idempotente |
| Control de scraping | Go, Gin, GORM | Trabajos, outboxes, publicación recuperable y entrega a Catálogo |
| Scraper | Go | Extracción de Jumbo, Líder, Santa Isabel, Acuenta y Cugat; Redis Streams y spool SQLite |
| Motor de rutas y listas | Go, `net/http` | Listas, carrito, artículos, optimización y ruta vial opcional con ORS |
| IA conversacional | Python, FastAPI | Chat con productos reales; Groq principal y Gemini respaldo |
| PostgreSQL/PostGIS | PostgreSQL 15 | Persistencia con permisos separados por servicio |
| Redis | Redis 7 | Cola de scraping y controles de autenticación |
| Bot Discord | Go, discordgo | Operación de trabajos mediante la API |

El stack completo se levanta con `docker compose up -d --build`: Motor, IA y
worker de scraping están incluidos por defecto; el bot es opcional
(`--profile bot`). En Kubernetes el manifiesto del worker está en 0 réplicas por
cuota; las réplicas reales del clúster deben verificarse en vivo.

Misiones, historial, planes, onboarding y preferencias dietéticas están fuera del
MVP: no se presentan como capacidades reales. El detalle de qué se entregó, qué
se recortó y qué se propone está en
[Alcance del MVP frente a la propuesta](docs/ALCANCE_MVP_VS_PROPUESTO.md).

## Arquitectura

```text
Navegador → Ingress/Nginx → Gateway → Identidad → PostgreSQL y Redis
                                   → Catálogo → PostgreSQL
                                   → Motor de rutas → PostgreSQL + Catálogo (HTTP) + ORS
                                   → IA conversacional → Catálogo (HTTP) + Groq/Gemini
                                   → Control → PostgreSQL y Redis Streams
Bot Discord ─────────────────────→ Gateway        ↓
                                              Scraper Go → Supermercados
                                                  ↓
                                         Gateway → Control → Catálogo
```

El worker persiste lotes y progreso en un spool SQLite y envía los resultados por
HTTP; no escribe directamente en PostgreSQL. Control registra entregas durables
y Catálogo confirma productos, precios y recibos de lote de forma transaccional.

Se utiliza **una instancia PostgreSQL/PostGIS**, no una base física por servicio.
Los esquemas `api`, `scraper` y `rutas` conservan nombres históricos; el aislamiento
se aplica mediante roles y permisos por tabla. Catálogo y Control tienen tablas
distintas dentro de `scraper`. Ningún dominio consulta tablas ajenas para resolver
sus casos de uso: se comunica por HTTP interno.

### Rutas del Gateway

| Prefijo | Destino |
| --- | --- |
| `/api/v1/auth/*`, `/api/v1/admin/usuarios/*`, `/api/v1/usuarios/me/direcciones` | Identidad |
| `/api/v1/productos*`, `/api/v1/admin/productos*` | Catálogo |
| `/api/v1/listas*`, `/api/v1/rutas*` | Motor de rutas y listas |
| `/api/v1/chat*` | IA conversacional |
| `/api/v1/scraper/*`, `/health`, `/api/v1/health` | Control de scraping |
| `/_gateway/live`, `/_gateway/ready`, `/_gateway/dependencies` | El propio Gateway |

El Gateway no valida JWT: los servicios aplican autenticación y autorización.
Scraping exige un token de servicio que **nunca debe enviarse al navegador**.
Los endpoints internos de Catálogo no se publican mediante el Gateway.

## Arranque local

Flujo rápido para levantar todo el entorno desde cero y llegar a `recorrido_mvp.sh` **6 de 6**.

> **Nota para Windows:** ejecuta los scripts `.sh` desde **Git Bash** o **WSL2** (con Docker Desktop integrado). Los scripts usan `#!/usr/bin/env bash` y funcionan igual desde `bash`, `zsh` o `fish`.

### 1. Preparar `.env` con secretos locales

```bash
bash scripts/preparar_entorno.sh
```

El script verifica que tengas `docker compose`, `git`, `bash`, `curl`, `openssl` y `jq`, crea `.env` desde `.env.example` con secretos aleatorios (sin sobrescribir si ya existe) y asegura que `.env` esté en `.gitignore`.

### 2. Completar a mano las claves en `.env`

Abre `.env` y completa al menos:
- `GROQ_API_KEY` o `GEMINI_API_KEY`: clave del proveedor IA para que el chat funcione (Groq es principal y Gemini respaldo).
- `GOOGLE_CLIENT_ID`: Client ID OAuth de Google (Compose lo inyecta en Identidad y en el frontend).
- `ADMIN_EMAILS`: correos de administradores separados por coma.

> **Frontend (`VITE_*`):** `VITE_API_URL` y `VITE_GOOGLE_CLIENT_ID` se incrustan al compilar el frontend. Si modificas cualquiera de los dos (o `GOOGLE_CLIENT_ID`), debes reconstruir con `--build`.

### 3. Levantar el stack completo

```bash
docker compose up -d --build
```

Esto levanta `db`, `redis`, `identidad`, `catalogo`, `control_scraping`,
`scraper_worker`, `motor_rutas`, `ia_conversacional`, `gateway` y `frontend`, con
PostgreSQL (`5432`) y Redis (`6379`) publicados solo en `127.0.0.1`. El bot de
Discord es opcional (`--profile bot`).

### 4. Cargar el catálogo de datos de prueba

El archivo `catalogo_demo.sql.gz` se entrega por privado y **nunca se sube al repositorio**. Cárgalo con:

```bash
bash scripts/demo/cargar_catalogo.sh /ruta/al/catalogo_demo.sql.gz
```

El script valida el archivo antes de tocar la base, cierra el último bloque `COPY` si viniera truncado, reemplaza `scraper.*` en una sola transacción y limpia precios menores a `100` y productos sin captura. Se puede re-ejecutar sin error.

### 5. Verificar el recorrido completo (6 de 6)

```bash
bash scripts/recorrido_mvp.sh
```

Si todo está arriba y el catálogo cargado, los 6 pasos (cookie JWT de prueba o
registro local, búsqueda de producto, creación de lista, agregado de artículo,
chat IA y optimización de ruta) deben marcar `OK`.

---

## Ejecución local (referencia técnica)

### Requisitos

- Docker Engine o Docker Desktop y Docker Compose v2.
- Git. No se requiere instalar Go o Python para levantar los contenedores.
- Puertos locales disponibles: `3000`, `8082`, `5432` y `6379` para el conjunto base.

### 1. Configurar el entorno

Desde la raíz, copiar la plantilla **solo si todavía no existe `.env`**:

```bash
cp .env.example .env
```

Completar los siguientes valores antes de arrancar:

| Variables | Uso |
| --- | --- |
| `DB_USER`, `DB_PASSWORD`, `DB_NAME` | Inicialización de PostgreSQL; cambiar la contraseña de ejemplo |
| `IDENTITY_DB_PASSWORD`, `CATALOGO_DB_PASSWORD`, `SCRAPING_DB_PASSWORD`, `RUTAS_DB_PASSWORD` | Credenciales distintas para cada dominio |
| `JWT_SECRET` | Clave compartida de sesión, al menos 32 bytes |
| `CATALOGO_INTERNAL_TOKEN`, `CATALOGO_CONSULTA_TOKEN` | Autenticación interna de Catálogo (ingesta y lectura) |
| `SCRAPING_SERVICE_TOKEN` | Autenticación worker/bot → Control |

Generar cada contraseña y token por separado, por ejemplo con
`openssl rand -hex 32`. No reutilizar secretos ni publicarlos en Git, capturas o
issues. No cambiar las contraseñas de un volumen existente solo editando `.env`:
la rotación debe coordinarse con PostgreSQL.

Google SSO e IA requieren configuración adicional; sus variables están
documentadas en `.env.example`. Las claves `VITE_*` son públicas para el navegador:
no colocar allí contraseñas, tokens internos ni claves de proveedores IA.

### 2. Levantar el conjunto base

```bash
docker compose config --quiet
docker compose up -d --build db redis identidad catalogo control_scraping gateway frontend
docker compose ps
```

Este comando permite probar web/API sin arrancar el bot ni el worker que podría
consumir trabajos existentes. Para el recorrido completo se usa
`docker compose up -d --build` (incluye Motor, IA y worker). No es necesario
preparar mapas ni OTP: las teselas OSM se cargan en el navegador y ORS solo se
usa si se pide el recorrido por calles.

| Acceso local | URL |
| --- | --- |
| Aplicación web | <http://localhost:3000> |
| API mediante Gateway | <http://127.0.0.1:8082/api/v1/productos> |
| Vida del Gateway | <http://127.0.0.1:8082/_gateway/live> |
| Diagnóstico de dependencias | <http://127.0.0.1:8082/_gateway/dependencies> |

No hay una cuenta administradora predefinida documentada. La asignación inicial
del rol `admin` corresponde a un operador autorizado; no se elige al registrarse.

### 3. Componentes y opciones

- **Scraper Go:** corre por defecto como `scraper_worker`. La ruta de categorías
  ya está alineada en `/app/research` entre Compose y el Dockerfile.
- **Bot:** configurar `DISCORD_BOT_TOKEN` y `DISCORD_CHANNEL_ID` y ejecutar
  `docker compose --profile bot up -d --build bot_discord`.
- **IA:** corre por defecto; para responder necesita `GROQ_API_KEY` o
  `GEMINI_API_KEY`. El chat se consume en `/api/v1/chat` a través del Gateway.
- **Motor de rutas y listas:** corre por defecto, sin perfil adicional. ORS es
  opcional y solo interviene en el modo vial explícito (`RUTAS_ORS_URL` y
  `RUTAS_ORS_API_KEY`).

### Datos y operación diaria

Los scripts de `infrastructure/db/` se aplican automáticamente **solo al crear
un volumen vacío**. Para una base existente, seguir el [orden de migraciones](infrastructure/db/README.md)
con un operador autorizado. No borrar el volumen para actualizar el esquema.

```bash
docker compose logs -f gateway identidad catalogo control_scraping scraper_worker
docker compose down
```

`down` detiene el entorno sin solicitar borrar los volúmenes. No añadir `-v` si
se deben conservar PostgreSQL, Redis y el spool.

## Estructura del repositorio

```text
frontend/web/             Aplicación React y su README de desarrollo
backend/gateway/          Entrada HTTP pública
backend/identidad/        Cuentas y autenticación
backend/catalogo/         Productos, precios, fuentes e ingesta
backend/control_scraping/ Coordinación de trabajos
backend/scraper_go/       Worker y spiders Go
backend/bot_discord/      Integración operativa con Discord
backend/ia_conversacional/ Asistente IA; chat integrado por el Gateway
backend/motor_rutas/      Listas, carrito y optimización de rutas
infrastructure/          SQL y manifiestos Kubernetes
scripts/                 Pruebas de integración y herramientas
docs/                    Guías, diagramas, requisitos y bibliografía
```

## Pruebas

Cada servicio tiene sus propias pruebas. Ejemplos con las herramientas instaladas
localmente; los README de servicio también describen opciones con Docker:

```bash
# Desde la raíz; repetir por módulo Go según el cambio.
(cd backend/gateway && go test -race ./... && go vet ./...)
(cd backend/scraper_go && go test ./... && go vet ./...)

# Cliente de listas del frontend (requiere npm ci en frontend/web).
node --test frontend/web/tests/listas-api.test.mjs
```

Los scripts `scripts/smoke_*` incluyen pruebas y rollbacks históricos; comprobar
sus dependencias antes de usarlos. Algunos todavía referencian el worker Python
retirado. No usar el clúster compartido para fixtures o pruebas destructivas.

En frontend, `npm run build` no garantiza ausencia de errores TypeScript: el
script actual permite continuar tras un fallo de `tsc`. Ver las comprobaciones
separadas en el [README del frontend](frontend/web/README.md).

## Kubernetes y documentación

Los manifiestos están en `infrastructure/k8s/`; no son prueba de qué imagen se
ejecuta realmente. Verificar namespace, imágenes/digests, Secrets, migraciones,
cuotas y probes antes de desplegar. **No aplicar toda la carpeta recursivamente**:
contiene recursos opcionales e históricos, incluido el despliegue del scraper Python.
Fortio es una herramienta de pruebas, no un servicio necesario para la aplicación.

- [Alcance del MVP frente a la propuesta](docs/ALCANCE_MVP_VS_PROPUESTO.md): objetivo, recortes, flujo punta a punta, recorrido en código y futuro.
- [Objetivo y estado del MVP](docs/OBJETIVO_MVP.md) y [índice de documentación](docs/README.md).
- [Frontend: configuración, rutas y límites](frontend/web/README.md).
- [Gateway](backend/gateway/README.md) e [Identidad](backend/identidad/README.md).
- [Catálogo](backend/catalogo/README.md) y [scraper Go](backend/scraper_go/README.md).
- [Propiedad de datos y permisos](docs/Guias/GUIA_DATOS_Y_PERMISOS_BACKEND.md).
- [Control de scraping desacoplado](docs/Guias/GUIA_CONTROL_SCRAPING_DESACOPLADO.md).
- [Flujo de ramas y pull requests](docs/Guias/GUIA_GITFLOW_Y_PR.md).
- [Barrido de código: tests, mocks, hardcodeo y compactación](docs/Guias/GUIA_BARRIDO_CODIGO.md).

Las investigaciones y los documentos académicos formales se consultan en el
Drive del equipo. Los requisitos del repositorio describen también objetivos
pendientes; no son una lista de funcionalidades ya desplegadas.
