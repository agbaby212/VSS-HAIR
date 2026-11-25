import { http, HttpResponse } from "msw";
import { adminOrderActionSchema } from "../../features/admin/orders/orderActionRules";
import { ORDER_STATUSES } from "../../shared";
import { checkAdmin } from "../adminAuth";
import { allOrders, findOrder, saveOrder } from "../adminStore";
import { applyOrderAction } from "../orderEngine";

// Build the address the same way your other handlers do
const apiUrl = (path: string) => `${import.meta.env.VITE_API_URL}${path}`;

const notFound = () => HttpResponse.json({ error: { code: "NOT_FOUND", message: "We could not find that order" } }, { status: 404 });

export const adminOrdersHandlers = [
  http.get(apiUrl("/admin/orders"), ({ request }) => {
    const denied = checkAdmin(request);
    if (denied) return denied;

    const url = new URL(request.url);
    const status = ORDER_STATUSES.find((candidate) => candidate === url.searchParams.get("status"));
    const q = (url.searchParams.get("q") ?? "").trim().toLowerCase();
    const page = Math.max(1, Number.parseInt(url.searchParams.get("page") ?? "", 10) || 1);
    const pageSize = Math.min(100, Math.max(1, Number.parseInt(url.searchParams.get("pageSize") ?? "", 10) || 20));

    const matches = allOrders()
      .filter((order) => !status || order.status === status)
      .filter((order) => !q || [order.orderNumber, order.customerName, order.customerPhone].some((text) => text.toLowerCase().includes(q)))
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)); // newest first

    const total = matches.length;
    return HttpResponse.json({
      data: matches.slice((page - 1) * pageSize, page * pageSize),
      meta: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
    });
  }),

  http.get(apiUrl("/admin/orders/:id"), ({ request, params }) => {
    const denied = checkAdmin(request);
    if (denied) return denied;
    const order = findOrder(String(params.id));
    return order ? HttpResponse.json({ data: order }) : notFound();
  }),

  http.patch(apiUrl("/admin/orders/:id"), async ({ request, params }) => {
    const denied = checkAdmin(request);
    if (denied) return denied;

    // 1. Is the request itself well formed? (400)
    const parsed = adminOrderActionSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return HttpResponse.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: "Invalid request body",
            details: parsed.error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message })),
          },
        },
        { status: 400 },
      );
    }

    // 2. Does the order exist? (404)
    const order = findOrder(String(params.id));
    if (!order) return notFound();

    // 3. Is this move allowed right now? (422)
    const result = applyOrderAction(order, parsed.data, new Date().toISOString());
    if (!result.ok) {
      return HttpResponse.json({ error: { code: result.code, message: result.message } }, { status: result.httpStatus });
    }

    saveOrder(result.order);
    return HttpResponse.json({ data: result.order });
  }),
];