import { createServer } from "node:http";

const requestedPort = Number(
  process.argv.find((argument) => argument.startsWith("--port="))?.split("=")[1] ?? 4100,
);

const client = {
  id: 10,
  first_name: "Cliente",
  last_name: "Teste",
  email: "cliente@teste.local",
  phone: "71999990000",
  role: "client",
  role_display: "Cliente",
  is_active: true,
  is_unregistered_client: false,
  date_of_birth: "1990-01-15",
  cpf: "",
  profile_pic: null,
  professional_profile: null,
};

const professional = {
  id: 20,
  user_id: 2,
  user_name: "Profissional Teste",
  name: "Profissional Teste",
};

const service = { id: 30, name: "Corte E2E", price: "50.00", category: 1, category_name: "Cabelo", duration: "00:30:00", service_photo: null, is_active: true };
const product = {
  id: 40,
  name: "Pomada E2E",
  price_paid: "20.00",
  price_to_sell: "45.00",
  quantity: 12,
  use_type: "venda",
  type: "pomada",
  commission: 10,
  picture_of_product: null,
  alarm_quantity: 2,
  next_to_finish: false,
  created_at: "2026-09-01T10:00:00-03:00",
  updated_at: "2026-09-01T10:00:00-03:00",
};

const appointment = {
  id: 77,
  date_time: "2026-09-15T14:00:00-03:00",
  start_datetime: "2026-09-15T14:00:00-03:00",
  finish_datetime: "2026-09-15T15:00:00-03:00",
  client: client.id,
  client_name: "Cliente Teste",
  professional: professional.id,
  professional_name: professional.user_name,
  services: [{ id: service.id, name: service.name, category_name: service.category_name }],
  professional_services: [],
  sells: [],
  price_paid: "50.00",
  discount: 0,
  tips: "0.00",
  payment_type: "pix",
  status: "agendado",
  observations: "Agendamento usado nos testes E2E",
  appointment_origin: "presencial",
};

const professionalIntervalTemplate = {
  id: 81,
  professional: professional.id,
  professional_name: professional.user_name,
  created_by_name: "Admin E2E",
  created_at: "2026-09-20T10:00:00-03:00",
  date_start: "2026-09-01",
  date_finish: "2026-09-30",
  hour_start: "12:00:00",
  hour_finish: "13:30:00",
  week_days: [],
  is_active: true,
};

const userDetail = {
  ...client,
  id: 10,
  cpf: "12345678901",
};

const billDetail = {
  id: 43,
  name: "Aluguel",
  type: "fixed",
  type_display: "Fixo",
  bill_type: "maintenance",
  bill_type_display: "Manutenção",
  value: "3000.00",
  finish_month: "2030-01-25",
  date_of_payment: "2027-02-25",
  is_paid: false,
  is_recurring: true,
  recurrences: [
    { id: 42, name: "Aluguel", value: "3000.00", date_of_payment: "2027-01-25", is_paid: true },
    { id: 44, name: "Aluguel", value: "3000.00", date_of_payment: "2027-03-25", is_paid: false },
  ],
  transactions: [],
  created_at: "2026-01-22T03:49:47Z",
  updated_at: "2026-01-22T03:49:47Z",
};

let requests = [];
let session = null;
function mockAccess() {
  const payload = { exp: Math.floor(session.now / 1000) + 900, generation: session.version };
  return "mock." + Buffer.from(JSON.stringify(payload)).toString("base64url") + ".synthetic";
}
let conflictNextAppointment = false;
let includeInitiatedAppointment = false;
let nextAppointmentId = 100;
let nextClientId = 200;
let professionalInterval = { ...professionalIntervalTemplate };

function corsHeaders(request) {
  return {
    "Access-Control-Allow-Origin": request.headers.origin ?? "http://127.0.0.1:3100",
    "Access-Control-Allow-Credentials": "true",
    "Access-Control-Allow-Headers": "Authorization, Content-Type, Accept",
    "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
    Vary: "Origin",
  };
}

function send(request, response, status, payload, extraHeaders = {}) {
  const body = payload === undefined ? "" : JSON.stringify(payload);
  response.writeHead(status, {
    ...corsHeaders(request),
    "Content-Type": "application/json; charset=utf-8",
    ...extraHeaders,
  });
  response.end(body);
}

