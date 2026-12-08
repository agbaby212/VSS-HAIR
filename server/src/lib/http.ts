import type { Request, Response } from "express";
import { ZodError, type ZodType } from "zod";
import { HttpError } from "../middleware/errorHandler.js";

export function sendData<T>(response: Response, data: T, status = 200): void {
  response.status(status).json({ data });
}

export function sendPage<T>(
  response: Response,
  data: T[],
  meta: { page: number; pageSize: number; total: number; totalPages: number },
): void {
  response.json({ data, meta });
}

export function parseBody<T>(schema: ZodType<T>, request: Request): T {
  const parsed = schema.safeParse(request.body);
  if (!parsed.success) throw validationError(parsed.error);
  return parsed.data;
}

export function parseQuery<T>(schema: ZodType<T>, request: Request): T {
  const parsed = schema.safeParse(request.query);
  if (!parsed.success) throw validationError(parsed.error);
  return parsed.data;
}

function validationError(error: ZodError): HttpError {
  return new HttpError(
    400,
    "VALIDATION_ERROR",
    "Invalid request",
    error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message })),
  );
}
