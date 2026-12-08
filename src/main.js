import {
  afficherCode,
  dateLocaleISO,
  formaterDate,
  nettoyerCode,
  renouvellementBloque,
} from "./comptoir-utils.js";

const app = document.querySelector("#app");
const login = { title: "" };
let codeOrdonnance = "";
let ordonnance = null;
let roleComptoir = null;
let countdown = null;
let listRequest = 0;

function navigate(path, replace = false) {
  if (replace) history.replaceState({}, "", path);
  else history.pushState({}, "", path);
  renderRoute();
}

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function showMessage(container, problem, kind = "error") {
  container.replaceChildren();
  container.className = `message ${kind}`;
  container.append(element("p", problem.title));
  if (problem.detail) container.append(element("p", problem.detail, "message-detail"));
  container.hidden = false;
}

async function readProblem(response) {
  try {
    const body = await response.json();
    return {
      type: typeof body.type === "string" ? body.type : "",
      title: typeof body.title === "string" ? body.title : "Réponse d’erreur invalide.",
      detail: typeof body.detail === "string" ? body.detail : "",
    };
  } catch {
    return { type: "", title: "Réponse d’erreur invalide.", detail: "" };
  }
}

async function handleUnauthorized(response) {
  if (response.status !== 401) return false;
  const problem = await readProblem(response);
  login.title = problem.title;
  navigate("/connexion", true);
  return true;
}

async function getJson(path) {
  const response = await fetch(path, { credentials: "same-origin" });
  if (await handleUnauthorized(response)) return null;
  if (!response.ok) return { response, problem: await readProblem(response) };
  return { response, data: await response.json() };
}

function jsonRequest(method, body) {
  return {
    method,
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  };
}

function clearCountdown() {
  if (countdown !== null) window.clearInterval(countdown);
  countdown = null;
}

function renderLogin() {
  const section = element("section", undefined, "card narrow");
  section.append(element("h1", "Connexion requise"));
  if (login.title) showMessage(section.appendChild(element("div")), { title: login.title });
  else section.append(element("p", "Connectez-vous pour accéder à cette page.", "muted"));
  const link = element("a", "Retour au comptoir", "button-link");
  link.href = "/comptoir";
  link.addEventListener("click", event => {
    event.preventDefault();
    login.title = "";
    navigate("/comptoir");
  });
  section.append(link);
  app.replaceChildren(section);
}

function renderSearch() {
  clearCountdown();
  const section = element("section", undefined, "card narrow");
  section.setAttribute("aria-labelledby", "search-title");
  section.append(element("h1", "Retrouver une ordonnance"));
  section.querySelector("h1").id = "search-title";
  const label = element("label", "Code de l’ordonnance");
  label.htmlFor = "prescription-code";
  const row = element("div", undefined, "form-row");
  const input = element("input");
  input.id = "prescription-code";
  input.value = afficherCode(codeOrdonnance);
  input.autocomplete = "off";
  input.autocapitalize = "characters";
  input.spellcheck = false;
  input.inputMode = "text";
  input.placeholder = "ex. K7QM 3XWP 9TDA";
  input.setAttribute("aria-describedby", "code-help");
  const button = element("button", "Rechercher");
  button.type = "button";
  button.disabled = codeOrdonnance.length !== 12;
  const error = element("div", undefined, "message error");
  error.setAttribute("role", "alert");
  error.hidden = true;
  const help = element("p", "12 caractères, sans 0, O, 1 ni I. La douchette peut remplir ce champ.", "muted");
  help.id = "code-help";
  row.append(input, button);
  section.append(label, row, help, error);
  app.replaceChildren(section);

  const updateButton = () => {
    button.disabled = codeOrdonnance.length !== 12 || button.dataset.waiting === "true";
  };
  input.addEventListener("input", () => {
    codeOrdonnance = nettoyerCode(input.value);
    input.value = afficherCode(codeOrdonnance);
    error.hidden = true;
    updateButton();
  });
  input.addEventListener("keydown", event => {
    if (event.key === "Enter" && !button.disabled) search();
  });
  button.addEventListener("click", search);
  input.focus();

  async function search() {
    if (codeOrdonnance.length !== 12 || button.disabled) return;
    error.hidden = true;
    button.disabled = true;
    button.textContent = "Recherche…";
    try {
      const response = await fetch("/api/comptoir/recherche", jsonRequest("POST", { code: codeOrdonnance }));
      if (await handleUnauthorized(response)) return;
      if (response.ok) {
        ordonnance = await response.json();
        navigate("/comptoir/ordonnance");
        return;
      }
      const problem = await readProblem(response);
      showMessage(error, problem);
      if (response.status === 429) startCountdown(response.headers.get("Retry-After"));
    } catch {
      showMessage(error, { title: "Serveur injoignable. Vérifiez la connexion." });
    } finally {
      if (!button.isConnected || button.dataset.waiting === "true") return;
      button.textContent = "Rechercher";
      updateButton();
    }

    function startCountdown(header) {
      const seconds = Number(header);
      if (!Number.isInteger(seconds) || seconds <= 0) {
        button.textContent = "Rechercher";
        button.dataset.waiting = "false";
        updateButton();
        return;
      }
      let remaining = seconds;
      button.dataset.waiting = "true";
      button.textContent = `Rechercher (${remaining} s)`;
      countdown = window.setInterval(() => {
        remaining -= 1;
        if (remaining <= 0) {
          clearCountdown();
          button.dataset.waiting = "false";
          button.textContent = "Rechercher";
          updateButton();
          return;
        }
        button.textContent = `Rechercher (${remaining} s)`;
      }, 1000);
    }
  }
}

