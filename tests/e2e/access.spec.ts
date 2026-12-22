import { expect, test } from "@playwright/test";
import { login, resetMockApi } from "./support/fixtures";

test("a agenda exige login e abre após autenticação", async ({ page, request }) => {
  await resetMockApi(request);
  await page.goto("/dashboard/agenda");
  await expect(page).toHaveURL(/\/dashboard\/login$/);
  await login(page);
  await page.goto("/dashboard/agenda");
  await expect(page.getByRole("heading", { name: "Intervalos dos profissionais" })).toBeVisible();
});
