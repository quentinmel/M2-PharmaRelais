import { useEffect, useState } from "react";
import { Button, Card, Flex, Heading, Text, TextField } from "@radix-ui/themes";
import { afficherCode, nettoyerCode } from "../comptoir-utils.js";
import { jsonRequest, readProblem } from "../api.js";
import Notice from "../Notice.jsx";

export default function ComptoirPage({ code, setCode, onFound, onUnauthorized }) {
  const [problem, setProblem] = useState(null);
  const [busy, setBusy] = useState(false);
  const [remaining, setRemaining] = useState(0);

  useEffect(() => {
    if (remaining <= 0) return undefined;
    const timer = window.setInterval(() => {
      setRemaining((value) => (value <= 1 ? 0 : value - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [remaining > 0]);

  async function search() {
    if (code.length !== 12 || busy || remaining > 0) return;
    setProblem(null);
    setBusy(true);
    try {
      const response = await fetch("/api/comptoir/recherche", jsonRequest("POST", { code }));
      if (response.status === 401) {
        onUnauthorized((await readProblem(response)).title);
        return;
      }
      if (response.ok) {
        onFound(await response.json());
        return;
      }
      setProblem(await readProblem(response));
      if (response.status === 429) {
        const seconds = Number(response.headers.get("Retry-After"));
        if (Number.isInteger(seconds) && seconds > 0) setRemaining(seconds);
      }
    } catch {
      setProblem({ title: "Serveur injoignable. Vérifiez la connexion." });
    } finally {
      setBusy(false);
    }
  }

  const locked = remaining > 0;
  return (
    <Card size="3" style={{ maxWidth: 640, marginInline: "auto" }}>
      <Flex direction="column" gap="4">
        <Heading id="search-title" size="6">Retrouver une ordonnance</Heading>
        <Flex direction="column" gap="2">
          <Text as="label" htmlFor="prescription-code" weight="medium">Code de l’ordonnance</Text>
          <Flex gap="3" wrap="wrap">
            <TextField.Root
              id="prescription-code"
              className="code-input"
              size="3"
              style={{ flex: "1 1 16rem" }}
              value={afficherCode(code)}
              placeholder="ex. K7QM 3XWP 9TDA"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              inputMode="text"
              aria-describedby="code-help"
              onChange={(event) => {
                setCode(nettoyerCode(event.target.value));
                setProblem(null);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") search();
              }}
            />
            <Button size="3" disabled={code.length !== 12 || busy || locked} onClick={search}>
              {locked ? `Rechercher (${remaining} s)` : busy ? "Recherche…" : "Rechercher"}
            </Button>
          </Flex>
          <Text id="code-help" size="2" color="gray">
            12 caractères, sans 0, O, 1 ni I. La douchette peut remplir ce champ.
          </Text>
        </Flex>
        <Notice problem={problem} />
      </Flex>
    </Card>
  );
}
