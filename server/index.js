import express from "express";

const PORT = Number(process.env.PORT) || 4010;
const CODE = /^[A-HJ-NP-Z2-9]{12}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MOTIFS = new Set([
  "ERREUR_POSOLOGIE",
  "ERREUR_MEDICAMENT",
  "TRAITEMENT_ARRETE",
  "INTERACTION",
  "ERREUR_PATIENT",
  "AUTRE",
]);
const MAX_ECHECS = 5;
const BLOCAGE_SECONDES = 60;

const comptoirSessions = {
  essai: {
    nom: "Nadia Benali",
    role: "PHARMACIEN",
    pharmacie: "Pharmacie Bellevue",
    rpps: "10000000001",
  },
  preparateur: {
    nom: "Léo Garcia",
    role: "PREPARATEUR",
    pharmacie: "Pharmacie Bellevue",
    rpps: null,
  },
};

const medecinSessions = {
  essai: { id: "roche", nom: "Dr Julien Roche" },
};

const ordonnances = [
  {
    id: "6f1c2a9e-4b7d-4e2a-9c3f-1d8e5b7a2c40",
    code: "K7QM3XWP9TDA",
    medecinId: "roche",
    patient: { nom: "Leroy", prenom: "Camille", dateNaissance: "1991-03-14" },
    patientAffiche: "Camille Leroy",
    prescripteur: { nom: "Dr Julien Roche", specialite: "cardiologue", rpps: "10000000000" },
    emiseLe: "2026-12-08",
    valableJusquAu: "2027-03-08",
    lignes: [{ medicament: "Bisoprolol 2,5 mg", posologie: "1 comprimé le matin", duree: "30 jours" }],
    renouvellement: { total: 1, effectuees: 0, prochaineDes: "2026-12-08" },
    statut: "EN_ATTENTE",
    delivreeLe: null,
    annuleeLe: null,
    motifAnnulation: null,
  },
  {
    id: "0b7e4d21-8c3a-4f6e-a1d5-7e9c2b4f6a18",
    code: "M4RN7B2K8QWP",
    medecinId: "roche",
    patient: { nom: "Martin", prenom: "Hugo", dateNaissance: "1958-06-02" },
    patientAffiche: "Hugo Martin",
    prescripteur: { nom: "Dr Julien Roche", specialite: "cardiologue", rpps: "10000000000" },
    emiseLe: "2026-11-04",
    valableJusquAu: "2027-02-04",
    lignes: [{ medicament: "Metformine 1000 mg", posologie: "1 comprimé matin et soir", duree: "1 mois, à renouveler 2 fois" }],
    renouvellement: { total: 3, effectuees: 1, prochaineDes: "2027-01-04" },
    statut: "A_RENOUVELER",
    delivreeLe: "2026-12-04T10:00:00+01:00",
    annuleeLe: null,
    motifAnnulation: null,
  },
  {
    id: "9a4e1c7b-2d5f-4b8a-b3e6-0c1d2e3f4a5b",
    code: "YN5F3R2D7HQA",
    medecinId: "roche",
    patient: { nom: "Ferrand", prenom: "Yanis", dateNaissance: "2014-05-19" },
    patientAffiche: "Yanis Ferrand",
    prescripteur: { nom: "Dr Julien Roche", specialite: "cardiologue", rpps: "10000000000" },
    emiseLe: "2026-12-02",
    valableJusquAu: "2027-03-02",
    lignes: [{ medicament: "Amoxicilline 500 mg", posologie: "1 gélule matin et soir", duree: "7 jours" }],
    renouvellement: { total: 1, effectuees: 0, prochaineDes: "2026-12-02" },
    statut: "EN_ATTENTE",
    delivreeLe: null,
    annuleeLe: null,
    motifAnnulation: null,
  },
  {
    id: "8c5d6e7f-1a2b-4c3d-9e8f-7a6b5c4d3e2f",
    code: "N3S8M2C4H6QP",
    medecinId: "roche",
    patient: { nom: "Marchand", prenom: "Inès", dateNaissance: "1986-01-22" },
    patientAffiche: "Inès Marchand",
    prescripteur: { nom: "Dr Julien Roche", specialite: "cardiologue", rpps: "10000000000" },
    emiseLe: "2026-09-03",
    valableJusquAu: "2026-12-03",
    lignes: [{ medicament: "Paracétamol 1 g", posologie: "1 comprimé 3 fois par jour", duree: "5 jours" }],
    renouvellement: { total: 1, effectuees: 0, prochaineDes: "2026-09-03" },
    statut: "EXPIREE",
    delivreeLe: null,
    annuleeLe: null,
    motifAnnulation: null,
  },
];

