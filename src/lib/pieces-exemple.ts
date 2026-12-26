/** Documents inventés pour la démonstration (images dans public/pieces). */
export type Lot = { nom: string; fichiers: string[] };

export const LOTS_EXEMPLE: Record<string, Lot[]> = {
  "MPR-2026-0201": [
    { nom: "Pièces d'exemple reçues", fichiers: ["0201-devis", "0201-facture", "0201-avis-flou", "0201-mandat-non-signe"] },
    { nom: "Pièces d'exemple corrigées", fichiers: ["0201-devis", "0201-facture-corrigee", "0201-avis", "0201-mandat"] },
  ],
  "MPR-2026-0106": [
    { nom: "Pièces d'exemple reçues", fichiers: ["0106-devis", "0106-audit", "0106-avis", "0106-mandat-incomplet"] },
    { nom: "Pièces d'exemple corrigées", fichiers: ["0106-devis-corrige", "0106-audit", "0106-avis", "0106-mandat"] },
  ],
};
