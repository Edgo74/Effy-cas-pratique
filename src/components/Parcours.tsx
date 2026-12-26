import { estActif, suivi } from "@/lib/analyse";
import { pluriel } from "@/lib/dates";
import { ETAPES } from "@/lib/regles";
import type { Dossier } from "@/lib/types";

const HAUTEUR = 210;
const POINT = 15;
/** En haut du graphique : 3 fois le délai normal ou plus. */
const MAX = 3;
/** Points dessinés par étape au maximum : les dossiers qui attendent le plus passent en premier. */
const POINTS_MAX = 60;
const y = (ratio: number) => (Math.min(ratio, MAX) / MAX) * (HAUTEUR - POINT);

/** Range les points côte à côte quand ils sont à la même hauteur. */
function placer<T extends { bas: number }>(points: T[]): (T & { x: number })[] {
  const poses: (T & { x: number })[] = [];
  for (const p of [...points].sort((a, b) => a.bas - b.bas)) {
    let x = 0;
    for (let i = 0; i < 40; i++) {
      x = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (POINT + 2);
      if (!poses.some((q) => Math.abs(q.x - x) < POINT + 1 && Math.abs(q.bas - p.bas) < POINT + 1)) break;
    }
    poses.push({ ...p, x });
  }
  return poses;
}

/** Chaque point est un dossier. Plus il est haut, plus il attend. Au-dessus de la ligne, il est en retard. */
export default function Parcours({ dossiers, dateRef, ouvrir }: { dossiers: Dossier[]; dateRef: string; ouvrir: (id: string) => void }) {
  const actifs = dossiers.filter(estActif).flatMap((d) => {
    const s = suivi(d, dateRef);
    return s ? [{ d, s }] : [];
  });
  const enRetard = actifs.filter((a) => a.s.retard > 0).length;
  const parEtape = ETAPES.map((e) => ({
    e,
    tous: actifs.filter((a) => a.s.etape.id === e.id).sort((a, b) => (b.s.jours ?? 0) - (a.s.jours ?? 0)),
  }));
  const ligne = y(1) + POINT / 2;

  return (
    <section className="mt-7" aria-label="Où en sont les dossiers">
      <div className="overflow-x-auto rounded-2xl border border-trait bg-white">
        <div className="min-w-[1040px]">
          <div className="relative grid grid-cols-8 pl-[104px] pr-3" style={{ height: HAUTEUR + 28 }}>
            <div className="absolute inset-x-0 top-0 bg-jaune-pale" style={{ bottom: ligne }} aria-hidden />
            <div className="absolute inset-x-0 border-t-2 border-nuit" style={{ bottom: ligne }} aria-hidden />
            <p className="absolute left-4 top-2 text-sm font-semibold text-nuit">En retard ({enRetard})</p>
            <p className="absolute left-4 text-sm text-sourdine" style={{ bottom: ligne - 24 }}>Délai normal</p>
            {parEtape.map(({ e, tous }) => (
              <div key={e.id} className="relative">
                {placer(
                  tous.slice(0, POINTS_MAX).map((a) => ({ ...a, bas: y(Math.max(0, a.s.jours ?? 0) / e.delai) })),
                ).map(({ d, s, bas, x }) => (
                  <button
                    key={d.id_dossier}
                    onClick={() => ouvrir(d.id_dossier)}
                    aria-label={`${d.client}, ${e.court}, ${s.jours ?? "?"} jours sur ${e.delai}`}
                    className="group absolute hover:z-10 focus:z-10"
                    style={{ bottom: bas, left: `calc(50% + ${x - POINT / 2}px)`, width: POINT, height: POINT }}
                  >
                    <span className={`block size-full rounded-full border-2 border-white group-hover:scale-125 ${s.retard ? "bg-retard" : "bg-[#7d7da6]"}`} />
                    <span className="pointer-events-none absolute left-1/2 top-full mt-1 hidden w-max -translate-x-1/2 rounded-md bg-nuit px-2.5 py-1.5 text-left text-sm text-white group-hover:block group-focus-visible:block">
                      <b>{d.client}</b><br />{pluriel(s.jours ?? 0, "jour")} sur {e.delai}
                    </span>
                  </button>
                ))}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-8 border-t border-trait py-3 pl-[104px] pr-3 text-center">
            {parEtape.map(({ e, tous }) => (
              <div key={e.id} className="px-1">
                <p className="text-[15px] font-semibold leading-tight text-nuit">{e.court}</p>
                <p className="mt-0.5 text-sm text-sourdine">
                  {pluriel(tous.length, "dossier")}<br />délai {e.delai} j
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
      <p className="mt-2 text-sm text-sourdine">
        Un point = un dossier. Plus il est haut, plus il attend. Le délai normal est la médiane constatée pour chaque étape.
        {parEtape.some(({ tous }) => tous.length > POINTS_MAX) && ` Le graphique montre les ${POINTS_MAX} dossiers les plus anciens de chaque étape.`}
      </p>
    </section>
  );
}
