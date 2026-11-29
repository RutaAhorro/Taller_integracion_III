# Base de Datos — Esquemas y Migraciones

Este directorio contiene las definiciones DDL del esquema PostgreSQL (PostGIS) estructurado en 3 esquemas principales (`api`, `scraper`, `rutas`), la configuración inicial (cadenas y sucursales) y las scripts de migración.

---

## Orden de ejecución en una base nueva

Compose (`docker-compose.yml`) monta esta carpeta en
`/docker-entrypoint-initdb.d`. Kubernetes monta ahí el ConfigMap
`db-init-scripts`, que no está versionado y debe contener estos mismos archivos. Al crear un **volumen
vacío**, PostgreSQL ejecuta los `.sql` y `.sh` **en orden alfabético**, una sola
vez. Sobre una base existente no se ejecuta nada: ver la sección de migraciones
más abajo.

El orden real es este:

| # | Archivo | Qué hace |
| --- | --- | --- |
| 1 | `01_schema_api.sql` | Esquema `api` |
| 2 | `02_schema_scraper.sql` | Esquema `scraper` |
| 3 | `03_indices_optimizacion.sql` | Índices sobre `scraper.productos_crudos` |
| 4 | `03_schema_rutas.sql` | Esquema `rutas` |
| 5 | `04_migracion_nuevas_cadenas.sql` | Cadenas A Cuenta y Cugat |
| 6 | `05_recuperacion_scraping.sql` | Recibos y outboxes de scraping (SUP-270) |
| 7 | `05_tokens_recuperacion.sql` | Tokens de recuperación de contraseña (SUP-184) |
| 8 | `06_propiedad_permisos.sql` | Roles runtime y permisos por tabla |
| 9 | `07_respuestas_bloqueadas.sql` | Columna de respuestas bloqueadas del scraper |
| 10 | `07_runtime_credentials.sh` | Contraseñas de los roles runtime |
| 11 | `08_grants_catalogo_fuentes.sql` | Permiso de Catálogo sobre `esta_activa` (SUP-243) |
| 12 | `08_normalizar_rol_admin_y_auditoria.sql` | Rol `admin` y auditoría (SUP-242) |
| 13 | `09_plan_y_ultimo_acceso.sql` | Plan y último acceso de usuarios (SUP-242) |
| 14 | `10_restringir_rol_usuarios.sql` | Restricción de los roles de usuario (SUP-347) |
| 15 | `11_articulos_lista_producto.sql` | Artículos de lista por `producto_id` de Catálogo (SUP-327) |
| 16 | `11_direcciones_usuario.sql` | Direcciones guardadas del usuario y permisos de Identidad (SUP-239) |
| 17 | `12_lotes_articulos_idempotencia.sql` | Claves `Idempotency-Key` del lote de artículos (SUP-318) |
| 18 | `13_actualizar_sucursales_acuenta_cugat.sql` | Coordenadas y datos reales de las sucursales físicas de A Cuenta y Cugat en Temuco, más índice GiST para el radio de SUP-317 |
| 19 | `14_carritos_persistentes.sql` | Borrador por cuenta con versión, envío preparado y último recibo; permisos mínimos de Motor/Listas |
| 20 | `15_indices_busqueda_trigram.sql` | Extensión `pg_trgm`, índice GIN trigram de `sku` en `scraper.productos_crudos` (complementa `03_indices_optimizacion.sql`) y `ANALYZE` |
| 21 | `16_desactivar_jit_roles_lectura.sql` | Desactiva JIT (`jit = off`) en `app_catalogo` y `app_rutas` para evitar ~1 s de sobrecarga en bases con poca CPU |
| 22 | `17_actualizar_sucursales_lider_santa_isabel.sql` | Coordenadas y direcciones reales de Lider Prieto Norte 0320 y Santa Isabel Carrera 499 para distancias creíbles en rutas |
| 23 | `18_actualizar_sucursal_jumbo_los_pablos.sql` | Dirección y coordenadas verificadas de Jumbo Los Pablos para el costeo de traslado; requiere aplicación autorizada en bases existentes |
| 24 | `init.sql` | Extensiones, esquemas y **configuración inicial** (cadenas y sucursales; sin productos). Va al final porque `i` se ordena después de los dígitos |

