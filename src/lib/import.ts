import Papa from "papaparse";
import { ecartFacture, estActif } from "./analyse";
import { ETAPES, STATUT_SOLDE } from "./regles";
import { emailValide } from "./relance";
import { COLONNES_DATE, type Anomalie, type Dossier } from "./types";

export type Import = {
  dossiers: Dossier[];
  anomalies: Anomalie[];
  /** Date de l'export : la plus récente trouvée dans le fichier. */
  dateRef: string;
  lignes: number;
  /** Problèmes vus à la lecture, gardés pour recalculer les anomalies après une modification. */
  lecture: Lecture;
};

type Lecture = {
  doublonsExacts: string[];
  doublonsDifferents: string[];
  illisibles: string[];
  futures: string[];
  sansNumero: number[];
};

/** Sans ces colonnes, l'outil ne peut rien calculer. */
const COLONNES_REQUISES = ["id_dossier", "client", "statut", "date_signature"];

const COLONNES = [
  "id_dossier", "client", "email", "telephone", "ville", "code_postal", "travaux", "charge_de_projets",
  "sous_traitant", "statut", "date_signature", "date_dossier_complet", "date_rdv_france_renov",
  "date_depot_anah", "date_demande_complements", "motif_complements", "date_reponse_complements",
  "date_accord_anah", "date_debut_travaux", "date_fin_travaux", "date_facture", "date_demande_solde",
  "date_renvoi_solde", "motif_renvoi_solde", "date_renvoi_corrige", "date_versement_solde",
  "montant_devis_ttc", "montant_facture_ttc", "montant_mpr_prevu", "pieces_manquantes",
  "nb_relances_client", "date_dernier_contact",
] as const;

/** Lit le fichier en UTF-8, ou en Windows-1252 s'il a été réenregistré avec Excel. */
export function decoder(octets: ArrayBuffer): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(octets);
  } catch {
    return new TextDecoder("windows-1252").decode(octets);
  }
}

/** Accepte AAAA-MM-JJ et JJ/MM/AAAA. Renvoie null si la date n'existe pas. */
export function lireDate(brut: string): string | null {
  const v = brut.trim();
  if (!v) return "";
  const fr = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  const iso = fr ? `${fr[3]}-${fr[2].padStart(2, "0")}-${fr[1].padStart(2, "0")}` : v.slice(0, 10);
  const t = Date.parse(iso);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso) || Number.isNaN(t)) return null;
  return new Date(t).toISOString().slice(0, 10) === iso ? iso : null;
}

