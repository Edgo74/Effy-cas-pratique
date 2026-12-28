import { useRef, useState, type Dispatch, type SetStateAction } from "react";
import { dateFr, euros, pluriel } from "@/lib/dates";
import { NOMS_PIECE, estLecture, type LecturePiece, type Verdict } from "@/lib/lecture";
import enregistrees from "@/lib/lectures-enregistrees.json";
import { LOTS_EXEMPLE } from "@/lib/pieces-exemple";

export type Piece = {
  id: string;
  nom: string;
  /** Adresse de l'image, ou document complet au format « data: ». */
  source: string;
  /** Nom du document d'exemple, s'il en est un. */
  exemple?: string;
  lecture?: LecturePiece;
  erreur?: string;
  enregistree?: boolean;
};

const PDF_MAX = 3_000_000;
const COTE_MAX = 1800;

const enTexte = (b: Blob) =>
  new Promise<string>((ok, non) => {
    const l = new FileReader();
    l.onload = () => ok(l.result as string);
    l.onerror = non;
    l.readAsDataURL(b);
  });

/** Une photo de téléphone est réduite avant l'envoi. Un PDF part tel quel. */
async function preparer(f: File): Promise<string> {
  if (f.type === "application/pdf") {
    if (f.size > PDF_MAX) throw new Error("PDF trop lourd (3 Mo maximum).");
    return enTexte(f);
  }
  const image = await createImageBitmap(f).catch(() => {
    throw new Error("Format non accepté. Utilisez une photo JPG ou PNG, ou un PDF.");
  });
  const echelle = Math.min(1, COTE_MAX / Math.max(image.width, image.height));
  const toile = document.createElement("canvas");
  toile.width = Math.round(image.width * echelle);
  toile.height = Math.round(image.height * echelle);
  const ctx = toile.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, toile.width, toile.height);
  ctx.drawImage(image, 0, 0, toile.width, toile.height);
  return toile.toDataURL("image/jpeg", 0.85);
}

async function lire(source: string): Promise<Pick<Piece, "lecture" | "erreur">> {
  try {
    const corps = source.startsWith("data:") ? source : await enTexte(await (await fetch(source)).blob());
    const rep = await fetch("/api/lire-piece", { method: "POST", headers: { "content-type": "text/plain" }, body: corps });
    const json = await rep.json();
    return rep.ok && estLecture(json) ? { lecture: json } : { erreur: json?.erreur ?? "L'IA ne répond pas." };
  } catch {
    return { erreur: "La lecture n'a pas abouti." };
  }
}

function resume(l: LecturePiece): string {
  if (!l.lisible) return "Illisible";
  return [
    l.nom,
    [l.rue, l.ville].filter(Boolean).join(", "),
    l.date && dateFr(l.date),
    l.montant_ttc !== null && euros(l.montant_ttc, 2),
    l.type === "mandat" && (l.signature_presente ? "signature visible" : "pas de signature"),
  ].filter(Boolean).join(" ; ");
}

let numero = 0;

