# Workshop — Du besoin métier au dashboard avec Copilot App

Vous gérez une boutique d'albums de musique. Vous disposez de deux années de données de vente fictives et d'un dashboard administrateur pour les explorer.

**Votre mission :** utiliser GitHub Copilot dans Copilot App pour transformer ces données en un dashboard utile, puis préparer une présentation PowerPoint de vos analyses.

## Avant de commencer

- Disposer de Copilot App, avec GitHub Copilot connecté et utilisable.
- Installer [Node.js 22 ou supérieur](https://nodejs.org/) ; npm est inclus.
- Récupérer ce dépôt et ouvrir son dossier dans Copilot App.
- Ouvrir le [transcript de réunion fictif](transcript-reunion-dashboard.txt) inclus dans le dépôt.

L'application fonctionne en local, sans backend ni service cloud. Les données sont fictives et les visuels sont inclus dans le projet. Une connexion Internet est nécessaire pour installer les dépendances et utiliser Copilot.

## Découverte — Lancer l'application avec un prompt

Dans Copilot App, demandez simplement :

> Lance cette application en local. Installe les dépendances si nécessaire, démarre le serveur de développement et donne-moi l'adresse à ouvrir dans mon navigateur.

Ouvrez l'adresse indiquée, normalement **http://localhost:3001**, puis :

1. Parcourez la boutique et ses albums.
2. Cliquez sur **Admin login** pour ouvrir le **Dashboard des ventes** (année 2025 par défaut).
3. Passez à **Données brutes** pour explorer les collections avec **Data collection** et **Previous / Next**, puis revenez au dashboard sans perdre vos filtres.

Vous pouvez consulter les albums, les magasins et la boutique en ligne, les clients fictifs, les événements saisonniers et les commandes. Le jeu de données couvre **2024 et 2025** : 30 albums, 10 magasins physiques, une boutique en ligne, 600 clients et 9 937 commandes.

Le mode administrateur est une simulation : aucun identifiant n'est demandé, le rechargement ferme la session. **Logout** permet de revenir à la boutique.

Le dashboard comporte cinq cartes : **ventes brutes** (quantité × prix unitaire historique des lignes retenues, en USD), **commandes** distinctes comportant une ligne retenue, **albums vendus** (somme des quantités), **panier moyen** (ventes / commandes, ou « montant sélectionné par commande » si un produit est filtré) et **clients actifs** distincts. La moyenne est non calculable sans commande. Une base 2024 nulle donne une variation « Non calculable », jamais un pourcentage infini.

Les filtres cumulables couvrent la période UTC inclusive (raccourcis 2024, 2025, toute la période), le canal, la région **du point de vente**, le point de vente, le genre et l'album recherché par titre ou artiste. Les dates saisies doivent rester entre les bornes du jeu de données ; une saisie invalide affiche une erreur plutôt qu'un graphique trompeur. La comparaison **2025 / 2024** est proposée uniquement pour l'année 2025 entière et utilise les mêmes filtres métier.

Quatre graphiques suivent les mêmes lignes retenues que les cartes : **évolution des ventes** (mois ou jours, zéro pour les périodes sans ventes ; deux séries mensuelles en comparaison), **répartition magasins / Internet** (montants et parts), **classement des magasins physiques** (Internet exclu, commandes et moyenne visibles) et **top 10 des albums** (ventes USD ou quantités). La courbe se parcourt au clavier et ses montants exacts figurent aussi dans un tableau. Sous les graphiques, le tableau des commandes permet de chercher par identifiant de commande ou de client, titre ou artiste, puis de trier, paginer et déplier les lignes avec leurs prix historiques. **Cette recherche ne modifie pas les cartes ni les graphiques.**

Trois parcours de démonstration :

1. Ouvrir 2025, activer **Comparer 2025 à 2024** et confronter les cartes aux deux courbes mensuelles.
2. Choisir un magasin physique, puis un album : seules les lignes de cet album contribuent aux montants ; comparer le top et la carte « Montant sélectionné par commande ».
3. Rechercher une commande dans le tableau, ouvrir ses lignes et vérifier quantités et prix unitaires historiques ; la recherche reste locale au tableau. Utiliser **Données brutes** pour contrôler les données source.

Les données, personnes et événements sont fictifs et locaux ; il n'y a ni authentification réelle, ni backend, ni service externe. Les coûts, taxes, remises, livraisons, remboursements et visites sont absents : **ni marge, ni bénéfice, ni taux de conversion** ne peuvent être calculés. La région d'Internet n'est pas une région géographique de clientèle. L'exploration datée des événements, des lancements et les comparaisons saisonnières normalisées sont reportées en phase 2 ; un zéro avant mise en vente n'implique pas une mauvaise performance. La collection personnelle reste distincte du catalogue de ventes.

## Étape 1 — Construire votre dashboard de ventes

### Partir du besoin métier

Le [transcript de réunion fictif](transcript-reunion-dashboard.txt) contient le contexte et les attentes métier. **Il remplace l'accès à Work IQ pour cet exercice.** Référencez ce fichier dans votre conversation dans Copilot App ou joignez-le.

Commencez, par exemple, avec ce prompt, **en mode plan**, en référençant le fichier fourni :

> Lis le transcript de réunion joint et explore les données de vente du projet. Résume les besoins métier, identifie les indicateurs que les données permettent de calculer et propose une première version simple du dashboard. Signale les demandes auxquelles les données ne permettent pas de répondre. Ne modifie pas encore le code.

Réponsez aux questions, et prenez le temps de revoir et ajuster le plan. Puis demandez à Copilot de passer à l'action :

> Implémente ce dashboard dans l'espace administrateur, en t'appuyant sur les besoins du transcript et les données existantes. Garde l'application en Vue 3 / TypeScript, entièrement frontend et locale, et préserve la boutique. Vérifie les calculs, puis exécute les tests et le build.

### Explorer et améliorer

Testez le résultat dans le navigateur et faites évoluer votre dashboard avec vos propres prompts. Quelques pistes, à adapter au transcript :

- Suivre les ventes, le nombre de commandes et le panier moyen.
- Comparer les magasins physiques et la boutique en ligne.
- Identifier les albums les plus vendus et l'évolution mensuelle des ventes.
- Explorer la saisonnalité et les lancements d'albums.
- Filtrer les résultats par période, canal ou magasin.

**Vérifiez les chiffres, pas seulement le rendu.** Les montants des lignes de commande sont en centimes USD : les ventes se calculent avec la quantité multipliée par le prix unitaire historique. Les données ne permettent pas de calculer une marge et une corrélation saisonnière ne prouve pas une causalité.

**Résultat attendu :** un dashboard fonctionnel dont vous pouvez vérifier les chiffres et expliquer les limites.



## Étape 2 — Générer une présentation PowerPoint

Vous allez maintenant utiliser le skill PowerPoint **`pptx` d'Anthropic** pour présenter vos résultats.

### Installer le skill dans Copilot App

1. Ouvrez la section Customize dans Copilot App. C'est ici que vous pourrez installer, et activer les skills, MCP Servers, plugins et autres extensions pour Copilot.
![Copilot app customize section](assets/001-customize.png)
2. Dans les apps installées, recherchez la section des plugins et cliquez sur `Add Plugin` puis `Manage Markeplace`.
![Add a marketplace](assets/002-add-marketplace.png)
Un marketplace est un catalogue permettant de distribuer des plugins et des skills pour Copilot. Vous pouvez construire vos propres catalogues d'entreprise ou utiliser ceux proposés par la communauté.
3. Nous allons ajouter le marketplace **Anthropics Skills** proposé par Anthropic.
Dans le champ **Source** saisissez la valeur `anthropics/skills` et cliquez sur **Add**
![add anthropics skills marketplace](assets/003-anthropic-repo.png)
4. De retour sur l'écran des plugins, recherchez le skill qui nous intéresse: **`document-skills`**, puis installez-le.
![browse plugins](assets/004-browse-plugins.png)
![add document plugin](assets/005-add-document-plugin.png)


### Préparer votre restitution

Dans Copilot App, demandez par exemple :

> Utilise le skill pptx d'Anthropic pour créer un document PowerPoint de 5 diapositives pour faire une présentation exécutive des nouvelles fonctionnalités. Utilise le transcript et les données des sessions copilot sur ce projet. Les 4 premiers slides doivent couvrir le contexte, les objectifs, les nouvelles fonctionnalités et les impacts attendus et le dernier slide doit doit être un rapport visuel du cout, des sessions, des modèles et de la consommation de tokens des sessions qui ont été nécessaires. Utilise le MCP Playwright pour ajouter des captures d'écran. Enregistre le fichier .pptx dans le projet et indique son emplacement.

Ouvrez le fichier généré, vérifiez le contenu et la lisibilité des diapositives, puis demandez les ajustements nécessaires à Copilot.

**Résultat attendu :** une présentation PowerPoint courte et exploitable pour restituer vos conclusions.


## Repères utiles

- [Données de vente](src/data/sales.json) et [contrats TypeScript](src/types/sales.ts).
- [Dashboard administrateur](src/components/AdminDashboard.vue), [calculs](src/services/salesAnalytics.ts) et [vue des données brutes](src/components/AdminDataView.vue).
- [Service de persistance des albums](src/services/albumStorage.ts) et [contrat Album](src/types/album.ts) à réutiliser si nécessaire. Préservez les données localStorage existantes et affichez explicitement les erreurs de lecture, de validation ou d'écriture.

Pour un lancement manuel : `npm ci`, puis `npm run dev`. Après vos modifications : `npm test` et `npm run build`.

Application adaptée du frontend Vue de [Philess/gh-copilot-demo](https://github.com/Philess/gh-copilot-demo).
