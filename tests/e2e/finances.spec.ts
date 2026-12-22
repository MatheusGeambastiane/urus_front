import { expect, test } from "@playwright/test";
import { login, mockRequests, resetMockApi } from "./support/fixtures";

test.describe("Financeiro", () => {
  test.beforeEach(async ({ page, request }) => {
    await resetMockApi(request);
    await login(page);
  });

  test("preserva o vencimento e envia o dia escolhido no pagamento de conta", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-12-23T01:30:00Z"));
    const bill = {
      id: 43, name: "Conta teste", type: "fixed", bill_type: "creditcard",
      date_of_payment: "2026-12-07", value: "120.00", is_paid: false,
      transactions: [] as { id: number; price: string; type: string; date_of_transaction: string }[],
    };
    await page.route("**/dashboard/bills/?*", route => route.fulfill({ json: [bill] }));
    await page.route("**/dashboard/bills/43/", route => route.fulfill({ json: bill }));
    const payments: string[] = [];
    await page.route("**/dashboard/transactions/", async route => {
      const body = route.request().postData() ?? "";
      payments.push(body);
      const date = body.match(/name="date_of_transaction"\r\n\r\n([\d-]+)/)?.[1] ?? "";
      bill.is_paid = true;
      bill.transactions.push({ id: 1, price: "120.00", type: "payment", date_of_transaction: date });
      await route.fulfill({ status: 201, json: bill.transactions[0] });
    });
    await page.goto("/dashboard/financeiro");
    await page.getByText("Vencimento: 07/12/2026").click();
    await page.getByRole("button", { name: "Adicionar pagamento" }).click();
    const date = page.getByLabel("Data do pagamento");
    await expect(date).toHaveValue("2026-12-22");
    await expect(date).toHaveAttribute("max", "2026-12-22");
    await page.getByLabel("Valor", { exact: false }).filter({ visible: true }).last().fill("12000");
    const save = page.locator("form").filter({ has: date }).getByRole("button", { name: "Salvar" });
    await date.fill("2026-12-23");
    await save.click();
    await expect(date).toBeVisible();
    expect(payments).toHaveLength(0);
    await date.fill("2026-12-05");
    await save.click();
    await expect(page.getByText("05/12/2026", { exact: true })).toBeVisible();
    await expect(page.getByLabel("Conta paga")).toBeChecked();
    await expect(page.locator('input[type="date"]')).toHaveValue("2026-12-07");
    expect(payments).toHaveLength(1);
    expect(payments[0]).toContain('name="transaction_payment"\r\n\r\npix');
    expect(payments[0]).toContain('name="money_resource"\r\n\r\nbarbearia');
  });

  test("aplica filtro mensal e atualiza indicadores e comparativos", async ({ page, request }) => {
    await page.clock.setFixedTime(new Date("2026-10-20T12:00:00-03:00"));
    await page.goto("/dashboard/financeiro");
    await expect(page.getByText("Panorama do mês")).toBeVisible();
    await expect(page.getByText("vs mesmo período anterior")).toBeVisible();
    await expect(page.getByText("Previsão de fechamento")).toBeVisible();
    await expect(page.getByText("R$ 2.450,00")).toBeVisible();
    await expect(page.getByText("Despesa possível")).toBeVisible();
    await expect(page.getByText("R$ 980,00")).toBeVisible();
    await expect(page.getByText("Faixa provável: R$ 2.200,00 – R$ 2.725,00")).toBeVisible();
    await expect(page.getByText("Atendimentos possíveis")).toBeVisible();
    await expect(page.getByText("faixa 24–32")).toBeVisible();
    await expect(page.getByText("Média diária possível")).toBeVisible();
    await expect(page.getByText("faixa 0,92–1,23")).toBeVisible();

    await page.getByRole("button", { name: "Selecionar mês" }).click();
    const modal = page.getByRole("heading", { name: "Selecionar mês" }).locator("xpath=../../..");
    await modal.getByLabel("Ano").selectOption("2026");
    await modal.getByLabel("Mês").selectOption("01");
    await modal.getByRole("button", { name: "Aplicar" }).click();

    await expect(page.getByText("janeiro de 2026", { exact: true })).toBeVisible();
    await expect(page.getByText("4.321,00", { exact: true })).toBeVisible();
    await expect(page.getByText("+R$ 3.321,00")).toBeVisible();
    await expect(page.getByText("42 atendimentos")).toBeVisible();
    await expect(page.getByText("Previsão de fechamento")).not.toBeVisible();

    const calls = await mockRequests(request);
    expect(
      calls.some((call) => call.pathname === "/dashboard/summary/" && call.search.includes("month=2026-01")),
    ).toBe(true);
    expect(
      calls.some((call) => call.pathname === "/dashboard/summary/services/" && call.search.includes("month=2026-01")),
    ).toBe(true);
    expect(
      calls.some((call) => call.pathname === "/dashboard/bills/" && call.search.includes("month=2026-01")),
    ).toBe(true);
  });

  test("abre os clientes recorrentes e novos com seus atendimentos", async ({ page, request }) => {
    await page.goto("/dashboard/financeiro");

    await page.getByRole("button", { name: /Clientes recorrentes/ }).click();
    const returningDialog = page.getByRole("dialog", { name: "Clientes recorrentes" });
    await expect(returningDialog.getByText("Bruno Recorrente")).toBeVisible();
    await expect(returningDialog.getByText("Corte · João Barbeiro")).toBeVisible();
    await expect(returningDialog.getByText("Barba · João Barbeiro")).toBeVisible();
    await returningDialog.getByRole("button", { name: "Fechar" }).click();

    await page.getByRole("button", { name: /Novos clientes/ }).click();
    const newDialog = page.getByRole("dialog", { name: "Novos clientes" });
    await expect(newDialog.getByText("Ana Nova")).toBeVisible();
    await expect(newDialog.getByText("ana@example.com")).toBeVisible();

    const calls = await mockRequests(request);
    expect(
      calls.some((call) => call.pathname === "/dashboard/summary/clients/returning/" && call.search.includes("month=")),
    ).toBe(true);
    expect(
      calls.some((call) => call.pathname === "/dashboard/summary/clients/new/" && call.search.includes("month=")),
    ).toBe(true);
  });

  test("abre o dashboard de vendas pelo card de produtos", async ({ page, request }) => {
    await page.goto("/dashboard/financeiro");

    await page.getByRole("button", { name: /Produtos vendidos/ }).click();

    await expect(page).toHaveURL(/\/dashboard\/produtos\/vendas\/dashboard$/);
    await expect(page.getByText("Total vendido", { exact: true })).toBeVisible();
    await expect(page.getByText("R$ 123,00").first()).toBeVisible();
    await expect(page.getByRole("heading", { name: "Lucro por produto" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Faturamento e lucro" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Quem mais comprou" })).toBeVisible();
    await expect(page.getByText("Cliente Teste", { exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Vendas por dia e hora" })).toBeVisible();
    await expect(page.getByRole("cell", { name: "Pomada E2E" })).toBeVisible();

    const calls = await mockRequests(request);
    expect(calls.some((call) => call.pathname === "/dashboard/summary/product-sales/")).toBe(true);
  });

  test("exibe recorrências e permite excluir somente a conta aberta", async ({ page, request }) => {
    await page.goto("/dashboard/financeiro/contas/43");

    await expect(page.getByText("Conta recorrente", { exact: true })).toBeVisible();
    await expect(page.getByText("3 ocorrências vinculadas a esta série.")).toBeVisible();
    await expect(page.getByText("25/01/2027", { exact: true })).toBeVisible();
    await expect(page.getByText("25/03/2027", { exact: true })).toBeVisible();

    await page.getByRole("button", { name: "Excluir conta" }).click();
    const dialog = page.getByRole("dialog", { name: "Excluir conta" });
    await expect(dialog.getByText("As demais contas desta recorrência não serão excluídas.", { exact: false })).toBeVisible();
    await dialog.getByRole("button", { name: "Excluir conta" }).click();

    await expect(page).toHaveURL(/\/dashboard\/financeiro$/);
    const calls = await mockRequests(request);
    expect(
      calls.some((call) => call.pathname === "/dashboard/bills/43/" && call.method === "DELETE"),
    ).toBe(true);
  });
});
