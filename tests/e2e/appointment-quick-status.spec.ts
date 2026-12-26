import { expect, test } from "@playwright/test";
import { login, mockApiUrl, resetMockApi } from "./support/fixtures";

for (const scenario of [
  { label: "Realizado", target: "realizado", initial: "agendado", conflict: true },
  { label: "Agendado", target: "agendado", initial: "iniciado", conflict: true },
  { label: "Realizado", target: "realizado", initial: "agendado", conflict: false },
  { label: "Iniciado", target: "iniciado", initial: "agendado", conflict: false },
  { label: "Cancelado", target: "cancelado", initial: "agendado", conflict: false },
]) {
  test(`Detalhes: ${scenario.label} ${scenario.conflict ? "com aviso" : "sem aviso"}`, async ({ page, request }) => {
    await resetMockApi(request);
    await login(page);
    const url = mockApiUrl + "/dashboard/appointments/77/";
    const item = await (await request.get(url)).json();
    let status = scenario.initial;
    const writes: Record<string, unknown>[] = [];
    await page.route(url, async (route) => {
      const req = route.request();
      if (req.method() === "PATCH") {
        const body = req.postDataJSON();
        writes.push(body);
        if (scenario.conflict && !body.confirm_overbooking) {
          return route.fulfill({ status: 409, json: {
            code: "appointment_conflict",
            detail: "Horário ocupado",
            conflicts: [{ ...item, id: 78, client_name: "Cliente em conflito" }],
          } });
        }
        status = body.status;
      }
      await route.fulfill({ json: { ...item, status } });
    });

    await page.goto("/dashboard/agenda/77");
    const actions = page.locator("section").filter({ hasText: "Atualize a situação do atendimento" });
    const target = actions.getByRole("button", { name: scenario.label, exact: true });
    const heading = page.getByRole("heading", { name: "Confirmar horário ocupado" });
    await target.click();
    if (scenario.target === "cancelado") {
      await page.getByRole("button", { name: "Confirmar cancelamento", exact: true }).click();
    }
    const patch = { status: scenario.target, quick_status: true };
    if (scenario.conflict) {
      await expect(heading).toBeVisible();
      await expect(page.getByText("Cliente em conflito")).toBeVisible();
      await page.getByRole("button", { name: "Voltar", exact: true }).click();
      await expect(heading).toBeHidden();
      expect(status).toBe(scenario.initial);
      expect(writes).toEqual([patch]);
      await target.click();
      await page.getByRole("button", { name: "Confirmar mesmo assim" }).click();
    }
    await expect(target).toHaveClass(/\bbg-white text-black\b/);
    await expect(heading).toBeHidden();
    expect(writes).toEqual(scenario.conflict ? [patch, patch, { ...patch, confirm_overbooking: true }] : [patch]);
  });
}

test("Prévia isolada usa o detalhe sem consultar a API", async ({ page }) => {
  const calls: string[] = [];
  page.on("request", (req) => {
    if (req.url().startsWith(mockApiUrl)) calls.push(req.url());
  });
  await page.goto("/preview/agenda/acoes");
  await page.getByRole("button", { name: "Realizado", exact: true }).click();
  await page.getByRole("button", { name: "Confirmar mesmo assim" }).click();
  await expect(page.getByRole("button", { name: "Realizado", exact: true })).toHaveClass(/bg-white text-black/);
  await page.getByLabel("Simular horário ocupado").uncheck();
  await page.getByRole("button", { name: "Agendado", exact: true }).click();
  await expect(page.getByRole("button", { name: "Agendado", exact: true })).toHaveClass(/bg-white text-black/);
  expect(calls).toEqual([]);
});
