import type { PointAuto } from "@/lib/analyse";
import type { Verdict } from "@/lib/lecture";
import type { PointManuel } from "@/lib/regles";

const ETATS: Record<Verdict["etat"], [string, string]> = {
  conforme: ["Conforme", "bg-ok-pale text-ok"],
  probleme: ["À corriger", "bg-retard-pale text-retard"],
  a_verifier: ["À vérifier", "bg-jaune-pale text-nuit"],
};

export default function Controle({ auto, manuels, coches, cocher, avis }: {
  auto: PointAuto[];
  manuels: PointManuel[];
  coches: string[];
  cocher: (points: string[]) => void;
  /** Résultat de la comparaison des pièces lues. Il conseille, il ne coche jamais. */
  avis: Record<string, Verdict> | null;
}) {
  const conformes = avis ? manuels.filter((p) => avis[p.id]?.etat === "conforme" && !coches.includes(p.id)).map((p) => p.id) : [];
  return (
    <>
    <ul className="divide-y divide-trait border-y border-trait text-[15px]">
      {auto.map((p) => (
        <li key={p.libelle} className="grid grid-cols-[1fr_auto] gap-x-4 py-2.5">
          <span>
            <span className="font-medium text-nuit">{p.libelle}</span>
            <span className="block text-sm">{p.detail}</span>
          </span>
          <span className={`self-center rounded-md px-2.5 py-1 text-sm font-semibold ${p.ok ? "bg-ok-pale text-ok" : "bg-retard-pale text-retard"}`}>
            {p.ok ? "Conforme" : "À corriger"}
          </span>
        </li>
      ))}
      {manuels.map((p) => (
        <li key={p.id}>
          <label className="grid grid-cols-[auto_1fr] gap-x-3 py-2.5">
            <input type="checkbox" className="mt-1 size-4" checked={coches.includes(p.id)} onChange={() => cocher([p.id])} />
            <span>
              <span className="font-medium text-nuit">{p.libelle}</span>
              <span className="block text-sm text-sourdine">{p.cause}</span>
              {avis?.[p.id] && (
                <span className="mt-1.5 block text-sm text-encre">
                  <span className={`mr-2 inline-block rounded-md px-2 py-0.5 font-semibold ${ETATS[avis[p.id].etat][1]}`}>{ETATS[avis[p.id].etat][0]}</span>
                  {avis[p.id].texte}
                </span>
              )}
            </span>
          </label>
        </li>
      ))}
    </ul>
    {conformes.length > 0 && (
      <button className="btn-doux mt-3" onClick={() => cocher(conformes)}>
        {conformes.length === 1 ? "Cocher le point conforme" : `Cocher les ${conformes.length} points conformes`}
      </button>
    )}
    </>
  );
}
