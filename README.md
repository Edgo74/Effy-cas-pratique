# Suivi MaPrimeRénov'

Outil de suivi des dossiers pour les chargés de projets : retards, actions du jour, contrôle avant la demande de solde et relances clients.

Avant un dépôt ou une demande de solde, une IA peut lire les pièces. Elle recopie seulement ce qui est écrit : la comparaison est faite par le code, et la personne valide.

```
npm install
npm run dev
npm test
```

Pour la lecture des pièces, créer `.env.local` avec `OPENAI_API_KEY=...`. Sans clé, tout le reste marche et les points se cochent à la main.

Next.js, sans base de données : le CSV importé reste dans le navigateur. Seuls les documents soumis à la lecture par IA sont envoyés à OpenAI, sans être conservés par l'outil. Les données et les documents d'exemple sont fictifs.
Les règles métier sont dans `src/lib/regles.ts`.
