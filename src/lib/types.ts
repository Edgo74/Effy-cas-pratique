export const COLONNES_DATE = [
  "date_signature",
  "date_dossier_complet",
  "date_rdv_france_renov",
  "date_depot_anah",
  "date_demande_complements",
  "date_reponse_complements",
  "date_accord_anah",
  "date_debut_travaux",
  "date_fin_travaux",
  "date_facture",
  "date_demande_solde",
  "date_renvoi_solde",
  "date_renvoi_corrige",
  "date_versement_solde",
] as const;

export type ColonneDate = (typeof COLONNES_DATE)[number];

/** Un dossier. Les noms sont ceux des colonnes du CRM. Dates au format AAAA-MM-JJ, ou "" si vide. */
export type Dossier = Record<ColonneDate, string> & {
  id_dossier: string;
  client: string;
  email: string;
  telephone: string;
  ville: string;
  code_postal: string;
  travaux: string;
  charge_de_projets: string;
  sous_traitant: string;
  statut: string;
  motif_complements: string;
  motif_renvoi_solde: string;
  montant_devis_ttc: number | null;
  montant_facture_ttc: number | null;
  montant_mpr_prevu: number | null;
  pieces_manquantes: string[];
  nb_relances_client: number;
  date_dernier_contact: string;
};

export type Anomalie = {
  /** corrige : réglé tout seul. a_traiter : quelqu'un doit agir. info : à savoir. */
  niveau: "corrige" | "a_traiter" | "info";
  titre: string;
  explication: string;
  dossiers: string[];
};
