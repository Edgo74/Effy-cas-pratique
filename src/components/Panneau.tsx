import { useEffect, useRef, useState } from "react";
import { actionDuJour, controleAutoSolde, ecartFacture, resteAControler, suivi } from "@/lib/analyse";
import { dateFr, euros, joursEntre, pluriel } from "@/lib/dates";
import { factureAEnregistrer, verdictsDepot, verdictsSolde } from "@/lib/lecture";
import { ACTIONS, CONTROLE_DEPOT, CONTROLE_SOLDE, ECART_JUSTIFIE, ETAPES, type IdEtape } from "@/lib/regles";
import type { ColonneDate, Dossier } from "@/lib/types";
import Controle from "./Controle";
import FormFacture from "./FormFacture";
import LecturePieces, { type Piece } from "./LecturePieces";
import Relance from "./Relance";

const ETAPES_DATEES: [ColonneDate, string][] = [
  ["date_signature", "Devis signé"],
  ["date_dossier_complet", "Dossier complet"],
  ["date_rdv_france_renov", "Rendez-vous France Rénov'"],
  ["date_depot_anah", "Dépôt à l'Anah"],
  ["date_demande_complements", "Compléments demandés"],
  ["date_reponse_complements", "Compléments envoyés"],
  ["date_accord_anah", "Accord de l'Anah"],
  ["date_debut_travaux", "Début du chantier"],
  ["date_fin_travaux", "Fin du chantier"],
  ["date_facture", "Facture"],
  ["date_demande_solde", "Solde demandé"],
  ["date_renvoi_solde", "Demande de solde renvoyée"],
  ["date_renvoi_corrige", "Demande corrigée envoyée"],
  ["date_versement_solde", "Solde versé"],
];

const statutDe = (id: IdEtape) => ETAPES.find((e) => e.id === id)!.statut;

type Props = {
  dossier: Dossier;
  dateRef: string;
  coches: string[];
  equipe: string[];
  fermer: () => void;
  modifier: (changement: Partial<Dossier>, message: string) => void;
  cocher: (points: string[]) => void;
  /** Dernière action faite dans l'outil, si elle peut être annulée. */
  derniereEtape: string | null;
  annulerEtape: () => void;
  message: string | null;
  annuler: (() => void) | null;
};

