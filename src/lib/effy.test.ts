import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { actionDuJour, actionsGroupees, controleAutoSolde, estActif, suivi } from "./analyse";
import { decoder, ecrireCsv, lireCsv, lireDate, lireMontant } from "./import";
import { ECART_JUSTIFIE } from "./regles";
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

describe("actions du jour", () => {
  const type = (id: string, coches: string[] = []) => actionDuJour(dossier(id), imp.dateRef, coches)?.type;
  it("choisit la bonne action", () => {
    expect(type("MPR-2026-0201")).toBe("corriger_solde");
    expect(type("MPR-2026-0201", [ECART_JUSTIFIE])).toBe("demander_solde");
    expect(type("MPR-2026-0196")).toBe("corriger_solde");
    expect(type("MPR-2026-0184")).toBe("demander_solde");
    expect(type("MPR-2026-0134")).toBe("appeler");
    expect(type("MPR-2026-0217")).toBe("relancer");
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
