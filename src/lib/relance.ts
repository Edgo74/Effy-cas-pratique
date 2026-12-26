import { CONSIGNES_PIECES } from "./regles";
import type { Dossier } from "./types";

const consigne = (piece: string) => CONSIGNES_PIECES[piece] ?? piece;

export function objetRelance(d: Dossier): string {
  const n = d.pieces_manquantes.length;
  return `Votre dossier MaPrimeRénov' ${d.id_dossier} : il manque ${n > 1 ? `${n} documents` : "un document"}`;
}

export function emailRelance(d: Dossier): string {
  const seul = d.pieces_manquantes.length === 1;
  return `Bonjour ${d.client},

Votre demande MaPrimeRénov' est presque prête. Pour la déposer, il nous manque ${seul ? "un seul document" : "ces documents"} :

${d.pieces_manquantes.map((p) => `- ${consigne(p)}`).join("\n")}

Une photo prise avec votre téléphone suffit : posez le document à plat, avec les quatre coins visibles et le texte bien net.

Vous pouvez répondre directement à cet e-mail avec ${seul ? "le document" : "les documents"} en pièce jointe. Tant que le dossier n'est pas déposé, l'Anah ne peut pas l'étudier et le chantier ne peut pas démarrer.

Si quelque chose vous bloque, dites-le-moi et je vous appelle.

Bien cordialement,
${d.charge_de_projets || "L'équipe"}
Effy Rénov`;
}

export function smsRelance(d: Dossier): string {
  return `Bonjour, ${d.charge_de_projets || "l'équipe"} d'Effy Rénov. Pour déposer votre dossier MaPrimeRénov', il nous manque : ${d.pieces_manquantes.join(", ")}. Une photo nette, à plat, suffit. Un souci ? Répondez-moi et je vous appelle.`;
}

/** Un e-mail avec un accent n'arrive pas dans la plupart des messageries. */
export function emailValide(email: string): boolean {
  return /^[\x21-\x7e]+@[\x21-\x7e]+\.[a-z]{2,}$/i.test(email);
}
