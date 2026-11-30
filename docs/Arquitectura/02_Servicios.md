# Arquitectura — Servicios

[← Índice de arquitectura](README.md)

| Servicio | Carpeta | Tecnología | Puerto | Rol BD |
|---|---|---|---|---|
| Gateway | `backend/gateway` | Go `net/http` | 8080 (host `127.0.0.1:8082`) | — |
| Identidad | `backend/identidad` | Go, Gin, GORM | 8080 | `app_identity` |
| Catálogo | `backend/catalogo` | Go, Gin, GORM | 8080 | `app_catalogo` |
| Control de scraping | `backend/control_scraping` | Go, Gin, GORM | 8080 | `app_scraping` |
| Scraper Go | `backend/scraper_go` | Go | — (worker) | ninguno |
| Bot Discord | `backend/bot_discord` | Go, discordgo | 8081 | ninguno |
| Motor de rutas | `backend/motor_rutas` | Go, `net/http` ([D11](../Decisiones/11_Motor_de_rutas_en_Go.md)) | 8001 | `app_rutas` |
| IA conversacional | `backend/ia_conversacional` | Python, FastAPI | 8002 | ninguno |
| Frontend | `frontend/web` | React 19, TS, Vite, Tailwind 4; Nginx | 3000 | — |

## Gateway

Es un proxy inverso que enruta según el prefijo de la ruta:

- Genera `X-Request-ID`.
- Elimina las cabeceras `X-User-ID` y `X-Role` que vengan del cliente, para evitar suplantación.
- Usa transportes separados para lecturas y para escrituras.
- Expone `/_gateway/live`, `/_gateway/ready` y `/_gateway/dependencies`.
- Enruta `/api/v1/listas` y `/api/v1/rutas` al Motor y `/api/v1/chat` a la IA,
  además de Identidad, Catálogo y Control. No valida JWT.

## Identidad

Gestiona las cuentas y la sesión:

- Login con Google, con validación criptográfica del `id_token`; exige correo verificado.
- Registro y login local: existen en el código, pero están desactivados por
  defecto (`AUTH_LOCAL_HABILITADO=false`).
- Perfil y direcciones del usuario.
- `POST /auth/logout`: invalida la sesión en servidor y expira la cookie.
- Administración de usuarios.

Emite la cookie `jwt` (HS256, 24 h, sin refresh). Los roles son `registrado`,
`colaborador` y `admin`. El plan (`basico` o `premium`) es independiente del rol
y no gira en el MVP.

## Catálogo

- Lectura pública de productos y precios; búsqueda, filtros y detalle.
- Administración de productos y fuentes de scraping.
- Consultas internas de precios comparables, disponibilidad y equivalencias por
  EAN para Motor e IA, con `CATALOGO_CONSULTA_TOKEN`.
- Endpoint interno de ingesta **idempotente**, basado en recibos de lote. Solo
  Control puede llamarlo, con `CATALOGO_INTERNAL_TOKEN`, y no se publica a través
  del Gateway.

## Control de scraping

- Crea los trabajos de scraping y sigue su estado.
- Los publica en Redis Streams (`scraper:jobs:stream`) mediante un **outbox**, para
  que una publicación fallida se pueda recuperar.
- Reenvía los resultados a Catálogo con entregas durables.
- Sirve también `/`, `/health`, `/api/v1/health` y `/swagger` a través del Gateway.

## Scraper Go

Reemplaza al scraper Python desde #126:

- Consume trabajos desde Redis Streams con leasing.
- Extrae datos de Jumbo, Líder, Santa Isabel, Acuenta y Cugat
  (`internal/extraccion/<cadena>.go`).
- Guarda los lotes y el progreso en un **spool SQLite**.
- Envía los resultados por HTTP al Gateway → Control. No tiene acceso a PostgreSQL.
- Corre por defecto en Compose; en Kubernetes está en 0 réplicas por cuota.

## Bot Discord

Es la interfaz operativa del equipo: lanza y consulta trabajos a través del
Gateway con `SCRAPING_SERVICE_TOKEN` (`!ping`, `!scrapear`, `!help` y webhook de
GitHub).

## Motor de rutas

- CRUD de listas del usuario, artículos con idempotencia y carrito persistente.
- El usuario se obtiene siempre de la cookie `jwt`, nunca de cabeceras ni del cuerpo.
- Optimiza hasta 3 paradas con precio de productos, traslado y umbral de ahorro;
  calcula combustible en vehículo como supuesto editable.
- Usa ORS (Matrix + Directions) solo en modo vial explícito; el modo por defecto
  es Haversine y se rotula como estimado.
- Corre por defecto en Compose y su prefijo está configurado en el Gateway.

## IA conversacional

- Pipeline en tres pasos: extracción con LLM (Groq principal, Gemini respaldo),
  filtrado determinista contra Catálogo por HTTP y explicación que solo usa datos
  validados.
- `POST /api/v1/chat`, enrutado por el Gateway. No tiene base de datos propia ni
  precarga el catálogo en memoria.

## Frontend

- El router está en `src/app/router.tsx`: `/dashboard`, `/producto/:id`,
  `/listas`, `/route`, `/chat`, `/profile` y `/admin`.
- La sesión vive en `AuthContext`, las peticiones usan `credentials: 'include'` y
  el logout llama a `POST /api/v1/auth/logout`.
- Distingue datos de API, estado local y contenido informativo de la portada
  (`landing.json`, excepción SUP-354).
- En producción lo sirve Nginx; en desarrollo Vite proxean `/api` al Gateway.
- El build (`npm run build`) tolera errores de `tsc`: la comprobación de tipos se
  ejecuta por separado.
