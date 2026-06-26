"use client";

/**
 * Sugerencias de posibles duplicados mostradas EN VIVO dentro del formulario de
 * reporte, mientras el usuario llena los datos. La idea es reducir registros
 * repetidos: antes de publicar, le mostramos a quien reporta las personas que ya
 * existen y se parecen, para que elija una en lugar de crear otra ficha.
 *
 * No busca solo por nombre: llama a `/api/missing/duplicates`, que combina
 * varias señales en un puntaje (teléfono normalizado, nombre, zona, edad). El
 * teléfono es la señal más fuerte —dos "María Pérez" pueden ser distintas, pero
 * el mismo contacto casi siempre es el mismo caso—. Mostramos POR QUÉ coincide.
 *
 * No bloquea: si ninguna corresponde, el usuario sigue publicando normalmente.
 */

import { useEffect, useRef, useState } from "react";

export interface DuplicatePerson {
  id: string;
  name: string;
  age: number | null;
  lastSeen: string;
  contact: string;
  description: string;
  photoUrl: string | null;
  status: "active" | "found";
}

interface DuplicateReasons {
  phone: boolean;
  name: boolean;
  place: boolean;
  age: boolean;
}

interface DuplicateCandidate {
  person: DuplicatePerson;
  score: number;
  reasons: DuplicateReasons;
}

interface Props {
  /** Nombre tal cual lo escribe el usuario. */
  name: string;
  /** Edad aproximada (string del input). */
  age: string;
  /** Zona "visto por última vez". */
  lastSeen: string;
  /** Contacto (puede incluir teléfono); se usa para emparejar por número. */
  contact: string;
  /** Abre la ficha del registro existente elegido. */
  onView: (person: DuplicatePerson) => void;
}

const SEARCH_DEBOUNCE_MS = 350;
/** No buscamos hasta tener un nombre significativo; evita ruido con 1-2 letras. */
const MIN_NAME_CHARS = 3;

/** Texto corto que explica por qué un candidato podría ser la misma persona. */
function reasonChips(reasons: DuplicateReasons): string[] {
  const chips: string[] = [];
  if (reasons.phone) chips.push("📞 mismo teléfono");
  if (reasons.name) chips.push("👤 nombre parecido");
  if (reasons.place) chips.push("📍 misma zona");
  if (reasons.age) chips.push("🎂 edad similar");
  return chips;
}

export default function DuplicateSuggestions({
  name,
  age,
  lastSeen,
  contact,
  onView,
}: Props) {
  const [candidates, setCandidates] = useState<DuplicateCandidate[]>([]);
  const [loading, setLoading] = useState(false);
  // Datos que el usuario descartó ("Ninguna, ocultar"). Mientras coincidan con
  // los actuales no mostramos nada; al cambiar cualquier dato se reactiva.
  const [dismissedKey, setDismissedKey] = useState<string | null>(null);
  // Cada búsqueda lleva un id incremental: ignoramos respuestas atrasadas.
  const requestRef = useRef(0);

  const trimmedName = name.trim();
  const tooShort = trimmedName.length < MIN_NAME_CHARS;
  // Clave que representa el estado del formulario relevante para la búsqueda.
  // Cambia el efecto (y el descarte) en cuanto cambia cualquier señal.
  const formKey = `${trimmedName}|${age.trim()}|${lastSeen.trim()}|${contact.trim()}`;

  // Reactivar al cambiar cualquier dato, ajustando estado durante el render
  // (patrón recomendado por React, no un efecto).
  if (dismissedKey !== null && dismissedKey !== formKey) {
    setDismissedKey(null);
  }

  useEffect(() => {
    if (tooShort) return;

    const ticket = ++requestRef.current;
    const handle = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch("/api/missing/duplicates", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: trimmedName,
            age: age.trim(),
            lastSeen: lastSeen.trim(),
            contact: contact.trim(),
          }),
          cache: "no-store",
        });
        if (!res.ok) throw new Error("search failed");
        const data = await res.json();
        if (ticket !== requestRef.current) return; // llegó una más nueva
        setCandidates(Array.isArray(data.candidates) ? data.candidates : []);
      } catch {
        if (ticket === requestRef.current) setCandidates([]);
      } finally {
        if (ticket === requestRef.current) setLoading(false);
      }
    }, SEARCH_DEBOUNCE_MS);

    return () => clearTimeout(handle);
  }, [formKey, trimmedName, age, lastSeen, contact, tooShort]);

  if (tooShort) return null;
  if (dismissedKey === formKey) return null;
  if (!loading && candidates.length === 0) return null;

  return (
    <div className="rounded-xl border border-sky-200 bg-sky-50 p-3">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-semibold text-sky-900">
          🔎{" "}
          {loading && candidates.length === 0
            ? "Buscando personas ya reportadas…"
            : "¿Es alguna de estas la persona que buscas?"}
        </p>
        {candidates.length > 0 && (
          <button
            type="button"
            onClick={() => setDismissedKey(formKey)}
            className="shrink-0 text-[11px] font-medium text-sky-700 hover:underline"
          >
            Ninguna, ocultar
          </button>
        )}
      </div>

      {candidates.length > 0 && (
        <>
          <p className="mt-0.5 text-[11px] text-sky-800">
            Elige una para ver su ficha y evitar duplicar el reporte.
          </p>
          <ul className="mt-2 space-y-2">
            {candidates.map(({ person, reasons }) => {
              const chips = reasonChips(reasons);
              return (
                <li key={person.id}>
                  <button
                    type="button"
                    onClick={() => onView(person)}
                    className="flex w-full items-center gap-3 rounded-lg border border-sky-200 bg-white p-2 text-left transition hover:border-sky-300 hover:bg-sky-50/60"
                  >
                    {person.photoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={person.photoUrl}
                        alt={person.name}
                        loading="lazy"
                        className="h-12 w-12 shrink-0 rounded-md object-cover ring-1 ring-slate-200"
                      />
                    ) : (
                      <div className="grid h-12 w-12 shrink-0 place-items-center rounded-md bg-slate-100 text-xl text-slate-400">
                        🧍
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {person.name}
                          {person.age !== null && (
                            <span className="font-normal text-slate-500">
                              {" · "}
                              {person.age} años
                            </span>
                          )}
                        </p>
                        {person.status === "found" && (
                          <span className="shrink-0 rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                            localizada
                          </span>
                        )}
                      </div>
                      {chips.length > 0 && (
                        <div className="mt-1 flex flex-wrap gap-1">
                          {chips.map((chip) => (
                            <span
                              key={chip}
                              className="rounded-full bg-sky-100 px-1.5 py-0.5 text-[10px] font-medium text-sky-800"
                            >
                              {chip}
                            </span>
                          ))}
                        </div>
                      )}
                      {person.lastSeen && (
                        <p className="mt-0.5 truncate text-xs text-slate-500">
                          📍 {person.lastSeen}
                        </p>
                      )}
                    </div>
                    <span className="shrink-0 text-xs font-medium text-sky-700">
                      Ver →
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
