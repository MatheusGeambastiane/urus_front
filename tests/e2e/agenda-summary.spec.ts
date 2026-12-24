import { expect, test } from "@playwright/test";
import { login, resetMockApi } from "./support/fixtures";

test("privacidade, previsão e período na agenda", async ({ page, request }) => {
  await resetMockApi(request);
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page);
  await page.route(/\/dashboard\/appointments\/\?/, async (route) => {
    const response = await route.fetch();
    const data = await response.json();
    const params = new URL(route.request().url()).searchParams;
    const range = params.has("start_date");
    const results = range ? [] : ["realizado", "agendado", "iniciado", "cancelado"].map((status, index) => ({
      ...data.results[0], id: index + 1, status, price_paid: ["840.00", "300.00", "180.00", "120.00"][index],
    }));
    await route.fulfill({ response, json: {
      ...data, results, count: results.length, completed_total_price: range ? "0.00" : "840.00",
      completed_total_count: range ? 0 : 1, total_scheduled: "1440.00", scheduled_by_professional: undefined,
    } });
  });
  await page.goto("/dashboard/agenda");
  const panel = page.getByRole("region", { name: "Resumo do período" });
  await panel.getByText("Ver detalhes").click();
  await expect(panel).not.toContainText(/\d/);
  await expect(panel.getByRole("progressbar")).toHaveCount(0);
  await panel.getByLabel("Mostrar valores").click();
  await expect(panel).toContainText("R$ 1.320,00");
  await expect(panel).toContainText("R$ 480,00");
  await expect(panel.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "64");
  await expect(panel.getByRole("listitem")).toContainText("R$ 840,00");
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    expect(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  }
  await panel.getByLabel("Ocultar valores").click();
  await expect(panel).not.toContainText(/\d/);
  await page.locator("header").filter({ hasText: "Seus agendamentos" }).getByRole("button").click();
  await page.getByLabel("Data inicial").fill("2026-09-01");
  await page.getByLabel("Data final").fill("2026-09-30");
  await page.getByRole("button", { name: "Aplicar" }).click();
  await expect(page.getByText("Nenhum agendamento para o período selecionado.")).toBeVisible();
  await panel.getByLabel("Mostrar valores").click();
  await expect(panel.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "0");
  await expect(panel).toContainText("R$ 0,00");
  await expect(panel).not.toContainText("840");
});
