import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { actionDuJour, actionsGroupees, controleAutoSolde, ecartFacture, estActif, resteAControler, suivi } from "./analyse";
import { chercherAnomalies, decoder, ecrireCsv, lireCsv, lireDate, lireMontant } from "./import";
import { factureAEnregistrer, verdictsDepot, verdictsSolde, type LecturePiece } from "./lecture";
import enregistrees from "./lectures-enregistrees.json";
import { LOTS_EXEMPLE } from "./pieces-exemple";
import { CONTROLE_DEPOT, CONTROLE_SOLDE, ECART_JUSTIFIE } from "./regles";
import { emailRelance, emailValide } from "./relance";

const texte = readFileSync("data/dossiers_mpr.csv", "utf8");
const imp = lireCsv(texte);
const dossier = (id: string) => imp.dossiers.find((d) => d.id_dossier === id)!;
const anomalie = (titre: string) => imp.anomalies.find((a) => a.titre === titre)?.dossiers ?? [];

describe("import du fichier fourni", () => {
  it("retire les 2 doublons et retrouve la date de l'export", () => {
    expect([imp.lignes, imp.dossiers.length, imp.dateRef]).toEqual([120, 118, "2026-11-30"]);
    expect(anomalie("Lignes en double").sort()).toEqual(["MPR-2025-0172", "MPR-2026-0123"]);
    expect(imp.dossiers.filter(estActif)).toHaveLength(71);
  });
  it("trouve les anomalies", () => {
    expect(anomalie("Facture différente du devis")).toHaveLength(7);
    expect(anomalie("Chantier terminé sans facture")).toEqual(["MPR-2026-0196"]);
    expect(anomalie("Sans chargé de projets")).toEqual(["MPR-2026-0118"]);
    expect(anomalie("Téléphone absent")).toEqual(["MPR-2026-0141"]);
    expect(anomalie("Dates dans le désordre")).toEqual(["MPR-2025-0156"]);
    expect(anomalie("E-mail à corriger")).toHaveLength(4);
    expect(anomalie("Statut inconnu")).toEqual([]);
  });
  it("relit son propre export à l'identique", () => {
    const relu = lireCsv(ecrireCsv(imp.dossiers));
    expect(relu.dossiers).toEqual(imp.dossiers);
  });
  it("lit un fichier réenregistré par Excel (Windows-1252, dates et montants français)", () => {
    const excel = "id_dossier;client;statut;date_signature;montant_devis_ttc\nA;Hélène;Travaux terminés - solde à demander;05/11/2026;1 234,50\n";
    const d = lireCsv(decoder(new Uint8Array(Buffer.from(excel, "latin1")).buffer)).dossiers[0];
    expect([d.client, d.date_signature, d.montant_devis_ttc]).toEqual(["Hélène", "2026-11-05", 1234.5]);
    expect(suivi(d, "2026-11-30")?.etape.court).toBe("Solde à demander");
  });
  it("refuse un mauvais fichier avec un message clair", () => {
    expect(() => lireCsv("a;b\n1;2")).toThrow(/Il manque les colonnes/);
    expect(() => lireCsv("id_dossier;client;statut;date_signature\n")).toThrow(/aucun dossier/);
  });
  it("lit dates et montants", () => {
    expect([lireDate("31/02/2026"), lireDate("bla"), lireDate("")]).toEqual([null, null, ""]);
    expect([lireMontant("12,5 €"), lireMontant("abc"), lireMontant("")]).toEqual([12.5, null, null]);
  });
});

