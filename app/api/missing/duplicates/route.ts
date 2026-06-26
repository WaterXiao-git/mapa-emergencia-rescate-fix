import { NextResponse } from "next/server";
import { findDuplicates } from "@/lib/missing";

export const dynamic = "force-dynamic";

/** No cachear: depende del estado actual del store y de datos del formulario. */
const NO_CACHE = { "Cache-Control": "no-store" };

/**
 * Detección de posibles duplicados ANTES de crear un reporte. Combina varias
 * señales (teléfono, nombre, zona, edad) en un puntaje; ver `findDuplicates`.
 *
 * Es POST porque recibe los datos del formulario en el cuerpo (nombre + edad +
 * zona + contacto) en lugar de pasarlos por la URL: el contacto puede contener
 * un teléfono y no queremos que viaje en query strings ni quede en logs/caché.
 */
export async function POST(request: Request) {
  let body: {
    name?: string;
    age?: number | string | null;
    lastSeen?: string;
    contact?: string;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (name.length < 3) {
    // Sin nombre suficiente no buscamos; respondemos vacío en lugar de error
    // para que el cliente lo trate como "aún no hay sugerencias".
    return NextResponse.json({ candidates: [] }, { headers: NO_CACHE });
  }

  try {
    const candidates = await findDuplicates({
      name,
      age: body.age,
      lastSeen: body.lastSeen,
      contact: body.contact,
    });
    return NextResponse.json({ candidates }, { headers: NO_CACHE });
  } catch {
    // Best-effort: si algo falla, no bloqueamos el flujo de reporte.
    return NextResponse.json({ candidates: [] }, { headers: NO_CACHE });
  }
}
