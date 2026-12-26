# Suivi MaPrimeRénov' (cas pratique Effy Rénov)

Outil web pour un chargé de projets : où en est chaque dossier, lesquels sont en retard, quoi faire aujourd'hui.
Les données sont fictives, fournies avec le cas. N'ajouter que des données inventées, jamais de vraies données personnelles.

## Façon de travailler
Répondre en français simple et court. Expliquer chaque choix.
Faire la plus petite modification possible, lancer tests et build, puis dire quel fichier a changé et pourquoi.

## Commandes
- `npm install` puis `npm run dev` : http://localhost:3000
- `npm test`, `npm run lint`, `npm run build` : à lancer avant chaque push
- Une fois le dépôt relié à Vercel, chaque push sur `main` met le site à jour

## Où se trouve quoi
- `src/lib/regles.ts` : TOUTES les règles métier (délais normaux, seuils, ordre des actions, points de contrôle). Commencer ici.
- `src/lib/analyse.ts` : calcule étape, retard et action du jour
- `src/lib/import.ts` : lit et nettoie le CSV, liste les anomalies, export
- `src/lib/relance.ts` : textes des e-mails et SMS
- `src/lib/lecture.ts` : ce que l'IA doit lire (consigne, format) et comparaison des pièces par du code
- `src/app/api/lire-piece/route.ts` : appel à OpenAI, clé `OPENAI_API_KEY` côté serveur seulement
- `src/components/LecturePieces.tsx` : ajout des documents et résultat. Exemples : `public/pieces/`, liste dans `src/lib/pieces-exemple.ts`
- `src/lib/effy.test.ts` : tests sur le vrai fichier du cas
- `src/components/Outil.tsx` : état général, import, sauvegarde. Les autres composants affichent.
- `data/` : CSV et dictionnaire fournis. Ne pas modifier.

## Choix
- Pas de base de données : le CSV importé reste dans le navigateur (localStorage). Limite : rien n'est partagé entre collègues.
- Date de référence = date la plus récente du fichier (30/11/2026), sinon tout paraîtrait en retard. Les dates futures sont ignorées.
- Retard = jours dans l'étape moins le délai normal.
- Doublons repérés par numéro de dossier, jamais par nom : il y a des homonymes.
- L'IA lit un document à la fois et recopie. Elle ne reçoit pas le dossier, ne compare pas, ne coche rien. Si elle ne répond pas, on coche à la main (ou lecture enregistrée pour les exemples, signalée à l'écran).
- En production : hébergeur européen avec contrat et sans conservation, ou modèle sur les serveurs d'Effy. OpenAI convient ici car tous les documents sont inventés.
- L'outil n'envoie aucun message au client : il prépare la relance, la personne relit et envoie.
- Fonction principale : le contrôle avant la demande de solde. Dans le fichier, un solde renvoyé prend 88 jours au lieu de 57,5 (9 cas seulement, donc ordre de grandeur).

## Réglages courants
- Relancer après 5 jours : `RELANCER_APRES_JOURS` dans `regles.ts`
- Appeler dès 3 relances : `APPELER_APRES_RELANCES`
- Ajouter un point de contrôle : une ligne dans `CONTROLE_SOLDE`
- Ajouter une colonne : `src/components/TableDossiers.tsx`
