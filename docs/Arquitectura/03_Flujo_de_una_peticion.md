# Arquitectura — Flujo de una petición

[← Índice de arquitectura](README.md)

## Tabla de enrutamiento del Gateway

Valores por defecto de `backend/gateway/internal/config/config.go` (`cargarPrefijos`). Se pueden sobrescribir con las variables `GATEWAY_*_PREFIXES`.

| Prefijo | Destino |
|---|---|
| `/api/v1/auth`, `/api/v1/admin/usuarios`, `/api/v1/usuarios/me/direcciones` | Identidad |
| `/api/v1/productos`, `/api/v1/admin/productos` | Catálogo |
| `/api/v1/listas`, `/api/v1/rutas` | Motor de rutas y listas |
| `/api/v1/chat` | IA conversacional |
| `/api/v1/scraper`, `/swagger` | Control de scraping |
| `/`, `/health`, `/api/v1/health` (también con `/` final) | Control de scraping |
| `/_gateway/live`, `/_gateway/ready`, `/_gateway/dependencies` | El propio Gateway |

Estas rutas de salud (`/`, `/health` y `/api/v1/health`, también con `/` final) no son prefijos configurables; están fijas en `rutasSaludScraping` (`backend/gateway/internal/api/pasarela.go`).

## Ejemplo 1 — Login con Google

```mermaid
sequenceDiagram
    actor U as Navegador
    participant GO as Google Identity
    participant G as Gateway
    participant I as Identidad
    participant R as Redis
    participant DB as PostgreSQL (app_identity)

    U->>GO: Botón "Continuar con Google"
    GO-->>U: id_token firmado
    U->>G: POST /api/v1/auth/google {id_token}
    G->>I: Reenvía con X-Request-ID, sin cabeceras de identidad del cliente
    I->>R: Límite de intentos por IP (LimitarGoogle)
    alt Supera el límite
        I-->>U: 429
    else Dentro del límite
        I->>GO: Obtiene las claves públicas de Google y valida firma, audiencia y emisor del id_token
        alt Token inválido o correo no verificado
            I-->>U: 401
        else Válido
            I->>DB: Busca por correo y, si no existe, crea la cuenta (rol admin si el correo está en ADMIN_EMAILS)
            I-->>U: 200 + Set-Cookie jwt (HttpOnly, SameSite=Lax, 24 h)
        end
    end
```

1. El frontend usa el botón de Google (`@react-oauth/google`) y obtiene un `id_token`.
2. Envía `POST /api/v1/auth/google` con `{ "id_token": … }` (`frontend/web/src/features/autenticacion/AuthContext.tsx`, llamada `autenticar('/auth/google', …)`).
3. Identidad aplica un límite de intentos por IP en Redis.
4. Identidad valida el token con la librería oficial `idtoken`: firma, audiencia (el client id) y emisor `accounts.google.com`. Exige además `email_verified` (`backend/identidad/internal/services/auth.go`, `LoginGoogle`).
5. Si el correo no existe, crea la cuenta. Una creación concurrente se resuelve como login.
6. Responde con la cookie `jwt` (`backend/identidad/internal/api/auth.go`, `emitirSesion`).
7. Cada servicio valida la cookie por su cuenta (HS256, `exp` obligatorio). El Gateway no la mira.
8. El login local (`/register` y `/login`) está desactivado salvo `AUTH_LOCAL_HABILITADO=true`.

## Ejemplo 2 — Consulta de catálogo

`GET /api/v1/productos?…` → Gateway → Catálogo → PostgreSQL (rol `app_catalogo`). Es una ruta pública y no requiere cookie.

## Ejemplo 3 — Ciclo de scraping

```mermaid
sequenceDiagram
    participant B as Bot o admin
    participant G as Gateway
    participant C as Control
    participant R as Redis Streams
    participant S as Scraper Go
    participant K as Catálogo
    B->>G: POST /api/v1/scraper/... (token de servicio)
    G->>C: Reenvía
    C->>C: Guarda trabajo + outbox en una transacción
    C->>R: El publicador lleva el trabajo a scraper:jobs:stream
    R->>S: El worker consume el trabajo
    S->>S: Extrae y guarda en el spool SQLite
    S->>G: Envía lotes por HTTP
    G->>C: Reenvía
    C->>K: Entrega durable al endpoint interno (CATALOGO_INTERNAL_TOKEN)
    K->>K: Productos, precios y recibo del lote en una transacción (idempotente)
```

1. El bot o un admin envía `POST /api/v1/scraper/…` con el token de servicio, y la petición llega a Control.
2. Control guarda el trabajo y su **outbox** en una sola transacción. Un publicador lo lleva después a **Redis Streams**.
3. El Scraper Go consume el trabajo, extrae los datos y los escribe en el **spool SQLite**.
4. El Scraper Go envía los lotes por HTTP: Gateway → Control.
5. Control registra la entrega y la reenvía a Catálogo por el endpoint interno.
6. Catálogo confirma productos, precios y el recibo del lote en una transacción. Si llega un lote repetido, no duplica datos (idempotencia).

## Ejemplo 4 — Logout

`POST /api/v1/auth/logout` → Identidad → `204` con la cookie expirada.

El `logout()` de `frontend/web/src/features/autenticacion/AuthContext.tsx` sí
llama a este endpoint y luego limpia el estado local de la sesión.