export default function Panneau({ dossier: d, dateRef, coches, equipe, fermer, modifier, cocher, derniereEtape, annulerEtape, message, annuler }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialogue = ref.current;
    if (dialogue && !dialogue.open) dialogue.showModal();
  }, []);

  const s = suivi(d, dateRef);
  const action = actionDuJour(d, dateRef, coches);
  const etape = s?.etape.id;
  const auto = controleAutoSolde(d, coches);
  const ecart = ecartFacture(d);

  const [pieces, setPieces] = useState<Piece[]>([]);
  const lectures = pieces.flatMap((p) => (p.lecture ? [p.lecture] : []));
  const lues = lectures.length > 0 && pieces.every((p) => p.lecture || p.erreur);
  const avis = !lues ? null : etape === "solde" ? verdictsSolde(d, lectures) : verdictsDepot(d, lectures);
  const facture = lues ? factureAEnregistrer(d, lectures) : null;

  const dates = ETAPES_DATEES.filter(([c]) => d[c]);

  return (
    <dialog
      ref={ref}
      className="panneau bg-white"
      aria-labelledby="titre-dossier"
      onClose={fermer}
      onClick={(e) => e.target === ref.current && ref.current?.close()}
    >
      <div className="flex h-full flex-col">
        <div className="flex items-start gap-4 border-b border-trait px-6 py-5">
          <div className="mr-auto">
            <h2 id="titre-dossier" className="text-2xl font-bold text-nuit">{d.client}</h2>
            <p className="text-[15px] text-sourdine">{d.id_dossier}, {d.ville} ({d.code_postal})</p>
          </div>
          <button className="btn-doux" onClick={() => ref.current?.close()}>Fermer</button>
        </div>

        <div className="flex-1 space-y-8 overflow-y-auto px-6 py-6">
          <section className={`rounded-xl px-5 py-4 ${action ? "bg-jaune-pale" : "bg-fond"}`}>
            <p className="text-lg font-bold text-nuit">
              {action ? ACTIONS.find((a) => a.type === action.type)!.titre : "Rien à faire aujourd'hui"}
            </p>
            <p className="mt-0.5 text-[15px]">
              {action?.raison ?? (s ? `On attend : ${s.etape.attend}.` : `Statut : ${d.statut}.`)}
            </p>
            {s && s.jours !== null && (
              <p className={`mt-1 text-[15px] font-semibold ${s.retard ? "text-retard" : "text-ok"}`}>
                {s.etape.court} : {pluriel(s.jours, "jour")} sur {s.etape.delai}{s.retard > 0 && `, ${s.retard} de retard`}
              </p>
            )}
            {derniereEtape && (
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-[15px]">
                <span>Dernière action : {derniereEtape}</span>
                <button className="btn-doux" onClick={annulerEtape}>Annuler cette action</button>
              </div>
            )}
          </section>

          {etape === "solde" && (
            <section>
              <h3 className="text-lg font-bold text-nuit">Contrôle avant la demande de solde</h3>
              <p className="mb-3 text-[15px]">Une demande renvoyée par l&apos;Anah coûte environ 30 jours de plus.</p>
              <LecturePieces dossier={d.id_dossier} pieces={pieces} setPieces={setPieces} avis={avis} />
              <Controle auto={auto} manuels={CONTROLE_SOLDE} coches={coches} cocher={cocher} avis={avis} />
              {facture && (
                <button className="btn-doux mt-3" onClick={() => modifier(facture, "Facture enregistrée")}>
                  Enregistrer la facture lue : {euros(facture.montant_facture_ttc, 2)}, {dateFr(facture.date_facture)}
                </button>
              )}
              {auto.some((p) => !p.ok) && <FormFacture dossier={d} dateRef={dateRef} bloquants={auto.filter((p) => !p.ok)} modifier={modifier} />}
              {ecart !== null && (
                <label className="mt-3 flex items-start gap-3 text-[15px]">
                  <input type="checkbox" className="mt-1 size-4" checked={coches.includes(ECART_JUSTIFIE)} onChange={() => cocher([ECART_JUSTIFIE])} />
                  L&apos;écart est normal : un avenant signé l&apos;explique et sera joint à la demande
                </label>
              )}
              <Valider
                reste={resteAControler(auto, CONTROLE_SOLDE, coches)}
                libelle="J'ai déposé la demande de solde"
                action={() => modifier({ statut: statutDe("versement"), date_demande_solde: dateRef }, "Demande de solde enregistrée")}
              />
            </section>
          )}

          {etape === "depot" && (
            <section>
              <h3 className="mb-3 text-lg font-bold text-nuit">Contrôle avant le dépôt</h3>
              <LecturePieces dossier={d.id_dossier} pieces={pieces} setPieces={setPieces} avis={avis} />
              <Controle auto={[]} manuels={CONTROLE_DEPOT} coches={coches} cocher={cocher} avis={avis} />
              <Valider
                reste={resteAControler([], CONTROLE_DEPOT, coches)}
                libelle="J'ai déposé le dossier à l'Anah"
                action={() => modifier({ statut: statutDe("instruction"), date_depot_anah: dateRef }, "Dépôt enregistré")}
              />
            </section>
          )}

          {(etape === "collecte" || etape === "complements") && d.pieces_manquantes.length > 0 && (
            <>
              <section>
                <h3 className="text-lg font-bold text-nuit">Pièces attendues</h3>
                <ul className="mt-2 divide-y divide-trait border-y border-trait">
                  {d.pieces_manquantes.map((p) => (
                    <li key={p} className="flex items-center justify-between gap-4 py-2.5">
                      <span className="font-medium">{p}</span>
                      <button
                        className="btn-doux"
                        onClick={() => {
                          const reste = d.pieces_manquantes.filter((x) => x !== p);
                          const complet = !reste.length && etape === "collecte";
                          modifier(
                            { pieces_manquantes: reste, date_dernier_contact: dateRef, ...(complet && { statut: statutDe("depot"), date_dossier_complet: dateRef }) },
                            complet ? "Dossier complet, prêt à déposer" : `Pièce reçue : ${p}`,
                          );
                        }}
                      >
                        Reçue et lisible
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
              <Relance
                key={d.pieces_manquantes.join()}
                dossier={d}
                envoyee={() => modifier({ nb_relances_client: d.nb_relances_client + 1, date_dernier_contact: dateRef }, "Relance enregistrée")}
              />
            </>
          )}

          {etape === "complements" && (
            <Valider
              reste={d.pieces_manquantes.length}
              libelle="J'ai envoyé les compléments à l'Anah"
              action={() => modifier({ statut: statutDe("instruction"), date_reponse_complements: dateRef }, "Compléments enregistrés")}
            />
          )}

          {action?.type === "solde_renvoye" && (
            <Valider
              reste={0}
              libelle="J'ai renvoyé la demande corrigée"
              action={() => modifier({ date_renvoi_corrige: dateRef }, "Demande corrigée enregistrée")}
            />
          )}

          {!d.charge_de_projets && (
            <label className="block text-[15px] font-semibold text-nuit">
              Chargé de projets
              <select
                className="champ mt-1 font-normal"
                value=""
                onChange={(e) => modifier({ charge_de_projets: e.target.value }, `Dossier attribué à ${e.target.value}`)}
              >
                <option value="" disabled>Choisir une personne</option>
                {equipe.map((n) => <option key={n}>{n}</option>)}
              </select>
            </label>
          )}

          <section>
            <h3 className="text-lg font-bold text-nuit">Le dossier</h3>
            <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 text-[15px]">
              {[
                ["Travaux", d.travaux],
                ["Sous-traitant", d.sous_traitant || "–"],
                ["Chargé de projets", d.charge_de_projets || "À attribuer"],
                ["Téléphone", d.telephone || "Absent"],
                ["E-mail", d.email || "Absent"],
                ["Dernier échange", d.date_dernier_contact ? `${dateFr(d.date_dernier_contact)}, ${pluriel(d.nb_relances_client, "relance")} en tout` : "–"],
                ["Devis", euros(d.montant_devis_ttc, 2)],
                ["Facture", euros(d.montant_facture_ttc, 2)],
                ["Prime prévue", euros(d.montant_mpr_prevu, 2)],
              ].map(([k, v]) => (
                <div key={k} className="contents">
                  <dt className="text-sourdine">{k}</dt>
                  <dd className="min-w-0 break-words text-nuit">{v}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section>
            <h3 className="text-lg font-bold text-nuit">Historique</h3>
            <ol className="mt-2 space-y-1.5 text-[15px]">
              {dates.map(([c, nom], i) => {
                const ecartJours = i ? joursEntre(d[dates[i - 1][0]], d[c]) : null;
                const motif = c === "date_demande_complements" ? d.motif_complements : c === "date_renvoi_solde" ? d.motif_renvoi_solde : "";
                return (
                  <li key={c} className="grid grid-cols-[92px_1fr_auto] gap-x-3">
                    <span className="text-sourdine">{dateFr(d[c])}</span>
                    <span className="text-nuit">{nom}{motif && <span className="block text-sm text-sourdine">{motif}</span>}</span>
                    <span className={ecartJours !== null && ecartJours < 0 ? "font-semibold text-retard" : "text-sourdine"}>
                      {ecartJours !== null && (ecartJours < 0 ? "Date avant la précédente" : `+${ecartJours} j`)}
                    </span>
                  </li>
                );
              })}
            </ol>
          </section>
        </div>

        {message && (
          <div role="status" className="flex items-center gap-4 bg-nuit px-6 py-3 text-[15px] font-medium text-white">
            <span className="mr-auto">{message}</span>
            {annuler && <button className="font-bold text-jaune underline" onClick={annuler}>Annuler</button>}
          </div>
        )}
      </div>
    </dialog>
  );
}

function Valider({ reste, libelle, action }: { reste: number; libelle: string; action: () => void }) {
  return (
    <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
      <button className="btn-fort" disabled={reste > 0} onClick={action}>{libelle}</button>
      {reste > 0 && <span className="text-[15px] text-sourdine">Encore {pluriel(reste, "point")} à régler</span>}
    </div>
  );
}