**Números repetidos (`03_`, `05_`, `07_`, `08_`).** Son históricos: se agregaron
scripts en paralelo con el mismo número. No causan errores porque el orden
alfabético es siempre el mismo y respeta las dependencias. No se renombran
porque el código de Identidad, Control y Motor, los tests y las bases ya
desplegadas los identifican por su nombre actual.

**Regla para scripts nuevos:** usar el siguiente número libre (hoy `19_`) y
nunca repetir uno existente. Si el script depende de otro, debe ordenarse
después de él.

**Finales de línea:** `.gitattributes` fuerza LF en `.sh` y `.sql`. Con CRLF,
`07_runtime_credentials.sh` falla dentro del contenedor (`bash\r`).

**`init.sql` ya no siembra productos (SUP-370).** Resuelve el pendiente de
SUP-349: sólo carga las 6 cadenas y sus 6 sucursales con ids estables. Los
productos y precios llegan por la ingesta del scraper y los tests siembran sus
propios datos (por ejemplo `backend/catalogo/tests/fixtures.sql`). Las
sucursales 5 y 6 se corrigen con `13_actualizar_sucursales_acuenta_cugat.sql`
(SUP-317) y las sucursales 2 y 4 con
`17_actualizar_sucursales_lider_santa_isabel.sql`: pasan a tener direcciones
oficiales y coordenadas reales de OpenStreetMap.

**Pendiente (fuera de alcance de SUP-370):** las bases ya desplegadas conservan
los 45 productos de demo de Jumbo, sus precios y las filas de `api.categorias`,
`api.marcas`, `api.productos_normalizados` y `api.mapeos_productos_ia`. Retirarlos
requiere una migración autorizada; no se creó ninguna.

---

## 📁 Estructura de Archivos

Las migraciones recientes de la refactorización se aplican expresamente a
volúmenes existentes, como operador y con `psql -X -v ON_ERROR_STOP=1`:

