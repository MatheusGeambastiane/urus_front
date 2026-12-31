import { expect, test, type Page } from "@playwright/test";
import { login, resetMockApi } from "./support/fixtures";

const widths = [320, 360, 375, 390, 414, 1440];

async function checkWidth(page: Page, selector: string) {
  await page.evaluate(() => document.fonts.ready);
  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 });
    await expect.poll(() => page.evaluate((scope) => {
      const root = document.documentElement;
      const issues = root.scrollWidth > root.clientWidth ? ["document"] : [];
      for (const node of document.querySelectorAll<HTMLElement>(scope)) {
        const box = node.getBoundingClientRect();
        if (!box.width || !node.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
        if (box.left < -1 || box.right > root.clientWidth + 1 ||
            (node.clientWidth && node.scrollWidth > node.clientWidth + 1)) {
          issues.push(node.tagName + " " + node.innerText.slice(0, 35));
        }
      }
      return issues;
    }, selector), { message: page.url() + " em " + width + "px" }).toEqual([]);
  }
}

test("metas preenchidas, equipe e seletor de mês cabem sem cortar valores", async ({ page, request }) => {
  await resetMockApi(request);
  await page.route("**/dashboard/goals/overview/**", async route => {
    const data = await (await route.fetch()).json();
    for (const item of [data.institution, ...data.professionals]) {
      item.actual = { services: "1234567.89", sales: "234567.89", total_revenue: "1469135.78" };
      item.revenue_goal = {
        goal: { id: 1, target_amount: "3000000.00" },
        actual: "1469135.78", progress_percent: "49",
        pace: { remaining: "1530864.22", daily_required: "15621.06", weekly_required: "91851.85", monthly_required: "382716.05" },
        required_by_source: { services: "1224691.38", sales: "306172.84" },
      };
    }
    data.professionals[0].professional.name = "Alexandre de Oliveira Albuquerque Pereira";
    await route.fulfill({ json: data });
  });
  await login(page);
  await page.goto("/dashboard/metas");
  await expect(page.getByText("Meta geral de faturamento")).toBeVisible();
  await expect(page.getByText(/1\.530\.864,22/)).toHaveCount(2);
  const cards = "main section, main section :is(div, p, button, form, input, h2)";
  await checkWidth(page, cards);
  await page.setViewportSize({ width: 320, height: 800 });
  await page.locator("header button").filter({ hasText: /20\d\d/ }).click();
  const modal = page.getByRole("dialog");
  await expect(modal).toBeVisible();
  await checkWidth(page, '[role="dialog"] :is(div, button, select)');
  await modal.getByText("Cancelar").click();
  await page.getByRole("button", { name: "Anual", exact: true }).click();
  await expect(page.getByText("Meta do ano")).toBeVisible();
  await checkWidth(page, cards);
});

test("novo agendamento e cartões financeiros respeitam a largura do painel", async ({ page, request }) => {
  await resetMockApi(request);
  await login(page);
  await page.goto("/dashboard/agenda/novo");
  await expect(page.getByText("Adicionar outro profissional")).toBeVisible();
  await checkWidth(page, 'main section button');
  await page.goto("/dashboard/financeiro");
  await expect(page.getByText("Panorama do mês")).toBeVisible();
  await checkWidth(page, "main section p:not(:empty)");
});

test("gráficos por profissional mantêm a rolagem dentro do cartão", async ({ page, request }) => {
  await resetMockApi(request);
  await login(page);
  for (const path of ["financeiro/dashboard", "produtos/vendas/dashboard"]) {
    await page.goto("/dashboard/" + path);
    await expect(page.locator(".recharts-wrapper").first()).toBeVisible();
    await checkWidth(page, "main article");
  }
});
