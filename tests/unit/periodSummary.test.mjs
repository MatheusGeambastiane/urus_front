import { test } from "node:test";
import assert from "node:assert/strict";
import { periodSummary, afterStatusChange } from "../../src/features/appointments/utils/periodSummary.ts";

const row = (status, price_paid) => ({ status, price_paid, professional: 1, professional_name: "Teste" });
const data = { count: 0, results: [], completed_total_count: 0, completed_total_price: "0.00" };

test("vazio e serviço gratuito", () => {
  assert.equal(periodSummary(data).forecast, 0);
  assert.equal(periodSummary({ ...data, count: 1, results: [row("agendado", "0.00")] }).pending, 1);
});

test("previsão em centavos, com iniciados e sem cancelados", () => {
  const results = [row("realizado", "0.10"), row("agendado", "0.20"), row("iniciado", "0.05"), row("cancelado", "900.00")];
  const summary = periodSummary({ ...data, count: 4, completed_total_price: "0.10", completed_total_count: 1, results });
  assert.deepEqual([summary.forecast, summary.unpaid, summary.pending, summary.canceled], [35, 25, 2, 1]);
  assert.deepEqual(summary.professionals[0], { id: 1, name: "Teste", count: 4, total: "0.10" });
});

test("página parcial mantém agregados globais após confirmação", () => {
  const before = row("agendado", "42.35");
  const after = row("realizado", "42.35");
  const summary = periodSummary({ count: 120, completed_total_price: "850.10", completed_total_count: 12, results: [before] });
  assert.equal(summary.forecast, null);
  const changed = afterStatusChange(summary, before, after, [after]);
  assert.deepEqual([changed.realized, changed.completed, changed.pending, changed.forecast], [89245, 13, null, null]);
  assert.deepEqual(changed.professionals, []);
});
