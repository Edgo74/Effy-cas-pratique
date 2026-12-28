/** Documents inventés pour la démonstration (images dans public/pieces). */
export type Lot = { nom: string; fichiers: string[] };

export const LOTS_EXEMPLE: Record<string, Lot[]> = {
  "MPR-2026-0201": [
    { nom: "Démo : 1er envoi du client", fichiers: ["0201-devis", "0201-facture", "0201-avis-flou", "0201-mandat-non-signe"] },
    { nom: "Démo : 2e envoi, papiers refaits", fichiers: ["0201-devis", "0201-facture-corrigee", "0201-avis", "0201-mandat"] },
  ],
  "MPR-2026-0106": [
    { nom: "Démo : 1er envoi du client", fichiers: ["0106-devis", "0106-audit", "0106-avis", "0106-mandat-incomplet"] },
    { nom: "Démo : 2e envoi, papiers refaits", fichiers: ["0106-devis-corrige", "0106-audit", "0106-avis", "0106-mandat"] },
  ],
};