describe("fichiers abîmés", () => {
  const entete = "id_dossier;client;statut;date_signature;date_rdv_france_renov;telephone;montant_devis_ttc\n";
  it("une date dans le futur ne décale pas tous les retards", () => {
    const r = lireCsv(entete + "A;X;Collecte des pièces;2036-11-05\nB;Y;Collecte des pièces;2026-11-05;2027-01-10\n", "2026-12-26");
    expect(r.dateRef).toBe("2026-11-05");
    expect(r.anomalies.find((a) => a.titre === "Date dans le futur")?.dossiers).toEqual(["A"]);
  });
  it("garde la ligne la plus récente quand un numéro a deux contenus, et signale les lignes sans numéro", () => {
    const e = "id_dossier;client;statut;date_signature;date_dernier_contact\n";
    const r = lireCsv(e + "A;Ancien;Soldé;2026-01-01;2026-01-02\nA;Récent;Soldé;2026-01-01;2026-02-02\nA;Vieux;Soldé;2026-01-01;2026-01-01\n;Z;Soldé;2026-01-01\n", "2026-12-26");
    expect(r.dossiers.map((d) => d.client)).toEqual(["Récent"]);
    expect(r.anomalies.find((a) => a.titre === "Même numéro, contenu différent")?.dossiers).toEqual(["A"]);
    expect(r.lecture.sansNumero).toEqual([5]);
  });
  it("signale une date, un montant et un statut illisibles sans planter", () => {
    const r = lireCsv(entete + "A;X;Bizarre;pas une date;;;12abc\n", "2026-12-26");
    expect(r.anomalies.find((a) => a.titre === "Date ou montant illisible")?.dossiers).toEqual(["A"]);
    expect(r.anomalies.find((a) => a.titre === "Statut inconnu")?.dossiers).toEqual(["A"]);
    expect(r.dateRef).toBe("2026-12-26");
  });
  it("un numéro en +33 survit à l'export et une formule est neutralisée", () => {
    const r = lireCsv(entete + "A;=1+1;Soldé;2026-01-01;;+33600000000;1.234,56\n", "2026-12-26");
    const csv = ecrireCsv(r.dossiers);
    expect(csv).toContain("'=1+1");
    expect(lireCsv(csv, "2026-12-26").dossiers).toEqual(r.dossiers);
    expect(r.dossiers[0].montant_devis_ttc).toBe(1234.56);
  });
  it("une correction fait disparaître l'anomalie", () => {
    const dossiers = imp.dossiers.map((d) => (d.id_dossier === "MPR-2026-0118" ? { ...d, charge_de_projets: "Léa" } : d));
    expect(chercherAnomalies(dossiers, imp.lecture).some((a) => a.titre === "Sans chargé de projets")).toBe(false);
  });
});

describe("limites des règles", () => {
  const base = dossier("MPR-2026-0138");
  const type = (d: Partial<typeof base>, ref: string) => actionDuJour({ ...base, ...d }, ref)?.type;
  it("relance à 7 jours pile, appel à 3 relances pile", () => {
    const d = { date_dernier_contact: "2026-11-01", nb_relances_client: 2 };
    expect(type(d, "2026-11-07")).toBeUndefined();
    expect(type(d, "2026-11-08")).toBe("relancer");
    expect(type({ ...d, nb_relances_client: 3 }, "2026-11-08")).toBe("appeler");
    expect(type({ date_dernier_contact: "" }, "2026-11-08")).toBe("relancer");
  });
  it("en retard le lendemain du délai normal, pas le jour même", () => {
    const d = { statut: "En instruction Anah", date_depot_anah: "2026-01-01", date_reponse_complements: "" };
    expect(suivi({ ...base, ...d }, "2026-03-29")).toMatchObject({ jours: 87, retard: 0 });
    expect(type(d, "2026-03-29")).toBeUndefined();
    expect(type(d, "2026-03-30")).toBe("verifier_anah");
    expect(type({ ...d, date_reponse_complements: "2026-03-20" }, "2026-04-03")).toBeUndefined();
    expect(type({ ...d, date_reponse_complements: "2026-03-20" }, "2026-04-04")).toBe("verifier_anah");
  });
  it("suit un solde renvoyé jusqu'à la correction", () => {
    const d = { statut: "Solde demandé", date_demande_solde: "2026-01-01", date_renvoi_solde: "2026-01-20", date_renvoi_corrige: "", montant_devis_ttc: 100, montant_facture_ttc: 100 };
    expect(type(d, "2026-01-25")).toBe("solde_renvoye");
    expect(type({ ...d, date_renvoi_corrige: "2026-03-01" }, "2026-03-15")).toBeUndefined();
    expect(type({ ...d, date_renvoi_corrige: "2026-03-01" }, "2026-03-16")).toBe("verifier_anah");
    expect(type({ ...d, date_renvoi_corrige: "2026-01-21", montant_facture_ttc: 150 }, "2026-01-25")).toBe("prevenir_ecart");
  });
  it("tolère 1 € d'écart, pas plus, dans les deux sens", () => {
    const e = (f: number) => ecartFacture({ ...base, montant_devis_ttc: 100, montant_facture_ttc: f });
    expect([e(101), e(99), e(101.01), e(98.99)]).toEqual([null, null, 1.01, -1.01]);
  });
  it("chantier en retard après 14 jours", () => {
    const d = { statut: "Travaux en cours", date_debut_travaux: "2026-01-01" };
    expect([type(d, "2026-01-15"), type(d, "2026-01-16")]).toEqual([undefined, "chantier"]);
  });
  it("compte ce qui reste à contrôler", () => {
    const d = dossier("MPR-2026-0201");
    expect(resteAControler(controleAutoSolde(d), CONTROLE_SOLDE, ["solde_lisible"])).toBe(4);
  });
  it("met le plus en retard en premier", () => {
    const g = actionsGroupees(imp.dossiers, imp.dateRef, {}).find((x) => x.type === "appeler")!;
    expect(g.lignes.map((l) => l.suivi.retard)).toEqual([50, 40, 21, 4]);
  });
});