const echecs = new Map();

function aujourdHui() {
  return dateParis(new Date()).slice(0, 10);
}

function dateParis(date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Paris",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const value = Object.fromEntries(parts.filter((part) => part.type !== "literal").map((part) => [part.type, part.value]));
  const zone = new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Paris", timeZoneName: "shortOffset" })
    .formatToParts(date)
    .find((part) => part.type === "timeZoneName")?.value ?? "GMT+1";
  const offset = Number((zone.match(/GMT([+-]\d+)/) ?? [, "+1"])[1]);
  const sign = offset >= 0 ? "+" : "-";
  const hours = String(Math.abs(offset)).padStart(2, "0");
  return `${value.year}-${value.month}-${value.day}T${value.hour}:${value.minute}:${value.second}${sign}${hours}:00`;
}

function dateFr(iso) {
  const [year, month, day] = iso.split("-");
  return `${day}/${month}/${year}`;
}

function cookie(req, name) {
  const header = req.headers.cookie ?? "";
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return "";
}

function probleme(res, status, type, title, detail) {
  res.status(status).type("application/problem+json");
  const body = { type, title, status };
  if (detail) body.detail = detail;
  res.json(body);
}

function corpsInvalide(body, autorises) {
  if (body === undefined || body === null || typeof body !== "object" || Array.isArray(body)) return true;
  return Object.keys(body).some((key) => !autorises.includes(key));
}

function vueComptoir(ordonnance) {
  return {
    id: ordonnance.id,
    patient: ordonnance.patient,
    prescripteur: ordonnance.prescripteur,
    emiseLe: ordonnance.emiseLe,
    valableJusquAu: ordonnance.valableJusquAu,
    lignes: ordonnance.lignes,
    renouvellement: ordonnance.renouvellement,
  };
}

function vueMedecin(ordonnance) {
  const vue = {
    id: ordonnance.id,
    patient: ordonnance.patientAffiche,
    emiseLe: ordonnance.emiseLe,
    statut: ordonnance.statut,
  };
  if (ordonnance.delivreeLe) vue.delivreeLe = ordonnance.delivreeLe;
  if (ordonnance.annuleeLe) vue.annuleeLe = ordonnance.annuleeLe;
  return vue;
}

function expiree(ordonnance) {
  return ordonnance.statut === "EXPIREE" || ordonnance.valableJusquAu < aujourdHui();
}

function bloquee(res, ordonnance) {
  if (ordonnance.statut === "ANNULEE") {
    probleme(
      res,
      410,
      "/erreurs/annulee",
      "Le prescripteur a annulé cette ordonnance.",
      "Ne délivrez pas. Orientez le patient vers son médecin.",
    );
    return true;
  }
  if (expiree(ordonnance)) {
    probleme(res, 410, "/erreurs/expiree", "Cette ordonnance n'est plus valable.");
    return true;
  }
  if (ordonnance.renouvellement.effectuees >= ordonnance.renouvellement.total) {
    probleme(res, 409, "/erreurs/deja-delivree", "Cette ordonnance a déjà été délivrée.");
    return true;
  }
  const tropTot = ordonnance.renouvellement.effectuees > 0 && ordonnance.renouvellement.prochaineDes > aujourdHui();
  if (tropTot) {
    probleme(
      res,
      409,
      "/erreurs/trop-tot",
      "Le prochain renouvellement n'est pas encore possible.",
      `Possible à partir du ${dateFr(ordonnance.renouvellement.prochaineDes)}.`,
    );
    return true;
  }
  return false;
}

