/* =========================================================================
   AtelierTextile / Boki Agency - Logique applicative
   Plateforme de demande de commande textile personnalisee (source TopTex).
   Aucun paiement en ligne. La demande genere un devis a valider.
   ========================================================================= */

(function () {
  "use strict";

  /* ----------------------------------------------------------------------
     CONFIGURATION ENVOI (a brancher plus tard)
     ----------------------------------------------------------------------
     Choisissez un provider et renseignez l'identifiant. Tant que le mode
     reste "demo", la demande n'est PAS reellement envoyee : un recapitulatif
     est genere a l'ecran avec export JSON / TXT.
        provider : "demo" | "web3forms" | "formspree" | "emailjs" | "endpoint"
  */
  var SEND_CONFIG = {
    provider: "demo",
    web3forms: { accessKey: "" },
    formspree: { formId: "" },          // ex: "xmyzabcd"
    emailjs: { serviceId: "", templateId: "", publicKey: "" },
    endpoint: { url: "" }               // ex: "https://votre-projet.vercel.app/api/demande"
  };

  var TAILLES = {
    adulte: ["XS", "S", "M", "L", "XL", "XXL", "3XL", "4XL"],
    enfant: ["4 ans", "6 ans", "8 ans", "10 ans", "12 ans", "14 ans"],
    unique: ["Taille unique"]
  };

  var MARKING_TYPES = ["Flocage", "Broderie", "Impression numérique", "Sérigraphie", "Transfert", "Autre / à confirmer"];
  var MARKING_ZONES = [
    "Cœur gauche", "Cœur droit", "Face centre", "Face bas", "Dos haut", "Dos centre", "Dos bas",
    "Manche gauche", "Manche droite", "Côté gauche", "Côté droit",
    "Avant", "Arrière", "Casquette panneau avant", "Bonnet face", "Autre zone à préciser"
  ];
  var ACCEPTED_FILES = ".png,.jpg,.jpeg,.svg,.pdf,.ai,.eps";

  var CATEGORIES = ["Tous", "T-shirts", "Polos", "Sweats", "Chemises", "Pulls", "Vestes & Parkas", "Polaires & Softshells", "Bodywarmers", "Pantalons & Shorts", "Workwear", "Casquettes", "Bonnets", "Sacs", "Tabliers", "Écoresponsable"];

  /* Ecuries partenaires : chaque ecurie reference sa selection de produits. */
  var ECURIES = [
    { name: "Écurie de Blanquefort", place: "Blanquefort (33)", refs: ["KP111", "K254", "IB320", "K477", "R231M"] },
    { name: "Écurie du Médoc", place: "Pauillac (33)", refs: ["KP011", "IB295", "K443", "K911", "WK650"] },
    { name: "Haras de Saint-Émilion", place: "Saint-Émilion (33)", refs: ["KP160", "K243", "K487", "K616", "K885"] },
    { name: "Écurie Toulouse Lauragais", place: "Toulouse (31)", refs: ["KP128", "IB296", "K444", "K906", "WK500"] },
    { name: "Écurie des Landes", place: "Mont-de-Marsan (40)", refs: ["KP031", "K255", "NS400", "K912", "K700"] },
    { name: "Poney Club du Bassin", place: "Arcachon (33)", refs: ["IB322", "IB290", "K381", "KP514", "KI5102"] }
  ];

  /* Villes de reference (lat, lon) pour l'estimation des frais de port. */
  var SHIP_ORIGIN = { name: "Bordeaux", lat: 44.8378, lon: -0.5792 };
  var CITIES = {
    "Bordeaux": [44.8378, -0.5792], "Toulouse": [43.6045, 1.4442], "Paris": [48.8566, 2.3522],
    "Lyon": [45.7640, 4.8357], "Marseille": [43.2965, 5.3698], "Nantes": [47.2184, -1.5536],
    "Lille": [50.6292, 3.0573], "Bayonne": [43.4929, -1.4748], "Pau": [43.2951, -0.3708],
    "Agen": [44.2049, 0.6212], "Limoges": [45.8336, 1.2611], "Bergerac": [44.8511, 0.4815],
    "La Rochelle": [46.1603, -1.1511], "Angoulême": [45.6484, 0.1562], "Périgueux": [45.1841, 0.7215],
    "Mont-de-Marsan": [43.8907, -0.4996], "Arcachon": [44.6580, -1.1683], "Poitiers": [46.5802, 0.3404],
    "Montpellier": [43.6108, 3.8767], "Nice": [43.7102, 7.2620], "Strasbourg": [48.5734, 7.7521],
    "Rennes": [48.1173, -1.6778], "Clermont-Ferrand": [45.7772, 3.0870], "Biarritz": [43.4832, -1.5586],
    "Dax": [43.7102, -1.0530], "Libourne": [44.9138, -0.2439], "Saint-Émilion": [44.8938, -0.1556],
    "Blanquefort": [44.9128, -0.6386], "Pauillac": [45.1979, -0.7503]
  };

  var STORAGE_KEY = "boki_textile_request_v1";
  var PAGE_SIZE = 8;

  /* ----------------------------- Etat ----------------------------- */
  var state = {
    products: [],
    filtered: [],
    page: 1,
    filters: { category: "Tous", search: "", brand: "", color: "", gender: "", sort: "popularity", refs: null },
    request: [],          // articles ajoutes a la demande (persistant)
    config: null,         // configurateur en cours
    fileStore: {},        // dataURL des fichiers en memoire (non persiste)
    step: 1,
    editingIndex: -1
  };

  /* ----------------------------- Utilitaires ----------------------------- */
  var $ = function (sel, ctx) { return (ctx || document).querySelector(sel); };
  var $$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); };
  var uid = function () { return "id-" + Math.random().toString(36).slice(2, 9); };
  function euro(n) { return n.toLocaleString("fr-FR", { style: "currency", currency: "EUR" }); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  function toast(msg) {
    var t = $("#toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.classList.remove("show"); }, 2400);
  }

  /* Image avec repli automatique sur un placeholder genere (offline-safe).
     Permet d'utiliser de vraies URLs (photos TopTex ou libres de droits) :
     si l'URL echoue, le mockup SVG s'affiche a la place. */
  function fallbackPlaceholder(shapeHint, color, label, view) {
    var H = window.CATALOG_HELPERS;
    var shape = shapeHint || "tshirt";
    return H ? H.placeholder(shape, color, label, view) : "";
  }

  function colorDot(colorName) {
    var H = window.CATALOG_HELPERS;
    var hex = H ? H.hexFor(colorName) : "#e6e7ea";
    return '<span class="pc-dot" title="' + esc(colorName) + '" style="background:' + hex + '"></span>';
  }

  /* ----------------------------------------------------------------------
     CHARGEMENT DES PRODUITS
     ----------------------------------------------------------------------
     loadProducts() sait charger plusieurs sources. Pour la demo elle lit
     window.CATALOG_PRODUCTS (data/products.js). Pour brancher un JSON ou une
     API plus tard, decommentez la branche correspondante. */
  async function loadProducts() {
    // 1) Source demo : products.js deja charge dans la page
    if (window.CATALOG_PRODUCTS && window.CATALOG_PRODUCTS.length) {
      return window.CATALOG_PRODUCTS.slice();
    }
    // 2) Source JSON (necessite un serveur local a cause de fetch/CORS)
    // try {
    //   var res = await fetch("data/products.json");
    //   if (res.ok) return await res.json();
    // } catch (e) { /* repli */ }
    // 3) Source API TopTex (a implementer cote backend)
    // return await fetchFromApi();
    return [];
  }

  /* ============================ CATALOGUE ============================ */
  function initCatalog() {
    // Filtres categories
    var fc = $("#categoryFilters");
    fc.innerHTML = CATEGORIES.map(function (c) {
      return '<button class="filter-chip' + (c === "Tous" ? " active" : "") + '" data-cat="' + esc(c) + '">' + esc(c) + "</button>";
    }).join("");
    fc.addEventListener("click", function (e) {
      var btn = e.target.closest(".filter-chip");
      if (!btn) return;
      setCategory(btn.dataset.cat);
    });

    // Selecteur de type de produit (mobile) : memes categories que les puces
    var cs = $("#categorySelect");
    if (cs) {
      cs.innerHTML = CATEGORIES.map(function (c) {
        return '<option value="' + esc(c) + '">' + esc(c === "Tous" ? "Tous les produits" : c) + "</option>";
      }).join("");
      cs.addEventListener("change", function () { setCategory(cs.value); });
    }

    // Marques
    var brands = Array.from(new Set(state.products.map(function (p) { return p.brand; }))).sort();
    $("#brandFilter").innerHTML = '<option value="">Toutes</option>' + brands.map(function (b) { return '<option>' + esc(b) + "</option>"; }).join("");

    // Couleurs
    var colors = Array.from(new Set(state.products.reduce(function (acc, p) { return acc.concat(p.availableColors || []); }, []))).sort();
    $("#colorFilter").innerHTML = '<option value="">Toutes</option>' + colors.map(function (c) { return '<option>' + esc(c) + "</option>"; }).join("");

    // Ecouteurs
    $("#searchInput").addEventListener("input", debounce(function (e) { state.filters.search = e.target.value.trim().toLowerCase(); state.page = 1; applyFilters(); }, 180));
    $("#brandFilter").addEventListener("change", function (e) { state.filters.brand = e.target.value; state.page = 1; applyFilters(); });
    $("#colorFilter").addEventListener("change", function (e) { state.filters.color = e.target.value; state.page = 1; applyFilters(); });
    $("#genderFilter").addEventListener("change", function (e) { state.filters.gender = e.target.value; state.page = 1; applyFilters(); });
    $("#sortSelect").addEventListener("change", function (e) { state.filters.sort = e.target.value; applyFilters(); });
    $("#resetFilters").addEventListener("click", resetFilters);
    $("#loadMoreBtn").addEventListener("click", function () { state.page++; renderCatalog(); });

    // Selection d'ecurie transmise par l'URL (?ecurie=INDEX) depuis ecuries.html
    var params = new URLSearchParams(location.search);
    var ec = params.get("ecurie");
    if (ec !== null && ECURIES[parseInt(ec, 10)]) {
      showEcurie(ECURIES[parseInt(ec, 10)]);
    } else {
      applyFilters();
    }
  }

  function debounce(fn, ms) { var t; return function () { var a = arguments, c = this; clearTimeout(t); t = setTimeout(function () { fn.apply(c, a); }, ms); }; }

  /* Change de categorie et synchronise puces + dropdown. */
  function setCategory(cat) {
    state.filters.category = cat;
    state.page = 1;
    $$(".filter-chip").forEach(function (b) { b.classList.toggle("active", b.dataset.cat === cat); });
    var cs = $("#categorySelect");
    if (cs && cs.value !== cat) cs.value = cat;
    applyFilters();
  }

  function resetFilters() {
    state.filters = { category: "Tous", search: "", brand: "", color: "", gender: "", sort: "popularity", refs: null };
    state.page = 1;
    $("#searchInput").value = "";
    $("#brandFilter").value = ""; $("#colorFilter").value = ""; $("#genderFilter").value = ""; $("#sortSelect").value = "popularity";
    $$(".filter-chip").forEach(function (b) { b.classList.toggle("active", b.dataset.cat === "Tous"); });
    var cs = $("#categorySelect"); if (cs) cs.value = "Tous";
    updateEcurieBanner(null);
    applyFilters();
  }

  function applyFilters() {
    var f = state.filters;
    var list = state.products.filter(function (p) {
      if (f.refs && f.refs.indexOf(p.reference) === -1) return false;
      if (f.category !== "Tous") {
        if (f.category === "Écoresponsable") { if (!p.isEco) return false; }
        else if (p.category !== f.category) return false;
      }
      if (f.brand && p.brand !== f.brand) return false;
      if (f.gender && p.gender !== f.gender) return false;
      if (f.color && (p.availableColors || []).indexOf(f.color) === -1) return false;
      if (f.search) {
        var hay = (p.name + " " + p.reference + " " + p.brand + " " + (p.availableColors || []).join(" ") + " " + (p.tags || []).join(" ")).toLowerCase();
        if (hay.indexOf(f.search) === -1) return false;
      }
      return true;
    });

    list.sort(function (a, b) {
      switch (f.sort) {
        case "price-asc": return (a.priceIndicative || 1e9) - (b.priceIndicative || 1e9);
        case "price-desc": return (b.priceIndicative || -1) - (a.priceIndicative || -1);
        case "name-asc": return a.name.localeCompare(b.name);
        case "ref-asc": return a.reference.localeCompare(b.reference);
        default: return 0;
      }
    });

    state.filtered = list;
    renderCatalog();
  }

  function shapeHint(p) {
    var c = (p.category || "").toLowerCase();
    if (c.indexOf("casquette") !== -1) return "cap";
    if (c.indexOf("bonnet") !== -1) return "beanie";
    if (c.indexOf("polo") !== -1) return "polo";
    if (c.indexOf("sweat") !== -1 || c.indexOf("pull") !== -1) return "hoodie";
    if (c.indexOf("veste") !== -1 || c.indexOf("parka") !== -1 || c.indexOf("polaire") !== -1 ||
        c.indexOf("softshell") !== -1 || c.indexOf("chemise") !== -1 || c.indexOf("workwear") !== -1) return "jacket";
    if (c.indexOf("bodywarmer") !== -1 || c.indexOf("pantalon") !== -1 || c.indexOf("short") !== -1 || c.indexOf("tablier") !== -1) return "vest";
    if (c.indexOf("sac") !== -1 || c.indexOf("accessoire") !== -1) return "bag";
    return "tshirt";
  }

  function imgTag(p, view, cls) {
    var color = p.selectedColor || (p.availableColors && p.availableColors[0]);
    var src = (p.images && p.images.front) || "";
    if (view === "dos") src = (p.images && p.images.back) || src;
    if (view === "cote") src = (p.images && p.images.side) || src;
    var fb = fallbackPlaceholder(shapeHint(p), color, p.reference, view || "face");
    return '<img class="' + (cls || "") + '" src="' + esc(src || fb) + '" alt="' + esc(p.name) + '" ' +
      'onerror="this.onerror=null;this.src=\'' + fb.replace(/'/g, "%27") + '\'" />';
  }

  function badgeFor(p) {
    var out = [];
    if (p.isEco) out.push('<span class="badge eco">Écoresponsable</span>');
    if (p.gender && p.gender !== "Unisexe") out.push('<span class="badge">' + esc(p.gender) + "</span>");
    else if (p.tags && p.tags.indexOf("Accessoire") !== -1) out.push('<span class="badge">Accessoire</span>');
    return out.length ? '<div class="pc-badges">' + out.join("") + "</div>" : "";
  }

  function renderCatalog() {
    var grid = $("#productGrid");
    var total = state.filtered.length;
    var shown = state.filtered.slice(0, state.page * PAGE_SIZE);

    $("#resultsCount").textContent = total + (total > 1 ? " produits" : " produit");

    if (!total) {
      grid.innerHTML = '<div class="empty-state">Aucun produit ne correspond à votre recherche.</div>';
      $("#loadMoreBtn").hidden = true;
      return;
    }

    grid.innerHTML = shown.map(function (p) {
      var price = p.priceIndicative != null
        ? '<span class="pc-price">' + euro(p.priceIndicative) + ' <small>HT indicatif</small></span>'
        : '<span class="pc-price na">Prix sur demande</span>';
      var dots = (p.availableColors || []).slice(0, 6).map(colorDot).join("");
      var more = (p.availableColors || []).length > 6 ? '<span class="pc-ref">+' + ((p.availableColors.length) - 6) + "</span>" : "";
      return '' +
        '<article class="product-card" data-id="' + esc(p.id) + '">' +
          '<div class="pc-media">' + imgTag(p, "face") + badgeFor(p) + "</div>" +
          '<div class="pc-body">' +
            '<span class="pc-brand">' + esc(p.brand) + "</span>" +
            '<span class="pc-name">' + esc(p.name) + "</span>" +
            '<span class="pc-ref">Ref. ' + esc(p.reference) + " &#183; " + esc(p.category) + "</span>" +
            '<div class="pc-colors">' + dots + more + "</div>" +
            '<div class="pc-foot">' + price + "</div>" +
            '<button class="btn btn-primary" type="button">Personnaliser</button>' +
          "</div>" +
        "</article>";
    }).join("");

    $$(".product-card", grid).forEach(function (card) {
      card.addEventListener("click", function () { openConfigurator(card.dataset.id); });
    });

    $("#loadMoreBtn").hidden = shown.length >= total;
  }

  /* ============================ CONFIGURATEUR ============================ */
  function findProduct(id) { return state.products.find(function (p) { return p.id === id; }); }

  function openConfigurator(id, existing) {
    var p = findProduct(id);
    if (!p) return;

    var sizes = {};
    (p.availableSizes || TAILLES.unique).forEach(function (s) { sizes[s] = 0; });

    state.config = existing || {
      productId: p.id,
      color: p.selectedColor || (p.availableColors && p.availableColors[0]) || "Standard",
      sizes: sizes,
      markings: [],
      view: "face"
    };
    if (existing) {
      // garantir toutes les tailles presentes
      (p.availableSizes || []).forEach(function (s) { if (state.config.sizes[s] == null) state.config.sizes[s] = 0; });
    }

    state.step = 1;
    buildConfigStep1(p);
    buildColorStep(p);
    buildSizeStep(p);
    buildMarkingStep(p);
    buildPreviewViews(p);
    goToStep(1);
    updatePreview();

    openModal("config");
  }

  function buildConfigStep1(p) {
    $("#cfgName").textContent = p.name;
    var meta = [p.brand, "Ref. " + p.reference, p.category, p.gender].filter(Boolean);
    $("#cfgMeta").innerHTML = meta.map(function (m) { return '<span class="meta-tag">' + esc(m) + "</span>"; }).join("");
    $("#cfgDesc").textContent = p.fullDescription || p.shortDescription || "";

    var specs = [];
    if (p.material) specs.push(["Matière", p.material]);
    specs.push(["Couleurs disponibles", (p.availableColors || []).join(", ") || "Standard"]);
    specs.push(["Tailles disponibles", (p.availableSizes || []).join(", ")]);
    if (p.priceIndicative != null) specs.push(["Prix indicatif", euro(p.priceIndicative) + " HT"]);
    else specs.push(["Prix", "Sur demande"]);
    if (p.compatibleMarkings) specs.push(["Marquages conseillés", p.compatibleMarkings.join(", ")]);
    $("#cfgSpecs").innerHTML = specs.map(function (s) { return "<dt>" + esc(s[0]) + "</dt><dd>" + esc(s[1]) + "</dd>"; }).join("");

    var src = $("#cfgSource");
    if (p.sourceUrl && /toptex\.com/.test(p.sourceUrl)) {
      src.href = p.sourceUrl; src.hidden = false;
    } else { src.hidden = true; }
  }

  function buildColorStep(p) {
    var colors = (p.availableColors && p.availableColors.length) ? p.availableColors : ["Standard"];
    var H = window.CATALOG_HELPERS;
    $("#colorSwatches").innerHTML = colors.map(function (c) {
      var hex = H ? H.hexFor(c) : "#e6e7ea";
      var active = c === state.config.color ? " active" : "";
      return '<div class="swatch' + active + '" data-color="' + esc(c) + '">' +
        '<span class="swatch-dot" style="background:' + hex + '"></span><span>' + esc(c) + "</span></div>";
    }).join("");
    $("#selectedColorLabel").textContent = state.config.color;
    $$("#colorSwatches .swatch").forEach(function (sw) {
      sw.addEventListener("click", function () {
        state.config.color = sw.dataset.color;
        $$("#colorSwatches .swatch").forEach(function (s) { s.classList.remove("active"); });
        sw.classList.add("active");
        $("#selectedColorLabel").textContent = sw.dataset.color;
        updatePreview();
      });
    });
  }

  function buildSizeStep(p) {
    var sizes = (p.availableSizes && p.availableSizes.length) ? p.availableSizes : TAILLES.unique;
    $("#sizeMatrix").innerHTML = sizes.map(function (s) {
      var val = state.config.sizes[s] || 0;
      return '<div class="size-cell' + (val > 0 ? " filled" : "") + '" data-size-cell="' + esc(s) + '">' +
        "<label>" + esc(s) + "</label>" +
        '<input type="number" min="0" inputmode="numeric" value="' + (val || "") + '" data-size="' + esc(s) + '" placeholder="0" /></div>';
    }).join("");
    $$('#sizeMatrix input').forEach(function (inp) {
      inp.addEventListener("input", function () {
        var v = Math.max(0, parseInt(inp.value, 10) || 0);
        state.config.sizes[inp.dataset.size] = v;
        inp.closest(".size-cell").classList.toggle("filled", v > 0);
        updateSizeSummary(p);
      });
    });
    updateSizeSummary(p);
  }

  function totalQty() {
    return Object.keys(state.config.sizes).reduce(function (sum, k) { return sum + (state.config.sizes[k] || 0); }, 0);
  }

  function updateSizeSummary(p) {
    var qty = totalQty();
    $("#totalQty").textContent = qty;
    $("#unitPrice").textContent = p.priceIndicative != null ? euro(p.priceIndicative) : "Sur demande";
    $("#subTotal").textContent = (p.priceIndicative != null && qty > 0) ? euro(p.priceIndicative * qty) : "-";
  }

  /* --------------------------- Marquages --------------------------- */
  function buildMarkingStep(p) {
    renderMarkings(p);
    var addBtn = $("#addMarkingBtn");
    addBtn.onclick = function () {
      state.config.markings.push(newMarking(p));
      renderMarkings(p);
    };
    if (!state.config.markings.length) {
      // proposer un premier marquage pre-rempli
      state.config.markings.push(newMarking(p));
      renderMarkings(p);
    }
  }

  function newMarking(p) {
    var zones = (p.customizationZones && p.customizationZones.length) ? p.customizationZones : MARKING_ZONES;
    var types = (p.compatibleMarkings && p.compatibleMarkings.length) ? p.compatibleMarkings : MARKING_TYPES;
    return { id: uid(), type: types[0], zone: zones[0], file: null, width: "", height: "", color: "", text: "", font: "", comment: "" };
  }

  function renderMarkings(p) {
    var zones = (p.customizationZones && p.customizationZones.length) ? p.customizationZones.concat(MARKING_ZONES.filter(function (z) { return p.customizationZones.indexOf(z) === -1; })) : MARKING_ZONES;
    var types = (p.compatibleMarkings && p.compatibleMarkings.length) ? p.compatibleMarkings.concat(MARKING_TYPES.filter(function (t) { return p.compatibleMarkings.indexOf(t) === -1; })) : MARKING_TYPES;

    $("#markingsList").innerHTML = state.config.markings.map(function (m, i) {
      return '' +
      '<div class="marking-card" data-mk="' + m.id + '">' +
        '<div class="marking-head"><h4>Marquage ' + (i + 1) + '</h4>' +
          '<button type="button" class="marking-remove" data-remove="' + m.id + '">Supprimer</button></div>' +
        '<div class="mk-grid">' +
          mkSelect("Type de marquage", "type", types, m.type) +
          mkSelect("Zone de marquage", "zone", zones, m.zone) +
          '<div class="mk-field full mk-file">' +
            '<label>Fichier (logo ou visuel)</label>' +
            '<label class="mk-dropzone"><input type="file" accept="' + ACCEPTED_FILES + '" data-field="file" />' +
              '<span class="mk-dropzone-label">Cliquez pour choisir un fichier (' + ACCEPTED_FILES.toUpperCase().replace(/\./g, "") + ')</span></label>' +
            '<div class="mk-filebox"></div>' +
          '</div>' +
          mkInput("Largeur souhaitée (cm)", "width", m.width, "number") +
          mkInput("Hauteur souhaitée (cm)", "height", m.height, "number") +
          mkInput("Couleur du marquage", "color", m.color, "text") +
          mkInput("Police souhaitée (si texte)", "font", m.font, "text") +
          mkInput("Texte à broder / floquer", "text", m.text, "text", true) +
          '<div class="mk-field full"><label>Commentaire libre</label><textarea data-field="comment" rows="2">' + esc(m.comment) + '</textarea></div>' +
        '</div>' +
      '</div>';
    }).join("");

    // Rebrancher evenements + apercu fichier
    $$("#markingsList .marking-card").forEach(function (card) {
      var m = state.config.markings.find(function (x) { return x.id === card.dataset.mk; });
      $$("[data-field]", card).forEach(function (el) {
        if (el.type === "file") {
          el.addEventListener("change", function () { handleFile(el, m, card); });
        } else {
          el.addEventListener("input", function () { m[el.dataset.field] = el.value; if (el.dataset.field === "zone" || el.dataset.field === "text") updatePreview(); });
          if (el.dataset.field === "zone") el.addEventListener("change", updatePreview);
        }
      });
      renderFileBox(m, card);
    });
    $$("#markingsList [data-remove]").forEach(function (b) {
      b.addEventListener("click", function () {
        state.config.markings = state.config.markings.filter(function (x) { return x.id !== b.dataset.remove; });
        renderMarkings(p); updatePreview();
      });
    });
  }

  function mkSelect(label, field, opts, val) {
    return '<div class="mk-field"><label>' + esc(label) + '</label><select data-field="' + field + '">' +
      opts.map(function (o) { return '<option' + (o === val ? " selected" : "") + ">" + esc(o) + "</option>"; }).join("") + "</select></div>";
  }
  function mkInput(label, field, val, type, full) {
    return '<div class="mk-field' + (full ? " full" : "") + '"><label>' + esc(label) + '</label>' +
      '<input type="' + (type || "text") + '" data-field="' + field + '" value="' + esc(val) + '"' + (type === "number" ? ' min="0" step="0.1"' : "") + ' /></div>';
  }

  function handleFile(input, marking, card) {
    var file = input.files && input.files[0];
    if (!file) return;
    var name = file.name, size = file.size, type = file.type || name.split(".").pop();
    var isImg = /\.(png|jpe?g|svg)$/i.test(name);
    marking.file = { name: name, size: size, type: type, isImage: isImg, dataUrl: null };
    if (isImg) {
      var reader = new FileReader();
      reader.onload = function (e) {
        state.fileStore[marking.id] = e.target.result;     // garde en memoire (non persiste)
        marking.file.dataUrl = e.target.result;
        renderFileBox(marking, card); updatePreview();
      };
      reader.readAsDataURL(file);
    } else {
      renderFileBox(marking, card); updatePreview();
    }
  }

  function renderFileBox(marking, card) {
    var box = $(".mk-filebox", card);
    if (!marking.file) { box.innerHTML = ""; return; }
    var f = marking.file;
    var kb = f.size ? (f.size > 1048576 ? (f.size / 1048576).toFixed(1) + " Mo" : Math.round(f.size / 1024) + " Ko") : "";
    var thumb = (f.isImage && (f.dataUrl || state.fileStore[marking.id]))
      ? '<img src="' + (f.dataUrl || state.fileStore[marking.id]) + '" alt="apercu" />'
      : '<span class="mk-fileicon">' + esc((f.name.split(".").pop() || "?").toUpperCase()) + "</span>";
    box.innerHTML = '<div class="mk-filepreview">' + thumb +
      '<div class="mk-fileinfo"><strong>' + esc(f.name) + "</strong><small>" + esc(kb) +
      (f.isImage ? "" : " &#183; vectoriel recommandé") + "</small></div>" +
      '<button type="button" title="Retirer">&times;</button></div>';
    $(".mk-filepreview button", box).addEventListener("click", function () {
      marking.file = null; delete state.fileStore[marking.id];
      box.innerHTML = ""; updatePreview();
      var inp = $('input[type="file"]', card); if (inp) inp.value = "";
    });
  }

  /* --------------------------- Apercu / mockup --------------------------- */
  function buildPreviewViews(p) {
    var views = (p.views && p.views.length) ? p.views : ["face"];
    $("#previewViews").innerHTML = views.map(function (v) {
      return '<button type="button" class="pv-btn' + (v === state.config.view ? " active" : "") + '" data-view="' + v + '">' + esc(cap(v)) + "</button>";
    }).join("");
    $$("#previewViews .pv-btn").forEach(function (b) {
      b.addEventListener("click", function () {
        state.config.view = b.dataset.view;
        $$("#previewViews .pv-btn").forEach(function (x) { x.classList.remove("active"); });
        b.classList.add("active");
        updatePreview();
      });
    });
  }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  // Position approximative de l'overlay (en % du stage) selon la zone et la vue.
  function zonePosition(zone, view) {
    var z = zone.toLowerCase();
    var front = view === "face", back = view === "dos";
    if (z.indexOf("panneau avant") !== -1 || z.indexOf("bonnet face") !== -1) return front ? { x: 50, y: 38, w: 28 } : null;
    if (z.indexOf("cœur gauche") !== -1) return front ? { x: 64, y: 40, w: 16 } : null;
    if (z.indexOf("cœur droit") !== -1) return front ? { x: 36, y: 40, w: 16 } : null;
    if (z.indexOf("face centre") !== -1 || z === "avant") return front ? { x: 50, y: 52, w: 34 } : null;
    if (z.indexOf("face bas") !== -1) return front ? { x: 50, y: 66, w: 26 } : null;
    if (z.indexOf("dos haut") !== -1) return back ? { x: 50, y: 34, w: 30 } : null;
    if (z.indexOf("dos centre") !== -1 || z === "arrière") return back ? { x: 50, y: 50, w: 36 } : null;
    if (z.indexOf("dos bas") !== -1) return back ? { x: 50, y: 66, w: 28 } : null;
    if (z.indexOf("manche gauche") !== -1) return front ? { x: 86, y: 44, w: 12 } : null;
    if (z.indexOf("manche droite") !== -1) return front ? { x: 14, y: 44, w: 12 } : null;
    if (z.indexOf("côté") !== -1) return view === "cote" ? { x: 50, y: 50, w: 22 } : null;
    return front ? { x: 50, y: 50, w: 26 } : null;
  }

  function updatePreview() {
    var p = findProduct(state.config.productId);
    if (!p) return;
    var view = state.config.view || "face";
    var color = state.config.color;
    var fb = fallbackPlaceholder(shapeHint(p), color, p.reference, view);
    var stored = p.images && (view === "dos" ? p.images.back : view === "cote" ? p.images.side : p.images.front);
    var img = $("#previewImage");
    img.onerror = function () { img.onerror = null; img.src = fb; };
    // La photo reelle (face) ne represente qu'une couleur. Les mockups SVG,
    // eux, sont regeneres a la couleur choisie. On garde donc la vraie photo
    // uniquement pour la couleur par defaut et on bascule sur le mockup colore
    // des que l'utilisateur choisit une autre couleur, pour que l'apercu suive.
    var isDefaultColor = !p.availableColors || !p.availableColors.length || color === p.availableColors[0];
    var useReal = stored && stored.indexOf("data:image/svg") !== 0 && isDefaultColor;
    img.src = useReal ? stored : fb;

    var layer = $("#previewOverlays");
    layer.innerHTML = state.config.markings.map(function (m) {
      var pos = zonePosition(m.zone, view);
      if (!pos) return "";
      var du = m.file && (m.file.dataUrl || state.fileStore[m.id]);
      // On n'affiche sur le vetement que les marquages reellement renseignes
      // (visuel ou texte). Un marquage vide ne doit pas polluer l'apercu.
      if (!du && !m.text) return "";
      var content = du
        ? '<img src="' + du + '" alt="" />'
        : '<span class="mk-text">' + esc(m.text) + "</span>";
      var h = pos.h || pos.w;
      return '<div class="mk-overlay" style="left:' + pos.x + "%;top:" + pos.y + "%;width:" + pos.w + "%;height:" + h + '%">' + content + "</div>";
    }).join("");
  }

  /* --------------------------- Navigation etapes --------------------------- */
  function goToStep(n) {
    state.step = n;
    $$(".cstep").forEach(function (s) { s.hidden = parseInt(s.dataset.step, 10) !== n; });
    $$(".cp-step").forEach(function (cp) {
      var k = parseInt(cp.dataset.step, 10);
      cp.classList.toggle("active", k === n);
      cp.classList.toggle("done", k < n);
    });
    $("#cpBarFill").style.width = (n / 5 * 100) + "%";
    $("#cfgPrev").hidden = n === 1;
    var last = n === 5;
    var stepNames = { 2: "Couleur", 3: "Tailles", 4: "Marquage", 5: "Récapitulatif" };
    if (!last) $("#cfgNext").textContent = "Suivant : " + stepNames[n + 1] + " \u203A";
    $("#cfgNext").hidden = last;
    $("#cfgAdd").hidden = !last;
    if (last) buildConfigRecap();
    var body = $("#configBody"); if (body) body.scrollTop = 0;
    var steps = $(".config-steps"); if (steps) steps.scrollTop = 0;
  }

  function nextStep() {
    var p = findProduct(state.config.productId);
    if (state.step === 3 && totalQty() === 0) { toast("Indiquez au moins une quantité."); return; }
    if (state.step < 5) goToStep(state.step + 1);
  }
  function prevStep() { if (state.step > 1) goToStep(state.step - 1); }

  function buildConfigRecap() {
    var p = findProduct(state.config.productId);
    var qty = totalQty();
    var sizesStr = Object.keys(state.config.sizes).filter(function (s) { return state.config.sizes[s] > 0; })
      .map(function (s) { return s + " x" + state.config.sizes[s]; }).join(", ") || "Aucune taille renseignée";

    var rows = [
      ["Produit", p.name], ["Marque", p.brand], ["Référence", p.reference],
      ["Couleur", state.config.color], ["Tailles", sizesStr], ["Quantité totale", String(qty)]
    ];
    if (p.priceIndicative != null) {
      rows.push(["Prix indicatif unitaire", euro(p.priceIndicative) + " HT"]);
      rows.push(["Sous-total indicatif", qty > 0 ? euro(p.priceIndicative * qty) + " HT" : "-"]);
    } else { rows.push(["Prix", "Sur demande"]); }

    var marksHtml = state.config.markings.length
      ? state.config.markings.map(function (m, i) {
          var bits = ["Marquage " + (i + 1) + " : " + m.type + " - " + m.zone];
          if (m.text) bits.push("texte \"" + m.text + "\"");
          if (m.width || m.height) bits.push((m.width || "?") + " x " + (m.height || "?") + " cm");
          if (m.color) bits.push("couleur " + m.color);
          if (m.file) bits.push("fichier " + m.file.name);
          return '<div class="recap-mark">' + esc(bits.join("  \u00B7  ")) + "</div>";
        }).join("")
      : '<div class="recap-mark">Aucun marquage</div>';

    $("#cfgRecap").innerHTML =
      '<div class="recap-block"><h4>Article</h4>' +
        rows.map(function (r) { return '<div class="recap-row"><span>' + esc(r[0]) + "</span><strong>" + esc(r[1]) + "</strong></div>"; }).join("") +
      "</div>" +
      '<div class="recap-block"><h4>Marquages</h4>' + marksHtml + "</div>" +
      '<p class="field-note">Le prix final peut varier selon le type de marquage, les quantités et la faisabilité technique. Un BAT pourra être validé avant production.</p>';
  }

  function addConfigToRequest() {
    var p = findProduct(state.config.productId);
    if (totalQty() === 0) { toast("Indiquez au moins une quantité avant d'ajouter."); goToStep(3); return; }

    var item = {
      lineId: uid(),
      productId: p.id,
      name: p.name, brand: p.brand, reference: p.reference, category: p.category,
      sourceUrl: p.sourceUrl, gender: p.gender,
      color: state.config.color,
      sizes: Object.keys(state.config.sizes).reduce(function (o, k) { if (state.config.sizes[k] > 0) o[k] = state.config.sizes[k]; return o; }, {}),
      priceIndicative: p.priceIndicative,
      thumb: p.images ? p.images.front : "",
      markings: state.config.markings.map(function (m) {
        return {
          type: m.type, zone: m.zone, width: m.width, height: m.height,
          color: m.color, text: m.text, font: m.font, comment: m.comment,
          file: m.file ? { name: m.file.name, size: m.file.size, type: m.file.type, isImage: m.file.isImage } : null
        };
      })
    };

    if (state.editingIndex >= 0) { state.request[state.editingIndex] = item; state.editingIndex = -1; }
    else state.request.push(item);

    saveRequest();
    closeModal("config");
    renderRequest();
    toast("Article ajouté à votre demande.");
  }

  /* ============================ MA DEMANDE ============================ */
  function loadRequest() {
    try { state.request = JSON.parse(localStorage.getItem(STORAGE_KEY)) || []; }
    catch (e) { state.request = []; }
  }
  function saveRequest() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state.request)); }
    catch (e) { /* quota */ }
    updateRequestCount();
  }
  function updateRequestCount() {
    var n = state.request.length;
    $("#requestCount").textContent = n;
    var m = $("#mobileRequestCount"); if (m) m.textContent = n;
  }

  function lineQty(item) { return Object.keys(item.sizes).reduce(function (s, k) { return s + item.sizes[k]; }, 0); }

  function renderRequest() {
    updateRequestCount();
    var box = $("#requestItems");
    if (!state.request.length) {
      box.innerHTML = '<div class="drawer-empty">Votre demande est vide.<br>Parcourez le catalogue et personnalisez un article.</div>';
      $("#toFormBtn").disabled = true;
      return;
    }
    $("#toFormBtn").disabled = false;

    box.innerHTML = state.request.map(function (it, idx) {
      var qty = lineQty(it);
      var sizesStr = Object.keys(it.sizes).map(function (s) { return s + " x" + it.sizes[s]; }).join(", ");
      var sub = it.priceIndicative != null ? euro(it.priceIndicative * qty) + " HT indicatif" : "Prix sur demande";
      var fb = fallbackPlaceholder("tshirt", it.color, it.reference, "face");
      var marks = it.markings.length
        ? '<div class="req-marks">' + it.markings.map(function (m) {
            return '<div class="req-mark">' + esc(m.type + " - " + m.zone) + (m.file ? " &#183; " + esc(m.file.name) : "") + (m.text ? ' &#183; "' + esc(m.text) + '"' : "") + "</div>";
          }).join("") + "</div>"
        : "";
      return '' +
      '<div class="req-item" data-line="' + it.lineId + '">' +
        '<div class="req-item-head">' +
          '<img src="' + esc(it.thumb || fb) + '" onerror="this.onerror=null;this.src=\'' + fb.replace(/'/g, "%27") + '\'" alt="">' +
          '<div class="req-item-info"><h4>' + esc(it.name) + "</h4>" +
            "<p>" + esc(it.brand + "  \u00B7  Ref. " + it.reference) + "</p>" +
            "<p>Couleur : " + esc(it.color) + "</p></div>" +
        "</div>" +
        '<div class="req-item-detail"><span class="tag-line">Tailles :</span> ' + esc(sizesStr) + " &#183; <strong>" + qty + " pièces</strong>" + marks + "</div>" +
        '<div class="req-item-foot"><strong>' + sub + "</strong>" +
          '<div class="req-item-actions">' +
            '<button data-edit="' + idx + '">Modifier</button>' +
            '<button data-dup="' + idx + '">Dupliquer</button>' +
            '<button class="del" data-del="' + idx + '">Supprimer</button>' +
          "</div></div>" +
      "</div>";
    }).join("");

    $$("#requestItems [data-edit]").forEach(function (b) { b.addEventListener("click", function () { editLine(+b.dataset.edit); }); });
    $$("#requestItems [data-dup]").forEach(function (b) { b.addEventListener("click", function () { dupLine(+b.dataset.dup); }); });
    $$("#requestItems [data-del]").forEach(function (b) { b.addEventListener("click", function () { delLine(+b.dataset.del); }); });
  }

  function editLine(idx) {
    var it = state.request[idx];
    var p = findProduct(it.productId);
    if (!p) { toast("Produit introuvable."); return; }
    var sizes = {};
    (p.availableSizes || []).forEach(function (s) { sizes[s] = it.sizes[s] || 0; });
    Object.keys(it.sizes).forEach(function (s) { sizes[s] = it.sizes[s]; });
    state.editingIndex = idx;
    closeModal("request");
    openConfigurator(it.productId, {
      productId: it.productId, color: it.color, sizes: sizes,
      markings: it.markings.map(function (m) { return Object.assign({ id: uid(), file: m.file ? { name: m.file.name, size: m.file.size, type: m.file.type, isImage: m.file.isImage, dataUrl: null } : null }, { type: m.type, zone: m.zone, width: m.width, height: m.height, color: m.color, text: m.text, font: m.font, comment: m.comment }); }),
      view: "face"
    });
  }
  function dupLine(idx) {
    var copy = JSON.parse(JSON.stringify(state.request[idx]));
    copy.lineId = uid();
    state.request.splice(idx + 1, 0, copy);
    saveRequest(); renderRequest(); toast("Article dupliqué.");
  }
  function delLine(idx) {
    state.request.splice(idx, 1);
    saveRequest(); renderRequest();
  }
  function clearRequest() {
    if (!state.request.length) return;
    if (!confirm("Vider toute la demande ?")) return;
    state.request = []; saveRequest(); renderRequest(); toast("Demande vidée.");
  }

  /* ============================ ENVOI ============================ */
  function buildRequestPayload(form) {
    var data = {};
    if (form) new FormData(form).forEach(function (v, k) { data[k] = v; });
    return {
      meta: {
        type: "demande_devis",
        paiement: false,
        plateforme: "Boki Agency - Demande textile personnalisée",
        date: new Date().toISOString()
      },
      client: form ? {
        prenom: data.firstName, nom: data.lastName, entreprise: data.company,
        email: data.email, telephone: data.phone,
        adresse: data.address, ville: data.city, codePostal: data.zip,
        dateSouhaitee: data.date, message: data.message
      } : null,
      articles: state.request.map(function (it) {
        return {
          produit: it.name, marque: it.brand, reference: it.reference,
          categorie: it.category, sourceUrl: it.sourceUrl, couleur: it.color,
          tailles: it.sizes, quantiteTotale: lineQty(it),
          prixIndicatif: it.priceIndicative,
          sousTotalIndicatif: it.priceIndicative != null ? +(it.priceIndicative * lineQty(it)).toFixed(2) : null,
          marquages: it.markings
        };
      }),
      totaux: {
        nombreArticles: state.request.length,
        quantiteGlobale: state.request.reduce(function (s, it) { return s + lineQty(it); }, 0)
      }
    };
  }

  function buildTextSummary(payload) {
    var L = [];
    L.push("DEMANDE DE COMMANDE TEXTILE PERSONNALISÉE");
    L.push("Boki Agency - Ceci n'est pas un paiement. Un devis sera transmis avant production.");
    L.push("Date : " + new Date(payload.meta.date).toLocaleString("fr-FR"));
    L.push("");
    if (payload.client) {
      L.push("CONTACT");
      L.push("  " + (payload.client.prenom || "") + " " + (payload.client.nom || "") + "  -  " + (payload.client.entreprise || ""));
      L.push("  Email : " + (payload.client.email || "") + "   Tel : " + (payload.client.telephone || ""));
      if (payload.client.adresse) L.push("  Livraison : " + payload.client.adresse + ", " + (payload.client.codePostal || "") + " " + (payload.client.ville || ""));
      if (payload.client.dateSouhaitee) L.push("  Date souhaitée : " + payload.client.dateSouhaitee);
      if (payload.client.message) L.push("  Message : " + payload.client.message);
      L.push("");
    }
    L.push("ARTICLES (" + payload.totaux.nombreArticles + " - " + payload.totaux.quantiteGlobale + " pièces au total)");
    payload.articles.forEach(function (a, i) {
      L.push("");
      L.push("  " + (i + 1) + ". " + a.produit + " (" + a.marque + ", ref. " + a.reference + ")");
      L.push("     Couleur : " + a.couleur);
      L.push("     Tailles : " + Object.keys(a.tailles).map(function (s) { return s + " x" + a.tailles[s]; }).join(", "));
      L.push("     Quantité : " + a.quantiteTotale + (a.prixIndicatif != null ? "   Prix indic. : " + a.prixIndicatif + " EUR HT   Sous-total : " + a.sousTotalIndicatif + " EUR HT" : "   Prix : sur demande"));
      if (a.sourceUrl && a.sourceUrl.length > 35) L.push("     Source : " + a.sourceUrl);
      if (a.marquages.length) {
        L.push("     Marquages :");
        a.marquages.forEach(function (m, k) {
          var parts = ["       - " + (k + 1) + ". " + m.type + " sur " + m.zone];
          if (m.text) parts.push("texte \"" + m.text + "\"");
          if (m.width || m.height) parts.push((m.width || "?") + "x" + (m.height || "?") + " cm");
          if (m.color) parts.push("couleur " + m.color);
          if (m.font) parts.push("police " + m.font);
          if (m.file) parts.push("fichier joint : " + m.file.name);
          if (m.comment) parts.push("note : " + m.comment);
          L.push(parts.join(" | "));
        });
      } else { L.push("     Marquages : aucun"); }
    });
    L.push("");
    L.push("Prix indicatifs HT. Le prix final est confirmé après validation de la demande.");
    return L.join("\n");
  }

  function download(filename, content, mime) {
    var blob = new Blob([content], { type: mime });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  var lastPayload = null, lastText = null;

  async function submitForm(e) {
    e.preventDefault();
    var form = e.target;
    var status = $("#formStatus");
    status.className = "form-status";

    if (!form.checkValidity()) {
      status.textContent = "Merci de remplir les champs obligatoires et de cocher la case de consentement.";
      status.classList.add("error");
      form.reportValidity();
      return;
    }
    if (!state.request.length) { status.textContent = "Votre demande est vide."; status.classList.add("error"); return; }

    var payload = buildRequestPayload(form);
    var text = buildTextSummary(payload);
    lastPayload = payload; lastText = text;

    var sent = await trySend(payload, text, form);

    closeModal("form");
    showSummary(payload, text, sent);
  }

  /* Tente un envoi reel si un provider est configure. Sinon retourne false. */
  async function trySend(payload, text, form) {
    try {
      if (SEND_CONFIG.provider === "web3forms" && SEND_CONFIG.web3forms.accessKey) {
        var r = await fetch("https://api.web3forms.com/submit", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ access_key: SEND_CONFIG.web3forms.accessKey, subject: "Nouvelle demande textile", message: text, payload: JSON.stringify(payload) })
        });
        return r.ok;
      }
      if (SEND_CONFIG.provider === "formspree" && SEND_CONFIG.formspree.formId) {
        var r2 = await fetch("https://formspree.io/f/" + SEND_CONFIG.formspree.formId, {
          method: "POST", headers: { "Content-Type": "application/json", "Accept": "application/json" },
          body: JSON.stringify({ message: text, payload: payload })
        });
        return r2.ok;
      }
      if (SEND_CONFIG.provider === "endpoint" && SEND_CONFIG.endpoint.url) {
        var r3 = await fetch(SEND_CONFIG.endpoint.url, {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });
        return r3.ok;
      }
      if (SEND_CONFIG.provider === "emailjs" && window.emailjs && SEND_CONFIG.emailjs.serviceId) {
        await window.emailjs.send(SEND_CONFIG.emailjs.serviceId, SEND_CONFIG.emailjs.templateId, { message: text }, SEND_CONFIG.emailjs.publicKey);
        return true;
      }
    } catch (err) { console.warn("Envoi echoue :", err); }
    return false;
  }

  function showSummary(payload, text, sent) {
    var note = sent
      ? "Votre demande a bien été transmise. Notre équipe vous recontacte avec un devis ou une validation avant production."
      : "Votre demande est prête. Aucun service d'envoi n'est configuré : téléchargez le récapitulatif ci-dessous ou connectez un service (Web3Forms, Formspree, EmailJS, endpoint Vercel) pour recevoir les demandes par email. Les fichiers joints ne sont pas transmis tant qu'aucun service n'est branché.";
    $("#summaryNote").textContent = note;
    $("#summaryPre").textContent = text;
    openModal("summary");
  }

  /* ============================ NAV MOBILE ============================ */
  function openMobileNav() {
    var nav = $("#mobileNav"), tog = $("#navToggle");
    if (!nav) return;
    nav.classList.add("open"); nav.setAttribute("aria-hidden", "false");
    if (tog) tog.setAttribute("aria-expanded", "true");
    document.body.style.overflow = "hidden";
  }
  function closeMobileNav() {
    var nav = $("#mobileNav"), tog = $("#navToggle");
    if (!nav || !nav.classList.contains("open")) return;
    nav.classList.remove("open"); nav.setAttribute("aria-hidden", "true");
    if (tog) tog.setAttribute("aria-expanded", "false");
    document.body.style.overflow = "";
  }
  function initMobileNav() {
    var tog = $("#navToggle");
    if (tog) tog.addEventListener("click", function () {
      var nav = $("#mobileNav");
      if (nav && nav.classList.contains("open")) closeMobileNav(); else openMobileNav();
    });
    $$("[data-nav-close]").forEach(function (el) {
      el.addEventListener("click", closeMobileNav);
    });
    var mrb = $("#mobileRequestBtn");
    if (mrb) mrb.addEventListener("click", function () { closeMobileNav(); renderRequest(); openModal("request"); });
  }

  /* ============================ MODALES ============================ */
  var openName = null;
  function openModal(name) {
    var el = name === "request" ? $("#requestDrawer") : $("#" + name + "Modal");
    el.classList.add("open"); el.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    openName = name;
  }
  function closeModal(name) {
    var el = name === "request" ? $("#requestDrawer") : $("#" + name + "Modal");
    el.classList.remove("open"); el.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  }

  function bindModals() {
    $$("[data-close]").forEach(function (el) {
      el.addEventListener("click", function () { closeModal(el.dataset.close); });
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") { ["config", "request", "form", "summary"].forEach(closeModal); closeMobileNav(); }
    });

    initMobileNav();

    $("#openRequestBtn").addEventListener("click", function () { renderRequest(); openModal("request"); });
    if ($("#cfgPrev")) $("#cfgPrev").addEventListener("click", prevStep);
    if ($("#cfgNext")) $("#cfgNext").addEventListener("click", nextStep);
    if ($("#cfgAdd")) $("#cfgAdd").addEventListener("click", addConfigToRequest);
    $("#clearRequest").addEventListener("click", clearRequest);
    $("#toFormBtn").addEventListener("click", function () { closeModal("request"); openModal("form"); });
    $("#requestForm").addEventListener("submit", submitForm);

    $("#copySummary").addEventListener("click", function () {
      navigator.clipboard.writeText($("#summaryPre").textContent).then(function () { toast("Résumé copié."); }, function () { toast("Copie indisponible."); });
    });
    $("#downloadJson").addEventListener("click", function () {
      if (lastPayload) download("demande-textile.json", JSON.stringify(lastPayload, null, 2), "application/json");
    });
    $("#downloadTxt").addEventListener("click", function () {
      if (lastText) download("demande-textile.txt", lastText, "text/plain;charset=utf-8");
    });

    // Etapes cliquables dans la barre de progression
    $$(".cp-step").forEach(function (cp) {
      cp.addEventListener("click", function () {
        var k = parseInt(cp.dataset.step, 10);
        if (k < state.step || k === state.step + 1) {
          if (state.step === 3 && k > 3 && totalQty() === 0) { toast("Indiquez au moins une quantité."); return; }
          goToStep(k);
        }
      });
    });
  }

  /* ============================ ECURIES ============================ */
  function initEcuries() {
    var grid = $("#ecuriesGrid");
    if (!grid) return;
    grid.innerHTML = ECURIES.map(function (e, i) {
      var count = state.products.filter(function (p) { return e.refs.indexOf(p.reference) !== -1; }).length;
      var initials = e.name.replace(/[^A-Za-z ]/g, "").split(/\s+/).slice(0, 2).map(function (w) { return w.charAt(0); }).join("").toUpperCase();
      return '<article class="ecurie-card">' +
        '<span class="ecurie-badge" aria-hidden="true">' + esc(initials) + '</span>' +
        '<h3>' + esc(e.name) + '</h3>' +
        '<p class="ecurie-place">' + esc(e.place) + '</p>' +
        '<p class="ecurie-count">' + count + ' produits référencés</p>' +
        '<button class="btn btn-outline btn-sm" type="button" data-ecurie="' + i + '">Voir leurs produits</button>' +
        '</article>';
    }).join("");
    grid.addEventListener("click", function (ev) {
      var btn = ev.target.closest("[data-ecurie]");
      if (!btn) return;
      var i = parseInt(btn.dataset.ecurie, 10);
      // Le catalogue est sur une autre page : on y navigue avec la selection.
      if (!$("#productGrid")) { location.href = "catalogue.html?ecurie=" + i; return; }
      showEcurie(ECURIES[i]);
    });
    var clear = $("#ecurieClear");
    if (clear) clear.addEventListener("click", resetFilters);
  }

  function showEcurie(e) {
    if (!e) return;
    state.filters = { category: "Tous", search: "", brand: "", color: "", gender: "", sort: "popularity", refs: e.refs.slice() };
    state.page = 1;
    $("#searchInput").value = "";
    $("#brandFilter").value = ""; $("#colorFilter").value = ""; $("#genderFilter").value = ""; $("#sortSelect").value = "popularity";
    $$(".filter-chip").forEach(function (b) { b.classList.toggle("active", b.dataset.cat === "Tous"); });
    var cs = $("#categorySelect"); if (cs) cs.value = "Tous";
    updateEcurieBanner(e.name + " - " + e.place);
    applyFilters();
    var cat = document.getElementById("catalogue");
    if (cat) cat.scrollIntoView({ behavior: "smooth" });
  }

  function updateEcurieBanner(label) {
    var banner = $("#ecurieBanner");
    if (!banner) return;
    if (label) { $("#ecurieBannerName").textContent = label; banner.hidden = false; }
    else { banner.hidden = true; }
  }

  /* ============================ LIVRAISON ============================ */
  function haversine(a, b) {
    var R = 6371, toRad = function (d) { return d * Math.PI / 180; };
    var dLat = toRad(b[0] - a[0]), dLon = toRad(b[1] - a[1]);
    var s = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return Math.round(2 * R * Math.asin(Math.sqrt(s)));
  }

  function findCity(name) {
    if (!name) return null;
    var q = name.trim().toLowerCase();
    var key = Object.keys(CITIES).find(function (c) { return c.toLowerCase() === q; }) ||
      Object.keys(CITIES).find(function (c) { return c.toLowerCase().indexOf(q) === 0; });
    return key ? { name: key, coord: CITIES[key] } : null;
  }

  function shippingCost(distance, qty) {
    if (distance <= 0) return 6;                     // retrait / livraison locale Bordeaux
    var base = 9;
    var perKm = 0.045 * distance;
    var perParcel = Math.ceil(qty / 25) * 4;         // ~1 colis / 25 articles
    return Math.max(9, Math.round(base + perKm + perParcel));
  }

  function shippingDelay(distance) {
    if (distance <= 150) return "24 à 48 h";
    if (distance <= 450) return "48 à 72 h";
    return "72 à 96 h";
  }

  function initShipping() {
    var form = $("#shippingForm");
    if (!form) return;
    var dl = $("#shipCityList");
    if (dl) dl.innerHTML = Object.keys(CITIES).sort().map(function (c) { return '<option value="' + esc(c) + '"></option>'; }).join("");
    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var city = findCity($("#shipCity").value);
      var qty = Math.max(1, parseInt($("#shipQty").value, 10) || 1);
      var res = $("#shippingResult");
      if (!city) {
        $("#srDest").textContent = "Ville non reconnue";
        $("#srDist").textContent = "-"; $("#srDelay").textContent = "-"; $("#srCost").textContent = "-";
        res.hidden = false;
        return;
      }
      var dist = haversine([SHIP_ORIGIN.lat, SHIP_ORIGIN.lon], city.coord);
      $("#srDest").textContent = city.name;
      $("#srDist").textContent = dist + " km";
      $("#srDelay").textContent = shippingDelay(dist);
      $("#srCost").textContent = shippingCost(dist, qty) + " EUR";
      res.hidden = false;
    });
  }

  /* ============================ INIT ============================ */
  async function init() {
    state.products = await loadProducts();
    loadRequest();
    bindModals();
    if ($("#productGrid")) {
      if (!state.products.length) {
        $("#productGrid").innerHTML = '<div class="empty-state">Aucun produit chargé. Vérifiez data/products.js.</div>';
      }
      initCatalog();
    }
    initEcuries();
    initShipping();
    renderRequest();
    updateRequestCount();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
