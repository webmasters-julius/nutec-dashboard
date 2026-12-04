# Dashboard SEO de NUTEC — resumen de estado para Dilan

**Fecha:** 3 de diciembre de 2026 (actualizado tras conectar BigQuery)
**Repositorio:** `webmasters-julius/nutec-dashboard` (privado, rama `main`)
**Para:** Dilan (Líder de MarTech). Es un resumen; el detalle está en los documentos de `docs/`.

---

## 1. En una frase

Aplicación web (Next.js) que reúne en un solo lugar el desempeño de NUTEC en Google a partir de **Search Console**, **GA4** y **SEMrush**, y deja bajar de sitio completo a una sola búsqueda. Lee únicamente de BigQuery (`nutec_marts`).

**Principio que manda:** el dashboard refleja lo que dicen Search Console y GA4; no los reinterpreta. Si una cifra no coincide con la herramienta de origen, es un error nuestro o debe explicarse en la interfaz.

## 2. Estado actual

| Vista | Estado |
|---|---|
| Resumen orgánico (`/`) | Construida y probada con datos reales en local: 2 filas de indicadores, 2 gráficas, tabla de rendimiento por página, embudo |
| Estrategia por cluster (`/clusters`) | Construida, con panel de cada búsqueda, distribución de posiciones, visibilidad en IA y estados |
| Guía de lectura (`/guia`) | Construida |
| Acceso con Clerk | Código listo; en local con llaves no deja entrar (modo invitación sin usuario en la instancia de desarrollo); **flujo sin probar** |
| Cluster (detalle) | Pendiente |
| Página (`/pagina`) | Solo un marcador |
| Keyword | Pendiente |
| Descubrimiento | Pendiente (aparece en el menú como "Pronto") |

- **Datos:** `nutec_marts` ya existe en el proyecto `sandbox-407221` (ubicación US) y la aplicación lo consulta con `NUTEC_DATA_SOURCE=bigquery`. **Verificado en local el 3 de diciembre de 2026:** Resumen orgánico y Estrategia por cluster cargan con datos reales (por ejemplo, 53,616 impresiones y 387 clics del 5 de nov al 2 de dic). El modo `ejemplo` sigue disponible como valor por defecto.
- **Vercel:** al cambiar la variable a `bigquery` el Resumen mostró "No se pudieron cargar los datos". Sin ver los logs no se confirmó la causa; lo más probable son variables `BQ_*` faltantes en Production, `BQ_CREDENTIALS_JSON` mal pegada o falta de Redeploy. **Pendiente de verificar.**
- **Pruebas:** 81 pruebas unitarias pasan (`npm test`).
- **Último commit:** `814610b` — "fix deploy issues" (ajustes a `/ingresar` y `/registro`). No verifiqué si ya hay despliegue activo en Vercel.

## 3. Stack

| Pieza | Uso |
|---|---|
| Next.js 16 (App Router) + React 19 + TypeScript | Aplicación |
| BoardUI (solo componentes gratuitos) + Tailwind v4 + React Aria | Sistema de diseño, apariencia por defecto, tokens semánticos, modo oscuro con `.dark` |
| Recharts | Gráficas (las de BoardUI son de pago) |
| `@google-cloud/bigquery` | Consultas, solo en servidor |
| Clerk | Acceso solo por invitación |
| Vitest | Pruebas |

Todo en español de México (`es-MX`). Las búsquedas y URLs se muestran en inglés (mercado de Estados Unidos).

## 4. Arquitectura de datos

```
SEMrush API ───→ n8n ──────┐
                           ├─→ nutec_staging ─→ nutec_marts ─→ aplicación
Search Console ─┐          │
GA4 ────────────┴─ Fivetran┘
```