function exigerComptoir(req, res) {
  const session = comptoirSessions[cookie(req, "SESSION")];
  if (!session) {
    probleme(res, 401, "/erreurs/session", "Reconnectez-vous");
    return null;
  }
  return session;
}

function exigerMedecin(req, res) {
  const session = medecinSessions[cookie(req, "SESSION_PRO")];
  if (!session) {
    probleme(res, 401, "/erreurs/session", "Reconnectez-vous");
    return null;
  }
  return session;
}

function lireCode(req, res) {
  if (corpsInvalide(req.body, ["code"]) || typeof req.body.code !== "string" || !CODE.test(req.body.code)) {
    probleme(res, 400, "/erreurs/invalide", "Demande invalide");
    return null;
  }
  return req.body.code;
}

function tropDEssais(cle, res) {
  const etat = echecs.get(cle);
  if (!etat || etat.jusqua <= Date.now()) return false;
  const secondes = Math.max(1, Math.ceil((etat.jusqua - Date.now()) / 1000));
  res.set("Retry-After", String(secondes));
  probleme(res, 429, "/erreurs/trop-d-essais", "Trop de codes incorrects. Réessayez dans une minute.");
  return true;
}

function noterEchec(cle) {
  const etat = echecs.get(cle) ?? { nombre: 0, jusqua: 0 };
  if (etat.jusqua > 0 && etat.jusqua <= Date.now()) {
    etat.nombre = 0;
    etat.jusqua = 0;
  }
  etat.nombre += 1;
  if (etat.nombre >= MAX_ECHECS) {
    etat.jusqua = Date.now() + BLOCAGE_SECONDES * 1000;
    etat.nombre = 0;
  }
  echecs.set(cle, etat);
}

function trouverParCode(code) {
  return ordonnances.find((ordonnance) => ordonnance.code === code) ?? null;
}

const app = express();
app.disable("x-powered-by");
app.use((_req, res, next) => {
  res.set("X-Content-Type-Options", "nosniff");
  next();
});
app.use(express.json({ limit: "20kb" }));

app.get("/api/comptoir/moi", (req, res) => {
  const session = exigerComptoir(req, res);
  if (!session) return;
  res.json({ nom: session.nom, role: session.role, pharmacie: session.pharmacie });
});

app.post("/api/comptoir/recherche", (req, res) => {
  const session = exigerComptoir(req, res);
  if (!session) return;
  const cle = cookie(req, "SESSION");
  if (tropDEssais(cle, res)) return;
  const code = lireCode(req, res);
  if (!code) {
    noterEchec(cle);
    return;
  }
  const ordonnance = trouverParCode(code);
  if (!ordonnance) {
    noterEchec(cle);
    probleme(res, 404, "/erreurs/introuvable", "Aucune ordonnance ne correspond à ce code.");
    return;
  }
  echecs.delete(cle);
  if (ordonnance.statut === "ANNULEE" || expiree(ordonnance) || ordonnance.renouvellement.effectuees >= ordonnance.renouvellement.total) {
    if (bloquee(res, ordonnance)) return;
  }
  res.json(vueComptoir(ordonnance));
});

