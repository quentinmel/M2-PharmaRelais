# Front PharmaRelais / MediSlot

## Démarrage

Node.js 18 ou plus est requis.

```sh
npm install
npm run dev
```

Le front utilise le proxy Vite pour joindre les API; il n'appelle pas directement Prism.
Le serveur Vite et son mode preview posent une CSP sans script/style inline. En déploiement,
le serveur HTTP doit appliquer les mêmes en-têtes de sécurité et réécrire les routes de l'app
vers `index.html`.

## Mocks API

Dans deux terminaux séparés :

```sh
npx @stoplight/prism-cli mock -p 4010 pharmarelais-comptoir.openapi.json
npx @stoplight/prism-cli mock -p 4012 medislot-medecin.openapi.json
```

Écrans disponibles :

- `/comptoir` : recherche d'ordonnance;
- `/comptoir/ordonnance` : écran accessible après recherche, avec état conservé en mémoire;
- `/medecin/ordonnances` : suivi et annulation.

L'écran 4 retourne au comptoir après rechargement, sans placer l'identifiant de l'ordonnance dans l'URL.
Les sessions sont fournies par le back; pour le mock local seulement, le cookie `SESSION` ou `SESSION_PRO` peut être ajouté depuis la console du navigateur.

## Vérification

```sh
npm test
npm run build
```
