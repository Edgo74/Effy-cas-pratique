import { useState } from "react";
import { pluriel } from "@/lib/dates";
import { APPELER_APRES_RELANCES } from "@/lib/regles";
import { emailRelance, emailValide, objetRelance, smsRelance } from "@/lib/relance";
import type { Dossier } from "@/lib/types";

export default function Relance({ dossier: d, envoyee }: { dossier: Dossier; envoyee: () => void }) {
  const [canal, setCanal] = useState<"email" | "sms">("email");
  const [textes, setTextes] = useState({ email: emailRelance(d), sms: smsRelance(d) });
  const [copie, setCopie] = useState<"non" | "oui" | "echec">("non");
  const texte = textes[canal];
  const email = emailValide(d.email);

  return (
    <section>
      <h3 className="text-lg font-bold text-nuit">Relancer le client</h3>
      {d.nb_relances_client >= APPELER_APRES_RELANCES && (
        <p className="mt-2 rounded-lg bg-jaune-pale px-4 py-3 text-[15px] text-nuit">
          <b>Appelez plutôt {d.client}{d.telephone ? <> au <span className="whitespace-nowrap">{d.telephone}</span></> : " (téléphone absent du dossier)"}.</b>{" "}
          Déjà {pluriel(d.nb_relances_client, "relance")}. Demandez ce qui bloque, puis envoyez le message ci-dessous pour confirmer.
        </p>
      )}
      <div className="mt-3 flex gap-5" role="group" aria-label="Type de message">
        {(["email", "sms"] as const).map((c) => (
          <button
            key={c}
            aria-pressed={canal === c}
            onClick={() => { setCanal(c); setCopie("non"); }}
            className={`min-h-11 border-b-2 px-1 text-[15px] font-semibold ${canal === c ? "border-nuit text-nuit" : "border-transparent text-sourdine"}`}
          >
            {c === "email" ? "E-mail" : "SMS"}
          </button>
        ))}
      </div>
      {canal === "email" && !email && (
        <p className="mt-2 text-[15px] font-semibold text-retard">L&apos;adresse {d.email || "e-mail"} est {d.email ? "incorrecte" : "absente"}. Corrigez-la dans le CRM ou passez par SMS.</p>
      )}
      {canal === "email" && <p className="mt-2 text-[15px]"><span className="text-sourdine">Objet :</span> {objetRelance(d)}</p>}
      <textarea
        aria-label="Message au client"
        rows={canal === "email" ? 14 : 5}
        className="champ mt-2 leading-relaxed"
        value={texte}
        onChange={(e) => { setTextes({ ...textes, [canal]: e.target.value }); setCopie("non"); }}
      />
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          className="btn-fort"
          onClick={() => navigator.clipboard.writeText(texte).then(() => setCopie("oui"), () => setCopie("echec"))}
        >
          {copie === "oui" ? "Message copié" : "Copier le message"}
        </button>
        {canal === "email" && email && (
          <a className="btn-doux" href={`mailto:${d.email}?subject=${encodeURIComponent(objetRelance(d))}&body=${encodeURIComponent(texte)}`}>
            Ouvrir dans la messagerie
          </a>
        )}
        <button className="btn-doux" onClick={envoyee}>J&apos;ai relancé le client</button>
      </div>
      {copie === "echec" && <p className="mt-2 text-[15px] text-retard">Le navigateur bloque la copie. Sélectionnez le texte à la main.</p>}
    </section>
  );
}
