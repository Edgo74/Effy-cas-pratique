"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { actionsGroupees, estActif, suivi } from "@/lib/analyse";
import { dateFr, euros, pluriel } from "@/lib/dates";
import { chercherAnomalies, decoder, ecrireCsv, lireCsv, type Import } from "@/lib/import";
import { CLE_SAUVEGARDE as CLE } from "@/lib/sauvegarde";
import type { Dossier } from "@/lib/types";
import Aujourdhui from "./Aujourdhui";
import Panneau from "./Panneau";
import QualiteFichier from "./QualiteFichier";
import TableDossiers from "./TableDossiers";

type Etat = Import & {
  nomFichier: string;
  /** Cases cochées à la main, par numéro de dossier. */
  controles: Record<string, string[]>;
  /** Actions faites ici (étape, pièce, facture, relance, attribution), par numéro de dossier, avec les valeurs d'avant pour pouvoir revenir en arrière. */
  etapes?: Record<string, { texte: string; avant: Partial<Dossier> }[]>;
};

const SANS_CP = "__sans__";
const ONGLETS = [
  { id: "jour", nom: "Aujourd'hui" },
  { id: "dossiers", nom: "Tous les dossiers" },
  { id: "fichier", nom: "Qualité du fichier" },
] as const;

export default function Outil({ csvExemple }: { csvExemple: string }) {
  const exemple = (): Etat => ({ ...lireCsv(csvExemple), nomFichier: "dossiers_mpr.csv", controles: {} });
  const [etat, setEtat] = useState<Etat>(exemple);
  const [cp, setCp] = useState("");
  const [onglet, setOnglet] = useState<(typeof ONGLETS)[number]["id"]>("jour");
  const [ouvert, setOuvert] = useState<string | null>(null);
  const [message, setMessage] = useState<{ texte: string; erreur?: boolean; avant?: Etat } | null>(null);
  const [glisse, setGlisse] = useState(false);
  const fichier = useRef<HTMLInputElement>(null);

  // Le travail en cours reste dans ce navigateur. Seuls les documents soumis à la lecture par IA en sortent (LecturePieces.tsx).
  useEffect(() => {
    try {
      const garde = localStorage.getItem(CLE);
      if (garde) {
        const lu = JSON.parse(garde) as { etat: Etat; cp: string };
        if (Array.isArray(lu.etat?.dossiers) && lu.etat.lecture && lu.etat.controles && lu.etat.dateRef) {
          setEtat(lu.etat);
          setCp(lu.cp ?? "");
        }
      }
    } catch {
      // Sauvegarde illisible : on garde le fichier d'exemple.
    }
  }, []);

  function ouvrir(id: string) {
    setMessage(null);
    setOuvert(id);
  }

  function garder(e: Etat, nouveauCp = cp) {
    setEtat(e);
    setCp(nouveauCp);
    try {
      localStorage.setItem(CLE, JSON.stringify({ etat: e, cp: nouveauCp }));
    } catch {
      // Stockage plein ou bloqué : l'outil marche, mais oublie tout à la fermeture.
    }
  }

  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(null), message.erreur ? 12000 : 7000);
    return () => clearTimeout(t);
  }, [message]);

  async function importer(f: File | undefined) {
    if (!f) return;
    try {
      const lu = lireCsv(decoder(await f.arrayBuffer()));
      const avant = etat;
      garder({ ...lu, nomFichier: f.name, controles: {} }, "");
      setOnglet("fichier");
      setMessage({ texte: `${pluriel(lu.dossiers.length, "dossier importé", "dossiers importés")} depuis ${f.name}`, avant });
    } catch (e) {
      setMessage({ texte: `Import impossible. ${(e as Error).message}`, erreur: true });
    }
  }

  function modifier(id: string, changement: Partial<Dossier>, texte: string) {
    const avant = etat;
    const dossiers = etat.dossiers.map((d) => (d.id_dossier === id ? { ...d, ...changement } : d));
    const ancien = etat.dossiers.find((d) => d.id_dossier === id)!;
    const valeurs = Object.fromEntries(Object.keys(changement).map((c) => [c, ancien[c as keyof Dossier]])) as Partial<Dossier>;
    const etapes = { ...etat.etapes, [id]: [...(etat.etapes?.[id] ?? []), { texte, avant: valeurs }] };
    garder({ ...etat, dossiers, etapes, anomalies: chercherAnomalies(dossiers, etat.lecture) });
    setMessage({ texte, avant });
  }

  /** Annule la dernière action du dossier, même longtemps après. Les autres dossiers ne changent pas. */
  function annulerEtape(id: string) {
    const derniere = etat.etapes?.[id]?.at(-1);
    if (!derniere) return;
    const dossiers = etat.dossiers.map((d) => (d.id_dossier === id ? { ...d, ...derniere.avant } : d));
    const etapes = { ...etat.etapes, [id]: etat.etapes![id].slice(0, -1) };
    const avant = etat;
    garder({ ...etat, dossiers, etapes, anomalies: chercherAnomalies(dossiers, etat.lecture) });
    setMessage({ texte: "Action annulée", avant });
  }

  /** Inverse l'état des cases données. */
  function cocher(id: string, points: string[]) {
    const liste = etat.controles[id] ?? [];
    const suite = [...liste.filter((p) => !points.includes(p)), ...points.filter((p) => !liste.includes(p))];
    garder({ ...etat, controles: { ...etat.controles, [id]: suite } });
  }

  function exporter() {
    const lien = document.createElement("a");
    lien.href = URL.createObjectURL(new Blob([ecrireCsv(etat.dossiers)], { type: "text/csv;charset=utf-8" }));
    lien.download = "dossiers_mpr_a_jour.csv";
    lien.click();
    URL.revokeObjectURL(lien.href);
  }

  const equipe = useMemo(
    () => [...new Set(etat.dossiers.map((d) => d.charge_de_projets).filter(Boolean))].sort((a, b) => a.localeCompare(b, "fr")),
    [etat.dossiers],
  );
  const visibles = useMemo(
    () => etat.dossiers.filter((d) => !cp || (cp === SANS_CP ? !d.charge_de_projets : d.charge_de_projets === cp)),
    [etat.dossiers, cp],
  );
  const groupes = useMemo(() => actionsGroupees(visibles, etat.dateRef, etat.controles), [visibles, etat.dateRef, etat.controles]);
  const nbActions = groupes.reduce((n, g) => n + g.lignes.length, 0);
  const nbRetards = groupes.flatMap((g) => g.lignes).filter((l) => l.suivi.retard > 0).length;
  // En retard, mais sans action aujourd'hui : client contacté ou réponse envoyée à l'Anah il y a peu (seuils dans regles.ts).
  const nbAttente = visibles.filter((d) => (suivi(d, etat.dateRef)?.retard ?? 0) > 0).length - nbRetards;
  const soldes = groupes.filter((g) => g.type === "demander_solde" || g.type === "corriger_solde").flatMap((g) => g.lignes);
  const montantSoldes = soldes.reduce((n, l) => n + (l.dossier.montant_mpr_prevu ?? 0), 0);
  const dossierOuvert = etat.dossiers.find((d) => d.id_dossier === ouvert);

  return (
    <div
      className="min-h-dvh"
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes("Files")) return;
        e.preventDefault();
        setGlisse(true);
      }}
      onDragLeave={(e) => e.currentTarget === e.target && setGlisse(false)}
      onDrop={(e) => {
        e.preventDefault();
        setGlisse(false);
        importer(e.dataTransfer.files[0]);
      }}
    >
      <header className="bg-nuit text-white">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center gap-x-6 gap-y-3 px-5 pt-4">
          <p className="text-lg font-bold">Suivi MaPrimeRénov&apos;</p>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2 text-[15px]">
              <span className="hidden sm:inline">Dossiers de</span>
              <select
                aria-label="Chargé de projets"
                value={cp}
                onChange={(e) => garder(etat, e.target.value)}
                className="min-h-11 rounded-lg bg-jaune px-3 py-2 font-semibold text-nuit"
              >
                <option value="">Toute l&apos;équipe</option>
                {equipe.map((n) => <option key={n}>{n}</option>)}
                {etat.dossiers.some((d) => !d.charge_de_projets) && <option value={SANS_CP}>Personne (à attribuer)</option>}
              </select>
            </label>
            <button onClick={() => fichier.current?.click()} className="btn border border-white/40 text-white hover:border-white">
              Importer un CSV
            </button>
            <input
              ref={fichier}
              type="file"
              accept=".csv,text/csv"
              aria-label="Fichier CSV à importer"
              className="hidden"
              onChange={(e) => {
                importer(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </div>
          <nav className="-mb-px flex w-full gap-3 overflow-x-auto sm:gap-6" aria-label="Pages">
            {ONGLETS.map((o) => (
              <button
                key={o.id}
                onClick={() => setOnglet(o.id)}
                aria-current={onglet === o.id ? "page" : undefined}
                className={`whitespace-nowrap border-b-4 pb-3 pt-2 text-[13.5px] font-semibold sm:text-[15px] ${
                  onglet === o.id ? "border-jaune text-white" : "border-transparent text-white/75 hover:text-white"
                }`}
              >
                {o.nom}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-[1240px] px-5 pb-24 pt-8">
        {onglet === "jour" && (
          <>
            <h1 className="text-3xl font-bold leading-tight text-nuit sm:text-[2.1rem]">
              {nbActions === 0
                ? "Rien à faire aujourd'hui sur ces dossiers"
                : `${pluriel(nbActions, "dossier")} à faire avancer aujourd'hui${nbRetards ? `, dont ${nbRetards} en retard` : ""}`}
            </h1>
            <p className="mt-2 max-w-[70ch] text-[17px]">
              {soldes.length > 0
                ? `${pluriel(soldes.length, "chantier est terminé", "chantiers sont terminés")} sans demande de solde : ${euros(montantSoldes)} de prime à réclamer.`
                : `Sur ${pluriel(visibles.filter(estActif).length, "dossier en cours", "dossiers en cours")}.`}{" "}
              {nbAttente > 0 && `${pluriel(nbAttente, "autre dossier est", "autres dossiers sont")} en retard, mais on vient de contacter le client ou de répondre à l'Anah. `}
              <span className="text-sourdine">Situation au {dateFr(etat.dateRef)}, date de l&apos;export.</span>
            </p>
            <Aujourdhui dossiers={visibles} groupes={groupes} dateRef={etat.dateRef} montrerCp={!cp} ouvrir={ouvrir} />
          </>
        )}
        {onglet === "dossiers" && <TableDossiers dossiers={visibles} dateRef={etat.dateRef} ouvrir={ouvrir} exporter={exporter} />}
        {onglet === "fichier" && (
          <QualiteFichier
            etat={etat}
            ouvrir={ouvrir}
            recharger={() => {
              const avant = etat;
              garder(exemple(), "");
              setMessage({ texte: "Fichier d'exemple rechargé", avant });
            }}
          />
        )}
      </main>

      {dossierOuvert && (
        <Panneau
          key={dossierOuvert.id_dossier}
          dossier={dossierOuvert}
          dateRef={etat.dateRef}
          coches={etat.controles[dossierOuvert.id_dossier] ?? []}
          equipe={equipe}
          fermer={() => setOuvert(null)}
          modifier={(c, t) => modifier(dossierOuvert.id_dossier, c, t)}
          derniereEtape={etat.etapes?.[dossierOuvert.id_dossier]?.at(-1)?.texte ?? null}
          annulerEtape={() => annulerEtape(dossierOuvert.id_dossier)}
          cocher={(p) => cocher(dossierOuvert.id_dossier, p)}
          message={message && !message.erreur ? message.texte : null}
          annuler={message?.avant ? () => { garder(message.avant!); setMessage(null); } : null}
        />
      )}

      {message && !dossierOuvert && (
        <div
          role={message.erreur ? "alert" : "status"}
          className={`fixed bottom-5 left-1/2 z-20 flex w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-4 rounded-xl px-5 py-3 text-[15px] font-medium text-white ${message.erreur ? "bg-retard" : "bg-nuit"}`}
        >
          {message.texte}
          {message.avant && (
            <button className="font-bold text-jaune underline" onClick={() => { garder(message.avant!); setMessage(null); }}>
              Annuler
            </button>
          )}
        </div>
      )}
      {glisse && (
        <div className="pointer-events-none fixed inset-0 z-30 grid place-items-center bg-nuit/80 text-2xl font-bold text-white">
          Déposez le fichier CSV ici
        </div>
      )}
    </div>
  );
}