| Dataset | Contenido | Quién escribe | Quién lee |
|---|---|---|---|
| `nutec_google_search_console` | tablas de Fivetran (Search Console) | Fivetran | staging |
| [por confirmar] | tablas de Fivetran (GA4, informes diarios) | Fivetran | staging |
| `nutec_raw` | respuestas de SEMrush tal como llegan | n8n | staging |
| `nutec_staging` | datos filtrados, columnas consistentes, URLs normalizadas | analítica | marts |
| `nutec_marts` | tablas listas para el dashboard | analítica (+ n8n escribe `fact_rank_daily` y `dim_keyword`) | **solo la aplicación** |

**Estado real de `nutec_marts` (3 de diciembre de 2026):** existen `dim_cluster` (26 filas), `dim_keyword` (276), `fact_rank_daily`, y las vistas `fact_gsc_sitio_dia`, `fact_gsc_pagina_dia` y `fact_ga4_pagina_dia`. **Agregada el 3 de diciembre de 2026:** `fact_ga4_sitio_dia`. **No existen aún** `dim_pagina`, `fact_gsc_query_dia`, `fact_gsc_query_pagina_dia` ni `fact_ga4_conversion_dia`. Las tablas de Search Console no traen `pais` ni `dispositivo`.

Reglas: la aplicación **nunca** consulta staging, raw ni Fivetran. Todas las tablas de hechos están particionadas por `fecha` y **toda consulta filtra por fecha**. Las fuentes se unen por `path` (ruta normalizada), nunca por URL completa. Costo acotado con `BQ_MAX_BYTES_BILLED` (2 GB por defecto).

## 5. Tablas de `nutec_marts`

**Dimensiones**

| Tabla | Una fila por | Columnas clave |
|---|---|---|
| `dim_cluster` | cluster (26 a diciembre de 2026: HOME y las familias Blankets, Modules, Papers y Coatings & Mixes) | `cluster_id`, `numero`, `nombre`, `familia`, `etiqueta_semrush`, `url_objetivo`, `path_objetivo` |
| `dim_keyword` | búsqueda rastreada (276) | `keyword_id` (texto), `cluster_id`, `keyword`, `rol` (primaria/secundaria/variante), `volumen` |
| `dim_pagina` | página | `path`, `url_completa`, `tipo` (home/categoria/producto/blog/otro), `cluster_id` (puede ir vacío a propósito) |

`url_objetivo` se captura a mano. Debe haber exactamente una búsqueda primaria por cluster.

**Hechos**

| Tabla | Fuente | Columnas |
|---|---|---|
| `fact_rank_daily` | SEMrush | `fecha`, `keyword_id`, `dispositivo` (solo `desktop`), `posicion`, `url_rankeada`, `path_rankeado`, `serp_tiene_aio`, `citado_en_aio`, `aio_verificado`, `fuente` |
| `fact_gsc_sitio_dia` | Search Console | `fecha`, `pais`, `dispositivo`, `impresiones`, `clics`, `posicion_gsc` |
| `fact_gsc_pagina_dia` | Search Console | las anteriores + `path`, `url_completa` |
| `fact_gsc_query_dia` | Search Console | las de sitio + `query` |
| `fact_gsc_query_pagina_dia` | Search Console | las de sitio + `query`, `path`, `url_completa` |
| `fact_ga4_pagina_dia` | GA4 | `fecha`, `path` (página de entrada), `canal`, `sesiones`, `sesiones_con_engagement`, `conversiones`, `sesiones_con_conversion`, `segundos_interaccion` |
| `fact_ga4_sitio_dia` | GA4 | `fecha`, `canal`, `sesiones`, `sesiones_con_engagement`, `conversiones` (totales del sitio; alimenta tarjetas, gráficas y embudo) |
| `fact_ga4_conversion_dia` | GA4 | `fecha`, `path`, `canal`, `nombre_evento`, `conversiones` |

