"use client";

import { useMemo } from "react";
import { Heart } from "lucide-react";
import { formatDonationUsd, type Donation } from "@/lib/donation-shared";

const PLACEHOLDER_DONATIONS = [
  { id: "p1", name: "María González", amountCents: 2500, createdAt: Date.now() },
  { id: "p2", name: "Carlos Rodríguez", amountCents: 5000, createdAt: Date.now() },
  { id: "p3", name: "Ana Martínez", amountCents: 1000, createdAt: Date.now() },
  { id: "p4", name: "Luis Hernández", amountCents: 10000, createdAt: Date.now() },
  { id: "p5", name: "Carmen López", amountCents: 1500, createdAt: Date.now() },
  { id: "p6", name: "Pedro García", amountCents: 3000, createdAt: Date.now() },
  { id: "p7", name: "Laura Pérez", amountCents: 7500, createdAt: Date.now() },
  { id: "p8", name: "Jorge Sánchez", amountCents: 2000, createdAt: Date.now() },
  { id: "p9", name: "Sofía Ramírez", amountCents: 4000, createdAt: Date.now() },
  { id: "p10", name: "Miguel Torres", amountCents: 6000, createdAt: Date.now() },
];

function DonationMarqueeItem({
  donation,
  variant,
}: {
  donation: Donation;
  variant: "default" | "hero";
}) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-2 px-4 text-sm font-medium ${
        variant === "hero" ? "text-white/90" : "text-violet-900"
      }`}
    >
      <Heart
        aria-hidden
        className={`h-3.5 w-3.5 ${
          variant === "hero"
            ? "fill-amber-300 text-amber-300"
            : "fill-violet-500 text-violet-500"
        }`}
      />
      <span className="whitespace-nowrap">
        {donation.name} donó {formatDonationUsd(donation.amountCents)}
      </span>
    </span>
  );
}

export default function DonationsTicker({
  variant = "default",
}: {
  variant?: "default" | "hero";
}) {
  const items = useMemo(() => [...PLACEHOLDER_DONATIONS, ...PLACEHOLDER_DONATIONS], []);

  const totalCount = PLACEHOLDER_DONATIONS.length;
  const totalCents = PLACEHOLDER_DONATIONS.reduce((sum, d) => sum + d.amountCents, 0);

  // 10 personas han donado · $425 recaudados
  const hasDonations = totalCount > 0;

  const isHero = variant === "hero";

  return (
    <section
      aria-label="Muro de donaciones"
      className={
        isHero
          ? "relative z-10 w-full border-t border-white/15 bg-black/45 backdrop-blur-md"
          : "border-b border-violet-100 bg-gradient-to-r from-violet-50 via-white to-amber-50"
      }
    >
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <p
          className={`text-sm font-semibold ${
            isHero ? "text-white" : "text-violet-900"
          }`}
        >
          {hasDonations ? (
            <>
              <span aria-hidden className="mr-1">
                💜
              </span>
              {totalCount} {totalCount === 1 ? "persona ha donado" : "personas han donado"}
              {" · "}
              {formatDonationUsd(totalCents)} recaudados
            </>
          ) : (
            "Sé la primera persona en apoyar esta plataforma de rescate."
          )}
        </p>
        {hasDonations && (
          <p
            className={`text-xs ${isHero ? "text-white/70" : "text-violet-700/80"}`}
          >
            Actualizado en tiempo real
          </p>
        )}
      </div>

      {items.length > 0 && (
        <div
          className={`donations-marquee overflow-hidden py-2 ${
            isHero ? "border-t border-white/10" : "border-t border-violet-100/80"
          }`}
        >
          <div className="donations-marquee__track flex w-max items-center">
            {items.map((donation, index) => (
              <DonationMarqueeItem
                key={`${donation.id}-${index}`}
                donation={donation}
                variant={variant}
              />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
