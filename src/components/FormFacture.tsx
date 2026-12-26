import { useState } from "react";
import { lireMontant } from "@/lib/import";
import type { Dossier } from "@/lib/types";

/** Enregistrer une facture, ou remplacer une facture fausse. */
export default function FormFacture({ dossier: d, dateRef, modifier }: {
  dossier: Dossier;
  dateRef: string;
  modifier: (changement: Partial<Dossier>, message: string) => void;
}) {
  const [montant, setMontant] = useState("");
  const [date, setDate] = useState(dateRef);
  const valeur = lireMontant(montant);

  return (
    <form
      className="mt-4 rounded-xl bg-fond p-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (valeur === null || valeur <= 0 || !date) return;
        modifier({ montant_facture_ttc: valeur, date_facture: date }, "Facture enregistrée");
        setMontant("");
      }}
    >
      <p className="font-semibold text-nuit">{d.montant_facture_ttc === null ? "Enregistrer la facture" : "Enregistrer la facture corrigée"}</p>
      <div className="mt-2 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <label className="text-sm">
          Montant TTC
          <input className="champ mt-1" inputMode="decimal" placeholder="Ex. 54055,74" value={montant} onChange={(e) => setMontant(e.target.value)} />
        </label>
        <label className="text-sm">
          Date de la facture
          <input className="champ mt-1" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <button className="btn-doux h-[42px]" disabled={valeur === null || valeur <= 0 || !date}>Enregistrer</button>
      </div>
    </form>
  );
}
