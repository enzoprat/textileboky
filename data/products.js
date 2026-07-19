/*
 * data/products.js
 * --------------------------------------------------------------------------
 * Catalogue pour la plateforme de demande de commande textile personnalisee.
 * Source produits : TopTex (references, visuels).
 *
 * Les produits sont exposes via window.CATALOG_PRODUCTS.
 * Le chargement reel se fait dans script.js via loadProducts(), qui sait
 * lire ce fichier, un fichier JSON, un CSV ou plus tard une API.
 *
 * IMAGES
 * - La vue de face utilise la photo produit reelle TopTex, referencee
 *   directement dans la donnee (URL du CDN TopTex, pas dans /assets).
 *   Format : https://cdn.toptex.com/pictures/{cle}.jpg?w=660
 * - Les vues dos / cote et le repli hors-ligne (onerror) sont des mockups
 *   SVG generes localement afin que le site fonctionne meme sans reseau et
 *   que la previsualisation du marquage reste possible sous tous les angles.
 *
 * Pour ajouter un produit : ajoutez une ligne dans RAW (voir plus bas) avec
 * sa reference, sa cle image TopTex, son libelle, son genre, sa categorie.
 * Voir README.md, section "Ajouter un produit TopTex".
 */

(function () {
  "use strict";

  /* Palette d'apercu par nom de couleur (fallback : gris clair). */
  var COLOR_HEX = {
    "White": "#f4f4f5",
    "Blanc": "#f4f4f5",
    "White / Green Flash": "#f4f4f5",
    "Black": "#161616",
    "Noir": "#161616",
    "Navy": "#1f2a44",
    "Marine": "#1f2a44",
    "French Navy": "#1f2a44",
    "Grey": "#9aa0a6",
    "Gris": "#9aa0a6",
    "Heather Grey": "#b9bdc2",
    "Gris chine": "#b9bdc2",
    "Royal Blue": "#2b5bd7",
    "Bleu roi": "#2b5bd7",
    "Red": "#c5303a",
    "Rouge": "#c5303a",
    "Bottle Green": "#1f5d44",
    "Vert bouteille": "#1f5d44",
    "Green Flash": "#3aa856",
    "Khaki": "#5f5d3f",
    "Kaki": "#5f5d3f",
    "Sand": "#d9cdb6",
    "Sable": "#d9cdb6",
    "Sky Blue": "#74a9d8",
    "Burgundy": "#5e2230",
    "Bordeaux": "#5e2230",
    "Orange": "#e07a2a",
    "Yellow": "#e8c63b",
    "Jaune": "#e8c63b"
  };

  function hexFor(colorName) {
    if (!colorName) return "#e6e7ea";
    if (COLOR_HEX[colorName]) return COLOR_HEX[colorName];
    var key = Object.keys(COLOR_HEX).find(function (k) {
      return colorName.toLowerCase().indexOf(k.toLowerCase()) !== -1;
    });
    return key ? COLOR_HEX[key] : "#e6e7ea";
  }

  /*
   * Genere un visuel de demonstration propre (SVG data-URI).
   * shape : "tshirt" | "polo" | "hoodie" | "jacket" | "vest" | "cap" | "beanie" | "bag"
   * Sert de repli (onerror) et pour les vues dos / cote.
   */
  function placeholder(shape, colorName, label, view) {
    var fill = hexFor(colorName);
    var isLight = ["#f4f4f5", "#d9cdb6", "#b9bdc2", "#e8c63b", "#e6e7ea"].indexOf(fill) !== -1;
    var stroke = isLight ? "#cfd2d6" : "rgba(255,255,255,0.18)";
    var ink = isLight ? "#5b616e" : "rgba(255,255,255,0.78)";
    var body = shapePath(shape, view);
    var svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="640" viewBox="0 0 640 640">' +
      '<rect width="640" height="640" fill="#f6f7f8"/>' +
      '<g transform="translate(320,330)">' + body.replace(/__FILL__/g, fill).replace(/__STROKE__/g, stroke) + '</g>' +
      '<text x="320" y="588" text-anchor="middle" font-family="Inter,Arial,sans-serif" font-size="22" fill="' + ink + '">' +
      escapeXml(label || "") + '</text>' +
      '<text x="320" y="616" text-anchor="middle" font-family="Inter,Arial,sans-serif" font-size="15" fill="#9aa0a6">' +
      escapeXml((view || "face").toUpperCase()) + ' &#183; ' + escapeXml(colorName || "") + '</text>' +
      '</svg>';
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  }

  function escapeXml(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function shapePath(shape, view) {
    var back = view === "dos";
    switch (shape) {
      case "cap":
        return '<path d="M-150,40 Q-150,-110 0,-110 Q150,-110 150,40 Z" fill="__FILL__" stroke="__STROKE__" stroke-width="3"/>' +
          '<path d="M-150,40 Q0,90 150,40 L210,70 Q60,140 -60,90 Z" fill="__FILL__" stroke="__STROKE__" stroke-width="3" opacity="0.9"/>' +
          (back ? '' : '<rect x="-46" y="-70" width="92" height="64" rx="8" fill="rgba(255,255,255,0.12)" stroke="__STROKE__" stroke-width="2"/>');
      case "beanie":
        return '<path d="M-130,30 Q-130,-120 0,-120 Q130,-120 130,30 Z" fill="__FILL__" stroke="__STROKE__" stroke-width="3"/>' +
          '<rect x="-135" y="20" width="270" height="48" rx="18" fill="__FILL__" stroke="__STROKE__" stroke-width="3"/>';
      case "bag":
        return '<rect x="-110" y="-90" width="220" height="240" rx="14" fill="__FILL__" stroke="__STROKE__" stroke-width="3"/>' +
          '<path d="M-60,-90 Q-60,-170 0,-170 Q60,-170 60,-90" fill="none" stroke="__STROKE__" stroke-width="8"/>';
      case "jacket":
      case "vest":
        var sleeves = shape === "jacket"
          ? '<path d="M-130,-110 L-200,90 L-150,110 L-95,-40 Z" fill="__FILL__" stroke="__STROKE__" stroke-width="3"/>' +
            '<path d="M130,-110 L200,90 L150,110 L95,-40 Z" fill="__FILL__" stroke="__STROKE__" stroke-width="3"/>'
          : '';
        return sleeves +
          '<path d="M-130,-130 Q-70,-160 0,-150 Q70,-160 130,-130 L130,180 L-130,180 Z" fill="__FILL__" stroke="__STROKE__" stroke-width="3"/>' +
          '<line x1="0" y1="-150" x2="0" y2="180" stroke="__STROKE__" stroke-width="3"/>';
      case "hoodie":
        return '<path d="M-140,-90 L-210,110 L-155,135 L-100,-10 Z" fill="__FILL__" stroke="__STROKE__" stroke-width="3"/>' +
          '<path d="M140,-90 L210,110 L155,135 L100,-10 Z" fill="__FILL__" stroke="__STROKE__" stroke-width="3"/>' +
          '<path d="M-140,-90 Q0,-130 140,-90 L140,190 L-140,190 Z" fill="__FILL__" stroke="__STROKE__" stroke-width="3"/>' +
          '<path d="M-60,-110 Q0,-60 60,-110 Q0,-150 -60,-110 Z" fill="__FILL__" stroke="__STROKE__" stroke-width="3"/>';
      case "polo":
        return '<path d="M-135,-95 L-205,95 L-150,118 L-95,-25 Z" fill="__FILL__" stroke="__STROKE__" stroke-width="3"/>' +
          '<path d="M135,-95 L205,95 L150,118 L95,-25 Z" fill="__FILL__" stroke="__STROKE__" stroke-width="3"/>' +
          '<path d="M-135,-95 Q0,-120 135,-95 L135,185 L-135,185 Z" fill="__FILL__" stroke="__STROKE__" stroke-width="3"/>' +
          '<path d="M-40,-105 L0,-55 L40,-105 L25,-118 L0,-92 L-25,-118 Z" fill="rgba(255,255,255,0.10)" stroke="__STROKE__" stroke-width="2"/>' +
          '<line x1="0" y1="-55" x2="0" y2="-5" stroke="__STROKE__" stroke-width="2"/>';
      default: /* tshirt */
        return '<path d="M-135,-95 L-205,95 L-150,118 L-95,-25 Z" fill="__FILL__" stroke="__STROKE__" stroke-width="3"/>' +
          '<path d="M135,-95 L205,95 L150,118 L95,-25 Z" fill="__FILL__" stroke="__STROKE__" stroke-width="3"/>' +
          '<path d="M-135,-95 Q0,-120 135,-95 L135,185 L-135,185 Z" fill="__FILL__" stroke="__STROKE__" stroke-width="3"/>' +
          '<path d="M-48,-100 Q0,-60 48,-100 Q0,-118 -48,-100 Z" fill="rgba(255,255,255,0.10)" stroke="__STROKE__" stroke-width="2"/>';
    }
  }

  /* Helper de construction d'images (face / dos / cote) tout mockup. */
  function imgs(shape, color, label) {
    return {
      front: placeholder(shape, color, label, "face"),
      back: placeholder(shape, color, label, "dos"),
      side: placeholder(shape, color, label, "cote")
    };
  }

  /* URL photo produit reelle TopTex (vue de face). */
  var TOPTEX_CDN = "https://cdn.toptex.com/pictures/";
  var TOPTEX_SEARCH = "https://www.toptex.com/catalogsearch/result/?q=";
  function imgUrl(key) { return TOPTEX_CDN + key + ".jpg?w=660"; }

  /* Tailles standard reutilisables */
  var SZ_ADULT = ["XS", "S", "M", "L", "XL", "XXL", "3XL"];
  var SZ_ADULT_4 = ["XS", "S", "M", "L", "XL", "XXL", "3XL", "4XL"];
  var SZ_ONE = ["Taille unique"];
  var SZ_PANT = ["36", "38", "40", "42", "44", "46", "48", "50"];
  var SZ_KID = ["4 ans", "6 ans", "8 ans", "10 ans", "12 ans", "14 ans"];

  /* Palettes couleurs par famille */
  var C_TEE = ["White", "Black", "Navy", "Heather Grey", "Bottle Green", "Red", "Royal Blue", "Burgundy"];
  var C_POLO = ["White", "Navy", "Black", "Royal Blue", "Red", "Bottle Green", "Sky Blue"];
  var C_SWEAT = ["Heather Grey", "Black", "Navy", "Bottle Green", "Burgundy", "White"];
  var C_OUTER = ["Black", "Navy", "Bottle Green", "Grey", "Khaki"];
  var C_SHIRT = ["White", "Sky Blue", "Navy", "Black", "Grey"];
  var C_PANT = ["Navy", "Black", "Grey", "Khaki", "Sand"];
  var C_CAP = ["Black", "Navy", "White", "Bottle Green", "Red", "Grey"];
  var C_BAG = ["White", "Black", "Navy", "Sand"];
  var C_APRON = ["Black", "Navy", "Bottle Green", "Burgundy", "Grey"];

  /* Zones de marquage */
  var Z_TOP = ["Cœur gauche", "Cœur droit", "Face centre", "Dos haut", "Dos centre", "Manche gauche", "Manche droite"];
  var Z_SLEEVELESS = ["Cœur gauche", "Cœur droit", "Face centre", "Dos haut", "Dos centre"];
  var Z_CAP = ["Casquette panneau avant", "Face centre"];
  var Z_BEANIE = ["Bonnet face", "Face centre"];
  var Z_BAG = ["Face centre", "Avant", "Arrière"];
  var Z_APRON = ["Bavette", "Poche centre", "Face centre"];
  var Z_PANT = ["Cuisse gauche", "Cuisse droite", "Poche arrière"];

  /* Techniques de marquage compatibles */
  var MK_ALL = ["Broderie", "Flocage", "Sérigraphie", "Impression", "Transfert"];
  var MK_OUTER = ["Broderie", "Transfert", "Flocage"];
  var MK_CAP = ["Broderie", "Flocage", "Transfert"];
  var MK_BAG = ["Sérigraphie", "Impression", "Transfert", "Flocage"];

  /* Presets par categorie */
  var PRESETS = {
    tshirt: { category: "T-shirts", shape: "tshirt", sizes: SZ_ADULT_4, colors: C_TEE,
      material: "100% coton jersey 180 g/m²", zones: Z_TOP, markings: MK_ALL,
      short: "jersey coton, surface plane idéale pour tout marquage.",
      full: "T-shirt en jersey de coton peigné, col renforcé et coutures durables. Surface homogène face et dos, parfaite pour la sérigraphie, le flocage, l'impression numérique ou la broderie de logo." },
    polo: { category: "Polos", shape: "polo", sizes: SZ_ADULT, colors: C_POLO,
      material: "65% polyester / 35% coton, maille piquée 200 g/m²", zones: Z_TOP, markings: MK_ALL,
      short: "maille piquée, col côtelé, tenue impeccable.",
      full: "Polo en maille piquée, col et bas de manches côtelé, patte de boutonnage renforcée. Tenue soignée et durable, idéal pour la broderie poitrine et le marquage d'entreprise." },
    sweat: { category: "Sweats", shape: "hoodie", sizes: SZ_ADULT, colors: C_SWEAT,
      material: "80% coton / 20% polyester molleton 280 g/m²", zones: Z_TOP, markings: MK_ALL,
      short: "molleton gratté, confort et grandes zones de marquage.",
      full: "Sweat en molleton gratté intérieur, bord-côtes élasthanne, coupe confort. Large surface poitrine et dos, idéale pour les grands marquages d'équipe, de club ou d'événement." },
    chemise: { category: "Chemises", shape: "jacket", sizes: SZ_ADULT, colors: C_SHIRT,
      material: "Popeline / oxford polycoton, coupe ajustée", zones: Z_TOP, markings: MK_ALL,
      short: "coupe soignée, finition professionnelle.",
      full: "Chemise à col classique, coupe ajustée et finitions soignées. Idéale pour une tenue professionnelle personnalisée par broderie discrète cœur ou marquage transfert." },
    pull: { category: "Pulls", shape: "hoodie", sizes: SZ_ADULT, colors: C_SWEAT,
      material: "Maille fine acrylique / coton", zones: Z_TOP, markings: MK_OUTER,
      short: "maille fine, élégant et confortable.",
      full: "Pull en maille fine et douce, col et bords côtelé. Style habillé adapté à la broderie de logo poitrine, idéal pour les tenues d'accueil et événements." },
    veste: { category: "Vestes & Parkas", shape: "jacket", sizes: SZ_ADULT, colors: C_OUTER,
      material: "Extérieur 100% polyester déperlant, isolation", zones: Z_TOP, markings: MK_OUTER,
      short: "chaude et déperlante, look professionnel.",
      full: "Veste isolante et déperlante, fermeture zippée pleine longueur et poches. Base robuste pour la broderie de logo entreprise cœur ou dos, en transfert ou flocage." },
    polaire: { category: "Polaires & Softshells", shape: "jacket", sizes: SZ_ADULT, colors: C_OUTER,
      material: "Polaire / softshell polyester respirant", zones: Z_TOP, markings: MK_OUTER,
      short: "respirante et coupe-vent, marquage entreprise.",
      full: "Veste polaire ou softshell respirante, coupe-vent et déperlante, col montant et poches zippées. Excellente base pour la broderie de logo entreprise." },
    bodywarmer: { category: "Bodywarmers", shape: "vest", sizes: SZ_ADULT, colors: C_OUTER,
      material: "100% polyester matelassé, garnissage isolant", zones: Z_SLEEVELESS, markings: MK_OUTER,
      short: "sans manches, chaud et léger.",
      full: "Bodywarmer sans manches matelassé à garnissage isolant, déperlant, col montant et poches zippées. Surface poitrine et dos idéale pour broderie et transfert." },
    pantalon: { category: "Pantalons & Shorts", shape: "vest", sizes: SZ_PANT, colors: C_PANT,
      material: "Sergé polycoton résistant", zones: Z_PANT, markings: MK_OUTER,
      short: "coupe droite résistante, multipoches.",
      full: "Pantalon ou short en sergé résistant, coupe droite, poches fonctionnelles et renforts. Marquage possible cuisse ou poche, idéal pour les tenues de travail personnalisées." },
    workwear: { category: "Workwear", shape: "jacket", sizes: SZ_ADULT, colors: C_OUTER,
      material: "65% polyester / 35% coton sergé 245 g/m²", zones: Z_TOP, markings: MK_ALL,
      short: "robuste, multipoches, usage intensif.",
      full: "Vêtement workwear en sergé robuste, multipoches fonctionnelles, renforts aux zones d'usure et fermeture zippée. Conçu pour un usage professionnel intensif et le marquage d'entreprise." },
    casquette: { category: "Casquettes", shape: "cap", sizes: SZ_ONE, colors: C_CAP,
      material: "Coton sergé / polyester, fermeture réglable", zones: Z_CAP, markings: MK_CAP,
      short: "visière renforcée, panneau avant personnalisable.",
      full: "Casquette à visière renforcée et fermeture réglable. Le panneau avant offre une surface idéale pour la broderie ou l'impression de logo." },
    bonnet: { category: "Bonnets", shape: "beanie", sizes: SZ_ONE, colors: C_CAP,
      material: "100% acrylique tricoté", zones: Z_BEANIE, markings: MK_CAP,
      short: "maille chaude, revers propre pour écusson.",
      full: "Bonnet en maille tricotée chaude, coupe ajustée. Le revers offre une zone propre pour la broderie ou l'écusson brodé." },
    sac: { category: "Sacs", shape: "bag", sizes: SZ_ONE, colors: C_BAG,
      material: "Coton / polyester résistant", zones: Z_BAG, markings: MK_BAG,
      short: "grande surface plane, idéale à l'impression.",
      full: "Sac résistant à coutures renforcées, grande surface plane recto verso, parfaite pour l'impression et la sérigraphie de logo." },
    tablier: { category: "Tabliers", shape: "vest", sizes: SZ_ONE, colors: C_APRON,
      material: "Sergé polycoton, cordons ajustables", zones: Z_APRON, markings: MK_ALL,
      short: "sergé résistant, bavette personnalisable.",
      full: "Tablier professionnel en sergé résistant, cordons ajustables et poche. La bavette offre une belle surface pour la broderie ou le marquage du logo établissement." }
  };

  function brandFor(ref) {
    var map = [
      ["KP", "K-up"], ["KI", "Kimood"], ["WK", "WK. Designed To Work"],
      ["WU", "B&C"], ["IB", "B&C"], ["NS", "Native Spirit"],
      ["PA", "Proact"], ["PK", "Proact"], ["JN", "James & Nicholson"],
      ["JG", "Kariban"], ["JK", "Kariban"], ["W", "Westford Mill"],
      ["R", "Result"], ["K", "Kariban"]
    ];
    for (var i = 0; i < map.length; i++) {
      if (ref.indexOf(map[i][0]) === 0) return map[i][1];
    }
    return "Kariban";
  }

  /* [ref, cleImageTopTex, nom, genre, categorie, ecoresponsable(0/1)] */
  var RAW = [
    ["IB320", "IB320-3_2025", "T-shirt col rond", "Unisexe", "tshirt", 0],
    ["IB300", "IB300-6_2026", "T-shirt heavy col rond", "Homme", "tshirt", 0],
    ["IB301", "IB301-3_2025", "T-shirt heavy col V", "Homme", "tshirt", 0],
    ["IB302", "IB302_2026", "T-shirt heavy femme", "Femme", "tshirt", 0],
    ["IB311", "IB311-3_2025", "T-shirt manches longues", "Unisexe", "tshirt", 0],
    ["IB316", "IB316-3_2026", "T-shirt col V", "Homme", "tshirt", 0],
    ["IB321", "IB321-3_2025", "T-shirt femme col rond", "Femme", "tshirt", 0],
    ["IB322", "IB322-2_2026", "T-shirt enfant col rond", "Enfant", "tshirt", 0],
    ["IB323", "IB323-10_2025", "T-shirt sport respirant", "Unisexe", "tshirt", 0],
    ["K356", "K356-01_2025", "T-shirt sport manches courtes", "Unisexe", "tshirt", 0],
    ["K3032IC", "K3032IC-16_2025", "T-shirt coton bio col rond", "Unisexe", "tshirt", 1],
    ["K381", "K381-03_2025", "T-shirt enfant coton bio", "Enfant", "tshirt", 1],
    ["NS300", "NS300-15_2026", "T-shirt coton bio femme", "Femme", "tshirt", 1],
    ["NS305", "NS305-11_2026", "T-shirt coton bio homme", "Homme", "tshirt", 1],
    ["PA438", "PA438-2_2025", "T-shirt sport respirant homme", "Homme", "tshirt", 0],
    ["IB295", "IB295-5_2025", "Polo maille piquée", "Unisexe", "polo", 0],
    ["IB296", "IB296-3_2025", "Polo maille piquée homme", "Homme", "polo", 0],
    ["IB297", "IB297_2026", "Polo maille piquée femme", "Femme", "polo", 0],
    ["IB200", "IB200_2026", "Polo coton heavy", "Unisexe", "polo", 0],
    ["IB222", "IB222-3_2025", "Polo femme stretch", "Femme", "polo", 0],
    ["IB223", "IB223-2_2025", "Polo homme stretch", "Homme", "polo", 0],
    ["IB290", "IB290_2026", "Polo enfant maille piquée", "Enfant", "polo", 0],
    ["K254", "K254-14_2025", "Polo maille piquée homme", "Homme", "polo", 0],
    ["K255", "K255-4_2025", "Polo maille piquée femme", "Femme", "polo", 0],
    ["K243", "K243-3_2025", "Polo coton lourd homme", "Homme", "polo", 0],
    ["K272", "K272-4_2026", "Polo manches longues", "Unisexe", "polo", 0],
    ["WK274", "WK274-4_2025", "Polo workwear bicolore", "Unisexe", "polo", 0],
    ["PA489", "PA489-1_2025", "Polo sport respirant", "Unisexe", "polo", 0],
    ["K487", "K487-14_2025", "Sweat col rond molleton", "Unisexe", "sweat", 0],
    ["K443", "K443-11_2026", "Sweat capuche molleton", "Unisexe", "sweat", 0],
    ["K444", "K444-13_2026", "Sweat capuche zippé", "Unisexe", "sweat", 0],
    ["K476", "K476-11_2025", "Sweat capuche premium", "Unisexe", "sweat", 0],
    ["K477", "K477-6_2026", "Sweat capuche zippé premium", "Unisexe", "sweat", 0],
    ["WU620", "CGWU620-6_2026", "Sweat capuche unisexe", "Unisexe", "sweat", 0],
    ["NS400", "NS400-8_2025", "Sweat col rond coton bio", "Unisexe", "sweat", 1],
    ["K506", "K506-9_2026", "Chemise popeline femme", "Femme", "chemise", 0],
    ["K515", "K515-12_2025", "Chemise oxford homme", "Homme", "chemise", 0],
    ["K514", "K514-3_2026", "Chemise oxford femme", "Femme", "chemise", 0],
    ["K512", "K512-10_2026", "Chemise popeline homme", "Homme", "chemise", 0],
    ["K513", "K513-8_2026", "Chemise manches longues homme", "Homme", "chemise", 0],
    ["K516", "K516-9_2026", "Chemise stretch homme", "Homme", "chemise", 0],
    ["K548", "K548-3_2026", "Chemise chambray", "Unisexe", "chemise", 0],
    ["K961", "K961-7_2026", "Pull col rond fin", "Unisexe", "pull", 0],
    ["K962", "K962-4_2026", "Pull col V fin", "Unisexe", "pull", 0],
    ["K968", "K968-7_2026", "Cardigan boutonné", "Unisexe", "pull", 0],
    ["K615", "K6150-04_2025", "Parka 3 en 1", "Unisexe", "veste", 0],
    ["K616", "K616-12_2025", "Veste imperméable", "Unisexe", "veste", 0],
    ["K6111", "K6111-2_2026", "Doudoune légère matelassée", "Unisexe", "veste", 0],
    ["K611", "K6110-2_2026", "Doudoune capuche matelassée", "Unisexe", "veste", 0],
    ["K911", "K911-6_2026", "Veste polaire zippée", "Unisexe", "polaire", 0],
    ["K912", "K912-6_2026", "Veste polaire micro", "Unisexe", "polaire", 0],
    ["K906", "K906-5_2026", "Veste softshell 2 couches", "Unisexe", "polaire", 0],
    ["R231M", "R231M_2025", "Veste softshell technique", "Unisexe", "polaire", 0],
    ["K6113", "K6113-3_2025", "Doudoune sans manches matelassée", "Unisexe", "bodywarmer", 0],
    ["K6122", "K6122-4_2025", "Bodywarmer matelassé", "Unisexe", "bodywarmer", 0],
    ["K6120", "K6120_2026", "Bodywarmer capuche", "Unisexe", "bodywarmer", 0],
    ["K700", "K700_2025", "Pantalon chino", "Unisexe", "pantalon", 0],
    ["K701", "K701_2025", "Pantalon chino femme", "Femme", "pantalon", 0],
    ["WK738", "WK738-01_2024", "Pantalon de travail multipoches", "Unisexe", "pantalon", 0],
    ["WK739", "WK739-7_2024", "Short de travail multipoches", "Unisexe", "pantalon", 0],
    ["WK650", "WK650-7_2025", "Veste de travail sergé", "Unisexe", "workwear", 0],
    ["WK500", "WK500-10_2026", "Blouson de travail", "Unisexe", "workwear", 0],
    ["WK510", "WK510-2_2026", "Gilet de travail multipoches", "Unisexe", "workwear", 0],
    ["WK750", "WK750-2_2026", "Combinaison de travail", "Unisexe", "workwear", 0],
    ["KP111", "KP111_2025", "Casquette trucker 5 panneaux", "Unisexe", "casquette", 0],
    ["KP011", "KP011-3_2025", "Casquette baseball 6 panneaux", "Unisexe", "casquette", 0],
    ["KP150", "WKP150-WK760_2025", "Casquette sport respirante", "Unisexe", "casquette", 0],
    ["KP122", "WKP122-01_2024", "Casquette 5 panneaux coton", "Unisexe", "casquette", 0],
    ["KP128", "KP128-2_2025", "Casquette trucker mesh", "Unisexe", "casquette", 0],
    ["KP160", "KP160_2025", "Casquette snapback plate", "Unisexe", "casquette", 0],
    ["KP031", "KP031-7_2025", "Bonnet tricot à revers", "Unisexe", "bonnet", 0],
    ["KP514", "KP514-3_2025", "Bonnet maille fine", "Unisexe", "bonnet", 0],
    ["KP515", "KP515-2_2025", "Bonnet double épaisseur", "Unisexe", "bonnet", 0],
    ["KI5102", "KI5102-9_2021", "Sac à dos loisir", "Unisexe", "sac", 0],
    ["KI0223", "KI0223-P_2017", "Tote bag anses longues", "Unisexe", "sac", 1],
    ["KI0403", "KI0403_2021", "Sac cordon à dos", "Unisexe", "sac", 0],
    ["K885", "K885-11_2026", "Tablier bavette long", "Unisexe", "tablier", 0],
    ["K897", "K897-13_2025", "Tablier court de service", "Unisexe", "tablier", 0],
    ["K899", "K899-11_2025", "Tablier bistro long", "Unisexe", "tablier", 0],
    ["K886", "K886-3_2026", "Tablier bavette court", "Unisexe", "tablier", 0],
    ["K887", "K887-13_2025", "Tablier à poche", "Unisexe", "tablier", 0]
  ];

  function build(row) {
    var ref = row[0], imgKey = row[1], name = row[2], gender = row[3], cat = row[4], eco = row[5];
    var p = PRESETS[cat];
    var color = p.colors[0];
    var sizes = gender === "Enfant" ? SZ_KID : p.sizes;
    var hasSide = p.shape !== "bag";
    var views = hasSide ? ["face", "dos", "cote"] : ["face", "dos"];
    var tags = [p.category, gender];
    if (eco) tags.push("Écoresponsable");
    return {
      id: ref.toLowerCase(),
      sourceUrl: TOPTEX_SEARCH + encodeURIComponent(ref),
      name: name,
      brand: brandFor(ref),
      reference: ref,
      category: p.category,
      gender: gender,
      shortDescription: name + " " + p.short,
      fullDescription: p.full,
      material: p.material,
      availableColors: p.colors.slice(),
      selectedColor: color,
      availableSizes: sizes.slice(),
      images: {
        front: imgUrl(imgKey),
        back: placeholder(p.shape, color, ref, "dos"),
        side: hasSide ? placeholder(p.shape, color, ref, "cote") : null
      },
      views: views,
      priceIndicative: null,
      tags: tags,
      customizationZones: p.zones.slice(),
      compatibleMarkings: p.markings.slice(),
      isEco: !!eco
    };
  }

  var products = RAW.map(build);

  /* Exposition globale, plus un helper reutilisable pour generer des images. */
  window.CATALOG_PRODUCTS = products;
  window.CATALOG_HELPERS = { placeholder: placeholder, imgs: imgs, hexFor: hexFor };
})();
