/**
 * Adaptador para la fuente Supabase `personas_desaparecidas` (con permiso).
 *
 * Lee por la REST API de Supabase (PostgREST) con el PUBLISHABLE key (anon,
 * solo lectura según RLS). NUNCA usa el service-role/secret key ni una conexión
 * directa a Postgres.
 *
 * Config por env (no se hardcodea la key):
 *   SUPABASE_URL=https://<proj>.supabase.co
 *   SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
 *
 * Paginación estable: order por creado_en.asc,id.asc (los registros nuevos van
 * al final → el offset no desplaza páginas ya barridas, evita saltos/duplicados
 * del feed vivo). Conteo total vía el header Content-Range (Prefer: count=exact).
 */

import type { SourceAdapter, FetchCtx, ExternalPerson } from "../types";
import { normalizeAge, toEpochMs } from "../normalize";

const SOURCE_ID = "db.dpkhigawatvmaiflxfrz.supabase.co";
const TABLE = "personas_desaparecidas";
const PAGE_SIZE = 1000; // PostgREST permite páginas grandes
const FETCH_TIMEOUT_MS = 45_000;

const COLS = [
  "id", "nombre_completo", "edad",
  "ultimo_visto_estado", "ultimo_visto_detalles",
  "foto_url", "informante_telefono", "estatus", "creado_en",
].join(",");

interface Row {
  id?: string;
  nombre_completo?: string;
  edad?: number | null;
  ultimo_visto_estado?: string | null;
  ultimo_visto_detalles?: string | null;
  foto_url?: string | null;
  informante_telefono?: string | null;
  estatus?: string | null;
  creado_en?: string | null;
}

function config(): { url: string; key: string } {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    throw new Error(
      "Faltan SUPABASE_URL / SUPABASE_PUBLISHABLE_KEY para la fuente Supabase.",
    );
  }
  return { url: url.replace(/\/$/, ""), key };
}

function importContact(): boolean {
  return process.env.SOURCE_SUPABASE_IMPORT_CONTACT === "true";
}

function mapRow(r: Row): ExternalPerson | null {
  const externalId = String(r.id ?? "").trim();
  const name = String(r.nombre_completo ?? "").trim();
  if (!externalId || !name) return null;

  const lastSeen = [r.ultimo_visto_estado, r.ultimo_visto_detalles]
    .map((s) => (s ?? "").trim())
    .filter(Boolean)
    .join(", ");
  const estatus = (r.estatus ?? "").toLowerCase();
  const found = /encontrad|localizad|a salvo|reunid|found/.test(estatus);

  return {
    externalId,
    source: SOURCE_ID,
    sourceUrl: null,
    name,
    age: normalizeAge(r.edad),
    lastSeen: lastSeen || null,
    description: null,
    contact: importContact() ? (r.informante_telefono ?? null) : null,
    photoUrl:
      typeof r.foto_url === "string" && /^https?:\/\//i.test(r.foto_url)
        ? r.foto_url
        : null,
    status: found ? "found" : "active",
    resolutionNote: null,
    resolvedAt: found ? toEpochMs(r.creado_en) : null,
    createdAt: toEpochMs(r.creado_en),
    updatedAt: toEpochMs(r.creado_en),
  };
}

/** Trae una página por REST; devuelve filas + total (del header Content-Range). */
async function requestPage(
  page: number,
  ctx: FetchCtx,
  pageSize: number,
): Promise<{ rows: Row[]; total: number | null }> {
  const { url, key } = config();
  const u = new URL(`${url}/rest/v1/${TABLE}`);
  u.searchParams.set("select", COLS);
  u.searchParams.set("order", "creado_en.asc,id.asc");
  u.searchParams.set("limit", String(pageSize));
  u.searchParams.set("offset", String((page - 1) * pageSize));

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  ctx.signal?.addEventListener("abort", () => controller.abort());

  let res: Response;
  try {
    res = await fetch(u, {
      headers: {
        apikey: key,
        authorization: `Bearer ${key}`,
        accept: "application/json",
        "user-agent": ctx.userAgent,
        prefer: "count=exact",
      },
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeout);
  }
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} al consultar ${SOURCE_ID} (page ${page})`);
  }
  const rows = (await res.json()) as Row[];
  // Content-Range: "start-end/total"
  const total = Number(res.headers.get("content-range")?.split("/")[1]);
  return { rows, total: Number.isFinite(total) ? total : null };
}

export const personasDesaparecidasSupabaseAdapter: SourceAdapter = {
  id: SOURCE_ID,
  label: "Personas Desaparecidas (Supabase)",
  kind: "supabase",

  async fetchAll(ctx: FetchCtx): Promise<ExternalPerson[]> {
    const pageSize = ctx.limit ? Math.min(ctx.limit, PAGE_SIZE) : PAGE_SIZE;
    const people: ExternalPerson[] = [];
    let page = 1;
    while (true) {
      const { rows } = await requestPage(page, ctx, pageSize);
      if (rows.length === 0) break;
      for (const r of rows) {
        const person = mapRow(r);
        if (person) people.push(person);
        if (ctx.limit && people.length >= ctx.limit) return people;
      }
      if (rows.length < pageSize) break;
      page++;
    }
    return people;
  },

  async fetchPage(page: number, ctx: FetchCtx) {
    const { rows, total } = await requestPage(page, ctx, PAGE_SIZE);
    const people: ExternalPerson[] = [];
    for (const r of rows) {
      const person = mapRow(r);
      if (person) people.push(person);
    }
    const totalPages =
      total && total > 0 ? Math.ceil(total / PAGE_SIZE) : null;
    return { people, totalPages };
  },
};
