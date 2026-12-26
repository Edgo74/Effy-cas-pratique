"use client";

import { CLE_SAUVEGARDE } from "@/lib/sauvegarde";

export default function Erreur() {
  return (
    <main className="mx-auto max-w-xl px-5 py-24">
      <h1 className="text-3xl font-bold text-nuit">L&apos;outil n&apos;a pas pu s&apos;afficher</h1>
      <p className="mt-3 text-[17px]">
        Rechargez la page. Si le problème revient, repartez du fichier d&apos;exemple : les modifications faites dans ce navigateur seront perdues.
      </p>
      <div className="mt-6 flex flex-wrap gap-2">
        <button className="btn-fort" onClick={() => location.reload()}>Recharger la page</button>
        <button className="btn-doux" onClick={() => { localStorage.removeItem(CLE_SAUVEGARDE); location.reload(); }}>
          Repartir du fichier d&apos;exemple
        </button>
      </div>
    </main>
  );
}
