import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { login, mockApiUrl, mockRequests, resetMockApi, submitCredentials } from "./support/fixtures";

const day = 86_400_000;
async function configure(request: APIRequestContext, session: Record<string, unknown>) {
  await request.post(mockApiUrl + "/__control", { data: { session } });
}
async function refreshCount(request: APIRequestContext) {
  return (await mockRequests(request)).filter(r => r.pathname === "/dashboard/auth/refresh/").length;
}
async function start(page: Page, request: APIRequestContext) {
  await resetMockApi(request);
  const now = Date.now();
  await configure(request, { now, until: now + 7 * day });
  await login(page);
  await expect(page.getByRole("status")).toContainText("Última atualização:");
  return now;
}

test("renova após 96h, compartilha a rotação entre abas e encerra no logout", async ({ page, context, request }) => {
  const now = await start(page, request);
  const cookie = (await context.cookies()).find(c => c.name.endsWith("session-token"));
  expect(cookie?.httpOnly).toBe(true);
  expect(cookie!.expires - now / 1000).toBeGreaterThan(72 * 3600);
  const other = await context.newPage();
  const later = now + 4 * day;
  await configure(request, { now: later });
  for (const tab of [page, other]) await tab.clock.setFixedTime(later);
  await Promise.all([page, other].map(tab => tab.goto("/dashboard/home")));
  for (const tab of [page, other]) {
    await expect(tab.getByRole("status")).toContainText(/Última atualização: \d{2}:/);
  }
  expect(await refreshCount(request)).toBe(1);
  const session = await page.evaluate(async () => (await fetch("/api/auth/session")).json());
  expect("refreshToken" in session).toBe(false);
  expect(session.generation).toBe(1);
  await other.close();
  await page.getByRole("button", { name: "Abrir menu do usuário" }).first().click();
  await page.getByRole("menuitem", { name: "Sair" }).click();
  await expect(page).toHaveURL(/\/dashboard\/login/);
  expect((await mockRequests(request)).some(r => r.pathname === "/dashboard/auth/logout/")).toBe(true);
  await page.goto("/dashboard/agenda");
  await expect(page).toHaveURL(/\/dashboard\/login/);
});

test("recupera 401 simultâneos com uma rotação e reenvia com o novo access", async ({ page, request }) => {
  await start(page, request);
  await configure(request, { rejectInitial: true });
  await page.goto("/dashboard/financeiro");
  await expect(page.getByText("Panorama do mês")).toBeVisible();
  expect(await refreshCount(request)).toBe(1);
  const calls = await mockRequests(request);
  expect(calls.filter(r => r.pathname === "/dashboard/summary/").length).toBeGreaterThanOrEqual(2);
});

for (const reason of ["expired", "revoked", "unavailable"]) {
  test(`refresh ${reason} não apresenta métricas zeradas`, async ({ page, request }) => {
    const now = await start(page, request);
    const later = now + (reason === "expired" ? 8 * day : 16 * 60_000);
    await configure(request, { now: later, [reason]: true });
    await page.clock.setFixedTime(later);
    await page.goto("/dashboard/financeiro");
    await expect(page.locator("p[role=alert]")).toContainText(
      reason === "unavailable" ? "Dados indisponíveis" : "Sessão expirada"
    );
    await expect(page.getByText("Panorama do mês")).toHaveCount(0);
    await expect(page.getByText(/R\$\s*0,00/)).toHaveCount(0);
    expect(await refreshCount(request)).toBe(1);
    if (reason === "unavailable") {
      await configure(request, { unavailable: false });
      await page.getByRole("button", { name: "Tentar novamente" }).click();
      await expect(page.getByText("Panorama do mês")).toBeVisible();
    } else {
      await page.goto("/dashboard/home");
      await expect(page).toHaveURL(/\/dashboard\/login/);
      expect(await refreshCount(request)).toBe(1);
    }
  });
}

test("bloqueia update sem CSRF e não renova em leituras", async ({ page, request }) => {
  await start(page, request);
  const status = await page.evaluate(async () => {
    const { sessionId, generation } = await (await fetch("/api/auth/session")).json();
    const response = await fetch("/api/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ data: { forceRefresh: true, sessionId, generation } }),
    });
    return response.status;
  });
  expect(status).toBe(400);
  expect(await refreshCount(request)).toBe(0);
});

test("uma segunda recusa interrompe a recuperação sem repetir a rotação", async ({ page, request }) => {
  await start(page, request);
  await page.route("**/dashboard/summary/?*", route => route.fulfill({ status: 401, json: {} }));
  await page.goto("/dashboard/financeiro");
  await expect(page.locator("p[role=alert]")).toContainText("Dados indisponíveis");
  expect(await refreshCount(request)).toBe(1);
  await expect(page.getByText("Panorama do mês")).toHaveCount(0);
});

test("novo login após SessionExpired substitui a sessão sem limpar cookies", async ({ page, request, context }) => {
  const now = await start(page, request);
  const sessionId = () => page.evaluate(async () => (await (await fetch("/api/auth/session")).json()).sessionId);
  const original = await sessionId();
  expect(original).toBeTruthy();
  const later = now + 16 * 60_000;
  const other = await context.newPage();
  await other.goto("/dashboard/home");
  await configure(request, { now: later, revoked: true });
  await page.clock.setFixedTime(later);
  await page.goto("/dashboard/financeiro");
  await expect(page).toHaveURL(/login\?error=SessionExpired/);
  await expect(page.locator("p[role=alert]")).toContainText("Sessão expirada");
  await page.reload();
  await configure(request, { revoked: false });
  const callback = page.waitForResponse(r => r.url().endsWith("/api/auth/callback/credentials"));
  await submitCredentials(page);
  const response = await callback;
  expect(response.status()).toBe(200);
  const destination = new URL((await response.json()).url);
  expect(destination.searchParams.get("error")).toBeNull();
  await expect(page).toHaveURL(/\/dashboard\/home$/);
  const renewed = await sessionId();
  expect(renewed).toBeTruthy();
  expect(renewed).not.toBe(original);
  await page.reload();
  // The other tab may already be on the public login page after the
  // revocation broadcast. Reopen the protected route without signing in.
  await other.goto("/dashboard/home");
  for (const tab of [page, other]) {
    await expect(tab.getByRole("status")).toContainText("Última atualização:");
  }
  expect(await refreshCount(request)).toBe(1);
});