function agir(req, res, delivrer) {
  const session = exigerComptoir(req, res);
  if (!session) return;
  if (delivrer && session.role !== "PHARMACIEN") {
    probleme(res, 403, "/erreurs/interdit", "Seul un pharmacien peut valider la délivrance.");
    return;
  }
  if (!UUID.test(req.params.id)) {
    probleme(res, 400, "/erreurs/invalide", "Demande invalide");
    return;
  }
  const code = lireCode(req, res);
  if (!code) return;
  const ordonnance = ordonnances.find((item) => item.id === req.params.id && item.code === code);
  if (!ordonnance) {
    probleme(res, 404, "/erreurs/introuvable", "Aucune ordonnance ne correspond à ce code.");
    return;
  }
  if (bloquee(res, ordonnance)) return;
  if (!delivrer) {
    res.status(202).end();
    return;
  }
  const renouvellement = ordonnance.renouvellement;
  renouvellement.effectuees += 1;
  ordonnance.delivreeLe = dateParis(new Date());
  const restantes = renouvellement.total - renouvellement.effectuees;
  if (restantes > 0) {
    const prochaine = new Date(`${aujourdHui()}T12:00:00`);
    prochaine.setMonth(prochaine.getMonth() + 1);
    renouvellement.prochaineDes = prochaine.toISOString().slice(0, 10);
    ordonnance.statut = "A_RENOUVELER";
  } else {
    ordonnance.statut = "DELIVREE";
  }
  const reponse = {
    id: ordonnance.id,
    statut: ordonnance.statut,
    numero: renouvellement.effectuees,
    restantes,
    delivreeLe: ordonnance.delivreeLe,
  };
  if (restantes > 0) reponse.prochaineDes = renouvellement.prochaineDes;
  res.json(reponse);
}

app.post("/api/comptoir/ordonnances/:id/delivrance", (req, res) => agir(req, res, true));
app.post("/api/comptoir/ordonnances/:id/demande-validation", (req, res) => agir(req, res, false));

app.get("/api/comptoir/ordonnances", (_req, res) => {
  probleme(res, 404, "/erreurs/introuvable", "Aucune liste d'ordonnances n'est disponible.");
});

app.get("/api/medecin/ordonnances", (req, res) => {
  const session = exigerMedecin(req, res);
  if (!session) return;
  const filtre = req.query.statut;
  if (filtre !== undefined && !["EN_ATTENTE", "DELIVREE", "EXPIREE", "ANNULEE", "A_RENOUVELER"].includes(filtre)) {
    probleme(res, 400, "/erreurs/invalide", "Demande invalide");
    return;
  }
  const liste = ordonnances
    .filter((ordonnance) => ordonnance.medecinId === session.id)
    .filter((ordonnance) => !filtre || ordonnance.statut === filtre)
    .map(vueMedecin);
  res.json(liste);
});

app.post("/api/medecin/ordonnances/:id/annulation", (req, res) => {
  const session = exigerMedecin(req, res);
  if (!session) return;
  if (!UUID.test(req.params.id)) {
    probleme(res, 400, "/erreurs/invalide", "Demande invalide");
    return;
  }
  if (corpsInvalide(req.body, ["motif", "commentaire"]) || !MOTIFS.has(req.body.motif)) {
    probleme(res, 400, "/erreurs/invalide", "Demande invalide");
    return;
  }
  const ordonnance = ordonnances.find((item) => item.id === req.params.id && item.medecinId === session.id);
  if (!ordonnance) {
    probleme(res, 404, "/erreurs/introuvable", "Aucune ordonnance ne correspond.");
    return;
  }
  if (ordonnance.statut === "DELIVREE") {
    probleme(res, 409, "/erreurs/deja-delivree", "Cette ordonnance a déjà été délivrée.");
    return;
  }
  if (ordonnance.statut === "ANNULEE" || ordonnance.statut === "EXPIREE" || expiree(ordonnance)) {
    probleme(res, 409, "/erreurs/deja-delivree", "Cette ordonnance ne peut plus être annulée.");
    return;
  }
  const effectuees = ordonnance.renouvellement.effectuees;
  ordonnance.statut = "ANNULEE";
  ordonnance.annuleeLe = dateParis(new Date());
  ordonnance.motifAnnulation = req.body.motif;
  res.json({
    id: ordonnance.id,
    statut: "ANNULEE",
    annuleeLe: ordonnance.annuleeLe,
    delivrancesAnnulees: effectuees,
  });
});

app.use("/api", (_req, res) => {
  probleme(res, 404, "/erreurs/introuvable", "Route inconnue.");
});

app.use((err, _req, res, next) => {
  if (err instanceof SyntaxError) {
    probleme(res, 400, "/erreurs/invalide", "Demande invalide");
    return;
  }
  next(err);
});

app.listen(PORT, "127.0.0.1", () => {
  console.log(`PharmaRelais écoute sur http://127.0.0.1:${PORT}`);
});
