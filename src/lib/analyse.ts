import { dateFr, euros, joursEntre, pluriel } from "./dates";
import {
  ACTIONS,
  APPELER_APRES_RELANCES,
  ECART_JUSTIFIE,
  ETAPES,
  RELANCER_APRES_JOURS,
  STATUT_SOLDE,
  TOLERANCE_ECART_EUROS,
  VERIFIER_ANAH_APRES_REPONSE_JOURS,
  type Etape,
  type PointManuel,
  type TypeAction,
} from "./regles";
import type { Dossier } from "./types";

export type Suivi = {
  etape: Etape;
  /** Jours passés dans l'étape actuelle. null si la date de départ manque. */
  jours: number | null;
  /** Jours au-delà du délai normal (0 si dans les temps). */
  retard: number;
};

export function suivi(d: Dossier, dateRef: string): Suivi | null {
  const etape = ETAPES.find((e) => e.statut === d.statut);
  if (!etape) return null;
  const depuis = d[etape.depuis];
  if (!depuis) return { etape, jours: null, retard: 0 };
  const jours = joursEntre(depuis, dateRef);
  return { etape, jours, retard: Math.max(0, jours - etape.delai) };
}

export const estActif = (d: Dossier) => d.statut !== STATUT_SOLDE;

/** Facture moins devis, ou null si un montant manque ou si l'écart est dans la tolérance. */
export function ecartFacture(d: Dossier): number | null {
  if (d.montant_facture_ttc === null || d.montant_devis_ttc === null) return null;
  const ecart = Math.round((d.montant_facture_ttc - d.montant_devis_ttc) * 100) / 100;
  return Math.abs(ecart) > TOLERANCE_ECART_EUROS ? ecart : null;
}

export function texteEcart(ecart: number): string {
  return `${euros(Math.abs(ecart), 2)} de ${ecart > 0 ? "plus" : "moins"} que le devis`;
}

export type PointAuto = { libelle: string; ok: boolean; detail: string };

/** Ce que l'outil vérifie seul avant une demande de solde. */
export function controleAutoSolde(d: Dossier, coches: string[] = []): PointAuto[] {
  const facture = d.montant_facture_ttc !== null && d.date_facture !== "";
  const ecart = ecartFacture(d);
  const justifie = coches.includes(ECART_JUSTIFIE);
  const datesOk = facture && (!d.date_fin_travaux || d.date_facture >= d.date_fin_travaux);
  return [
    {
      libelle: "Facture enregistrée",
      ok: facture,
      detail: facture ? `Facture du ${dateFr(d.date_facture)}` : "Aucune facture dans le dossier",
    },
    {
      libelle: "Montant de la facture égal au devis",
      ok: facture && d.montant_devis_ttc !== null && (ecart === null || justifie),
      detail: !facture
        ? "À vérifier quand la facture sera là"
        : d.montant_devis_ttc === null
          ? "Montant du devis absent"
          : ecart === null
          ? euros(d.montant_facture_ttc, 2)
          : `${texteEcart(ecart)}${justifie ? ", expliqué par un avenant" : ""}`,
    },
    {
      libelle: "Facture datée après la fin du chantier",
      ok: datesOk,
      detail: !facture
        ? "À vérifier quand la facture sera là"
        : datesOk
          ? `Chantier fini le ${dateFr(d.date_fin_travaux)}`
          : `Facture du ${dateFr(d.date_facture)}, chantier fini le ${dateFr(d.date_fin_travaux)}`,
    },
  ];
}

export function resteAControler(auto: PointAuto[], manuels: PointManuel[], coches: string[]): number {
  return auto.filter((p) => !p.ok).length + manuels.filter((p) => !coches.includes(p.id)).length;
}

export type Action = { type: TypeAction; raison: string };

