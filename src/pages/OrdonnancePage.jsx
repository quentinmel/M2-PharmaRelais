import { useEffect, useState } from "react";
import { Badge, Button, Card, Flex, Heading, Progress, Table, Text } from "@radix-ui/themes";
import { dateLocaleISO, formaterDate, renouvellementBloque } from "../comptoir-utils.js";
import { getJson, jsonRequest, readProblem } from "../api.js";
import Notice from "../Notice.jsx";

function heure(value) {
  const date = new Date(value);
  return `${date.toLocaleDateString("fr-FR")} à ${date.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}`;
}

export default function OrdonnancePage({ ordonnance, code, onBack, onUnauthorized }) {
  const [role, setRole] = useState("");
  const [problem, setProblem] = useState(null);
  const [kind, setKind] = useState("error");
  const [badge, setBadge] = useState({ label: "À délivrer", color: "blue" });
  const [hidden, setHidden] = useState(true);
  const [disabled, setDisabled] = useState(false);
  const [ready, setReady] = useState(false);

  const renewal = ordonnance.renouvellement;
  const blocked = renouvellementBloque(renewal, dateLocaleISO());
  const finished = renewal.effectuees >= renewal.total;

  useEffect(() => {
    let ignore = false;
    getJson("/api/comptoir/moi")
      .then((result) => {
        if (ignore || !result) return;
        if (result.unauthorized) {
          onUnauthorized(result.unauthorized.title);
          return;
        }
        if (result.problem) {
          setProblem(result.problem);
          setKind("error");
          return;
        }
        if (!["PHARMACIEN", "PREPARATEUR"].includes(result.data.role)) {
          setProblem({ title: "Rôle de session non reconnu." });
          return;
        }
        setRole(result.data.role);
        setReady(true);
        if (blocked) {
          setHidden(true);
          setKind("warning");
          setProblem({
            title: `Pas avant le ${formaterDate(renewal.prochaineDes)}`,
            detail: "Le prochain renouvellement n’est pas encore possible.",
          });
        } else if (finished) {
          setHidden(true);
          setKind("info");
          setProblem({ title: "Toutes les délivrances ont été effectuées." });
        } else {
          setHidden(false);
        }
      })
      .catch(() => {
        if (!ignore) setProblem({ title: "Serveur injoignable. Vérifiez la connexion." });
      });
    return () => {
      ignore = true;
    };
  }, [ordonnance.id]);

  async function submit() {
    if (!ready || disabled || hidden) return;
    setDisabled(true);
    const route = role === "PHARMACIEN" ? "delivrance" : "demande-validation";
    try {
      const response = await fetch(
        `/api/comptoir/ordonnances/${encodeURIComponent(ordonnance.id)}/${route}`,
        jsonRequest("POST", { code }),
      );
      if (response.status === 401) {
        onUnauthorized((await readProblem(response)).title);
        return;
      }
      if (response.status === 200) {
        const result = await response.json();
        const deliveredAt = heure(result.delivreeLe);
        setBadge({ label: "Délivrée", color: "green" });
        setHidden(true);
        setKind("success");
        setProblem(result.statut === "A_RENOUVELER"
          ? {
              title: `Délivrance ${result.numero} enregistrée le ${deliveredAt}.`,
              detail: `Reste ${result.restantes} délivrance(s), la prochaine à partir du ${formaterDate(result.prochaineDes)}.`,
            }
          : { title: `Délivrée le ${deliveredAt}` });
        return;
      }
      if (response.status === 202) {
        setHidden(true);
        setKind("info");
        setProblem({ title: "Demande envoyée au pharmacien." });
        return;
      }
      const next = await readProblem(response);
      if (response.status === 410) {
        setBadge({ label: next.type === "/erreurs/annulee" ? "Annulée" : "Bloquée", color: "red" });
        setHidden(true);
      } else if (response.status === 409) {
        setHidden(true);
      } else {
        setDisabled(false);
      }
      setKind("error");
      setProblem(next);
    } catch {
      setDisabled(false);
      setKind("error");
      setProblem({ title: "Serveur injoignable. Vérifiez la connexion." });
    }
  }

  const label = role === "PHARMACIEN"
    ? (renewal.total > 1 ? `Délivrer (${renewal.effectuees + 1}/${renewal.total})` : "Délivrer")
    : "Demander la validation";

  return (
    <Card size="3">
      <Flex direction="column" gap="4">
        <Flex justify="between" align="center" gap="3" wrap="wrap">
          <Heading size="6">Ordonnance à délivrer</Heading>
          <Badge size="2" color={badge.color} variant="soft">{badge.label}</Badge>
        </Flex>
        <Notice problem={problem} kind={kind} />
        <Flex direction="column" gap="3">
          <div>
            <Text as="p" size="2" color="gray">Patient</Text>
            <Text as="p" weight="bold">{ordonnance.patient.prenom} {ordonnance.patient.nom}</Text>
            <Text as="p" size="2" color="gray" mt="2">Date de naissance</Text>
            <Text as="p" weight="bold">{formaterDate(ordonnance.patient.dateNaissance)}</Text>
          </div>
          <div>
            <Text as="p" size="2" color="gray">Prescripteur</Text>
            <Text as="p" weight="bold">
              {ordonnance.prescripteur.nom}, {ordonnance.prescripteur.specialite} · RPPS {ordonnance.prescripteur.rpps}
            </Text>
          </div>
          <Text color="gray">
            Émise le {formaterDate(ordonnance.emiseLe)} · valable jusqu’au {formaterDate(ordonnance.valableJusquAu)}
          </Text>
        </Flex>
        {renewal.total > 1 ? (
          <Flex direction="column" gap="2">
            <Heading size="3">Délivrance {renewal.effectuees + 1} sur {renewal.total}</Heading>
            <Progress value={Math.round((renewal.effectuees / renewal.total) * 100)} aria-label="Progression des délivrances" />
            {renewal.effectuees > 0 && !blocked ? (
              <Text size="2" color="gray">Possible depuis le {formaterDate(renewal.prochaineDes)}</Text>
            ) : null}
          </Flex>
        ) : null}
        <Table.Root variant="surface">
          <Table.Header>
            <Table.Row>
              <Table.ColumnHeaderCell>Médicament</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell>Posologie</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell>Durée</Table.ColumnHeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {ordonnance.lignes.map((line) => (
              <Table.Row key={`${line.medicament}-${line.posologie}`}>
                <Table.Cell>{line.medicament}</Table.Cell>
                <Table.Cell>{line.posologie}</Table.Cell>
                <Table.Cell>{line.duree}</Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table.Root>
        <Flex gap="3" wrap="wrap">
          <Button variant="soft" color="gray" onClick={onBack}>Retour</Button>
          {hidden ? null : (
            <Button disabled={disabled || !ready} onClick={submit}>{label}</Button>
          )}
        </Flex>
      </Flex>
    </Card>
  );
}
