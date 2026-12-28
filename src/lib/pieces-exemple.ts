/** Documents inventés pour la démonstration (images dans public/pieces). */
export type Lot = { nom: string; fichiers: string[] };

export const LOTS_EXEMPLE: Record<string, Lot[]> = {
  "MPR-2026-0201": [
    { nom: "Démo : premières pièces", fichiers: ["0201-devis", "0201-facture", "0201-avis-flou", "0201-mandat-non-signe"] },
    { nom: "Démo : pièces refaites", fichiers: ["0201-devis", "0201-facture-corrigee", "0201-avis", "0201-mandat"] },
  ],
  "MPR-2026-0106": [
    { nom: "Démo : premières pièces", fichiers: ["0106-devis", "0106-audit", "0106-avis", "0106-mandat-incomplet"] },
    { nom: "Démo : pièces refaites", fichiers: ["0106-devis-corrige", "0106-audit", "0106-avis", "0106-mandat"] },
  ],
};