/** L'action la plus utile aujourd'hui sur ce dossier, ou null s'il n'y a rien à faire. */
export function actionDuJour(d: Dossier, dateRef: string, coches: string[] = []): Action | null {
  const s = suivi(d, dateRef);
  if (!s) return null;
  const duree = s.jours === null ? "date de départ absente" : pluriel(s.jours, "jour");
  const depuisContact = d.date_dernier_contact ? joursEntre(d.date_dernier_contact, dateRef) : null;

  switch (s.etape.id) {
    case "solde": {
      const bloquants = controleAutoSolde(d, coches).filter((p) => !p.ok);
      return bloquants.length
        ? { type: "corriger_solde", raison: `${bloquants[0].detail}. Chantier fini depuis ${duree}.` }
        : { type: "demander_solde", raison: `Chantier fini depuis ${duree}.` };
    }
    case "complements":
      return { type: "complements", raison: `${d.motif_complements || "Motif non précisé"}. Demande reçue il y a ${duree}.` };
    case "depot":
      return { type: "deposer", raison: `Dossier complet depuis ${duree}.` };
    case "collecte":
      if (depuisContact === null || depuisContact >= RELANCER_APRES_JOURS) {
        const contact = depuisContact === null ? "aucun échange noté" : `dernier échange il y a ${pluriel(depuisContact, "jour")}`;
        return {
          type: d.nb_relances_client >= APPELER_APRES_RELANCES ? "appeler" : "relancer",
          raison: `${d.pieces_manquantes.join(", ") || "Pièces à préciser"}. ${pluriel(d.nb_relances_client, "relance")}, ${contact}.`,
        };
      }
      break;
    case "planifier":
      if (s.retard > 0) return { type: "planifier", raison: `Accord reçu il y a ${duree}. Sous-traitant : ${d.sous_traitant || "à définir"}.` };
      break;
    case "chantier":
      if (s.retard > 0) return { type: "chantier", raison: `Commencé il y a ${duree}. Sous-traitant : ${d.sous_traitant || "à définir"}.` };
      break;
    case "instruction": {
      const reponseRecente =
        d.date_reponse_complements && joursEntre(d.date_reponse_complements, dateRef) < VERIFIER_ANAH_APRES_REPONSE_JOURS;
      if (s.retard > 0 && !reponseRecente) return { type: "verifier_anah", raison: `Dossier déposé il y a ${duree}.` };
      break;
    }
    case "versement": {
      if (d.date_renvoi_solde && !d.date_renvoi_corrige)
        return { type: "solde_renvoye", raison: `${d.motif_renvoi_solde || "Motif non précisé"}. Renvoyée le ${dateFr(d.date_renvoi_solde)}.` };
      const reponseRecente =
        d.date_renvoi_corrige && joursEntre(d.date_renvoi_corrige, dateRef) < VERIFIER_ANAH_APRES_REPONSE_JOURS;
      if (s.retard > 0 && !reponseRecente) return { type: "verifier_anah", raison: `Solde demandé il y a ${duree}.` };
      const ecart = ecartFacture(d);
      if (ecart !== null && !coches.includes(ECART_JUSTIFIE))
        return { type: "prevenir_ecart", raison: `Facture : ${texteEcart(ecart)}.` };
      break;
    }
  }
  if (!d.charge_de_projets) return { type: "attribuer", raison: `${s.etape.court}, depuis ${duree}.` };
  return null;
}

export type LigneAction = { dossier: Dossier; action: Action; suivi: Suivi };

/** Les actions du jour, groupées dans l'ordre de regles.ts, la plus en retard d'abord. */
export function actionsGroupees(dossiers: Dossier[], dateRef: string, controles: Record<string, string[]>) {
  const lignes: LigneAction[] = [];
  for (const dossier of dossiers) {
    const action = actionDuJour(dossier, dateRef, controles[dossier.id_dossier]);
    const s = suivi(dossier, dateRef);
    if (action && s) lignes.push({ dossier, action, suivi: s });
  }
  return ACTIONS.map((a) => ({
    ...a,
    lignes: lignes
      .filter((l) => l.action.type === a.type)
      .sort((x, y) => y.suivi.retard - x.suivi.retard || (y.suivi.jours ?? 0) - (x.suivi.jours ?? 0)),
  })).filter((g) => g.lignes.length > 0);
}
