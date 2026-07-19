# Plateforme de demande de commande textile personnalisee

Catalogue textile en ligne (source produits TopTex) permettant a un visiteur de
parcourir des articles, choisir couleur / tailles / quantites, ajouter un ou
plusieurs marquages (flocage, broderie, impression...), joindre ses fichiers,
previsualiser, puis envoyer une demande complete.

La page d'accueil met aussi en avant des segments clients (Ecuries, Artisans,
Entreprises, Clubs), une section "Nos ecuries partenaires" (chaque ecurie
retrouve sa selection de produits) et un estimateur de frais de port au depart
de Bordeaux.

Il ne s'agit PAS d'une boutique avec paiement en ligne. Aucun paiement n'est
propose. Le bouton final est "Envoyer ma demande" et la sortie est un devis a
valider avant production.

## Lancement

Ouvrez simplement `index.html` dans un navigateur. Aucun serveur n'est requis
pour la demonstration. La demande est sauvegardee dans le `localStorage`, donc
elle persiste apres rechargement de la page.

> Remarque : le chargement par `fetch` (JSON / API) necessite un petit serveur
> local a cause des regles CORS du navigateur sur le protocole `file://`. La
> demo utilise donc `data/products.js` charge directement par une balise script,
> ce qui fonctionne hors ligne et sans serveur.

Pour servir avec un serveur local (optionnel) :

```bash
cd european-catalog-custom-order
python3 -m http.server 8080
# puis ouvrir http://localhost:8080
```

## Structure du projet

```
european-catalog-custom-order/
  index.html          Accueil (hero, segments, comment ca marche)
  catalogue.html      Catalogue + configurateur produit
  ecuries.html        Nos ecuries partenaires
  livraison.html      Estimation des frais de port
  faq.html            Fichiers de marquage + questions frequentes
  style.css           Design system (premium, sobre, responsive)
  script.js           Logique partagee : catalogue, configurateur, demande, envoi
  data/
    products.js       Catalogue TopTex (window.CATALOG_PRODUCTS, 81 produits)
    products.json     Meme catalogue au format JSON (import API/JSON)
    products.csv      Meme catalogue au format CSV (mapping des champs)
  assets/
    logo-boki-agency.jpg
  README.md
```

## Parcours utilisateur

Catalogue -> Produit -> Couleur -> Tailles et quantites -> Marquage ->
Previsualisation -> Recapitulatif -> Ma demande -> Envoi de la demande.

Le configurateur fonctionne en 5 etapes avec barre de progression. Sur mobile,
les etapes s'enchainent en plein ecran avec de grands boutons.

## Donnees produits

Le catalogue est genere a partir de deux elements dans `data/products.js` :

1. des `PRESETS` par categorie (forme, tailles, couleurs, matiere, zones et
   techniques de marquage) ;
2. un tableau `RAW` ou chaque ligne decrit un produit :

```js
// [reference, cleImageTopTex, nom, genre, categorie, ecoresponsable(0/1)]
["KP111", "KP111_2025", "Casquette trucker 5 panneaux", "Unisexe", "casquette", 0]
```

La fonction `build()` transforme chaque ligne en objet produit complet exploite
par le site :

```js
{
  id: "kp111",
  sourceUrl: "https://www.toptex.com/catalogsearch/result/?q=KP111",
  name: "Casquette trucker 5 panneaux",
  brand: "K-up",
  reference: "KP111",
  category: "Casquettes",
  gender: "Unisexe",
  material: "...",
  availableColors: ["Black", "Navy", "White", "..."],
  selectedColor: "Black",
  availableSizes: ["Taille unique"],
  images: { front: "https://cdn.toptex.com/pictures/KP111_2025.jpg?w=660", back: "...", side: "..." },
  views: ["face", "dos", "cote"],
  priceIndicative: null,
  customizationZones: ["Casquette panneau avant", "Face centre"],
  compatibleMarkings: ["Broderie", "Flocage", "Transfert"],
  isEco: false
}
```

### Images : directement dans la donnee, pas dans /assets

La vue de face utilise la photo produit reelle TopTex, referencee directement
dans la donnee (pas dans `/assets`) via la cle image :
`https://cdn.toptex.com/pictures/{cle}.jpg?w=660`. Les vues dos / cote et le
repli hors-ligne sont des mockups SVG generes localement (par `data/products.js`)
afin que le site fonctionne meme sans reseau et que la previsualisation du
marquage reste possible sous tous les angles.

Si une URL ne se charge pas (hors ligne, lien casse), le site bascule
automatiquement sur le mockup genere (`onerror`), donc rien n'est jamais casse.

## Ajouter un produit TopTex

1. Sur `toptex.com`, recherchez la reference du produit (ex. `KP111`) et relevez
   la cle de son image (la partie `{cle}` de `cdn.toptex.com/pictures/{cle}.jpg`).
2. Ouvrez `data/products.js` et ajoutez une ligne au tableau `RAW` :
   `["REF", "CLE_IMAGE", "Nom du produit", "Genre", "categorie", 0]`
   (les categories disponibles sont les cles de `PRESETS`).
3. Rechargez `index.html`. Le produit apparait dans le catalogue avec sa photo,
   son bouton "Voir la source produit" (recherche TopTex), sa reference, ses
   couleurs et ses tailles issues du preset.
