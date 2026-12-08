export async function readProblem(response) {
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

export function jsonRequest(method, body) {
  return {
    method,
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  };
}

export async function getJson(path) {
  const response = await fetch(path, { credentials: "same-origin" });
  if (response.status === 401) return { unauthorized: await readProblem(response) };
  if (!response.ok) return { problem: await readProblem(response) };
  return { data: await response.json() };
}
