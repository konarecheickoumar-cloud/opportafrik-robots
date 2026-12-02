// Métiers -> image d'illustration (vidéo du jour). Chaque métier a une clé :
// les images vérifiées sont rangées dans video/banque/<clé>-<h|f>-<n>.jpg
// (fabriquées une fois par .github/workflows/banque-images.yml, puis triées à
// l'œil : seules les images nettes et réalistes sont gardées).
export const METIERS = [
  ["assistant", /secr[ée]tair|assistant|administra|accueil|r[ée]ception/i, "administrative assistant sitting at a tidy reception desk with a computer"],
  ["chauffeur", /chauffeur|conducteur|driver|livreur/i, "professional driver in a clean white shirt standing next to a car"],
  ["comptable", /comptab|financ|audit|tr[ée]sor|recouvrement|caisse|caissier|contr[ôo]leur/i, "accountant at a modern office desk with a calculator and documents"],
  ["informatique", /cyber|d[ée]velopp|informati|r[ée]seau|syst[eè]me|digital|web|data|\btic\b|\bit\b|logiciel/i, "IT specialist at a desk with two computer screens in a modern office"],
  ["commercial", /commerc|vente|vendeu|marketing|client|business/i, "sales representative in a bright modern shop"],
  ["communication", /communic|community|journal|m[ée]dia|infograph/i, "communication officer holding a smartphone in a bright creative office"],
  ["sante", /m[ée]dec|infirm|sant[ée]|pharma|sage|m[ée]dical|nutrition|laborantin/i, "nurse wearing medical scrubs and a stethoscope in a clean hospital corridor"],
  ["enseignant", /enseign|professeur|formateur|[ée]ducat|instituteur/i, "teacher standing in front of a classroom blackboard"],
  ["ingenieur", /ing[ée]nieur|technicien|[ée]lectric|m[ée]cani|maintenance|btp|g[ée]nie|chantier|topograph/i, "engineer wearing a white safety helmet and an orange high-visibility vest on a construction site"],
  ["agro", /agro|agri|[ée]levage|v[ée]t[ée]rin|environnement|for[eê]t/i, "agronomist standing in a green crop field holding a tablet"],
  ["logistique", /logisti|magasin|stock|transit|approvision|achat|supply/i, "logistics officer holding a tablet in a warehouse with shelves of boxes"],
  ["rh", /\brh\b|ressources humaines|recrut|talent/i, "human resources officer in a bright meeting room holding a folder"],
  ["juriste", /juri|avocat|droit|notaire|l[ée]gal/i, "lawyer in a dark suit in an office with law books"],
  ["securite", /s[ée]curit|gardien|vigile/i, "security guard in a neat dark uniform at the entrance of a modern building"],
  ["hotellerie", /h[ôo]tel|cuisin|restaura|serveu|p[âa]tissi|boulang/i, "chef in a white chef jacket in a professional kitchen"],
  ["concours", /concours|fonction publique|minist/i, "candidate writing an exam at a desk in a large exam hall"],
  ["etudiant", /bourse|universit|master|doctorat|[ée]tudiant|stage|stagiaire/i, "young graduate holding notebooks on a university campus"],
  ["projet", /projet|coordinat|suivi|[ée]valuation|\bong\b|humanitaire|programme/i, "project officer with a laptop in a meeting room"],
  ["bureau", /./, "professional in a modern office"],
];
export const metier = (o) => METIERS.find(([, re]) => re.test(`${o.title} ${o.categorie ?? ""}`)) ?? METIERS[METIERS.length - 1];

// Consigne pour le générateur : une seule personne adulte, visage net, vraie photo.
export const consigne = (desc, femme) =>
  `professional photograph of one ${femme ? "African woman" : "African man"} aged about 30, ${desc}, ` +
  `looking at the camera with a warm natural smile, wearing smart professional clothes, West Africa, ` +
  `soft daylight, sharp focus on the face, detailed natural skin, 85mm lens, shallow depth of field, ` +
  `high resolution, realistic, vibrant colors, no text, no logo, no watermark`;
