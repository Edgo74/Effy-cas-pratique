/**
 * TOUTES LES RÈGLES MÉTIER SONT ICI.
 * Pour changer un délai, un seuil, un libellé ou une case à cocher, c'est ce fichier.
 */
import type { ColonneDate } from "./types";

export type IdEtape =
  | "collecte" | "depot" | "instruction" | "complements"
  | "planifier" | "chantier" | "solde" | "versement";

export type Etape = {
  /** Identifiant interne, à ne pas changer. */
  id: IdEtape;
  /** Valeur exacte de la colonne « statut » dans le CRM. */
  statut: string;
  /** Nom court affiché à l'écran. */
  court: string;
  /** Date à partir de laquelle on compte les jours dans l'étape. */
  depuis: ColonneDate;
  /** Délai normal en jours. Au-delà, le dossier est en retard. */
  delai: number;
  /** Qui doit faire avancer le dossier. */
  attend: string;
};

// Délais : médianes données par Effy (24, 7, 87, 18, 60).
// Compléments (12), travaux à planifier (34) et chantier (14) : médianes calculées sur l'export.
export const ETAPES: Etape[] = [
  { id: "collecte", statut: "Collecte des pièces", court: "Collecte des pièces", depuis: "date_signature", delai: 24, attend: "Client" },
  { id: "depot", statut: "Prêt à déposer", court: "Prêt à déposer", depuis: "date_dossier_complet", delai: 7, attend: "Effy" },
  { id: "instruction", statut: "En instruction Anah", court: "Instruction Anah", depuis: "date_depot_anah", delai: 87, attend: "Anah" },
  { id: "complements", statut: "Compléments demandés par l'Anah", court: "Compléments", depuis: "date_demande_complements", delai: 12, attend: "Effy" },
  { id: "planifier", statut: "Accordé – travaux à planifier", court: "Travaux à planifier", depuis: "date_accord_anah", delai: 34, attend: "Sous-traitant" },
  { id: "chantier", statut: "Travaux en cours", court: "Travaux en cours", depuis: "date_debut_travaux", delai: 14, attend: "Sous-traitant" },
  { id: "solde", statut: "Travaux terminés – solde à demander", court: "Solde à demander", depuis: "date_fin_travaux", delai: 18, attend: "Effy" },
  { id: "versement", statut: "Solde demandé", court: "Solde demandé", depuis: "date_demande_solde", delai: 60, attend: "Anah" },
];

export const STATUT_SOLDE = "Soldé";

/** On relance un client si le dernier échange date d'au moins ce nombre de jours. */
export const RELANCER_APRES_JOURS = 7;

/** À partir de ce nombre de relances, écrire ne suffit plus : l'outil propose d'appeler. */
export const APPELER_APRES_RELANCES = 4;

/** Après une réponse à l'Anah, on attend ce nombre de jours avant de vérifier le portail. */
export const VERIFIER_ANAH_APRES_REPONSE_JOURS = 15;

/** Écart devis / facture accepté, en euros (arrondis). */
export const TOLERANCE_ECART_EUROS = 1;

export type TypeAction =
  | "solde_renvoye"
  | "corriger_solde"
  | "demander_solde"
  | "complements"
  | "deposer"
  | "appeler"
  | "relancer"
  | "planifier"
  | "chantier"
  | "verifier_anah"
  | "prevenir_ecart"
  | "attribuer";

/** Les actions, dans l'ordre où elles s'affichent sur la page « Aujourd'hui ». */
export const ACTIONS: { type: TypeAction; titre: string; pourquoi: string }[] = [
  { type: "solde_renvoye", titre: "Renvoyer une demande de solde corrigée", pourquoi: "L'Anah a renvoyé la demande. Le versement est à l'arrêt." },
  { type: "corriger_solde", titre: "Corriger avant de demander le solde", pourquoi: "Chantier terminé, mais la demande risque d'être renvoyée en l'état." },
  { type: "demander_solde", titre: "Demander le solde", pourquoi: "Chantier terminé et facture conforme. Reste à finir le contrôle et à déposer." },
  { type: "complements", titre: "Répondre à l'Anah", pourquoi: "L'instruction est en pause tant que les compléments ne sont pas envoyés." },
  { type: "deposer", titre: "Déposer le dossier", pourquoi: "Toutes les pièces sont là." },
  { type: "appeler", titre: "Appeler le client", pourquoi: `Déjà ${APPELER_APRES_RELANCES} relances ou plus : un message de plus a peu de chances de suffire.` },
  { type: "relancer", titre: "Relancer le client", pourquoi: `Il manque des pièces et le dernier échange date d'au moins ${RELANCER_APRES_JOURS} jours.` },
  { type: "planifier", titre: "Fixer une date de chantier", pourquoi: "L'Anah a donné son accord, mais les travaux n'ont pas de date." },
  { type: "chantier", titre: "Faire le point sur le chantier", pourquoi: "Le chantier dure plus longtemps que d'habitude." },
  { type: "verifier_anah", titre: "Vérifier le portail de l'Anah", pourquoi: "La réponse prend plus de temps que d'habitude." },
  { type: "prevenir_ecart", titre: "Préparer l'explication d'un écart", pourquoi: "Solde déjà demandé avec une facture différente du devis. Ayez le justificatif prêt." },
  { type: "attribuer", titre: "Attribuer un chargé de projets", pourquoi: "Personne ne suit ce dossier." },
];

/** Cases à cocher à la main : ce que le fichier du CRM ne permet pas de vérifier. */
export type PointManuel = { id: string; libelle: string; cause: string };

export const CONTROLE_DEPOT: PointManuel[] = [
  { id: "depot_lisible", libelle: "Pièces lisibles, complètes et en cours de validité", cause: "30 % des retours" },
  { id: "depot_devis_audit", libelle: "Devis conforme à l'audit (travaux, montants, matériel)", cause: "25 % des retours" },
  { id: "depot_identite", libelle: "Même nom et même adresse sur l'avis d'imposition et le devis", cause: "20 % des retours" },
  { id: "depot_mandat", libelle: "Mandat rempli en entier et signé", cause: "15 % des retours" },
];

export const CONTROLE_SOLDE: PointManuel[] = [
  { id: "solde_lisible", libelle: "Facture lisible et complète", cause: "30 % des retours" },
  { id: "solde_materiel", libelle: "Même matériel et même adresse de chantier sur le devis et la facture", cause: "25 % des retours" },
  { id: "solde_identite", libelle: "Nom du client identique à l'avis d'imposition", cause: "20 % des retours" },
  { id: "solde_mandat", libelle: "Mandat rempli en entier et signé", cause: "15 % des retours" },
];

/** Case qui permet de demander le solde malgré un écart de montant. */
export const ECART_JUSTIFIE = "solde_ecart_justifie";

/** Ce qu'on écrit au client pour chaque pièce. */
export const CONSIGNES_PIECES: Record<string, string> = {
  "Mandat signé": "le mandat, rempli et signé sur toutes les pages demandées",
  "Avis d'imposition N-1": "votre avis d'imposition N-1, avec toutes les pages",
  "Pièce d'identité": "votre pièce d'identité en cours de validité, recto et verso",
  "Taxe foncière": "votre dernier avis de taxe foncière, avec toutes les pages",
  RIB: "un RIB à votre nom",
  "Justificatif de propriété": "un justificatif de propriété (attestation du notaire ou titre de propriété)",
};
