import assert from "node:assert/strict";
import test from "node:test";
import {
  afficherCode,
  nettoyerCode,
  renouvellementBloque,
} from "../src/comptoir-utils.js";

test("nettoyerCode normalise, filtre l’alphabet invalide et limite à 12 caractères", () => {
  assert.equal(nettoyerCode("k7qm3xwp9tda"), "K7QM3XWP9TDA");
  assert.equal(nettoyerCode("K7QM-3XWP 9TDA"), "K7QM3XWP9TDA");
  assert.equal(nettoyerCode("4821"), "482");
});

test("afficherCode sépare en groupes de quatre", () => {
  assert.equal(afficherCode("K7QM3XWP9TDA"), "K7QM 3XWP 9TDA");
  assert.equal(afficherCode("482"), "482");
});

const renouvellement = { total: 3, effectuees: 1, prochaineDes: "2026-12-10" };

test("renouvellementBloque ne bloque pas la première délivrance", () => {
  assert.equal(renouvellementBloque({ ...renouvellement, effectuees: 0 }, "2026-12-01"), false);
});

test("renouvellementBloque respecte la date prévue", () => {
  assert.equal(renouvellementBloque(renouvellement, "2026-12-09"), true);
  assert.equal(renouvellementBloque(renouvellement, "2026-12-10"), false);
});