| Archivo | Uso |
| --- | --- |
| [05_recuperacion_scraping.sql](05_recuperacion_scraping.sql) | Recibos idempotentes de Catálogo y outboxes de coordinación (SUP-270). |
| [05_tokens_recuperacion.sql](05_tokens_recuperacion.sql) | Tokens de restablecimiento de contraseña de Identidad (SUP-184). Aplicar antes de re-ejecutar 06, que concede sus permisos. |
| [06_propiedad_permisos.sql](06_propiedad_permisos.sql) | Roles runtime mínimos, snapshot de cadena y eliminación de FK externas desde trabajos (SUP-271). Desde SUP-240 también `app_rutas` (listas) y la FK de listas hacia usuarios. Idempotente: re-ejecutarlo en la base existente. |
| [07_respuestas_bloqueadas.sql](07_respuestas_bloqueadas.sql) | Agrega la columna `scraper.trabajos_scraper.respuestas_bloqueadas` para el conteo de bloqueos del worker Go. Idempotente; aplicar antes de desplegar el Control que envía el campo. |
| [07_runtime_credentials.sh](07_runtime_credentials.sh) | Inicializar/rotar contraseñas de los roles mediante variables privadas; `RUTAS_DB_PASSWORD` es opcional. No se ejecuta automáticamente sobre un volumen existente. |
| [08_grants_catalogo_fuentes.sql](08_grants_catalogo_fuentes.sql) | `UPDATE` de `app_catalogo` acotado a la columna `esta_activa` de `scraper.cadenas_supermercado` para administrar el flag de fuentes de scraping (SUP-243). El `06` vigente ya lo concede; este script lo reaplica de forma idempotente en bases existentes. |
| [08_normalizar_rol_admin_y_auditoria.sql](08_normalizar_rol_admin_y_auditoria.sql) | Normaliza el alias histórico `administrador` a `admin` y crea `api.auditoria_admin_usuarios` con permisos para Identidad (SUP-242). Aplicar después de 06; el `06` vigente restaura esos grants si se re-ejecuta sobre una base ya migrada. |
| [09_plan_y_ultimo_acceso.sql](09_plan_y_ultimo_acceso.sql) | Agrega `api.usuarios.plan` (`basico`/`premium`) y `ultimo_acceso`, usados por el panel administrativo (SUP-242). Aplicar después de 08. Idempotente; no requiere grants nuevos porque el permiso es de tabla. El DDL y el `VALIDATE CONSTRAINT` corren en transacciones separadas para no retener el `AccessExclusiveLock` durante el escaneo. |
| [10_restringir_rol_usuarios.sql](10_restringir_rol_usuarios.sql) | Normaliza `api.usuarios.rol` y agrega `usuarios_rol_check`, que sólo admite `admin`, `colaborador` y `registrado` (SUP-347). Aborta si encuentra otro valor, para corregirlo a mano. Aplicar después de 09: Identidad no arranca sin esta restricción. Idempotente; valida en una transacción aparte, igual que la 09. |
| [11_articulos_lista_producto.sql](11_articulos_lista_producto.sql) | Cambia `rutas.articulos_lista_compras` al `producto_id` de Catálogo, sin FK, y elimina `producto_normalizado_id` con su FK hacia `api.productos_normalizados` (SUP-327, [contrato](../../docs/Contratos/CONTRATO_ARTICULOS_LISTA.md)). Los artículos previos se conservan con `producto_id` NULL. Da a `app_rutas` `INSERT`, `UPDATE` y `DELETE` sobre la tabla; el `06` vigente ya los concede. Aplicar después de 10. Idempotente. |
| [11_direcciones_usuario.sql](11_direcciones_usuario.sql) | Adapta `api.direcciones_usuario` al CRUD de Identidad (SUP-239): agrega `comuna` (nullable en la base; la API la exige) y `creado_el`; hace opcionales `lat`/`lon` con CHECK de par y de rango; fija `es_principal` NOT NULL; crea el índice único parcial de una sola principal por usuario y concede a `app_identity` SELECT, INSERT, UPDATE y DELETE sobre la tabla, nada más. Aplicar después de 06 y 10: Identidad no arranca sin ella. Idempotente; si hubiera varias principales previas conserva la más antigua. Valida los CHECK en una transacción aparte, igual que la 09. El `06` vigente también concede el permiso para sobrevivir a una re-ejecución. |
| [12_lotes_articulos_idempotencia.sql](12_lotes_articulos_idempotencia.sql) | Crea `rutas.lotes_articulos_aplicados`: una fila por lote aplicado con su `Idempotency-Key` y la huella del contenido, para que un reintento no sume dos veces (SUP-318). FK en cascada hacia la lista; `app_rutas` sólo tiene `SELECT` e `INSERT`. El `06` vigente admite la tabla en su matriz. Aplicar después de 11. Idempotente. |
| [13_actualizar_sucursales_acuenta_cugat.sql](13_actualizar_sucursales_acuenta_cugat.sql) | Actualiza las sucursales 5 y 6 con tiendas físicas reales (Manuel Antonio Matta 025 y Av. Barros Arana 375) y crea el índice GiST funcional sobre `ST_MakePoint(lon, lat)::geography` para `ST_DWithin` (SUP-317). No agrega columnas ni permisos: `app_catalogo` ya tiene `SELECT` sobre la tabla. Aplicar después de 04 y 12, antes de `init.sql`. Idempotente. |
| [14_carritos_persistentes.sql](14_carritos_persistentes.sql) | Crea `rutas.carritos`: un borrador por cuenta, con versión, preparación y último resultado. Concede sólo SELECT/INSERT/UPDATE a `app_rutas`; el 06 conserva esos grants al re-ejecutarse. Aplicar como operador antes de publicar el Motor que incorpora carrito; no ejecuta cambios sobre listas ni borra datos. El arranque nuevo exige esta tabla. |
| [15_indices_busqueda_trigram.sql](15_indices_busqueda_trigram.sql) | Habilita `pg_trgm`, crea el índice GIN (`gin_trgm_ops`) sobre `scraper.productos_crudos(sku)` —complementando los índices de `titulo_crudo`, `marca_cruda` y `categoria_cruda` creados por `03_indices_optimizacion.sql`— y ejecuta `ANALYZE scraper.productos_crudos`. Idempotente; aplicar como operador para acelerar búsquedas por SKU en Catálogo. |
| [16_desactivar_jit_roles_lectura.sql](16_desactivar_jit_roles_lectura.sql) | Ejecuta `ALTER ROLE app_catalogo SET jit = off;` y `ALTER ROLE app_rutas SET jit = off;` si los roles existen. Idempotente; aplicar como operador después de `06` para evitar la sobrecarga de ~1 s por consulta que añade el compilador JIT en instancias PostgreSQL con CPU acotada. |
| [17_actualizar_sucursales_lider_santa_isabel.sql](17_actualizar_sucursales_lider_santa_isabel.sql) | Corrige las sucursales 2 y 4 en volúmenes existentes: Lider pasa a `Prieto Norte 0320` (antes `Av. Caupolicán 0450`) y Santa Isabel a `Carrera 499` (antes `San Martín 0890`, local inexistente según el sitio oficial). Lat/lon reales de OSM para que `ST_Distance` en rutas sea creíble. No agrega columnas ni permisos: el índice GiST de la `13_` se actualiza solo. Aplicar después de 16. En bases nuevas `init.sql` ya siembra los mismos valores, porque corre después de esta migración. Idempotente. |
| [18_actualizar_sucursal_jumbo_los_pablos.sql](18_actualizar_sucursal_jumbo_los_pablos.sql) | Preparada para PR #236, sin ejecución autorizada: corrige Jumbo Los Pablos a Av. Los Pablos 1800, lat -38.74372, lon -72.63791, contrastando Jumbo y OSM. Aplicar después de 17, como operador. Idempotente y transaccional; valida que exista una sola fila cuando la cadena ya existe. Conserva IDs, precios, productos, stock, horarios y permisos. `init.sql` contiene los mismos datos para bases nuevas. No basta reiniciar una base existente: requiere aplicación manual autorizada. |