describe("actions du jour", () => {
  const type = (id: string, coches: string[] = []) => actionDuJour(dossier(id), imp.dateRef, coches)?.type;
  it("choisit la bonne action", () => {
    expect(type("MPR-2026-0201")).toBe("corriger_solde");
    expect(type("MPR-2026-0201", [ECART_JUSTIFIE])).toBe("demander_solde");
    expect(type("MPR-2026-0196")).toBe("corriger_solde");
    expect(type("MPR-2026-0184")).toBe("demander_solde");
    expect(type("MPR-2026-0134")).toBe("appeler");
    expect(type("MPR-2026-0217")).toBe("appeler");
    expect(type("MPR-2026-0138")).toBeUndefined();
    expect(type("MPR-2026-0166")).toBe("complements");
    expect(type("MPR-2026-0106")).toBe("deposer");
    expect(type("MPR-2026-0212")).toBe("planifier");
    expect(type("MPR-2026-0118")).toBe("attribuer");
    expect(type("MPR-2026-0151")).toBeUndefined(); // compléments renvoyés il y a 3 jours
    expect(type("MPR-2025-0158")).toBeUndefined(); // soldé
  });
  it("groupe les 7 soldes à demander : 3 à corriger, 4 prêts", () => {
    const g = actionsGroupees(imp.dossiers, imp.dateRef, {});
    expect(g.find((x) => x.type === "corriger_solde")?.lignes).toHaveLength(3);
    expect(g.find((x) => x.type === "demander_solde")?.lignes).toHaveLength(4);
  });
  it("bloque une facture datée avant la fin du chantier", () => {
    const d = { ...dossier("MPR-2026-0184"), date_facture: "2026-10-01" };
    expect(controleAutoSolde(d).map((p) => p.ok)).toEqual([true, true, false]);
  });
});

describe("relance", () => {
  it("nomme chaque pièce manquante", () => {
    const m = emailRelance(dossier("MPR-2026-0105"));
    expect(m).toContain("RIB");
    expect(m).toContain("propriété");
    expect(m).toContain("Yanis");
  });
  it("repère un e-mail avec accent", () => {
    expect([emailValide("anne.andré@exemple.fr"), emailValide("a@b.fr"), emailValide("")]).toEqual([false, true, false]);
  });
});

describe("phrases affichées", () => {
  const raison = (id: string, d: Partial<ReturnType<typeof dossier>> = {}, ref = imp.dateRef) => actionDuJour({ ...dossier(id), ...d }, ref)?.raison;
  it("dit pourquoi agir", () => {
    const collecte = { date_dernier_contact: "2026-11-01", nb_relances_client: 1, pieces_manquantes: ["RIB", "Taxe foncière"] };
    expect(raison("MPR-2026-0138", collecte, "2026-11-11")).toBe("RIB, Taxe foncière. 1 relance, dernier échange il y a 10 jours.");
    expect(raison("MPR-2026-0138", { ...collecte, date_dernier_contact: "", pieces_manquantes: [] })).toBe("Pièces à préciser. 1 relance, aucun échange noté.");
    expect(raison("MPR-2026-0166", { motif_complements: "Mandat", date_demande_complements: "2026-11-20" })).toBe("Mandat. Demande reçue il y a 10 jours.");
    expect(raison("MPR-2026-0166", { motif_complements: "", date_demande_complements: "" })).toBe("Motif non précisé. Demande reçue il y a une durée inconnue.");
    expect(raison("MPR-2026-0212", { sous_traitant: "", date_accord_anah: "2026-10-01" })).toBe("Accord reçu il y a 60 jours. Sous-traitant : à définir.");
    expect(raison("MPR-2026-0212", { sous_traitant: "ABC", date_accord_anah: "2026-10-27" })).toBeUndefined();
  });
  it("dit dans quel sens la facture s'écarte du devis", () => {
    const detail = (id: string) => controleAutoSolde(dossier(id))[1].detail.replace(/\s/g, " ");
    expect(detail("MPR-2026-0201")).toBe("867,55 € de plus que le devis");
    expect(detail("MPR-2026-0110")).toBe("1 452,57 € de moins que le devis");
    expect(detail("MPR-2026-0196")).toBe("À vérifier quand la facture sera là");
  });
});

