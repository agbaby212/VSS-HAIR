import { Router } from "express";
import { checkoutSchema } from "../contracts.js";
import { parseBody, sendData } from "../lib/http.js";
import { createOrder } from "../services/orders.js";

export const ordersRouter = Router();

ordersRouter.post("/orders", async (request, response) => {
  const result = await createOrder(parseBody(checkoutSchema, request));
  sendData(response, result, 201);
});