Notas importantes:
- Solo se guardan **cantidades sumables**, nunca porcentajes; las tasas se recalculan en `lib/metricas.ts`.
- `fact_rank_daily`: fila ausente = ese día no se midió; fila con `posicion` vacía = se midió y no apareció en el top 100; `citado_en_aio` vacío = no verificado (no es "no citado").
- GA4 se filtra a `canal = 'Organic Search'`. `fact_ga4_usuarios_periodo` se eliminó (no se muestran usuarios).
- La posición de Search Console se llama `posicion_gsc` para no confundirla con la de SEMrush.

## 6. Reglas de métricas que más pesan

1. **Porcentajes se recalculan, no se promedian** (CTR = clics ÷ impresiones del grupo).
2. **Dos posiciones, nunca mezcladas:** "Posición promedio · Search Console" (resumen, páginas, búsquedas) y "Posición rastreada · SEMrush" (estrategia por cluster). Siempre con su fuente visible.
3. SEMrush se resume con **mediana**, y la posición siempre va con cuántas búsquedas están en el top 100.
4. **Usuarios de GA4 no se muestra** (no son sumables entre días).
5. GA4 se mide por **página de entrada**; la tasa de conversión es de **sesiones**, no de eventos.
6. **"Sin medir" ≠ cero:** se muestra **s/m** en gris.
7. Cambios entre periodos solo sobre elementos presentes en ambos, indicando cuántos; unidades: % en conteos, pp en tasas, lugares en posiciones.
8. Búsquedas ocultas por privacidad: renglón explícito "No desglosado por privacidad".
9. Rangos que incluyen días anteriores al primer dato de una fuente: la métrica no existe en ese tramo y se declara.
10. Estado de cada búsqueda con una sola regla y `default` (Bien, Vigilar, Atender; "Urgente" solo como prioridad de alerta). Reglas en el Anexo B de `01_...` y en `lib/posiciones.ts`.

**Ventanas de datos:** Search Console y GA4 desde 1-ene-2026; SEMrush desde 4-ago-2026. Comparación contra año anterior: desde enero de 2027 (SC y GA4) y agosto de 2027 (posición); antes no se ofrece.

## 7. Estructura del código

```
app/(panel)/          vistas: / , /clusters , /pagina , /guia
app/ingresar, registro  pantallas de Clerk
proxy.ts              protege todas las rutas salvo ingresar/registro
lib/datos/            repositorio de BigQuery y generadores de ejemplo (index.ts elige la fuente)
lib/metricas.ts       fórmulas (tasas, cambios)
lib/posiciones.ts     estado y alertas
lib/periodos.ts       rangos y ventanas de datos por fuente
lib/textos-ayuda.ts   textos de los íconos de ayuda (tal cual la especificación)
components/base/      BoardUI (copiado al proyecto)
components/nutec/     componentes propios (tarjetas, gráficas, tablas, explorador)
tests/                pruebas Vitest
docs/                 documentación (00 a 05)
```

## 8. Variables de entorno

Van en `.env.local` y en Vercel; nunca en el repo ni en el chat.