describe("contrôle avant solde, données incomplètes", () => {
  const ok = (d: Partial<ReturnType<typeof dossier>>) => controleAutoSolde({ ...dossier("MPR-2026-0184"), ...d }).map((p) => p.ok);
  it("bloque s'il manque la date, le montant ou le devis", () => {
    expect(ok({ date_facture: "" })).toEqual([false, false, false]);
    expect(ok({ montant_facture_ttc: null })).toEqual([false, false, false]);
    expect(ok({ montant_devis_ttc: null })).toEqual([true, false, true]);
  });
  it("accepte une facture datée du dernier jour du chantier", () => {
    expect(ok({ date_facture: "2026-11-10", date_fin_travaux: "2026-11-10" })).toEqual([true, true, true]);
  });
});

it("chaque groupe va du plus en retard au moins en retard, sans groupe vide", () => {
  const g = actionsGroupees([...imp.dossiers].reverse(), imp.dateRef, {});
  expect(g.every((x) => x.lignes.length > 0)).toBe(true);
  for (const { lignes } of g) {
    const cles = lignes.map((l) => l.suivi.retard * 10_000 + (l.suivi.jours ?? 0));
    expect(cles).toEqual([...cles].sort((a, b) => b - a));
  }
});

describe("pièces lues par l'IA (vraies lectures enregistrées)", () => {
  const lot = (id: string, n: number) => LOTS_EXEMPLE[id][n].fichiers.map((f) => (enregistrees as Record<string, unknown>)[f] as LecturePiece);
  const etats = (v: Record<string, { etat: string }>) => Object.values(v).map((x) => x.etat);
  const julien = dossier("MPR-2026-0201");
  const sylvie = dossier("MPR-2026-0106");

  it("rend un avis pour chaque case", () => {
    expect(Object.keys(verdictsSolde(julien, []))).toEqual(CONTROLE_SOLDE.map((p) => p.id));
    expect(Object.keys(verdictsDepot(sylvie, []))).toEqual(CONTROLE_DEPOT.map((p) => p.id));
    expect(etats(verdictsSolde(julien, []))).toEqual(Array(4).fill("a_verifier"));
  });
  it("solde : trouve le mauvais matériel, l'avis flou et le mandat non signé", () => {
    const v = verdictsSolde(julien, lot("MPR-2026-0201", 0));
    expect(etats(v)).toEqual(["conforme", "probleme", "probleme", "probleme"]);
    expect(v.solde_materiel.texte).toBe("Sur le devis seulement : CAL-AW-11. Sur la facture seulement : CAL-AW-08, DEP-01.");
    expect(v.solde_identite.texte).toMatch(/illisible/);
    expect(factureAEnregistrer(julien, lot("MPR-2026-0201", 0))).toBeNull();
  });
  it("solde : pièces corrigées conformes, et la nouvelle facture est proposée", () => {
    const l = lot("MPR-2026-0201", 1);
    expect(etats(verdictsSolde(julien, l))).toEqual(Array(4).fill("conforme"));
    expect(factureAEnregistrer(julien, l)).toEqual({ montant_facture_ttc: 54055.74, date_facture: "2026-11-20" });
  });
  it("dépôt : trouve l'adresse différente et le mandat incomplet, puis valide les pièces corrigées", () => {
    expect(etats(verdictsDepot(sylvie, lot("MPR-2026-0106", 0)))).toEqual(["a_verifier", "conforme", "probleme", "probleme"]);
    expect(etats(verdictsDepot(sylvie, lot("MPR-2026-0106", 1)))).toEqual(["a_verifier", "conforme", "conforme", "conforme"]);
  });
  it("accepte nom inversé, accents et abréviations, refuse un autre client", () => {
    const l = lot("MPR-2026-0201", 1).map((x) => (x.type === "avis_imposition" ? { ...x, nom: "SIMON Julien", rue: x.rue!.toUpperCase() } : x));
    expect(verdictsSolde(julien, l).solde_identite.etat).toBe("conforme");
    expect(verdictsSolde({ ...julien, client: "Paul Martin" }, l).solde_identite.etat).toBe("probleme");
    expect(factureAEnregistrer({ ...julien, client: "Paul Martin" }, l)).toBeNull();
  });
  it("ne conclut pas quand une référence n'a pas été lue", () => {
    const l = lot("MPR-2026-0201", 1).map((x) => (x.type === "facture" ? { ...x, materiel: x.materiel.map((m) => ({ ...m, reference: null })) } : x));
    expect(verdictsSolde(julien, l).solde_materiel.etat).toBe("a_verifier");
  });
});

describe("retards sans action", () => {
  it("un dossier en retard sans action a un échange récent avec le client ou l'Anah", () => {
    const l = imp.dossiers.filter((d) => estActif(d) && (suivi(d, imp.dateRef)?.retard ?? 0) > 0 && !actionDuJour(d, imp.dateRef));
    expect(l.map((d) => d.client).sort()).toEqual(["Claire Martinez", "Éric Gauthier"]);
    for (const d of l) expect(d.date_reponse_complements >= "2026-11-16").toBe(true);
  });
});
