#!/usr/bin/env node
/**
 * Siembra datos de prueba de personas desaparecidas para probar a mano la
 * detección de duplicados (búsqueda por nombre, zona, edad y teléfono).
 *
 * Publica vía la API HTTP (`POST /api/missing`), no directo a la base de datos,
 * así funciona igual en modo demo (store en memoria, sin DATABASE_URL) que con
 * Postgres. Pensado para usarse con el dev server corriendo:
 *
 *   npm run dev                 # en otra terminal
 *   node scripts/seed-missing.mjs
 *
 * Opciones:
 *   --base <url>   URL base del servidor (default http://localhost:3000,
 *                  o BASE_URL del entorno).
 *   --dry-run      Muestra lo que enviaría sin publicar nada.
 *
 * Los datos están diseñados para ejercitar cada señal del detector de
 * duplicados. Por ejemplo, tras sembrar puedes abrir el formulario de reporte
 * y comprobar:
 *   - Escribir "Maria Perez" (sin tilde) → encuentra "María Pérez González"
 *     (coincidencia de nombre, acento-insensible).
 *   - Repetir el teléfono "0414-7778899" con OTRO nombre → la encuentra igual
 *     por "📞 mismo teléfono" (la señal más fuerte).
 *   - Agregar edad/zona cercanas → suben las coincidencias por esas señales.
 */

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const baseIdx = args.indexOf("--base");
const BASE =
  (baseIdx !== -1 ? args[baseIdx + 1] : null) ||
  process.env.BASE_URL ||
  "http://localhost:3000";

/**
 * Personas de prueba. Las primeras forman pares "casi duplicados" a propósito
 * (mismo teléfono, nombre parecido o misma zona) para validar el scoring; las
 * últimas son ruido que NO debería coincidir.
 */
const PEOPLE = [
  // — Caso teléfono: estas dos comparten contacto pese a datos distintos —
  {
    name: "María Pérez González",
    age: 34,
    lastSeen: "Chacao, cerca de la plaza Bolívar",
    contact: "Familiar Juan · 0414-7778899",
    description: "Estatura media, chaqueta azul. Salió a comprar y no volvió.",
  },
  // — Caso nombre/zona: parecida a la anterior, sin el mismo teléfono —
  {
    name: "María Fernanda Pérez",
    age: 31,
    lastSeen: "Chacao",
    contact: "Vecina Rosa · 0412-3334455",
    description: "Cabello castaño, llevaba mochila roja.",
  },
  // — Caso edad: mismo apellido, edad muy distinta —
  {
    name: "Carlos Pérez",
    age: 62,
    lastSeen: "Petare",
    contact: "Hijo · 0426-1112233",
    description: "Camisa a cuadros, usa bastón.",
  },
  // — Ruido: no debería coincidir con los anteriores —
  {
    name: "Andrea Torres",
    age: 19,
    lastSeen: "Catia",
    contact: "Madre · 0416-8889900",
    description: "Uniforme escolar, estatura baja.",
  },
  {
    name: "José Rivas",
    age: 45,
    lastSeen: "La Guaira, Vargas",
    contact: "Esposa · 0414-5556677",
    description: "Barba, gorra negra.",
  },
  {
    name: "Lucía Mendoza Salas",
    age: 27,
    lastSeen: "Maiquetía",
    contact: "Tía Carmen · 0412-9990011",
    description: "Vestido floreado, lentes.",
  },
];

async function main() {
  console.log(`Servidor: ${BASE}`);
  console.log(`Personas a sembrar: ${PEOPLE.length}${dryRun ? " (dry-run)" : ""}\n`);

  if (dryRun) {
    for (const p of PEOPLE) console.log(`  • ${p.name} · ${p.age} · ${p.lastSeen} · ${p.contact}`);
    return;
  }

  let ok = 0;
  for (const person of PEOPLE) {
    try {
      const res = await fetch(`${BASE}/api/missing`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(person),
      });
      if (res.ok) {
        ok++;
        console.log(`  ✅ ${person.name}`);
      } else {
        const data = await res.json().catch(() => ({}));
        console.log(`  ❌ ${person.name} → HTTP ${res.status} ${data.error ?? ""}`);
      }
    } catch (err) {
      console.log(`  ❌ ${person.name} → ${err instanceof Error ? err.message : err}`);
    }
  }

  console.log(`\nSembradas ${ok}/${PEOPLE.length}.`);
  if (ok === 0) {
    console.log("\n¿El dev server está corriendo? Prueba: npm run dev");
    process.exitCode = 1;
  }
}

main();
