import { http } from "msw";
import { checkoutSchema, createOrderResponseSchema } from "../../shared";
import { createOrder } from "../db";
import { api, guard, ok, readJson, validationFail } from "../helpers";
import { orderWhatsappUrl } from "../whatsappMessage";

export const orderHandlers = [
  http.post(api("/orders"), ({ request }) =>
    guard(async () => {
      const parsed = checkoutSchema.safeParse(await readJson(request));
      if (!parsed.success) return validationFail(parsed.error);
      const order = createOrder(parsed.data);
      return ok(createOrderResponseSchema, { order, whatsappUrl: orderWhatsappUrl(order) }, 201);
    }),
  ),
];