function addDefinition(container, label, value) {
  const wrapper = element("div", undefined, "definition");
  wrapper.append(element("dt", label), element("dd", value));
  container.append(wrapper);
}

async function renderPrescription() {
  if (!ordonnance) {
    navigate("/comptoir", true);
    return;
  }
  const current = ordonnance;
  const section = element("section", undefined, "card");
  const heading = element("div", undefined, "section-heading");
  heading.append(element("h1", "Ordonnance à délivrer"));
  const badge = element("span", "À délivrer", "badge");
  heading.append(badge);
  const banner = element("div", undefined, "message");
  banner.setAttribute("role", "status");
  banner.hidden = true;

  const patient = element("dl");
  addDefinition(patient, "Patient", `${current.patient.prenom} ${current.patient.nom}`);
  addDefinition(patient, "Date de naissance", formaterDate(current.patient.dateNaissance));
  const prescriber = element("dl");
  addDefinition(
    prescriber,
    "Prescripteur",
    `${current.prescripteur.nom}, ${current.prescripteur.specialite} · RPPS ${current.prescripteur.rpps}`,
  );
  const dates = element(
    "p",
    `Émise le ${formaterDate(current.emiseLe)} · valable jusqu’au ${formaterDate(current.valableJusquAu)}`,
    "muted",
  );
  const details = element("div", undefined, "prescription-details");
  details.append(element("h2", "Patient"), patient, element("h2", "Prescripteur"), prescriber, dates);

  const renewal = current.renouvellement;
  if (renewal.total > 1) {
    const block = element("section", undefined, "renewal");
    block.append(element("h2", `Délivrance ${renewal.effectuees + 1} sur ${renewal.total}`));
    const progress = element("progress");
    progress.max = renewal.total;
    progress.value = Math.min(renewal.effectuees, renewal.total);
    progress.setAttribute("aria-label", "Progression des délivrances");
    block.append(progress);
    if (renewal.effectuees > 0 && !renouvellementBloque(renewal, dateLocaleISO())) {
      block.append(element("p", `Possible depuis le ${formaterDate(renewal.prochaineDes)}`, "muted"));
    }
    details.append(block);
  }

  const table = element("table", undefined, "data-table");
  const head = element("thead");
  const headerRow = element("tr");
  ["Médicament", "Posologie", "Durée"].forEach(label => headerRow.append(element("th", label)));
  head.append(headerRow);
  const body = element("tbody");
  current.lignes.forEach(line => {
    const row = element("tr");
    [line.medicament, line.posologie, line.duree].forEach(value => row.append(element("td", value)));
    body.append(row);
  });
  table.append(head, body);

  const actions = element("div", undefined, "actions");
  const back = element("button", "Retour", "button-secondary");
  back.type = "button";
  back.addEventListener("click", () => {
    ordonnance = null;
    codeOrdonnance = "";
    navigate("/comptoir");
  });
  const action = element("button", "Chargement…");
  action.type = "button";
  action.hidden = true;
  actions.append(back, action);
  section.append(heading, banner, details, table, actions);
  app.replaceChildren(section);

  let session;
  try {
    session = await getJson("/api/comptoir/moi");
  } catch {
    showMessage(banner, { title: "Serveur injoignable. Vérifiez la connexion." });
    return;
  }
  if (!session) return;
  if (session.problem) {
    showMessage(banner, session.problem);
    return;
  }
  roleComptoir = session.data.role;
  if (!["PHARMACIEN", "PREPARATEUR"].includes(roleComptoir)) {
    showMessage(banner, { title: "Rôle de session non reconnu." });
    return;
  }

  const blocked = renouvellementBloque(renewal, dateLocaleISO());
  const allDispensesDone = renewal.effectuees >= renewal.total;
  action.hidden = blocked || allDispensesDone;
  action.disabled = false;
  action.textContent = roleComptoir === "PHARMACIEN" ? "Délivrer" : "Demander la validation";
  if (blocked) {
    showMessage(
      banner,
      {
        title: `Pas avant le ${formaterDate(renewal.prochaineDes)}`,
        detail: "Le prochain renouvellement n’est pas encore possible.",
      },
      "warning",
    );
  } else if (allDispensesDone) {
    showMessage(banner, { title: "Toutes les délivrances ont été effectuées." }, "info");
  }
  action.addEventListener("click", submitAction);

  async function submitAction() {
    if (!ordonnance || action.disabled || action.hidden) return;
    action.disabled = true;
    const route = roleComptoir === "PHARMACIEN" ? "delivrance" : "demande-validation";
    try {
      const response = await fetch(
        `/api/comptoir/ordonnances/${encodeURIComponent(current.id)}/${route}`,
        jsonRequest("POST", { code: codeOrdonnance }),
      );
      if (await handleUnauthorized(response)) return;
      if (response.status === 200) {
        const result = await response.json();
        const timestamp = new Date(result.delivreeLe);
        const deliveredAt = `${timestamp.toLocaleDateString("fr-FR")} à ${timestamp.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}`;
        badge.textContent = "Délivrée";
        badge.className = "badge success";
        action.hidden = true;
        const success = result.statut === "A_RENOUVELER"
          ? {
              title: `Délivrance ${result.numero} enregistrée le ${deliveredAt}.`,
              detail: `Reste ${result.restantes} délivrance(s), la prochaine à partir du ${formaterDate(result.prochaineDes)}.`,
            }
          : { title: `Délivrée le ${deliveredAt}` };
        showMessage(banner, success, "success");
        return;
      }
      if (response.status === 202) {
        action.hidden = true;
        showMessage(banner, { title: "Demande envoyée au pharmacien." }, "info");
        return;
      }

      const problem = await readProblem(response);
      if (response.status === 410) {
        badge.textContent = problem.type === "/erreurs/annulee" ? "Annulée" : "Bloquée";
        badge.className = "badge danger";
        action.hidden = true;
      } else if (response.status === 409) {
        action.hidden = true;
      } else {
        action.disabled = false;
      }
      showMessage(banner, problem);
    } catch {
      action.disabled = false;
      showMessage(banner, { title: "Serveur injoignable. Vérifiez la connexion." });
    }
  }
}

