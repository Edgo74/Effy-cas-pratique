import { useState } from "react";
import { suivi } from "@/lib/analyse";
import { euros, pluriel } from "@/lib/dates";
import { ETAPES, STATUT_SOLDE } from "@/lib/regles";
import type { Dossier } from "@/lib/types";

const sansAccent = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const EN_COURS = "__en_cours__";
const EN_RETARD = "__en_retard__";
/** Au-delà, le navigateur ralentit : on affiche la suite à la demande. */
const PAR_PAGE = 100;

export default function TableDossiers({ dossiers, dateRef, ouvrir, exporter }: {
  dossiers: Dossier[];
  dateRef: string;
  ouvrir: (id: string) => void;
  exporter: () => void;
}) {
  const [cherche, setCherche] = useState("");
  const [filtre, setFiltre] = useState(EN_COURS);
  const [limite, setLimite] = useState(PAR_PAGE);

  const mots = sansAccent(cherche).split(/\s+/).filter(Boolean);
  const lignes = dossiers
    .map((d) => ({ d, s: suivi(d, dateRef) }))
    .filter(({ d, s }) => {
      if (filtre === EN_COURS ? d.statut === STATUT_SOLDE : filtre === EN_RETARD ? !s?.retard : filtre && d.statut !== filtre) return false;
      const texte = sansAccent(`${d.id_dossier} ${d.client} ${d.ville} ${d.sous_traitant}`);
      return mots.every((m) => texte.includes(m));
    })
    .sort((a, b) => (b.s?.retard ?? -1) - (a.s?.retard ?? -1) || (b.s?.jours ?? 0) - (a.s?.jours ?? 0));

  return (
    <>
      <div className="flex flex-wrap items-end gap-3">
        <h1 className="mr-auto text-3xl font-bold text-nuit">{pluriel(lignes.length, "dossier")}</h1>
        <input
          type="search"
          aria-label="Chercher un dossier"
          placeholder="Nom, numéro, ville…"
          value={cherche}
          onChange={(e) => { setCherche(e.target.value); setLimite(PAR_PAGE); }}
          className="champ sm:max-w-[240px]"
        />
        <select aria-label="Étape" value={filtre} onChange={(e) => { setFiltre(e.target.value); setLimite(PAR_PAGE); }} className="champ sm:max-w-[250px]">
          <option value={EN_COURS}>En cours</option>
          <option value={EN_RETARD}>En retard</option>
          {ETAPES.map((e) => <option key={e.id} value={e.statut}>{e.court}</option>)}
          <option value={STATUT_SOLDE}>Soldés</option>
          <option value="">Tous</option>
        </select>
        <button className="btn-doux" onClick={exporter}>Exporter en CSV</button>
      </div>

      <div className="mt-5 overflow-x-auto rounded-2xl border border-trait bg-white">
        <table className="w-full min-w-[900px] text-left text-[15px]">
          <thead className="border-b border-trait text-sm text-sourdine">
            <tr>
              {["Client", "Étape", "Temps dans l'étape", "On attend", "Chargé de projets"].map((t) => (
                <th key={t} scope="col" className="px-4 py-3 font-semibold">{t}</th>
              ))}
              <th scope="col" className="px-4 py-3 text-right font-semibold">Prime prévue</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-trait">
            {lignes.slice(0, limite).map(({ d, s }) => (
              <tr key={d.id_dossier} onClick={() => ouvrir(d.id_dossier)} className="cursor-pointer hover:bg-jaune-pale">
                <td className="px-4 py-2.5">
                  <button className="text-left font-semibold text-nuit">{d.client}</button>
                  <span className="block text-sm text-sourdine">{d.id_dossier}, {d.ville}</span>
                </td>
                <td className="px-4 py-2.5">{s?.etape.court ?? d.statut}</td>
                <td className="px-4 py-2.5">
                  {s && s.jours !== null ? (
                    <>
                      {pluriel(s.jours, "jour")} sur {s.etape.delai}
                      {s.retard > 0 && <span className="block text-sm font-semibold text-retard">{pluriel(s.retard, "jour")} de retard</span>}
                    </>
                  ) : "–"}
                </td>
                <td className="px-4 py-2.5">{s?.etape.attend ?? "–"}</td>
                <td className="px-4 py-2.5">{d.charge_de_projets || <span className="font-semibold text-retard">À attribuer</span>}</td>
                <td className="px-4 py-2.5 text-right">{euros(d.montant_mpr_prevu)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {lignes.length === 0 && <p className="px-4 py-10 text-center">Aucun dossier ne correspond. Changez la recherche ou l&apos;étape.</p>}
      </div>
      {lignes.length > limite && (
        <button className="btn-doux mt-4" onClick={() => setLimite(limite + PAR_PAGE)}>
          Afficher la suite ({lignes.length - limite} de plus)
        </button>
      )}
    </>
  );
}
