import { expect, test } from "@playwright/test";
import { login, resetMockApi } from "./support/fixtures";

test("salva o tema do usuário no dispositivo e restaura após recarregar", async ({ page, request }) => {
  await resetMockApi(request);
  await login(page);
  await page.goto("/dashboard/home");

  await page.getByRole("button", { name: "Abrir menu do usuário" }).first().click();
  await page.getByRole("menuitemradio", { name: "Claro" }).click();

  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.locator(".dashboard-theme")).toHaveCSS("background-color", "rgb(246, 245, 241)");
  const savedTheme = await page.evaluate(() => {
    const entry = Object.entries(localStorage).find(([key]) => key.startsWith("urus-theme:"));
    return entry ?? null;
  });
  expect(savedTheme?.[1]).toBe("light");

  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.getByRole("button", { name: "Abrir menu do usuário" }).first().click();
  await expect(page.getByRole("menuitemradio", { name: "Claro" })).toHaveAttribute("aria-checked", "true");

  await page.getByRole("menuitemradio", { name: "Escuro" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(await page.evaluate((key) => localStorage.getItem(key), savedTheme![0])).toBe("dark");
});