const FILTERS = [
  ["", "Toutes"],
  ["EN_ATTENTE", "En attente"],
  ["DELIVREE", "Délivrées"],
  ["EXPIREE", "Expirées"],
  ["ANNULEE", "Annulées"],
];
const STATUS_LABELS = {
  EN_ATTENTE: ["En attente", ""],
  A_RENOUVELER: ["À renouveler", "warning"],
  DELIVREE: ["Délivrée", "success"],
  EXPIREE: ["Expirée", "danger"],
  ANNULEE: ["Annulée", "danger"],
};

function renderDoctorPage() {
  const section = element("section", undefined, "card");
  section.append(element("h1", "Mes ordonnances"));
  const filters = element("div", undefined, "filters");
  filters.setAttribute("role", "group");
  filters.setAttribute("aria-label", "Filtrer par statut");
  const listMessage = element("div", undefined, "message error");
  listMessage.setAttribute("role", "alert");
  listMessage.hidden = true;
  const table = element("table", undefined, "data-table");
  const head = element("thead");
  const header = element("tr");
  ["Patient", "Émise le", "Statut", "Action"].forEach(label => header.append(element("th", label)));
  head.append(header);
  const body = element("tbody");
  table.append(head, body);
  section.append(filters, listMessage, table);
  app.replaceChildren(section);

  FILTERS.forEach(([value, label]) => {
    const button = element("button", label, "filter-button");
    button.type = "button";
    button.setAttribute("aria-pressed", "false");
    button.addEventListener("click", () => loadList(value));
    filters.append(button);
  });
  loadList("");

  async function loadList(filter) {
    const requestId = ++listRequest;
    listMessage.hidden = true;
    filters.querySelectorAll("button").forEach(button => {
      button.setAttribute("aria-pressed", String(button.textContent === FILTERS.find(([v]) => v === filter)?.[1]));
    });
    const url = filter
      ? `/api/medecin/ordonnances?statut=${encodeURIComponent(filter)}`
      : "/api/medecin/ordonnances";
    let result;
    try {
      result = await getJson(url);
    } catch {
      if (requestId === listRequest) showMessage(listMessage, { title: "Serveur injoignable. Vérifiez la connexion." });
      return;
    }
    if (!result || requestId !== listRequest) return;
    if (result.problem) {
      showMessage(listMessage, result.problem);
      return;
    }
    body.replaceChildren();
    result.data.forEach(prescription => body.append(makePrescriptionRow(prescription, filter)));
    if (result.data.length === 0) {
      const empty = element("tr");
      const cell = element("td", "Aucune ordonnance.");
      cell.colSpan = 4;
      empty.append(cell);
      body.append(empty);
    }
  }

  function makePrescriptionRow(prescription, filter) {
    const row = element("tr");
    row.append(element("td", prescription.patient), element("td", formaterDate(prescription.emiseLe)));
    const statusCell = element("td");
    const [label, variant] = STATUS_LABELS[prescription.statut] ?? [prescription.statut, ""];
    const status = element("span", label, `badge ${variant}`);
    if (prescription.statut === "DELIVREE" && prescription.delivreeLe) {
      status.textContent = `Délivrée le ${formaterDate(prescription.delivreeLe)} à ${new Date(prescription.delivreeLe).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}`;
    }
    statusCell.append(status);
    row.append(statusCell);
    const actionCell = element("td");
    if (["EN_ATTENTE", "A_RENOUVELER"].includes(prescription.statut)) {
      const cancel = element("button", "Annuler", "button-secondary");
      cancel.type = "button";
      cancel.addEventListener("click", () => confirmCancellation(prescription, filter));
      actionCell.append(cancel);
    }
    row.append(actionCell);
    return row;
  }
}

