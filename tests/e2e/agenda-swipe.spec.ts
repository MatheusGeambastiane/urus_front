import { expect, test, type Page } from "@playwright/test";
import { login, mockApiUrl, mockRequests, resetMockApi } from "./support/fixtures";

const card = (page: Page) => page.getByRole("heading", { name: "Cliente Teste" }).first();

async function drag(page: Page, dx: number, dy = 0) {
  const heading = card(page);
  await heading.click({ trial: true });
  const box = (await heading.boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  if (await page.evaluate(() => navigator.maxTouchPoints > 0)) {
    const session = await page.context().newCDPSession(page);
    await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    for (let i = 1; i <= 6; i++) {
      await session.send("Input.dispatchTouchEvent", {
        type: "touchMove", touchPoints: [{ x: x + dx * i / 6, y: y + dy * i / 6 }],
      });
    }
    await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await session.detach();
  } else {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 8 });
    await page.mouse.up();
  }
}

for (const mobile of [false, true]) {
  test.describe(mobile ? "Toque" : "Mouse", () => {
    test.use({ hasTouch: mobile, isMobile: mobile, viewport: mobile ? { width: 390, height: 844 } : { width: 1366, height: 850 } });
    test.beforeEach(async ({ page, request }) => {
      await resetMockApi(request);
      await login(page);
      await page.goto("/dashboard/agenda");
      await expect(card(page)).toBeVisible();
    });

    test("confirma uma vez, atualiza o cartão e respeita cancelado", async ({ page, request }) => {
      const patches = async () => (await mockRequests(request)).filter((call) => call.method === "PATCH");
      const steps = [
        [120, "Confirmar atendimento realizado", "realizado"],
        [-120, "Voltar para agendado", "agendado"],
        [-120, "Cancelar", "cancelado"],
      ] as const;
      for (const [index, [dx, name, status]] of steps.entries()) {
        await drag(page, dx);
        const confirm = page.getByRole("button", { name, exact: true });
        await expect(confirm).toBeVisible();
        expect(await patches()).toHaveLength(index);
        await confirm.evaluate((button: HTMLButtonElement) => { button.click(); button.click(); });
        await expect(card(page)).toBeVisible();
        await expect(card(page).locator("..").getByText(status, { exact: true })).toBeVisible();
        await expect(card(page).locator("..")).toContainText("Corte E2E");
        const calls = await patches();
        expect(calls).toHaveLength(index + 1);
        expect(calls[index].pathname).toBe("/dashboard/appointments/77/");
        expect(calls[index].json).toEqual(index ? { status } : { status, payment_type: "pix", services: [30], price_paid: "50.00" });
      }
      await drag(page, 120);
      await drag(page, -120);
      await expect(card(page)).toBeVisible();
      expect(await patches()).toHaveLength(3);
    });

    test("gestos curtos, vertical, fechar e abrir detalhes", async ({ page, request }) => {
      await drag(page, -36);
      await drag(page, 36);
      await drag(page, 10, 110);
      await expect(card(page)).toBeVisible();
      await drag(page, -120);
      await page.getByRole("button", { name: "Fechar confirmação" }).click();
      await card(page).click();
      await expect(page).toHaveURL(/agenda\/77$/);
      expect((await mockRequests(request)).filter((call) => call.method === "PATCH")).toHaveLength(0);
    });

    test("aguarda o servidor e mantém o status após erro", async ({ page }) => {
      let release!: () => void;
      const pending = new Promise<void>((resolve) => { release = resolve; });
      let calls = 0;
      await page.route(mockApiUrl + "/dashboard/appointments/77/", async (route) => {
        calls++;
        await pending;
        await route.fulfill({ status: 403, json: { detail: "Sem permissão para alterar." } });
      });
      await drag(page, -120);
      const confirm = page.getByRole("button", { name: "Cancelar", exact: true });
      await confirm.click();
      await expect(confirm).toBeDisabled();
      release();
      await expect(page.getByText("Sem permissão para alterar.")).toBeVisible();
      await expect(confirm).toBeEnabled();
      await page.getByRole("button", { name: "Fechar confirmação" }).click();
      await expect(card(page).locator("..").getByText("agendado", { exact: true })).toBeVisible();
      expect(calls).toBe(1);
    });
  });
}

test("demonstração sem login nem requisições de agenda", async ({ page }) => {
  const calls: string[] = [];
  page.on("request", (req) => {
    if (req.url().startsWith(mockApiUrl)) calls.push(req.url());
  });
  await page.goto("/preview/agenda");
  const panel = page.getByRole("region", { name: "Resumo do período" });
  await panel.getByLabel("Mostrar valores").click();
  await expect(panel).toContainText("R$ 150,00");
  await expect(panel.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "33");
  const demo = page.getByRole("heading", { name: "Cliente fictício 1" });
  await expect(demo).toBeVisible();
  await demo.hover();
  const box = (await demo.boundingBox())!;
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 - 120, box.y + box.height / 2, { steps: 8 });
  await page.mouse.up();
  await page.getByRole("button", { name: "Cancelar", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("cancelado");
  await expect(panel).toContainText("R$ 100,00");
  await expect(panel.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "50");
  expect(calls).toEqual([]);
});
