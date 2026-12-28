import { useState } from "react";
import type { PointAuto } from "@/lib/analyse";
import { euros } from "@/lib/dates";
import { lireMontant } from "@/lib/import";
import type { Dossier } from "@/lib/types";

/** Enregistrer une facture, ou remplacer une facture fausse. */
export default function FormFacture({ dossier: d, dateRef, bloquants, modifier }: {
  dossier: Dossier;
  dateRef: string;
  /** Ce qui empêche encore de demander le solde, pour l'expliquer après l'enregistrement. */
  bloquants: PointAuto[];
  modifier: (changement: Partial<Dossier>, message: string) => void;
}) {
  const [montant, setMontant] = useState("");
  const [date, setDate] = useState(dateRef);
  const [etat, setEtat] = useState<"saisie" | "invalide" | "enregistree">("saisie");
  const valeur = lireMontant(montant);
  const montantOk = valeur !== null && valeur > 0;
  const message =
    etat === "invalide"
      ? !montantOk ? "Indiquez le montant de la facture, par exemple 54055,74." : !date ? "Indiquez une date complète : jour, mois et année." : null
      : etat === "enregistree" && bloquants.length > 0 && d.montant_facture_ttc === valeur && d.date_facture === date
        ? `Facture enregistrée, mais il reste à corriger : ${bloquants.map((p) => p.detail).join(" ; ")}. Le devis est de ${euros(d.montant_devis_ttc, 2)}.`
        : null;

  return (
    <form
      className="mt-4 rounded-xl bg-fond p-4"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (!montantOk || !date) return setEtat("invalide");
        modifier({ montant_facture_ttc: valeur, date_facture: date }, "Facture enregistrée");
        setEtat("enregistree");
      }}
    >
      <p className="font-semibold text-nuit">{d.montant_facture_ttc === null ? "Enregistrer la facture" : "Enregistrer la facture corrigée"}</p>
      <div className="mt-2 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <label className="text-sm">
          Montant TTC
          <input className="champ mt-1" inputMode="decimal" placeholder="Ex. 54055,74" value={montant} onChange={(e) => { setMontant(e.target.value); setEtat("saisie"); }} />
        </label>
        <label className="text-sm">
          Date de la facture
          <input className="champ mt-1" type="date" value={date} onChange={(e) => { setDate(e.target.value); setEtat("saisie"); }} />
        </label>
        <button className="btn-doux">Enregistrer</button>
      </div>
      <p role="status" className={message ? "mt-3 text-[15px] font-semibold text-retard" : "sr-only"}>{message}</p>
    </form>
  );
}