4. Pour regenerer `products.json` / `products.csv`, relancez le script Node
   d'export (il lit `data/products.js` et ecrit les deux fichiers).

Le site est concu pour accepter beaucoup de produits : recherche, filtres
(categorie, marque, couleur, genre), tris et chargement progressif (pagination
"Afficher plus") sont deja en place.

## Ecuries partenaires

La section "Nos ecuries partenaires" (`#ecuries`) est alimentee par le tableau
`ECURIES` en haut de `script.js`. Chaque ecurie declare un `name`, un `place` et
une liste de `refs` (references produits). Le bouton "Voir leurs produits" filtre
le catalogue sur ces references et affiche une banniere de selection. Pour
ajouter une ecurie, ajoutez une entree a `ECURIES` avec des references presentes
dans le catalogue.

## Livraison (frais de port)

La section "Livraison" (`#livraison`) estime les frais de port au depart de
Bordeaux. Les coordonnees des villes sont dans la table `CITIES` de `script.js`
et la distance est calculee en local (formule de Haversine, sans reseau). Le
cout combine une base, un cout au kilometre et un forfait par colis (~1 colis /
25 articles). Ajustez `shippingCost()`, `shippingDelay()` ou `CITIES` selon vos
tarifs reels. L'estimation est indicative ; le montant exact est confirme dans le
devis.

## Connexion future a TopTex

Le catalogue est centralise et la fonction `loadProducts()` (dans `script.js`)
est le point d'entree unique. Elle sait deja lire plusieurs sources :

- `data/products.js` (par defaut, hors ligne)
- `data/products.json` (decommentez la branche `fetch("data/products.json")`)
- une API TopTex : ajoutez votre appel dans `fetchFromApi()`

### Mapping des champs

| Champ du site        | Source typique (CSV/JSON/API)            |
|----------------------|------------------------------------------|
| `reference`          | reference fournisseur / SKU              |
| `name`               | libelle produit                          |
| `brand`              | marque                                   |
| `category`           | famille / categorie                      |
| `gender`             | genre (Homme/Femme/Unisexe/Enfant)       |
| `availableColors`    | liste des coloris                        |
| `availableSizes`     | grille de tailles                        |
| `priceIndicative`    | prix public indicatif (ou `null`)        |
| `material`           | composition                              |
| `images.front/back`  | URLs visuels                             |
| `variants`           | combinaisons couleur x taille (stock)    |

### Etapes pour brancher un export CSV ou JSON

1. Placez votre fichier dans `data/` (ex. `data/products.json`).
2. Adaptez le mapping vers le modele ci-dessus (un convertisseur peut etre
   ecrit dans `loadProducts()`).
3. Decommentez la branche correspondante dans `loadProducts()`.
4. Servez le site via un serveur local (voir "Lancement") pour autoriser `fetch`.

### Stocks et tailles

Prevoyez un champ `variants` par produit pour gerer le stock par combinaison
couleur x taille. Le configurateur lit `availableSizes` pour la matrice de
saisie ; vous pouvez l'enrichir pour griser les tailles en rupture.

### Garder uniquement la demande de devis (pas de paiement)

Le site ne contient aucun parcours de paiement. Pour le conserver tel quel :
ne branchez jamais de passerelle de paiement et gardez le bouton final
"Envoyer ma demande". L'objet `SEND_CONFIG` dans `script.js` ne gere que
l'envoi de la demande (email / formulaire), jamais d'encaissement.

## Envoi de la demande

En mode demo (`SEND_CONFIG.provider = "demo"`), au clic sur "Envoyer ma demande"
le site genere un recapitulatif complet et permet de :

- copier le resume,
- telecharger un fichier JSON de la demande,
- telecharger un fichier TXT recapitulatif.

Aucune demande n'est reellement transmise tant qu'aucun service n'est configure,
et les fichiers joints ne sont pas envoyes dans ce mode.

### Brancher un service d'envoi reel

Ouvrez `script.js`, objet `SEND_CONFIG` en haut du fichier, et choisissez un
provider :

```js
var SEND_CONFIG = {
  provider: "web3forms",                  // "demo" | "web3forms" | "formspree" | "emailjs" | "endpoint"
  web3forms: { accessKey: "VOTRE_CLE" },
  formspree: { formId: "VOTRE_FORM_ID" },
  emailjs:   { serviceId: "", templateId: "", publicKey: "" },
  endpoint:  { url: "https://votre-projet.vercel.app/api/demande" }
};
```

- **Web3Forms** : creez une cle sur web3forms.com et renseignez `accessKey`.
- **Formspree** : creez un formulaire et renseignez son `formId`.
- **EmailJS** : ajoutez le SDK EmailJS dans `index.html`, puis renseignez les ids.
- **Endpoint Vercel / backend** : pointez `endpoint.url` vers votre fonction
  serverless qui recoit le JSON (et qui pourra gerer l'upload reel des fichiers).

## Vocabulaire

demande, devis, validation, personnalisation, marquage, BAT, production.
Jamais de "payer", "panier", "checkout paiement".

## Verifications

- Aucune mention ni bouton de paiement.
- Le configurateur, la previsualisation et l'export JSON/TXT fonctionnent.
- La demande persiste en `localStorage`.
- Responsive desktop et mobile (configurateur en etapes sur mobile).