function confirmCancellation(prescription, filter) {
  const dialog = element("dialog", undefined, "confirm-dialog");
  const form = element("form");
  form.method = "dialog";
  form.append(element("h2", "Annuler l’ordonnance"));
  form.append(element("p", `Ordonnance de ${prescription.patient} du ${formaterDate(prescription.emiseLe)}.`));
  const label = element("label", "Motif (obligatoire)");
  label.htmlFor = "cancel-reason";
  const select = element("select");
  select.id = "cancel-reason";
  select.required = true;
  select.append(new Option("Choisir…", ""));
  [
    ["ERREUR_POSOLOGIE", "Erreur de posologie"],
    ["ERREUR_MEDICAMENT", "Erreur de médicament"],
    ["TRAITEMENT_ARRETE", "Traitement arrêté"],
    ["INTERACTION", "Interaction"],
    ["ERREUR_PATIENT", "Erreur de patient"],
    ["AUTRE", "Autre"],
  ].forEach(([value, text]) => select.append(new Option(text, value)));
  const message = element("div", undefined, "message error");
  message.hidden = true;
  const buttons = element("div", undefined, "actions");
  const close = element("button", "Retour", "button-secondary");
  close.type = "button";
  close.addEventListener("click", () => dialog.close());
  const submit = element("button", "Confirmer l’annulation");
  submit.type = "submit";
  submit.disabled = true;
  select.addEventListener("change", () => {
    submit.disabled = !select.value;
  });
  buttons.append(close, submit);
  form.append(label, select, message, buttons);
  dialog.append(form);
  document.body.append(dialog);
  dialog.addEventListener("close", () => dialog.remove(), { once: true });
  dialog.showModal();
  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (!select.value) return;
    submit.disabled = true;
    try {
      const response = await fetch(
        `/api/medecin/ordonnances/${encodeURIComponent(prescription.id)}/annulation`,
        jsonRequest("POST", { motif: select.value }),
      );
      if (await handleUnauthorized(response)) {
        dialog.close();
        return;
      }
      if (!response.ok) {
        showMessage(message, await readProblem(response));
        submit.disabled = false;
        return;
      }
      dialog.close();
      const notice = element("div", undefined, "toast success");
      notice.setAttribute("role", "status");
      notice.textContent = "Ordonnance annulée.";
      app.prepend(notice);
      await new Promise(resolve => window.setTimeout(resolve, 600));
      if (location.pathname === "/medecin/ordonnances") renderDoctorPage();
    } catch {
      showMessage(message, { title: "Serveur injoignable. Vérifiez la connexion." });
      submit.disabled = false;
    }
  });
}

function renderRoute() {
  clearCountdown();
  const path = location.pathname.replace(/\/+$/, "") || "/";
  if (path === "/comptoir/ordonnance" && !ordonnance) {
    navigate("/comptoir", true);
    return;
  }
  if (path === "/comptoir" || path === "/") {
    if (path === "/") history.replaceState({}, "", "/comptoir");
    renderSearch();
  } else if (path === "/comptoir/ordonnance") {
    renderPrescription();
  } else if (path === "/medecin/ordonnances") {
    renderDoctorPage();
  } else if (path === "/connexion") {
    renderLogin();
  } else {
    navigate("/comptoir", true);
  }
}

window.addEventListener("popstate", renderRoute);
renderRoute();
