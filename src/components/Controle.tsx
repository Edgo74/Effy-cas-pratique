import type { PointAuto } from "@/lib/analyse";
import type { PointManuel } from "@/lib/regles";

export default function Controle({ auto, manuels, coches, cocher }: {
  auto: PointAuto[];
  manuels: PointManuel[];
  coches: string[];
  cocher: (id: string) => void;
}) {
  return (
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
            <input type="checkbox" className="mt-1 size-4" checked={coches.includes(p.id)} onChange={() => cocher(p.id)} />
            <span>
              <span className="font-medium text-nuit">{p.libelle}</span>
              <span className="block text-sm text-sourdine">{p.cause}</span>
            </span>
          </label>
        </li>
      ))}
    </ul>
  );
}
