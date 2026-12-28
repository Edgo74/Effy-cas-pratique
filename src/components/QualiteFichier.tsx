import { dateFr, pluriel } from "@/lib/dates";
import type { Import } from "@/lib/import";
import type { Anomalie } from "@/lib/types";

const NIVEAUX: { id: Anomalie["niveau"]; titre: string }[] = [
  { id: "a_traiter", titre: "À corriger dans le CRM" },
  { id: "corrige", titre: "Réglé automatiquement" },
  { id: "info", titre: "À savoir" },
];

/** Numéros affichés par anomalie, pour rester lisible et rapide sur un gros fichier. */
const NUMEROS_MAX = 60;

export default function QualiteFichier({ etat, ouvrir, recharger }: {
  etat: Import & { nomFichier: string };
  ouvrir: (id: string) => void;
  recharger: () => void;
}) {
  const client = new Map(etat.dossiers.map((d) => [d.id_dossier, d.client]));
  return (
    <>
      <div className="flex flex-wrap items-start gap-4">
        <div className="mr-auto">
          <h1 className="text-3xl font-bold text-nuit">Ce que l&apos;import a trouvé</h1>
          <p className="mt-2 max-w-[70ch] text-[17px]">
            {etat.nomFichier} : {pluriel(etat.lignes, "ligne lue", "lignes lues")}, {pluriel(etat.dossiers.length, "dossier gardé", "dossiers gardés")}.
            Les retards sont calculés au {dateFr(etat.dateRef)}, la date la plus récente du fichier.
          </p>
        </div>
        <button className="btn-doux" onClick={recharger}>Recharger le fichier d&apos;exemple</button>
      </div>
      {etat.anomalies.length === 0 && <p className="mt-8 text-[17px]">Aucune anomalie dans ce fichier.</p>}
      {NIVEAUX.map(({ id, titre }) => {
        const liste = etat.anomalies.filter((a) => a.niveau === id);
        if (!liste.length) return null;
        return (
          <section key={id} className="mt-9">
            <h2 className="text-xl font-bold text-nuit">{titre}</h2>
            <ul className="mt-3 divide-y divide-trait border-y border-trait bg-white">
              {liste.map((a) => (
                <li key={a.titre} className="grid gap-x-8 gap-y-2 px-4 py-4 md:grid-cols-[1fr_1.1fr]">
                  <div>
                    <h3 className="font-semibold text-nuit">
                      {a.titre} {a.dossiers.length > 0 && <span className="font-medium text-sourdine">({a.dossiers.length})</span>}
                    </h3>
                    <p className="text-[15px]">{a.explication}</p>
                  </div>
                  <div className="flex flex-wrap content-start gap-x-4 gap-y-1">
                    {a.dossiers.slice(0, NUMEROS_MAX).map((d) => (
                      <button key={d} onClick={() => ouvrir(d)} className="text-[15px] text-nuit min-h-8 underline decoration-[#a9a9c0] underline-offset-4 hover:decoration-nuit">
                        {client.get(d)} ({d})
                      </button>
                    ))}
                    {a.dossiers.length > NUMEROS_MAX && <span className="py-1 text-[15px]">et {a.dossiers.length - NUMEROS_MAX} autres</span>}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </>
  );
}
