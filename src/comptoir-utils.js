const INVALID_CODE_CHARACTERS = /[^A-HJ-NP-Z2-9]/g;

export function nettoyerCode(value) {
  return value.toUpperCase().replace(INVALID_CODE_CHARACTERS, "").slice(0, 12);
}

export function afficherCode(code) {
  return (code.match(/.{1,4}/g) ?? []).join(" ");
}

export function dateLocaleISO(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function renouvellementBloque(renouvellement, aujourdHui = dateLocaleISO()) {
  return renouvellement.effectuees > 0 && renouvellement.prochaineDes > aujourdHui;
}

export function formaterDate(value) {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? new Date(`${value}T12:00:00`)
    : new Date(value);
  return date.toLocaleDateString("fr-FR");
}