Ver [datos y permisos del backend](../../docs/Guias/GUIA_DATOS_Y_PERMISOS_BACKEND.md)
para orden de corte, Secrets, auditoría y rollback. No usar un rol runtime para
migraciones ni recrear el volumen para aplicar estos scripts.

| Archivo | Descripción | Cuándo usar |
|---|---|---|
| [`init.sql`](init.sql) | Inicialización de extensiones y esquemas, más la configuración de las cadenas (Jumbo, Lider, Unimarc, Santa Isabel, A Cuenta, Cugat) y sus sucursales. No siembra productos ni precios (SUP-370). | Se ejecuta automáticamente al construir la BD desde cero (`docker-compose up`). |
| [`01_schema_api.sql`](01_schema_api.sql) | Esquema `api.*` (usuarios, catálogo maestro normalizado, recetas, misiones). | Referencia DDL / auto-init. |
| [`02_schema_scraper.sql`](02_schema_scraper.sql) | Esquema `scraper.*` (cadenas, sucursales, trabajos, productos crudos, capturas de precios). | Referencia DDL / auto-init. |
| [`03_schema_rutas.sql`](03_schema_rutas.sql) | Esquema `rutas.*` (listas de compras, optimizaciones y paradas). | Referencia DDL / auto-init. |
| [`03_indices_optimizacion.sql`](03_indices_optimizacion.sql) | Índices adicionales de rendimiento para consultas frecuentes. | Referencia DDL / auto-init. |
| [`04_migracion_nuevas_cadenas.sql`](04_migracion_nuevas_cadenas.sql) | **Script de migración**: Agrega A Cuenta y Cugat a bases de datos en producción o activas. | **Ejecución manual en bases de datos existentes** (ej. clúster Kubernetes UCT). |

