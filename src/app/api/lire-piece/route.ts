import { CONSIGNE_LECTURE, SCHEMA_LECTURE, estLecture } from "@/lib/lecture";

/**
 * Seul point du site qui parle à l'extérieur : il envoie UN document à l'IA et renvoie ce qu'elle a lu.
 * Il ne reçoit jamais les données du dossier et ne garde rien.
 */
export const maxDuration = 30;

const MODELE = process.env.OPENAI_MODEL || "gpt-5.4-mini";
const TAILLE_MAX = 4_200_000;
const LECTURES_PAR_MINUTE = 40;

// Frein simple, propre à chaque instance du serveur. Le vrai plafond est la limite de dépense chez OpenAI.
const passages = new Map<string, number[]>();
function tropDeLectures(ip: string): boolean {
  const maintenant = Date.now();
  if (passages.size > 5000) passages.clear();
  const recents = (passages.get(ip) ?? []).filter((t) => maintenant - t < 60_000);
  passages.set(ip, [...recents, maintenant]);
  return recents.length >= LECTURES_PAR_MINUTE;
}

const erreur = (texte: string, status: number) => Response.json({ erreur: texte }, { status });

export async function POST(req: Request) {
  if (req.headers.get("sec-fetch-site") !== "same-origin") return erreur("Accès refusé.", 403);
  const cle = process.env.OPENAI_API_KEY;
  if (!cle) return erreur("La lecture par IA n'est pas configurée.", 503);
  if (Number(req.headers.get("content-length") ?? 0) > TAILLE_MAX) return erreur("Document trop lourd (3 Mo maximum).", 413);
  if (tropDeLectures(req.headers.get("x-forwarded-for")?.split(",")[0] ?? "local")) return erreur("Trop de lectures d'affilée. Réessayez dans une minute.", 429);

  const document = await req.text();
  if (document.length > TAILLE_MAX) return erreur("Document trop lourd (3 Mo maximum).", 413);
  const type = /^data:(image\/(?:jpeg|png|webp)|application\/pdf);base64,[A-Za-z0-9+/=]+$/.exec(document)?.[1];
  if (!type) return erreur("Format non accepté. Utilisez une photo ou un PDF.", 415);

  try {
    const rep = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${cle}` },
      signal: AbortSignal.timeout(20_000),
      body: JSON.stringify({
        model: MODELE,
        store: false,
        reasoning: { effort: "low" },
        max_output_tokens: 3000,
        instructions: CONSIGNE_LECTURE,
        input: [{
          role: "user",
          content: [type === "application/pdf"
            ? { type: "input_file", filename: "document.pdf", file_data: document }
            : { type: "input_image", image_url: document, detail: "high" }],
        }],
        text: { format: { type: "json_schema", name: "lecture", strict: true, schema: SCHEMA_LECTURE } },
      }),
    });
    if (!rep.ok) {
      console.error("Lecture IA refusée", rep.status);
      return erreur("L'IA ne répond pas.", 502);
    }
    const json = (await rep.json()) as { output?: { type: string; content?: { type: string; text?: string }[] }[] };
    const texte = json.output?.flatMap((o) => o.content ?? []).find((c) => c.type === "output_text")?.text;
    const lecture: unknown = JSON.parse(texte ?? "null");
    if (!estLecture(lecture)) return erreur("L'IA n'a pas réussi à lire ce document.", 502);
    return Response.json(lecture);
  } catch (e) {
    console.error("Lecture IA en échec", (e as Error).name);
    return erreur("L'IA ne répond pas.", 504);
  }
}
