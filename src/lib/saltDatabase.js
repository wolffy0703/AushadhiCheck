(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.AushadhiSaltDatabase = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const VERSION = "2026.12.27-1";
  const PARACETAMOL_MAX = {
    valueMg: 4000,
    scope: "FDA general maximum for adults and children age 12+; not individualized and not applicable to every person/product. Lower limits may be required.",
    source: "https://www.fda.gov/drugs/safe-use-over-counter-pain-relievers-and-fever-reducers/acetaminophen",
    checkedOn: "2026-12-27"
  };
  const source = (url, checkedOn, note) => ({ url, checkedOn, note });
  const ing = (id, name, amount, unit = "mg") => ({ id, name, mgPerUnit: unit === "mg" ? amount : null, amountPerUnit: amount, unit });
  const entry = (id, brand, aliases, ingredients, url, notes = "Confirm the exact product and directions against its package/prescription.", maxes = {}) => ({
    id, brand, aliases, form: "oral solid", ingredients,
    dailyMaxReferences: maxes,
    foodTimingGuidance: notes,
    provenance: source(url, "2026-12-27", "Product composition listing; package label should be checked by the household."),
    matchStatus: "reference_listing"
  });

  const brands = [
    entry("dolo-650", "Dolo 650", ["Dolo650", "Dolo 650 Tablet"], [ing("paracetamol", "Paracetamol", 650)], "https://www.1mg.com/drugs/dolo-650-tablet-74467", "Food timing: listing does not establish an individualized rule; follow the prescription.", { paracetamol: PARACETAMOL_MAX }),
    entry("crocin-650", "Crocin 650", ["Crocin 650mg", "Crocin 650 Tablet"], [ing("paracetamol", "Paracetamol", 650)], "https://www.1mg.com/drugs/crocin-650-mg-tablet-90532", "Food timing: listing notes it is usually best taken with food; verify package and prescription.", { paracetamol: PARACETAMOL_MAX }),
    entry("calpol-500", "Calpol 500", ["Calpol 500mg", "Calpol 500 Tablet"], [ing("paracetamol", "Paracetamol", 500)], "https://www.1mg.com/drugs-therapeutic-classes/drug-class-305?pageNumber=3", "Food timing not inferred; follow the prescription.", { paracetamol: PARACETAMOL_MAX }),
    entry("calpol-650", "Calpol 650", ["Calpol 650mg"], [ing("paracetamol", "Paracetamol", 650)], "https://www.1mg.com/drugs-therapeutic-classes/drug-class-305?pageNumber=3", "Food timing not inferred; follow the prescription.", { paracetamol: PARACETAMOL_MAX }),
    entry("sumo", "Sumo", ["Sumo Tablet"], [ing("nimesulide", "Nimesulide", 100), ing("paracetamol", "Paracetamol", 325)], "https://www.1mg.com/drugs/sumo-tablet-66681", "Listing says take with food; follow the prescription. No daily maximum encoded."),
    entry("combiflam", "Combiflam", ["Combiflam Tablet"], [ing("ibuprofen", "Ibuprofen", 400), ing("paracetamol", "Paracetamol", 325)], "https://www.sanofi.com/assets/countries/india/docs/consumer-healthcare/for-healthcare-professionals/products-information/Combiflam-Tablets-PI-Jan-2026.pdf", "Manufacturer product information says take with food if stomach-sensitive; follow prescription.", { paracetamol: PARACETAMOL_MAX }),
    entry("zerodol-sp", "Zerodol-SP", ["Zerodol SP", "Zerodol-SP Tablet"], [ing("aceclofenac", "Aceclofenac", 100), ing("paracetamol", "Paracetamol", 325), ing("serratiopeptidase", "Serratiopeptidase", 15)], "https://www.1mg.com/drugs/zerodol-sp-tablet-67307", "Food timing varies; preserve the prescription wording.", { paracetamol: PARACETAMOL_MAX }),
    entry("pan-d-pr", "Pan-D 30/40", ["Pan-D 30mg/40mg", "Pan-D 30/40 Capsule PR"], [ing("domperidone", "Domperidone", 30), ing("pantoprazole", "Pantoprazole", 40)], "https://www.1mg.com/drugs/pan-d-30mg-40mg-capsule-343042", "Listing says usually before breakfast; preserve exact formulation and prescription."),
    entry("pan-40", "Pan 40", ["PAN 40", "Pan 40 Tablet"], [ing("pantoprazole", "Pantoprazole", 40)], "https://www.1mg.com/drugs/PAN-40-MG-TABLET-325250", "Listing says one hour before a meal, preferably morning; follow prescription."),
    entry("omez-20", "Omez 20", ["Omez 20mg", "Omez Capsule"], [ing("omeprazole", "Omeprazole", 20)], "https://www.1mg.com/drugs/omez-capsule-1147617", "Timing depends on formulation and prescription."),
    entry("augmentin-625", "Augmentin 625", ["Augmentin 625 Duo", "Augmentin 625 Duo Tablet"], [ing("amoxicillin", "Amoxicillin", 500), ing("clavulanic-acid", "Clavulanic acid", 125)], "https://www.1mg.com/drugs-therapeutic-classes/drug-class-275", "Take only as prescribed; meal timing is not inferred by the engine."),
    entry("azithral-500", "Azithral 500", ["Azithral 500mg", "Azithral 500 Tablet"], [ing("azithromycin", "Azithromycin", 500)], "https://www.1mg.com/drugs/azithral-500-mg-tablet-325616", "Take only as prescribed; no course/dose inference."),
    entry("telma-40", "Telma 40", ["Telma 40mg", "Telma 40mg Tablet"], [ing("telmisartan", "Telmisartan", 40)], "https://www.1mg.com/drugs/telma-40-mg-tablet-169461", "Keep user-entered time; do not infer individualized timing."),
    entry("telma-h-40-12-5", "Telma-H 40/12.5", ["Telma H 40mg/12.5mg", "Telma H 40/12.5"], [ing("telmisartan", "Telmisartan", 40), ing("hydrochlorothiazide", "Hydrochlorothiazide", 12.5)], "https://www.1mg.com/drugs/telma-h-40-tablet-169462", "Listing notes diuretic-related timing; do not convert this note into a schedule."),
    entry("glycomet-500", "Glycomet 500", ["Glycomet 500mg", "Glycomet 500mg Tablet"], [ing("metformin", "Metformin", 500)], "https://www.1mg.com/drugs/glycomet-500mg-tablet-18033", "Listing says best taken with food; follow prescription."),
    entry("glycomet-gp-1-500", "Glycomet-GP 1/500", ["Glycomet GP 1/500", "Glycomet GP 1mg/500mg"], [ing("glimepiride", "Glimepiride", 1), ing("metformin", "Metformin", 500)], "https://www.1mg.com/drugs/glycomet-gp-1-tablet-154884", "Formulation and food directions must be checked against the pack."),
    entry("ecosprin-75", "Ecosprin 75", ["Ecosprin 75mg", "Ecosprin 75 Tablet"], [ing("aspirin", "Aspirin", 75)], "https://www.1mg.com/drugs/ecosprin-75-tablet-40765", "Do not infer indication or dose from this listing."),
    entry("atorva-10", "Atorva 10", ["Atorva 10mg", "Atorva 10 Tablet"], [ing("atorvastatin", "Atorvastatin", 10)], "https://www.1mg.com/drugs/atorva-10-tablet-150815", "Keep prescribed time and directions."),
    entry("shelcal-500", "Shelcal 500", ["Shelcal 500mg", "Shelcal 500 Tablet"], [ing("calcium-carbonate", "Calcium carbonate", 1250), ing("cholecalciferol", "Cholecalciferol (Vitamin D3)", 250, "IU")], "https://www.1mg.com/otc/shelcal-500-calcium-vitamin-d3-tablet-for-bones-joints-muscles-care-supports-immunity-daily-mineral-blend-otc137210", "Calcium carbonate compound mass and vitamin D IU are separate units; verify the current pack."),
    entry("neurobion-forte", "Neurobion Forte", ["Neurobion Forte Tablet"], [ing("thiamine", "Thiamine", 10), ing("riboflavin", "Riboflavin", 10), ing("pyridoxine", "Pyridoxine", 3), ing("cyanocobalamin", "Cyanocobalamin", 15, "mcg"), ing("nicotinamide", "Nicotinamide", 45), ing("calcium-pantothenate", "Calcium pantothenate", 50)], "https://www.1mg.com/otc/neurobion-forte-tablet-relief-from-tingling-numbness-weakness-otc356742", "Multi-vitamin compositions can vary; verify current pack before matching."),
    entry("montair-lc", "Montair-LC", ["Montair LC", "Montair-LC Tablet"], [ing("levocetirizine", "Levocetirizine", 5), ing("montelukast", "Montelukast", 10)], "https://www.1mg.com/drugs/montair-lc-tablet-565306", "Timing only as prescribed; no individualized threshold encoded."),
    entry("allegra-120", "Allegra 120", ["Allegra 120mg", "Allegra 120 Tablet"], [ing("fexofenadine", "Fexofenadine", 120)], "https://www.1mg.com/drugs/allegra-120-mg-tablet-68763", "Follow package/prescriber food and timing directions."),
    entry("amlokind-at", "Amlokind-AT", ["Amlokind AT", "Amlokind-AT Tablet"], [ing("amlodipine", "Amlodipine", 5), ing("atenolol", "Atenolol", 50)], "https://www.1mg.com/drugs/amlokind-at-tablet-648536", "Verify exact strength on the pack; brand has variants."),
    entry("thyronorm-50", "Thyronorm 50", ["Thyronorm 50mcg", "Thyronorm 50 Tablet"], [ing("levothyroxine", "Levothyroxine (Thyroxine)", 0.05)], "https://www.1mg.com/drugs/thyronorm-50mcg-tablet-357013", "Strength is 50 micrograms (0.05 mg); preserve prescribed fasting/timing wording."),
    entry("rosuvas-10", "Rosuvas 10", ["Rosuvas 10mg", "Rosuvas 10 Tablet"], [ing("rosuvastatin", "Rosuvastatin", 10)], "https://www.1mg.com/drugs/rosuvas-10-tablet-149892", "Keep prescribed time and directions.")
  ];

  function normalize(value) {
    return String(value == null ? "" : value).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().replace(/\s+/g, " ");
  }

  function withoutPresentation(value) {
    return normalize(value).replace(/\s+(tablet|capsule|tab|cap|mg|mcg)$/i, "").replace(/(\d)(mg|mcg)$/i, "$1");
  }

  function editDistanceAtMostOne(a, b) {
    if (Math.abs(a.length - b.length) > 1) return false;
    let i = 0; let j = 0; let edits = 0;
    while (i < a.length && j < b.length) {
      if (a[i] === b[j]) { i += 1; j += 1; continue; }
      edits += 1;
      if (edits > 1) return false;
      if (a.length > b.length) i += 1;
      else if (b.length > a.length) j += 1;
      else { i += 1; j += 1; }
    }
    if (i < a.length || j < b.length) edits += 1;
    return edits <= 1;
  }

  function lookupBrand(query) {
    const q = withoutPresentation(query);
    if (!q) return null;
    const exact = brands.find((item) => [item.brand, ...item.aliases].some((name) => withoutPresentation(name) === q));
    if (exact) return exact;
    const digits = q.match(/\d+(?:\.\d+)?/g)?.join("|") || "";
    const candidates = brands.filter((item) => [item.brand, ...item.aliases].some((name) => {
      const n = withoutPresentation(name);
      const otherDigits = n.match(/\d+(?:\.\d+)?/g)?.join("|") || "";
      return digits === otherDigits && editDistanceAtMostOne(q.replace(/\s/g, ""), n.replace(/\s/g, ""));
    }));
    return candidates.length === 1 ? candidates[0] : null;
  }

  function listKnownBrands() {
    return brands.map((item) => ({ ...item, aliases: [...item.aliases], ingredients: item.ingredients.map((salt) => ({ ...salt })), dailyMaxReferences: { ...item.dailyMaxReferences }, provenance: { ...item.provenance } }));
  }

  return { VERSION, listKnownBrands, lookupBrand };
});