export default function LecturePieces({ dossier, pieces, setPieces, avis }: {
  dossier: string;
  pieces: Piece[];
  setPieces: Dispatch<SetStateAction<Piece[]>>;
  avis: Record<string, Verdict> | null;
}) {
  const fichier = useRef<HTMLInputElement>(null);
  const [agrandie, setAgrandie] = useState<string | null>(null);
  const lots = LOTS_EXEMPLE[dossier] ?? [];
  const nb = (etat: Verdict["etat"]) => Object.values(avis ?? {}).filter((v) => v.etat === etat).length;
  const secours = pieces.some((p) => p.erreur && p.exemple);
  const enCours = pieces.filter((p) => !p.lecture && !p.erreur).length;

  const changer = (id: string, c: Partial<Piece>) => setPieces((l) => l.map((p) => (p.id === id ? { ...p, ...c } : p)));

  async function lancer(p: Piece) {
    changer(p.id, { erreur: undefined });
    changer(p.id, await lire(p.source));
  }

  function chargerLot(fichiers: string[]) {
    const nouvelles = fichiers.map((f): Piece => ({ id: `p${++numero}`, nom: f, source: `/pieces/${f}.jpg`, exemple: f }));
    setAgrandie(null);
    setPieces(nouvelles);
    nouvelles.forEach(lancer);
  }

  async function ajouter(fichiers: File[]) {
    for (const f of fichiers) {
      const piece: Piece = { id: `p${++numero}`, nom: f.name, source: "" };
      setPieces((l) => [piece, ...l]);
      preparer(f).then(
        (source) => {
          changer(piece.id, { source });
          lancer({ ...piece, source });
        },
        (e: Error) => changer(piece.id, { erreur: e.message }),
      );
    }
  }

  return (
    <div
      className="mb-5 rounded-xl bg-fond px-5 py-4"
      onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); }}
      onDrop={(e) => { e.preventDefault(); e.stopPropagation(); ajouter([...e.dataTransfer.files]); }}
    >
      <h4 className="font-bold text-nuit">Faire lire les pièces par l&apos;IA</h4>
      <p className="text-[15px]">L&apos;IA lit les documents. L&apos;outil les compare. Vous décidez.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {lots.map((lot) => (
          <button key={lot.nom} className="btn-doux" disabled={enCours > 0} onClick={() => chargerLot(lot.fichiers)}>{lot.nom}</button>
        ))}
        <button className="btn-doux" onClick={() => fichier.current?.click()}>Ajouter mes documents</button>
        <input
          ref={fichier}
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp,application/pdf"
          aria-label="Documents à faire lire"
          className="hidden"
          onChange={(e) => {
            ajouter([...(e.target.files ?? [])]);
            e.target.value = "";
          }}
        />
      </div>
      <p className="mt-3 text-[15px] font-medium text-nuit">
        {lots.length > 0 && "Documents inventés pour la démo. "}L&apos;outil lit les pièces, il ne les modifie jamais.
      </p>
      <p className="mt-1 text-sm text-sourdine">
        N&apos;ajoutez aucun vrai document personnel : les pièces sont envoyées à OpenAI pour la lecture. L&apos;outil n&apos;en garde aucune copie.
      </p>

      <p role="status" className="sr-only">
        {pieces.length > 0 && (enCours ? `Lecture de ${enCours} documents` : "Lecture terminée")}
      </p>
      {pieces.length > 0 && (
        <ul className="mt-3 divide-y divide-trait border-t border-trait">
          {pieces.map((p, i) => {
            const image = p.source && !p.source.startsWith("data:application/pdf");
            const nom = p.lecture ? NOMS_PIECE[p.lecture.type] : p.exemple ? "Document" : p.nom;
            const remplacee = p.lecture && p.lecture.type !== "autre" && pieces.slice(0, i).some((x) => x.lecture?.type === p.lecture!.type);
            return (
              <li key={p.id} className="py-2.5">
                <div className="grid grid-cols-[44px_1fr] items-center gap-x-3">
                  {image ? (
                    <button
                      onClick={() => setAgrandie(agrandie === p.id ? null : p.id)}
                      aria-expanded={agrandie === p.id}
                      aria-label={`${agrandie === p.id ? "Réduire" : "Agrandir"} : ${nom}`}
                      className="h-14 w-11 overflow-hidden rounded border border-trait bg-white hover:border-nuit"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={p.source} alt="" className="size-full object-cover object-top" />
                    </button>
                  ) : (
                    <span className="grid h-14 w-11 place-items-center rounded border border-trait bg-white text-xs font-semibold">
                      {p.source ? "PDF" : ""}
                    </span>
                  )}
                  <div className="min-w-0 text-sm">
                    <p className="break-words text-[15px] font-semibold text-nuit">{nom}</p>
                    {p.lecture && <p className={`break-words ${p.lecture.lisible ? "" : "font-semibold text-retard"}`}>{resume(p.lecture)}</p>}
                    {p.enregistree && <p className="text-sourdine">Lecture enregistrée le 26/12/2026 (l&apos;IA ne répond pas)</p>}
                    {remplacee && <p className="text-sourdine">Non utilisé : un document du même type est au-dessus</p>}
                    {!p.lecture && !p.erreur && <p className="animate-pulse text-sourdine motion-reduce:animate-none">Lecture en cours</p>}
                    {p.erreur && <p className="text-retard">{p.erreur} Cochez les points à la main, ou réessayez.</p>}
                  </div>
                </div>
                {p.erreur && p.source && (
                  <button className="btn-doux ml-14 mt-2" onClick={() => lancer(p)}>Réessayer</button>
                )}
                {agrandie === p.id && image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.source} alt={`${nom}, document complet`} className="mt-3 w-full rounded border border-trait" />
                )}
              </li>
            );
          })}
        </ul>
      )}
      {secours && (
        <button
          className="btn-doux"
          onClick={() => setPieces((l) => l.map((p) => (p.erreur && p.exemple
            ? { ...p, erreur: undefined, enregistree: true, lecture: (enregistrees as Record<string, unknown>)[p.exemple] as LecturePiece }
            : p)))}
        >
          Utiliser les lectures enregistrées
        </button>
      )}
      {avis && (
        <p className="border-t border-trait pt-3 text-[15px] font-semibold text-nuit">
          {[
            nb("probleme") > 0 && `${pluriel(nb("probleme"), "point")} à corriger`,
            nb("a_verifier") > 0 && `${pluriel(nb("a_verifier"), "point")} à vérifier`,
            nb("conforme") > 0 && pluriel(nb("conforme"), "point conforme", "points conformes"),
          ].filter(Boolean).join(", ")}. Détail ci-dessous.
        </p>
      )}
    </div>
  );
}