async function readBody(request) {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  return Buffer.concat(chunks).toString("utf8");
}

function bodyAsJson(body) {
  try {
    return JSON.parse(body || "{}");
  } catch {
    return null;
  }
}

function paginated(results) {
  return { count: results.length, next: null, previous: null, results };
}

const server = createServer(async (request, response) => {
  if (!request.url || !request.method) return send(request, response, 400, { detail: "Invalid request" });
  if (request.method === "OPTIONS") return send(request, response, 204, undefined);

  const url = new URL(request.url, `http://127.0.0.1:${requestedPort}`);
  const body = await readBody(request);
  const entry = {
    method: request.method,
    pathname: url.pathname,
    search: url.search,
    contentType: request.headers["content-type"] ?? "",
    body,
    json: bodyAsJson(body),
  };
  const auth = url.pathname.startsWith("/dashboard/auth/");
  requests.push(auth ? { method: request.method, pathname: url.pathname } : entry);

  if (url.pathname === "/__health") return send(request, response, 200, { ok: true });
  if (url.pathname === "/__requests") return send(request, response, 200, requests);
  if (url.pathname === "/__reset" && request.method === "POST") {
    requests = [];
    session = null;
    conflictNextAppointment = false;
    includeInitiatedAppointment = false;
    professionalInterval = { ...professionalIntervalTemplate };
    return send(request, response, 200, { ok: true });
  }
  if (url.pathname === "/__control" && request.method === "POST") {
    if (entry.json?.session) {
      session = { version: 0, now: Date.now(), ...session, ...entry.json.session };
    }
    conflictNextAppointment = Boolean(entry.json?.conflictNextAppointment);
    includeInitiatedAppointment = Boolean(entry.json?.includeInitiatedAppointment);
    return send(request, response, 200, { ok: true });
  }

  if (url.pathname === "/dashboard/auth/login/" && request.method === "POST") {
    return send(request, response, 200, {
      access: session ? mockAccess() : "e2e-access-token",
      refresh: session ? "mock-0" : "e2e-refresh-token",
      user: {
        id: 1,
        first_name: "Admin",
        last_name: "E2E",
        email: "admin@teste.local",
        role: "admin",
        profile_pic: null,
      },
    });
  }
  if (url.pathname === "/dashboard/auth/refresh/" && request.method === "POST") {
    if (session?.unavailable) return send(request, response, 503, {});
    if (!session || session.revoked || session.now >= session.until ||
        entry.json.refresh !== "mock-" + session.version) {
      return send(request, response, 401, { code: "token_not_valid" });
    }
    session.version++;
    session.until = session.now + 7 * 86400000;
    return send(request, response, 200, {
      access: mockAccess(), refresh: "mock-" + session.version,
    });
  }
  if (url.pathname === "/dashboard/auth/logout/" && request.method === "POST") {
    if (session && entry.json.refresh === "mock-" + session.version) session.revoked = true;
    return send(request, response, 200, {});
  }
  if (session && url.pathname.startsWith("/dashboard/")) {
    const payload = request.headers.authorization?.split(".")[1];
    const claims = payload && JSON.parse(Buffer.from(payload, "base64url"));
    if (!claims || claims.exp * 1000 <= session.now || claims.generation !== session.version ||
        (session.rejectInitial && !session.version)) {
      return send(request, response, 401, { code: "token_not_valid" });
    }
  }

  if (url.pathname === "/dashboard/users/role-choices/") {
    return send(request, response, 200, [
      { value: "admin", label: "Administrador" },
      { value: "professional", label: "Profissional" },
      { value: "client", label: "Cliente" },
    ]);
  }
  if (url.pathname === "/dashboard/users/" && request.method === "GET") {
    return send(request, response, 200, paginated([client]));
  }
  if (url.pathname === "/dashboard/users/" && request.method === "POST") {
    return send(request, response, 201, { ...client, id: nextClientId++, ...(entry.json ?? {}) });
  }
  if (url.pathname === "/dashboard/users/clients/" && request.method === "POST") {
    const created = { ...client, id: nextClientId++, ...(entry.json ?? {}) };
    return send(request, response, 201, created);
  }
  if (url.pathname === "/dashboard/users/10/" && request.method === "GET") {
    return send(request, response, 200, userDetail);
  }
  if (url.pathname === "/dashboard/users/10/" && request.method === "PATCH") {
    return send(request, response, 200, { ...userDetail, first_name: "Cliente Editado", phone: "71988887777" });
  }
  if (url.pathname === "/dashboard/users/me/") return send(request, response, 200, userDetail);
  if (url.pathname.includes("/dashboard/appointments/summary/")) {
    return send(request, response, 200, {
      total_appointments: 1,
      total_paid_completed: "50.00",
      appointments_by_professional: [],
      appointments_by_service: [],
    });
  }

  if (url.pathname === "/dashboard/services/simple-list/") return send(request, response, 200, [service]);
  if (url.pathname === "/dashboard/service-categories/simple-list/") return send(request, response, 200, [{ id: 1, name: "Cabelo" }]);
  if (url.pathname === "/dashboard/services/" && request.method === "GET") return send(request, response, 200, paginated([service]));
  if (url.pathname === "/dashboard/services/30/" && request.method === "GET") return send(request, response, 200, service);
  if (url.pathname === "/dashboard/professional-profiles/simple-list/") return send(request, response, 200, [professional]);

  if (url.pathname === "/dashboard/goals/overview/") {
    const actual = { services: "650.00", sales: "120.00", total_revenue: "770.00" };
    const historical_mix = { months: 3, services_percent: "84", sales_percent: "16", confidence: "high" };
    return send(request, response, 200, {
      viewer_role: "admin",
      period: { type: "monthly", value: "2026-12", start_date: "2026-12-01", end_date: "2026-12-31", history_start_date: "2026-09-01", history_end_date: "2026-11-30" },
      institution: { actual, historical_mix, revenue_goal: null },
      professionals: [{ professional: { id: 20, user_id: 2, name: "Profissional Teste", commission: 40, professional_type: "barbeiro" }, actual, historical_mix, revenue_goal: null, repass_goal: null }],
    });
  }
  if (url.pathname === "/dashboard/documents/") {
    return send(request, response, 200, paginated([{
      id: 1, file: "https://example.com/document.pdf", name: "Contrato E2E", comment: "", file_size: 1024,
      file_type: "pdf", category: "contract", category_display: "Contrato", created_at: "2026-12-01T10:00:00-03:00", created_by_name: "Admin E2E",
    }]));
  }
  if (url.pathname === "/dashboard/documents/choices/") return send(request, response, 200, { categories: [{ value: "contract", label: "Contrato" }], file_types: ["pdf"] });
  if (url.pathname === "/dashboard/assistant/chats/") return send(request, response, 200, paginated([]));
  if (url.pathname === "/dashboard/analytics/accesses/") {
    return send(request, response, 200, {
      period: { start: "2026-12-01", end: "2026-12-12" },
      totals: { accesses: 18, accesses_with_appointment: 4, accesses_with_errors: 1, errors: 1 },
      utm_origins: [{ origin: "Direto", count: 18 }], error_kinds: [],
      by_day: [{ date: "2026-12-12", accesses: 18, appointments: 4, errors: 1 }],
      by_day_hour: [{ date: "2026-12-12", hour: 14, accesses: 6 }],
      funnel: [{ event_type: "authenticated", label: "Autenticaram", count: 8, conversion_from_previous: 44, dropoff_from_previous: 10 }],
      page_accesses: [{ event_type: "home_view", path: "/", accesses: 18, unique_visits: 15 }],
    });
  }

  if (url.pathname === "/dashboard/professional-intervals/active/" && request.method === "GET") {
    return send(request, response, 200, paginated(professionalInterval ? [professionalInterval] : []));
  }
  if (url.pathname === "/dashboard/professional-intervals/81/" && request.method === "PATCH") {
    professionalInterval = { ...professionalInterval, ...(entry.json ?? {}) };
    return send(request, response, 200, professionalInterval);
  }
  if (url.pathname === "/dashboard/professional-intervals/81/" && request.method === "DELETE") {
    professionalInterval = null;
    return send(request, response, 204, undefined);
  }

  if (url.pathname === "/dashboard/appointments/" && request.method === "GET") {
    const appointmentResults = includeInitiatedAppointment
      ? [appointment, { ...appointment, id: 78, status: "iniciado", price_paid: "30.00" }]
      : [appointment];
    return send(request, response, 200, {
      ...paginated(appointmentResults),
      completed_total_price: "0.00",
      completed_total_count: 0,
      scheduled_by_professional: [
        {
          id: professional.id,
          name: professional.user_name,
          count: appointmentResults.length,
          total: "50.00",
        },
      ],
      day_restriction: null,
      professional_intervals: [
        {
          id: 81,
          professional_id: professional.id,
          professional_name: professional.user_name,
          hour_start: "12:00",
          hour_finish: "13:30",
          date_start: url.searchParams.get("interval_date"),
          date_finish: url.searchParams.get("interval_date"),
          is_recurring: false,
        },
      ],
    });
  }
  if (url.pathname === "/dashboard/appointments/" && request.method === "POST") {
    if (conflictNextAppointment && !entry.json?.confirm_overbooking) {
      conflictNextAppointment = false;
      return send(request, response, 409, {
        code: "appointment_conflict",
        detail: "Já existe um agendamento neste horário.",
        conflicts: [appointment],
      });
    }
    return send(request, response, 201, { ...appointment, id: nextAppointmentId++ });
  }
  if (url.pathname === "/dashboard/appointments/77/" && request.method === "GET") {
    return send(request, response, 200, appointment);
  }
  if (url.pathname === "/dashboard/appointments/77/" && request.method === "PATCH") {
    return send(request, response, 200, { ...appointment, ...(entry.json ?? {}) });
  }
  if (/^\/dashboard\/appointments\/\d+\/$/.test(url.pathname) && request.method === "GET") {
    return send(request, response, 200, appointment);
  }
  if (url.pathname === "/dashboard/appointments/last-7-days/") {
    return send(request, response, 200, { last_7_days: [], top_day_in_month: null });
  }

  if (url.pathname === "/dashboard/products/" && request.method === "GET") {
    return send(request, response, 200, paginated([product]));
  }
  if (url.pathname === "/dashboard/products/" && request.method === "POST") {
    return send(request, response, 201, { ...product, id: 41, name: "Produto criado E2E" });
  }
  if (url.pathname === "/dashboard/products/40/" && request.method === "GET") return send(request, response, 200, product);
  if (url.pathname === "/dashboard/products/40/" && request.method === "PATCH") {
    return send(request, response, 200, { ...product, quantity: 20 });
  }
  if (url.pathname === "/dashboard/transactions/" && request.method === "POST") {
    return send(request, response, 201, { id: 501, type: "sell" });
  }
  if (url.pathname === "/dashboard/transactions/sell-list/") return send(request, response, 200, paginated([]));

  if (url.pathname === "/dashboard/summary/product-sales/") {
    const productRow = {
      product_id: 40,
      name: "Pomada E2E",
      type: "produtos_capilares",
      type_label: "Produtos capilares",
      quantity: 6,
      sales_count: 4,
      revenue: "270.00",
      cost: "120.00",
      commission: "27.00",
      profit: "123.00",
    };
    return send(request, response, 200, {
      period: { mode: "month", start_date: "2026-10-01", end_date: "2026-10-31" },
      summary: {
        total_revenue: "270.00",
        total_cost: "120.00",
        total_commission: "27.00",
        total_profit: "123.00",
        sales_count: 4,
        items_sold: 6,
      },
      sales_by_product_type: [{ type: productRow.type, label: productRow.type_label, revenue: productRow.revenue, quantity: productRow.quantity }],
      top_sellers: [{ user_id: 2, name: "Profissional Teste", revenue: "270.00", sales_count: 4, items_sold: 6 }],
      top_customers: [{ customer_id: 10, name: "Cliente Teste", amount_spent: "180.00", transactions_count: 3, items_bought: 4 }],
      sales_by_day_hour: [{ date: "2026-10-05", hour: 14, count: 2 }],
      top_products_by_revenue: [productRow],
      top_products_by_profit: [productRow],
      products: [productRow],
    });
  }

  if (url.pathname === "/dashboard/summary/financial-dashboard/") {
    return send(request, response, 200, {
      period: { mode: "month", month: "2026-12", start_date: "2026-12-01", end_date: "2026-12-31" },
      summary: {
        total_revenue: "1234.50", net_revenue: "1200.00", service_revenue: "850.00", service_net_revenue: "830.00",
        product_revenue: "384.50", product_net_revenue: "370.00", payment_fees: "34.50", operating_cost: "180.00",
        total_cost: "214.50", service_profit: "650.00", product_profit: "290.00", total_profit: "940.00", profit_margin: "76.1",
      },
      costs: { bills: "180.00", service_repasses: "0", product_repasses: "0", tips: "0", allowances: "0", payment_fees: "34.50" },
      payment_methods: [{ payment_method: "pix", label: "Pix", rate: "0", gross_revenue: "1234.50", fee_amount: "0", net_revenue: "1234.50" }],
      monthly_breakdown: [{ month: "2026-12", revenue: "1234.50", profit: "940.00", costs: "214.50", service_revenue: "850.00", product_revenue: "384.50" }],
      professionals: [{ professional_id: 20, name: "Profissional Teste", service_revenue: "850.00", product_revenue: "384.50", total_revenue: "1234.50", service_net_revenue: "830.00", product_net_revenue: "370.00", net_revenue: "1200.00", payment_fees: "34.50", repasses: "0", allowance: "0", contribution_profit: "940.00" }],
    });
  }

  if (url.pathname === "/dashboard/summary/") {
    const month = url.searchParams.get("month") ?? "2026-09";
    const isJanuary = month.endsWith("-01");
    return send(request, response, 200, {
      month,
      revenue: isJanuary ? "4321.00" : "1234.50",
      expenses: "320.00",
      previous_month_period_revenue: "1000.00",
      revenue_difference_previous_month_period: isJanuary ? "3321.00" : "234.50",
      appointments_count: isJanuary ? 42 : 12,
      new_clients_count: 3,
      returning_clients_count: 9,
      sell_transactions_count: 4,
      forecast: month === "2026-10" ? {
        projected_revenue: "2450.00",
        projected_expenses: "980.00",
        lower_bound: "2200.00",
        upper_bound: "2725.00",
        projected_appointments: 28,
        appointments_lower_bound: 24,
        appointments_upper_bound: 32,
        projected_daily_average: "1.08",
        daily_average_lower_bound: "0.92",
        daily_average_upper_bound: "1.23",
        scheduled_appointments_count: 6,
        scheduled_revenue: "390.00",
        confidence: "medium",
        as_of: "2026-10-11",
        methodology: "previous_month_weekday_pace",
      } : null,
      appointments_average_per_day: "2.50",
      appointments_ticket_average: "65.00",
      appointments_sell_ticket_average: "82.00",
      appointments_by_payment_type: [
        { payment_type: "pix", total: 700 },
        { payment_type: "credit_card", total: 534.5 },
      ],
      appointments_by_day_hour: [{ date: `${month}-05`, hour: 10, count: 3 }],
      sell_by_payment_type: [{ transaction_payment: "pix", total: 180 }],
      payment_transactions_by_resource: [{ money_resource: "caixa", total: 320, count: 2 }],
    });
  }
  if (url.pathname === "/dashboard/summary/clients/new/") {
    const month = url.searchParams.get("month") ?? "2026-09";
    return send(request, response, 200, {
      month,
      client_group: "new",
      clients_count: 1,
      appointments_count: 1,
      clients: [{
        id: 31,
        name: "Ana Nova",
        email: "ana@example.com",
        phone: "71999990001",
        appointments_count: 1,
        total_spent: "65.00",
        appointments: [{
          id: 701,
          date_time: `${month}-05T10:00:00-03:00`,
          professional_id: 20,
          professional_name: "João Barbeiro",
          services: ["Corte"],
          price_paid: "65.00",
        }],
      }],
    });
  }
  if (url.pathname === "/dashboard/summary/clients/returning/") {
    const month = url.searchParams.get("month") ?? "2026-09";
    return send(request, response, 200, {
      month,
      client_group: "returning",
      clients_count: 1,
      appointments_count: 2,
      clients: [{
        id: 32,
        name: "Bruno Recorrente",
        email: "bruno@example.com",
        phone: "71999990002",
        appointments_count: 2,
        total_spent: "130.00",
        appointments: [
          {
            id: 702,
            date_time: `${month}-06T11:00:00-03:00`,
            professional_id: 20,
            professional_name: "João Barbeiro",
            services: ["Corte"],
            price_paid: "65.00",
          },
          {
            id: 703,
            date_time: `${month}-20T14:00:00-03:00`,
            professional_id: 20,
            professional_name: "João Barbeiro",
            services: ["Barba"],
            price_paid: "65.00",
          },
        ],
      }],
    });
  }
  if (url.pathname === "/dashboard/summary/services/") {
    return send(request, response, 200, {
      month: url.searchParams.get("month") ?? "2026-09",
      period: { start: "2026-09-01", end: "2026-09-30" },
      services: [{ service_name: service.name, total: 8 }],
      professionals: [{ professional_id: 20, professional_name: professional.user_name, count: 8, percentage: "100" }],
    });
  }
  if (url.pathname === "/dashboard/repasses/ensure-month/") return send(request, response, 200, { ok: true });
  if (url.pathname === "/dashboard/repasses/") return send(request, response, 200, []);
  if (url.pathname === "/dashboard/bills/43/" && request.method === "GET") {
    return send(request, response, 200, billDetail);
  }
  if (url.pathname === "/dashboard/bills/43/" && request.method === "DELETE") {
    return send(request, response, 204, undefined);
  }
  if (url.pathname === "/dashboard/bills/") return send(request, response, 200, []);
  if (url.pathname === "/dashboard/summary/daily/") {
    const compare = url.searchParams.get("compare") === "true";
    const comparisonMode = url.searchParams.get("comparison_mode") ?? "days";
    const isRange = url.searchParams.has("start_date");
    const isMonth = url.searchParams.has("month");
    const comparison = compare && (isRange || isMonth) ? {
      type: comparisonMode === "weeks" ? "same_ordinal_week_average" : "two_previous_months_average",
      mode: comparisonMode,
      ordinal_week: comparisonMode === "weeks" ? 1 : null,
      current_period: {
        type: isRange ? "range" : "month",
        start: isRange ? "2026-10-05T00:00:00-03:00" : "2026-10-01T00:00:00-03:00",
        end: isRange ? "2026-10-10T23:59:59-03:00" : "2026-10-11T23:59:59-03:00",
        metrics: { revenue: "1200.00", appointments_value: "1000.00", sell_value: "200.00", total_appointments: 15, total_services_performed: 18 },
      },
      compared_periods: [
        { type: "range", start: "2026-08-03T00:00:00-03:00", end: "2026-08-08T23:59:59-03:00", metrics: { revenue: "800.00", appointments_value: "700.00", sell_value: "100.00", total_appointments: 10, total_services_performed: 12 } },
        { type: "range", start: "2026-09-07T00:00:00-03:00", end: "2026-09-12T23:59:59-03:00", metrics: { revenue: "1000.00", appointments_value: "850.00", sell_value: "150.00", total_appointments: 12, total_services_performed: 14 } },
      ],
      compared_periods_count: 2,
      compared_average: { revenue: "900.00", appointments_value: "775.00", sell_value: "125.00", total_appointments: 11, total_services_performed: 13 },
      variation: {
        revenue: { current: "1200.00", compared: "900.00", difference: "300.00", percentage: "33.33" },
        appointments_value: { current: "1000.00", compared: "775.00", difference: "225.00", percentage: "29.03" },
        sell_value: { current: "200.00", compared: "125.00", difference: "75.00", percentage: "60.00" },
        total_appointments: { current: "15", compared: "11", difference: "4", percentage: "36.36" },
        total_services_performed: { current: "18", compared: "13", difference: "5", percentage: "38.46" },
      },
    } : undefined;
    return send(request, response, 200, {
      revenue: comparison ? "1200.00" : "0",
      appointments_value: comparison ? "1000.00" : "0",
      sell_value: comparison ? "200.00" : "0",
      total_appointments: comparison ? 15 : 0,
      total_services_performed: comparison ? 18 : 0,
      appointments_by_professional: [],
      top_services: [],
      top_products: [],
      ...(comparison ? { comparison } : {}),
    });
  }

  return send(request, response, 200, {});
});

server.listen(requestedPort, "127.0.0.1", () => {
  process.stdout.write(`Mock API E2E listening on http://127.0.0.1:${requestedPort}\n`);
});

for (const signal of ["SIGTERM", "SIGINT"]) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
