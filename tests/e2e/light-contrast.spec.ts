import { expect, test } from "@playwright/test";
import { login, resetMockApi } from "./support/fixtures";

test("textos do painel mantêm contraste no tema claro", async ({ page, request }) => {
  test.setTimeout(120_000);
  await resetMockApi(request);
  await login(page);
  await page.goto("/dashboard/home");
  await page.getByRole("button", { name: "Abrir menu do usuário" }).first().click();
  await page.getByRole("menuitemradio", { name: "Claro" }).click();
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 900 });
    for (const route of ["home", "agenda", "agenda/novo", "agenda/1", "servicos", "produtos", "produtos?novo_produto=1", "produtos?nova_venda_produto=1", "produtos?produto=40", "produtos/vendas", "produtos/vendas/dashboard", "usuarios", "financeiro", "financeiro/dashboard", "financeiro/contas/nova", "analytics", "metas", "documentos", "meu-perfil", "chat"]) {
      pageErrors.length = 0;
      await page.goto(`/dashboard/${route}`);
      await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
      await page.locator(".dashboard-theme").waitFor();
      await page.waitForTimeout(400);
      expect(pageErrors, `Erro ao carregar ${route} (${width}px)`).toEqual([]);
      const failures = await page.evaluate(() => {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 1;
        const ctx = canvas.getContext("2d")!;
        const toRgba = (value: string) => {
          ctx.clearRect(0, 0, 1, 1);
          ctx.fillStyle = value;
          ctx.fillRect(0, 0, 1, 1);
          return [...ctx.getImageData(0, 0, 1, 1).data];
        };
        const blend = (top: number[], bottom: number[]) => {
          const alpha = top[3] / 255;
          return [0, 1, 2].map((i) => top[i] * alpha + bottom[i] * (1 - alpha)).concat(255);
        };
        const luminance = (rgb: number[]) => {
          const [r, g, b] = rgb.slice(0, 3).map((x) => {
            const n = x / 255;
            return n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4;
          });
          return 0.2126 * r + 0.7152 * g + 0.0722 * b;
        };
        const background = (element: Element) => {
          const stack: Element[] = [];
          for (let node: Element | null = element; node; node = node.parentElement) stack.unshift(node);
          let rgb = [246, 245, 241, 255];
          for (const node of stack) {
            const style = getComputedStyle(node);
            if (style.backgroundImage !== "none" && style.backgroundImage.includes("gradient")) {
              rgb = [248, 247, 243, 255];
            }
            rgb = blend(toRgba(style.backgroundColor), rgb);
          }
          return rgb;
        };
        return [...document.querySelectorAll(".dashboard-theme *, .profile-theme-menu *")].flatMap((element) => {
          if (!(element instanceof HTMLElement)) return [];
          const rect = element.getBoundingClientRect();
          const style = getComputedStyle(element);
          if (!rect.width || !rect.height || style.visibility === "hidden" || style.display === "none" || Number(style.opacity) < 0.9) return [];
          const text = [...element.childNodes].filter((node) => node.nodeType === Node.TEXT_NODE).map((node) => node.textContent?.trim()).filter(Boolean).join(" ") || (element instanceof HTMLInputElement ? element.value || element.placeholder : "");
          if (!text || !element.getClientRects().length || element.classList.contains("brand-sheen")) return [];
          const bg = background(element);
          const fg = blend(toRgba(style.color), bg);
          const a = luminance(fg);
          const b = luminance(bg);
          const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
          const large = parseFloat(style.fontSize) >= 24 || (parseFloat(style.fontSize) >= 18.66 && Number(style.fontWeight) >= 700);
          if (ratio >= (large ? 3 : 4.5)) return [];
          return [{ text: text.slice(0, 45), ratio: +ratio.toFixed(2), fg: style.color, bg: bg.slice(0, 3).map(Math.round).join(","), cls: element.className.toString().slice(0, 120) }];
        }).sort((a, b) => a.ratio - b.ratio).slice(0, 35);
      });
      expect(failures, `Contraste insuficiente em ${route} (${width}px)`).toEqual([]);
    }
  }
});