/** Accepte 1234.56, 1234,56, 1 234,56 € et 1.234,56. */
export function lireMontant(brut: string): number | null {
  const net = brut.replace(/[\s\u00a0\u202f€]/g, "");
  const v = net.includes(",") ? net.replace(/\./g, "").replace(",", ".") : net;
  if (!v) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

export function lireCsv(texte: string, aujourdhui = new Date().toISOString().slice(0, 10)): Import {
  const { data, meta } = Papa.parse<Record<string, string>>(texte.replace(/^\uFEFF/, ""), {
    header: true,
    skipEmptyLines: "greedy",
    delimitersToGuess: [";", ",", "\t"],
    transformHeader: (h) => h.trim().toLowerCase(),
  });
  const absentes = COLONNES_REQUISES.filter((c) => !meta.fields?.includes(c));
  if (absentes.length)
    throw new Error(`Il manque ${absentes.length > 1 ? "les colonnes" : "la colonne"} ${absentes.join(", ")}. Importez l'export du CRM au format CSV.`);

  const illisibles = new Set<string>();
  const sansNumero: number[] = [];
  const parId = new Map<string, Dossier>();
  const doublonsExacts = new Set<string>();
  const doublonsDifferents = new Set<string>();

  data.forEach((ligne, i) => {
    // L'export protège les cellules qui commencent par = + - @ avec une apostrophe : on la retire.
    const t = (c: string) => (ligne[c] ?? "").trim().replace(/^'(?=[=+\-@])/, "");
    const id = t("id_dossier");
    if (!id) {
      sansNumero.push(i + 2);
      return;
    }
    const dates = Object.fromEntries(
      [...COLONNES_DATE, "date_dernier_contact"].map((c) => {
        const v = lireDate(t(c));
        if (v === null) illisibles.add(id);
        return [c, v ?? ""];
      }),
    );
    const montant = (c: string) => {
      const v = lireMontant(t(c));
      if (v === null && t(c)) illisibles.add(id);
      return v;
    };
    const d = {
      ...dates,
      id_dossier: id,
      client: t("client"),
      email: t("email"),
      telephone: t("telephone"),
      ville: t("ville"),
      code_postal: t("code_postal"),
      travaux: t("travaux"),
      charge_de_projets: t("charge_de_projets"),
      sous_traitant: t("sous_traitant"),
      // Le tiret et l'apostrophe changent parfois quand le fichier passe par Excel.
      statut: t("statut").replace(/’/g, "'").replace(/ [-—] /g, " – "),
      motif_complements: t("motif_complements"),
      motif_renvoi_solde: t("motif_renvoi_solde"),
      montant_devis_ttc: montant("montant_devis_ttc"),
      montant_facture_ttc: montant("montant_facture_ttc"),
      montant_mpr_prevu: montant("montant_mpr_prevu"),
      pieces_manquantes: t("pieces_manquantes").split(";").map((p) => p.trim()).filter(Boolean),
      nb_relances_client: Math.max(0, Math.trunc(lireMontant(t("nb_relances_client")) ?? 0)),
    } as Dossier;

    const deja = parId.get(id);
    if (!deja) parId.set(id, d);
    else if (JSON.stringify(deja) === JSON.stringify(d)) doublonsExacts.add(id);
    else {
      doublonsDifferents.add(id);
      if (d.date_dernier_contact > deja.date_dernier_contact) parId.set(id, d);
    }
  });

  const dossiers = [...parId.values()];
  if (!dossiers.length) throw new Error("Ce fichier ne contient aucun dossier.");

  // Une date future (rendez-vous à venir ou faute de frappe) ne doit pas décaler tous les retards.
  const datesDe = (d: Dossier) => [...COLONNES_DATE.map((c) => d[c]), d.date_dernier_contact];
  const dateRef = dossiers
    .flatMap(datesDe)
    .filter((v) => v <= aujourdhui)
    .reduce((max, v) => (v > max ? v : max), "") || aujourdhui;

  const lecture: Lecture = {
    doublonsExacts: [...doublonsExacts],
    doublonsDifferents: [...doublonsDifferents],
    illisibles: [...illisibles],
    futures: dossiers.filter((d) => datesDe({ ...d, date_rdv_france_renov: "" }).some((v) => v > aujourdhui)).map((d) => d.id_dossier),
    sansNumero,
  };

  return {
    dossiers,
    dateRef,
    lignes: data.length,
    anomalies: chercherAnomalies(dossiers, lecture),
    lecture,
  };
}

export function chercherAnomalies(dossiers: Dossier[], lecture: Lecture): Anomalie[] {
  const ids = (test: (d: Dossier) => boolean) => dossiers.filter(test).map((d) => d.id_dossier);
  const connus = [STATUT_SOLDE, ...ETAPES.map((e) => e.statut)];

  const parNom = new Map<string, string[]>();
  for (const d of dossiers) parNom.set(d.client, [...(parNom.get(d.client) ?? []), d.id_dossier]);

  const liste: Anomalie[] = [
    { niveau: "corrige", titre: "Lignes en double", explication: "Lignes identiques : une seule est gardée.", dossiers: lecture.doublonsExacts },
    { niveau: "a_traiter", titre: "Même numéro, contenu différent", explication: "La ligne avec l'échange le plus récent est gardée. Vérifiez dans le CRM.", dossiers: lecture.doublonsDifferents },
    { niveau: "a_traiter", titre: "Date ou montant illisible", explication: "La valeur est ignorée. Corrigez-la dans le CRM.", dossiers: lecture.illisibles },
    { niveau: "a_traiter", titre: "Date dans le futur", explication: "Sans doute une faute de frappe. Elle n'est pas utilisée comme date de l'export.", dossiers: lecture.futures },
    { niveau: "a_traiter", titre: "Statut inconnu", explication: "Ces dossiers n'apparaissent pas dans les actions du jour.", dossiers: ids((d) => !connus.includes(d.statut)) },
    { niveau: "a_traiter", titre: "Facture différente du devis", explication: "Cause de 25 % des retours de l'Anah. Dossiers non soldés seulement.", dossiers: ids((d) => estActif(d) && ecartFacture(d) !== null) },
    { niveau: "a_traiter", titre: "Chantier terminé sans facture", explication: "Le solde ne peut pas être demandé.", dossiers: ids((d) => estActif(d) && !!d.date_fin_travaux && (!d.date_facture || d.montant_facture_ttc === null)) },
    { niveau: "a_traiter", titre: "Sans chargé de projets", explication: "Personne ne suit ces dossiers. Dossiers non soldés seulement.", dossiers: ids((d) => estActif(d) && !d.charge_de_projets) },
    { niveau: "a_traiter", titre: "E-mail à corriger", explication: "Adresse absente ou avec un accent : le message risque de ne pas arriver. Dossiers non soldés seulement.", dossiers: ids((d) => estActif(d) && !emailValide(d.email)) },
    { niveau: "a_traiter", titre: "Téléphone absent", explication: "Impossible d'appeler le client. Dossiers non soldés seulement.", dossiers: ids((d) => estActif(d) && !d.telephone) },
    {
      niveau: "info",
      titre: "Dates dans le désordre",
      explication: "Une étape est datée avant la précédente, par exemple un solde demandé avant la facture.",
      dossiers: ids((d) => {
        const v = COLONNES_DATE.map((c) => d[c]).filter(Boolean);
        return v.some((x, i) => i > 0 && x < v[i - 1]);
      }),
    },
    { niveau: "info", titre: "Clients au même nom", explication: "Numéros de dossier différents : ils sont gardés séparés. Vérifiez le numéro avant d'écrire au client.", dossiers: [...parNom.values()].filter((l) => l.length > 1).flat() },
  ];
  if (lecture.sansNumero.length)
    liste.unshift({ niveau: "a_traiter", titre: "Lignes sans numéro de dossier", explication: `Lignes ignorées dans le fichier : ${lecture.sansNumero.join(", ")}.`, dossiers: [] });
  return liste.filter((a) => a.dossiers.length > 0 || a.titre.startsWith("Lignes sans"));
}

/** Le fichier mis à jour, avec les mêmes colonnes que l'export du CRM. */
export function ecrireCsv(dossiers: Dossier[]): string {
  const lignes = dossiers.map((d) =>
    Object.fromEntries(COLONNES.map((c) => {
      const v = d[c];
      return [c, Array.isArray(v) ? v.join(";") : (v ?? "")];
    })),
  );
  return "\uFEFF" + Papa.unparse(lignes, { delimiter: ";", columns: [...COLONNES], escapeFormulae: true });
}
