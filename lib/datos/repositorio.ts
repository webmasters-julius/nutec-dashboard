/**
 * Interfaz única de acceso a nutec_marts.
 *
 * Devuelve solo cantidades sumables, ya agrupadas; los porcentajes y promedios
 * se calculan después, en un solo lugar (lib/metricas.ts). Toda consulta
 * recibe un rango de fechas: las tablas de hechos están particionadas por
 * `fecha` y una consulta sin ese filtro recorre la tabla completa.
 */

import type { FechaISO } from "@/lib/fechas";
import type { SumasGa4, SumasGsc } from "@/lib/metricas";
import type { Fuente, Ventana } from "@/lib/periodos";
import type { DimCluster, DimKeyword, FactRankDaily } from "@/lib/datos/tipos";

export type FilaGscDia = SumasGsc & { fecha: FechaISO };
export type FilaGscPagina = SumasGsc & { path: string; url_completa: string };
export type FilaGa4Dia = SumasGa4 & { fecha: FechaISO };
export type FilaGa4Pagina = SumasGa4 & { path: string };

export interface RepositorioMarts {
  /** Último día con datos de la fuente, buscado en los últimos días (con filtro de fecha). */
  ultimoDia(fuente: Fuente, hoy: FechaISO): Promise<FechaISO | null>;

  /**
   * Primer día con datos de la fuente, buscado desde su primer día documentado
   * (PRIMER_DIA). Permite que el aviso "se mide desde…" diga lo que hay de
   * verdad, por ejemplo mientras no se haya cargado el histórico de posiciones.
   */
  primerDia(fuente: Fuente, hoy: FechaISO): Promise<FechaISO | null>;

  /** fact_gsc_sitio_dia sumada por día (todos los países y dispositivos). */
  gscSitioPorDia(v: Ventana): Promise<FilaGscDia[]>;
  /** fact_gsc_pagina_dia sumada por página. */
  gscPorPagina(v: Ventana): Promise<FilaGscPagina[]>;

  /**
   * fact_ga4_sitio_dia de un canal: totales del sitio por día. Es la fuente de
   * las cifras de todo el sitio (tarjetas, gráficas, embudo). Las sesiones NO se
   * suman entre páginas: una visita que recorre tres páginas cuenta en cada una.
   * No trae sesiones con conversión ni segundos de interacción (llegan null).
   */
  ga4SitioPorDia(v: Ventana, canal: string): Promise<FilaGa4Dia[]>;
  /** fact_ga4_pagina_dia de un canal, sumada por página de entrada. */
  ga4PorPagina(v: Ventana, canal: string): Promise<FilaGa4Pagina[]>;

  /** dim_cluster completa (26 filas a diciembre de 2026; tabla de dimensión, sin partición). */
  clusters(): Promise<DimCluster[]>;
  /** dim_keyword completa (las búsquedas rastreadas). */
  keywords(): Promise<DimKeyword[]>;
  /** fact_rank_daily del rango: una fila por búsqueda y día medido. */
  rankDiario(v: Ventana): Promise<FactRankDaily[]>;

}