---

## 🚀 Guía de Migración para BD Existente (Clúster UCT)

Si la base de datos en el clúster ya fue desplegada previamente y no contiene las cadenas **A Cuenta** y **Cugat**, debes aplicar el script `04_migracion_nuevas_cadenas.sql`.

### 🛡️ Características de la Migración
- **Idempotente**: Puede ejecutarse múltiples veces de forma segura sin duplicar registros (`ON CONFLICT`).
- **Atómica**: Ejecutada dentro de un bloque `BEGIN ... COMMIT`. Si ocurre un error, se realiza rollback automático.
- **Ajuste de Secuencias**: Actualiza las secuencias de `id` para evitar colisiones con la auto-creación de cadenas desde la API Go.

---

## 🛠️ Instrucciones de Ejecución

### Opción A: Desde Pod/Contenedor de PostgreSQL (Kubernetes u Orden de Consola)

```bash
psql -U $DB_USER -d $DB_NAME -f infrastructure/db/04_migracion_nuevas_cadenas.sql
```

### Opción B: Mediante `kubectl exec` hacia el Pod del Clúster UCT

```bash
kubectl exec -i -n <namespace> <pod-postgres> -- psql -U <usuario> -d <bd> < infrastructure/db/04_migracion_nuevas_cadenas.sql
```

### Opción C: Usando Docker Compose en local/servidor

```bash
docker exec -i bd_supermercados psql -U postgres -d bd_supermercados < infrastructure/db/04_migracion_nuevas_cadenas.sql
```

---

## 🔍 Verificación Post-Migración

El script emite automáticamente un listado de confirmación al terminar. También puedes verificar ejecutando:

```sql
SELECT id, nombre, url_sitio_web, esta_activa FROM scraper.cadenas_supermercado ORDER BY id;
```

**Resultado esperado:**
- ID 1: Jumbo
- ID 2: Lider
- ID 3: Unimarc
- ID 4: Santa Isabel
- ID 5: A Cuenta
- ID 6: Cugat

## SUP-270: recuperación y permisos antes del despliegue

Para una base existente, aplicar `05_recuperacion_scraping.sql` mediante el
operador de PostgreSQL **antes** de desplegar las imágenes nuevas. Los scripts
de inicialización de Compose sólo se ejecutan al crear un volumen vacío.

Coordinación necesita SELECT/INSERT/UPDATE en sus dos outboxes y DELETE
**únicamente** en `scraper.entregas_trabajos`, para retirar ejecuciones terminales.
Si la migración ya está aplicada, el fix del PR #97 sólo requiere este permiso
adicional en el rol de coordinación; no agrega nuevas tablas. Catálogo conserva
SELECT/INSERT en `scraper.lotes_catalogo`, sin acceso al ledger de coordinación.

La API verifica tablas y permiso DELETE al arrancar. Si falta SQL o permisos,
impide iniciar con un diagnóstico controlado. Catálogo sigue vivo y devuelve
readiness 503 si falta su tabla; no sirve tráfico hasta completar la migración.
Orden del rollout: SQL y permisos, Catálogo, API, migración de cola, worker.

Ver [procedimiento, retención y rollback](../../docs/Guias/GUIA_SCRAPING_RECUPERACION.md).
