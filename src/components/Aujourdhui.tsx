import { useState } from "react";
import type { LigneAction } from "@/lib/analyse";
import { euros, pluriel } from "@/lib/dates";
import type { Dossier } from "@/lib/types";
import Parcours from "./Parcours";

/** Un groupe plus long s'affiche en entier à la demande. */
const PAR_GROUPE = 30;

type Groupe = { type: string; titre: string; pourquoi: string; lignes: LigneAction[] };

export default function Aujourdhui({ dossiers, groupes, dateRef, montrerCp, ouvrir }: {
  dossiers: Dossier[];
  groupes: Groupe[];
  dateRef: string;
  montrerCp: boolean;
  ouvrir: (id: string) => void;
}) {
  const [entiers, setEntiers] = useState<string[]>([]);

  return (
    <>
      <Parcours dossiers={dossiers} dateRef={dateRef} ouvrir={ouvrir} />
      <div className="mt-10 space-y-9">
        {groupes.map((g) => (
          <section key={g.type} aria-labelledby={`g-${g.type}`}>
            <h2 id={`g-${g.type}`} className="text-xl font-bold text-nuit">
              {g.titre} <span className="font-medium text-sourdine">({g.lignes.length})</span>
            </h2>
            <p className="mt-0.5 text-[15px] text-sourdine">{g.pourquoi}</p>
            <ul className="mt-3 divide-y divide-trait border-y border-trait bg-white">
              {(entiers.includes(g.type) ? g.lignes : g.lignes.slice(0, PAR_GROUPE)).map(({ dossier: d, action, suivi }) => (
                <li key={d.id_dossier}>
                  <button
                    onClick={() => ouvrir(d.id_dossier)}
                    className="grid w-full grid-cols-[1fr_auto] items-center gap-x-5 gap-y-1 px-4 py-3 text-left hover:bg-jaune-pale md:grid-cols-[230px_1fr_110px_150px]"
                  >
                    <span>
                      <span className="block font-semibold text-nuit">{d.client}</span>
                      <span className="block text-sm text-sourdine">
                        {d.id_dossier}{montrerCp && `, ${d.charge_de_projets || "sans chargé de projets"}`}
                      </span>
                    </span>
                    <span className="col-span-2 row-start-2 text-[15px] md:col-span-1 md:row-start-auto">{action.raison}</span>
                    <span className="hidden text-right text-[15px] md:block">{euros(d.montant_mpr_prevu)}</span>
                    <span className={`text-right text-[15px] font-semibold ${suivi.retard ? "text-retard" : "text-ok"}`}>
                      {suivi.retard ? `${pluriel(suivi.retard, "jour")} de retard` : "Dans les temps"}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            {g.lignes.length > PAR_GROUPE && !entiers.includes(g.type) && (
              <button className="btn-doux mt-3" onClick={() => setEntiers([...entiers, g.type])}>
                Afficher les {g.lignes.length} dossiers
              </button>
            )}
          </section>
        ))}
      </div>
    </>
  );
}
