/**
 * Registro de fuentes. Agregar una fuente nueva = importar su adaptador aquí
 * y sumarlo a `ALL_SOURCES`.
 *
 * Habilitación por env: `SYNC_SOURCES` es una lista csv de ids de fuente. Si no
 * se define, se habilitan todas las registradas.
 */

import type { SourceAdapter } from "../types";
// import { desaparecidosTerremotoAdapter } from "./desaparecidos-terremoto"; // DESACTIVADA: fuente spameada
import { venezuelaTeBuscaAdapter } from "./venezuela-te-busca";
import { personasDesaparecidasSupabaseAdapter } from "./personas-desaparecidas-supabase";

/**
 * Todas las fuentes registradas (habilitadas o no).
 *
 * `desaparecidosTerremotoAdapter` está DESACTIVADA: la fuente fue spameada
 * masivamente (anuncios "TRUSTEDF57 - infinityhotel.it"). Aunque el filtro
 * anti-spam (lib/missing.isSpammyName / buildExternalRow) ya rechaza esos
 * nombres, no volvemos a sincronizar esa fuente hasta que esté limpia.
 */
export const ALL_SOURCES: SourceAdapter[] = [
  // desaparecidosTerremotoAdapter, // DESACTIVADA: fuente spameada (ver arriba)
  venezuelaTeBuscaAdapter,
  personasDesaparecidasSupabaseAdapter,
];

/** Adaptadores activos según `SYNC_SOURCES` (csv de ids); todas si no se define. */
export function enabledSources(): SourceAdapter[] {
  const raw = (process.env.SYNC_SOURCES ?? "").trim();
  if (!raw) return ALL_SOURCES;
  const ids = new Set(
    raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
  );
  return ALL_SOURCES.filter((s) => ids.has(s.id));
}

/** Busca un adaptador por id. */
export function getSource(id: string): SourceAdapter | undefined {
  return ALL_SOURCES.find((s) => s.id === id);
}
