import { useEffect, useState } from "react";
import { Badge, Button, Dialog, Flex, Heading, Select, Table, Text } from "@radix-ui/themes";
import { formaterDate } from "../comptoir-utils.js";
import { getJson, jsonRequest, readProblem } from "../api.js";
import Notice from "../Notice.jsx";

const FILTERS = [
  ["", "Toutes"],
  ["EN_ATTENTE", "En attente"],
  ["DELIVREE", "Délivrées"],
  ["EXPIREE", "Expirées"],
  ["ANNULEE", "Annulées"],
];
const STATUS = {
  EN_ATTENTE: ["En attente", "blue"],
  A_RENOUVELER: ["À renouveler", "orange"],
  DELIVREE: ["Délivrée", "green"],
  EXPIREE: ["Expirée", "red"],
  ANNULEE: ["Annulée", "red"],
};
const MOTIFS = [
  ["ERREUR_POSOLOGIE", "Erreur de posologie"],
  ["ERREUR_MEDICAMENT", "Erreur de médicament"],
  ["TRAITEMENT_ARRETE", "Traitement arrêté"],
  ["INTERACTION", "Interaction"],
  ["ERREUR_PATIENT", "Erreur de patient"],
  ["AUTRE", "Autre"],
];

export default function MedecinPage({ onUnauthorized }) {
  const [filter, setFilter] = useState("");
  const [rows, setRows] = useState([]);
  const [problem, setProblem] = useState(null);
  const [target, setTarget] = useState(null);
  const [motif, setMotif] = useState("");
  const [dialogProblem, setDialogProblem] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let ignore = false;
    const url = filter ? `/api/medecin/ordonnances?statut=${encodeURIComponent(filter)}` : "/api/medecin/ordonnances";
    getJson(url)
      .then((result) => {
        if (ignore || !result) return;
        if (result.unauthorized) {
          onUnauthorized(result.unauthorized.title);
          return;
        }
        if (result.problem) {
          setProblem(result.problem);
          setRows([]);
          return;
        }
        setProblem(null);
        setRows(result.data);
      })
      .catch(() => {
        if (!ignore) setProblem({ title: "Serveur injoignable. Vérifiez la connexion." });
      });
    return () => {
      ignore = true;
    };
  }, [filter, notice]);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = window.setTimeout(() => setNotice(""), 2500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  async function cancel(event) {
    event.preventDefault();
    if (!motif || !target) return;
    setSubmitting(true);
    setDialogProblem(null);
    try {
      const response = await fetch(
        `/api/medecin/ordonnances/${encodeURIComponent(target.id)}/annulation`,
        jsonRequest("POST", { motif }),
      );
      if (response.status === 401) {
        onUnauthorized((await readProblem(response)).title);
        setTarget(null);
        return;
      }
      if (!response.ok) {
        setDialogProblem(await readProblem(response));
        setSubmitting(false);
        return;
      }
      setTarget(null);
      setMotif("");
      setNotice("Ordonnance annulée.");
    } catch {
      setDialogProblem({ title: "Serveur injoignable. Vérifiez la connexion." });
      setSubmitting(false);
    }
  }

  return (
    <Flex direction="column" gap="4">
      <Heading size="6">Mes ordonnances</Heading>
      {notice ? <Notice problem={{ title: notice }} kind="success" /> : null}
      <Flex gap="2" wrap="wrap" role="group" aria-label="Filtrer par statut">
        {FILTERS.map(([value, label]) => (
          <Button
            key={value || "toutes"}
            variant={filter === value ? "solid" : "soft"}
            color={filter === value ? "teal" : "gray"}
            aria-pressed={filter === value}
            onClick={() => setFilter(value)}
          >
            {label}
          </Button>
        ))}
      </Flex>
      <Notice problem={problem} />
      <Table.Root variant="surface">
        <Table.Header>
          <Table.Row>
            <Table.ColumnHeaderCell>Patient</Table.ColumnHeaderCell>
            <Table.ColumnHeaderCell>Émise le</Table.ColumnHeaderCell>
            <Table.ColumnHeaderCell>Statut</Table.ColumnHeaderCell>
            <Table.ColumnHeaderCell>Action</Table.ColumnHeaderCell>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {rows.length === 0 ? (
            <Table.Row>
              <Table.Cell colSpan={4}>Aucune ordonnance.</Table.Cell>
            </Table.Row>
          ) : rows.map((prescription) => {
            const [label, color] = STATUS[prescription.statut] ?? [prescription.statut, "gray"];
            const delivered = prescription.statut === "DELIVREE" && prescription.delivreeLe
              ? `Délivrée le ${formaterDate(prescription.delivreeLe)} à ${new Date(prescription.delivreeLe).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}`
              : label;
            return (
              <Table.Row key={prescription.id}>
                <Table.Cell>{prescription.patient}</Table.Cell>
                <Table.Cell>{formaterDate(prescription.emiseLe)}</Table.Cell>
                <Table.Cell><Badge color={color} variant="soft">{delivered}</Badge></Table.Cell>
                <Table.Cell>
                  {["EN_ATTENTE", "A_RENOUVELER"].includes(prescription.statut) ? (
                    <Button variant="soft" color="gray" onClick={() => { setTarget(prescription); setMotif(""); setDialogProblem(null); setSubmitting(false); }}>
                      Annuler
                    </Button>
                  ) : null}
                </Table.Cell>
              </Table.Row>
            );
          })}
        </Table.Body>
      </Table.Root>

      <Dialog.Root open={Boolean(target)} onOpenChange={(open) => { if (!open) setTarget(null); }}>
        <Dialog.Content maxWidth="420px">
          <Dialog.Title>Annuler l’ordonnance</Dialog.Title>
          <Dialog.Description size="2" mb="3">
            {target ? `Ordonnance de ${target.patient} du ${formaterDate(target.emiseLe)}.` : ""}
          </Dialog.Description>
          <form onSubmit={cancel}>
            <Flex direction="column" gap="3">
              <Text as="label" size="2" weight="medium" htmlFor="cancel-reason">Motif (obligatoire)</Text>
              <Select.Root value={motif} onValueChange={setMotif}>
                <Select.Trigger id="cancel-reason" placeholder="Choisir…" />
                <Select.Content>
                  {MOTIFS.map(([value, text]) => (
                    <Select.Item key={value} value={value}>{text}</Select.Item>
                  ))}
                </Select.Content>
              </Select.Root>
              <Notice problem={dialogProblem} />
              <Flex gap="3" justify="end">
                <Dialog.Close>
                  <Button type="button" variant="soft" color="gray">Retour</Button>
                </Dialog.Close>
                <Button type="submit" disabled={!motif || submitting}>Confirmer l’annulation</Button>
              </Flex>
            </Flex>
          </form>
        </Dialog.Content>
      </Dialog.Root>
    </Flex>
  );
}