| Variable | Para qué |
|---|---|
| `NUTEC_DATA_SOURCE` | `ejemplo` (por defecto) o `bigquery` |
| `BQ_PROJECT_ID`, `BQ_DATASET` (`nutec_marts`), `BQ_LOCATION` | Conexión a BigQuery |
| `BQ_CREDENTIALS_JSON` | Llave de la cuenta de servicio en una línea (Vercel) |
| `GOOGLE_APPLICATION_CREDENTIALS` | Ruta a la llave (solo local) |
| `BQ_MAX_BYTES_BILLED` | Tope de bytes por consulta |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` | Clerk (siempre las dos juntas) |
| `NUTEC_CORREOS_PERMITIDOS` | Lista opcional de correos/dominios con acceso |
| `NUTEC_HOY` | Solo pruebas |

Sin llaves de Clerk: en local corre sin login; en producción responde 503 (a propósito).

## 9. Publicación y acceso (plan)

Vercel Pro (20 USD/mes) + Clerk gratuito en modo "solo por invitación". Costo total: **20 USD/mes**. Pasos pendientes, en orden: crear cuenta de Clerk y activar invitación → probar ingreso en local con llaves de desarrollo → proyecto en Vercel → cargar variables → dominio (ej. `seo.julius2grow.com`) y DNS → Clerk a producción → invitar correos de Julius y NUTEC. Detalle en `04_Publicacion_y_Acceso.md`.

## 10. Pendientes y decisiones abiertas

**Hallazgos de la conexión (3 de diciembre de 2026)**
- `fact_rank_daily` solo tiene el 3 de diciembre (276 filas): falta el histórico desde el 4 de agosto. Hasta entonces no hay tendencias ni comparaciones de posición.
- `sesiones_con_conversion` ya llega (4 dic) en la vista por página y en `fact_ga4_sitio_dia`; el Resumen muestra tasa de conversión real (0.1% = 1 de 1,071). `segundos_interaccion` falta en la tabla del sitio, así que el tiempo promedio de las tarjetas sigue en s/m.
- Ninguna fila de `fact_rank_daily` tiene `aio_verificado`: la citación en IA aparece como s/m.
- **Sesiones infladas por página (corregido en la app):** `fact_ga4_pagina_dia` usa `pagePath`, no la página de entrada, así que sumar páginas daba 1,426 sesiones contra 1,073 del sitio. El Resumen ahora lee `fact_ga4_sitio_dia` (1,073; cambio contra el periodo anterior ▲ 29.9%, antes ▲ 8.9%). **Pendiente de decidir:** la tabla de páginas sigue sin sumar al total; o analítica reconstruye la vista con la página de entrada (`landingPage`), o se ajustan los textos de ayuda de la tabla.
- La conversión de GA4 orgánico es mínima en el periodo (1 conversión del 5 de nov al 2 de dic).

**Para ti / el equipo**
- **Vercel:** revisar variables `BQ_*` en Production, hacer Redeploy y, si sigue el error, leer los Logs.
- **¿Quién es el usuario principal del día a día?** Yari (detalle y alertas) o Gerardo (tendencias y resúmenes). Define qué se prioriza.
- **Frecuencia de actualización de posiciones:** diaria ≈ 390,000 unidades de API al mes; semanal ≈ 56,000.
- **País por defecto en Search Console:** hoy todos los países; falta confirmar con NUTEC si prefieren solo Estados Unidos.
- **Qué eventos de GA4 cuentan como conversión:** revisar con NUTEC que solo sean acciones comerciales, o la tasa se infla.

**Dependencias de analítica (Pablo)**
- Cargar el histórico de posiciones en `fact_rank_daily` y crear `dim_pagina` y las tablas de Search Console por búsqueda y GA4 por evento.
- Confirmar el dataset del conector Fivetran de GA4 (todavía "por confirmar") e incluir `segundos_interaccion` en el informe.
- Migrar el histórico de posiciones de Supabase a BigQuery (Supabase se da de baja).

**Desarrollo**
- Vistas Cluster, Página, Keyword y Descubrimiento.
- Comparar las cifras del dashboard con Search Console y GA4 directamente (las consultas a BigQuery ya funcionan).
- Probar el flujo de Clerk con llaves.

## 11. Dónde leer más

| Documento | Para qué |
|---|---|
| `docs/00_LEEME_Dashboard_SEO_NUTEC.md` | Visión, quién es quién, arquitectura, glosario, decisiones |
| `docs/01_Analitica_Modelo_Datos_BigQuery.md` | Tablas, fórmulas de métricas, migración desde Supabase, reglas de estado y alertas |
| `docs/02_Integracion_SEMrush_n8n.md` | Flujo de n8n para SEMrush |
| `docs/03_Especificacion_Vistas.md` | Qué muestra cada pantalla (la especificación que se implementa) |
| `docs/04_Publicacion_y_Acceso.md` | Hospedaje, Clerk, costos, pasos |
| `CLAUDE.md` | Reglas de construcción para Claude Code |
