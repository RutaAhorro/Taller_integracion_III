# Modelo de datos del MVP (tablas en uso)

Generado a partir de la BD desplegada (`information_schema`, 29/11) y de las claves foráneas reales.

- Línea continua: FK real.
- Línea punteada: referencia lógica sin FK, porque cruza el dominio de otro servicio (p. ej. `rutas` → `api.usuarios`), igual que en el código.
- Por servicio: Identidad usa `api.*`; Motor usa `rutas.*`; Catálogo usa cadenas, sucursales, productos, capturas y lotes de `scraper`; Control usa trabajos y entregas de `scraper`.
- Para legibilidad se omiten columnas secundarias.

```mermaid
erDiagram
    USUARIOS {
        uuid id PK
        varchar google_id
        varchar correo
        varchar nombre_completo
        varchar rol "admin | colaborador | registrado"
        varchar plan "basico | premium"
        boolean esta_activo
        timestamp ultimo_acceso
    }
    DIRECCIONES_USUARIO {
        uuid id PK
        uuid usuario_id FK
        varchar etiqueta
        numeric lat
        numeric lon
        boolean es_principal
    }
    AUDITORIA_ADMIN_USUARIOS {
        bigint id PK
        uuid actor_id
        uuid objetivo_id
        jsonb cambios
    }
    LISTAS_COMPRAS {
        uuid id PK
        uuid usuario_id
        varchar nombre
        varchar estado
    }
    ARTICULOS_LISTA_COMPRAS {
        int id PK
        uuid lista_id FK
        uuid producto_id "producto de Catálogo"
        int cantidad
        boolean esta_comprado
    }
    LOTES_ARTICULOS_APLICADOS {
        uuid lista_id FK
        varchar clave "Idempotency-Key"
        char huella
    }
    CARRITOS {
        uuid usuario_id PK
        bigint version
        jsonb articulos
    }
    CADENAS_SUPERMERCADO {
        int id PK
        varchar nombre
        jsonb config_scraper_json
        boolean esta_activa
    }
    SUCURSALES_SUPERMERCADO {
        int id PK
        int cadena_id FK
        varchar nombre
        numeric lat
        numeric lon
        boolean esta_activa
    }
    PRODUCTOS_CRUDOS {
        uuid id PK
        int sucursal_id FK
        varchar sku
        varchar ean_gtin
        varchar titulo_crudo
        varchar formato_crudo
        boolean en_stock
    }
    CAPTURAS_PRECIOS {
        bigint id PK
        uuid producto_crudo_id FK
        numeric precio_normal
        numeric precio_oferta
        boolean esta_disponible
        timestamp capturado_el
    }
    LOTES_CATALOGO {
        uuid id PK
        char payload_hash
        jsonb resultado
    }
    TRABAJOS_SCRAPER {
        uuid id PK
        int cadena_id
        varchar estado
        int elementos_extraidos
        int respuestas_bloqueadas
    }
    ENTREGAS_TRABAJOS {
        uuid trabajo_id PK, FK
        jsonb payload
        timestamp proxima_publicacion
    }
    ENTREGAS_INGESTA {
        uuid id PK
        uuid trabajo_id FK
        text estado
        int intentos
        uuid lease_token
    }

    USUARIOS ||--o{ DIRECCIONES_USUARIO : tiene
    USUARIOS ||..o{ AUDITORIA_ADMIN_USUARIOS : "actor u objetivo"
    USUARIOS ||..o{ LISTAS_COMPRAS : "dueño (lógica)"
    USUARIOS ||..o| CARRITOS : "dueño (lógica)"
    LISTAS_COMPRAS ||--o{ ARTICULOS_LISTA_COMPRAS : contiene
    LISTAS_COMPRAS ||--o{ LOTES_ARTICULOS_APLICADOS : "idempotencia"
    PRODUCTOS_CRUDOS ||..o{ ARTICULOS_LISTA_COMPRAS : "referido (lógica)"
    CADENAS_SUPERMERCADO ||--o{ SUCURSALES_SUPERMERCADO : tiene
    SUCURSALES_SUPERMERCADO ||--o{ PRODUCTOS_CRUDOS : vende
    PRODUCTOS_CRUDOS ||--o{ CAPTURAS_PRECIOS : "historial de precios"
    CADENAS_SUPERMERCADO ||..o{ TRABAJOS_SCRAPER : "cadena (lógica)"
    TRABAJOS_SCRAPER ||--o| ENTREGAS_TRABAJOS : "outbox a Redis"
    TRABAJOS_SCRAPER ||--o{ ENTREGAS_INGESTA : "outbox a Catálogo"
```

**Tablas existentes que no participan del MVP** (están en la BD pero ningún servicio las usa). Conviene mencionarlas como "reservadas" si preguntan por el MER antiguo:

- `api`: `recetas`, `ingredientes_receta`, `misiones_validacion`, `mapeos_productos_ia`, `tarjetas_fidelidad_usuario`, `preferencias_dieteticas_usuario`, `perfiles_transporte_usuario`, `productos_normalizados`, `equivalencias_productos`, `categorias`, `marcas`.
- `rutas`: `ejecuciones_optimizacion`, `paradas_optimizacion`, `detalle_articulos_parada`.
- `api.tokens_recuperacion` sigue conectada en Identidad para restablecer contraseña, aunque el login local está desactivado.

Nota: las equivalencias entre cadenas no usan `api.equivalencias_productos`. Se calculan al consultar, por EAN válido, en Catálogo.
