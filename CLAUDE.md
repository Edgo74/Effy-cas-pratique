# Suivi MaPrimeRénov' (cas pratique Effy Rénov)

Outil web pour un chargé de projets : où en est chaque dossier, lesquels sont en retard, quoi faire aujourd'hui.
Les données sont fictives, fournies avec le cas. N'ajouter que des données inventées, jamais de vraies données personnelles.

## Avec qui tu travailles
Adam. Répondre en français simple et court. Expliquer chaque choix : Adam présente l'outil et doit pouvoir le modifier en direct.
Pour une modification en direct : la plus petite possible, puis tests et build, puis dire quel fichier a changé et pourquoi.

## Commandes
- `npm install` puis `npm run dev` : http://localhost:3000
- `npm test`, `npm run lint`, `npm run build` : à lancer avant chaque push
- Une fois le dépôt relié à Vercel, chaque push sur `main` met le site à jour

## Où se trouve quoi
- `src/lib/regles.ts` : TOUTES les règles métier (délais normaux, seuils, ordre des actions, points de contrôle). Commencer ici.
- `src/lib/analyse.ts` : calcule étape, retard et action du jour
- `src/lib/import.ts` : lit et nettoie le CSV, liste les anomalies, export
- `src/lib/relance.ts` : textes des e-mails et SMS
- `src/lib/effy.test.ts` : tests sur le vrai fichier du cas
- `src/components/Outil.tsx` : état général, import, sauvegarde. Les autres composants affichent.
- `data/` : CSV et dictionnaire fournis. Ne pas modifier.

## Choix
- Pas de serveur ni de base : le CSV importé reste dans le navigateur (localStorage). Limite : rien n'est partagé entre collègues.
- Date de référence = date la plus récente du fichier (30/11/2026), sinon tout paraîtrait en retard.
- Retard = jours dans l'étape moins le délai normal.
- Doublons repérés par numéro de dossier, jamais par nom : il y a des homonymes.
- L'outil n'envoie rien : il prépare la relance, la personne relit et envoie.
- Fonction principale : le contrôle avant la demande de solde. Dans le fichier, un solde renvoyé prend 88 jours au lieu de 57,5 (9 cas seulement, donc ordre de grandeur).

## Modifications faciles à montrer
- Relancer après 5 jours : `RELANCER_APRES_JOURS` dans `regles.ts`
- Appeler dès 3 relances : `APPELER_APRES_RELANCES`
- Ajouter un point de contrôle : une ligne dans `CONTROLE_SOLDE`
- Ajouter une colonne : `src/components/TableDossiers.tsx`
