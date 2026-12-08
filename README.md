# Front PharmaRelais / MediSlot

## Démarrage

Node.js 18 ou plus est requis.

```sh
npm install
npm run dev
```

Le front utilise le proxy Vite pour joindre l'API sur le port 4010. Il n'appelle pas Prism.
Le serveur Vite et son mode preview posent une CSP sans script/style inline. En déploiement,
le serveur HTTP doit appliquer les mêmes en-têtes de sécurité et réécrire les routes de l'app
vers `index.html`.

## API

Dans un terminal :

```sh
npm run server
```

Puis `npm run dev` dans un autre. Le serveur garde les ordonnances en mémoire.

Cookies, une fois dans la console du navigateur :

```js
document.cookie = "SESSION=essai; path=/"
document.cookie = "SESSION_PRO=essai; path=/"
```

`SESSION=preparateur` ouvre le comptoir en tant que Léo Garcia. `SESSION=essai` est Nadia Benali, pharmacienne.

Codes : `K7QM3XWP9TDA` (Camille, à délivrer), `M4RN7B2K8QWP` (Hugo, renouvellement trop tôt), `YN5F3R2D7HQA` (Yanis, en attente), `N3S8M2C4H6QP` (Inès, expirée).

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
