import type { ErrorRequestHandler, RequestHandler } from "express";
import { MulterError } from "multer";
import { ZodError } from "zod";

export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: { path: string; message: string }[],
  ) {
    super(message);
    this.name = "HttpError";
  }
}

export const notFound: RequestHandler = (_request, response) => {
  response.status(404).json({ error: { code: "NOT_FOUND", message: "We could not find that resource." } });
};

export const errorHandler: ErrorRequestHandler = (error: unknown, _request, response, _next) => {
  if (error instanceof HttpError) {
    response.status(error.status).json({
      error: {
        code: error.code,
        message: error.message,
        ...(error.details?.length ? { details: error.details } : {}),
      },
    });
    return;
  }

  if (error instanceof ZodError) {
    response.status(400).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid request",
        details: error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message })),
      },
    });
    return;
  }

  if (error instanceof MulterError) {
    const tooLarge = error.code === "LIMIT_FILE_SIZE";
    response.status(tooLarge ? 413 : 400).json({
      error: {
        code: tooLarge ? "FILE_TOO_LARGE" : "VALIDATION_ERROR",
        message: tooLarge ? "That photo is too big. The limit is 5 MB." : "Choose a valid photo file.",
        details: [{ path: "file", message: tooLarge ? "The limit is 5 MB." : "Choose a valid photo file." }],
      },
    });
    return;
  }

  if (error instanceof SyntaxError && "body" in error) {
    response.status(400).json({ error: { code: "VALIDATION_ERROR", message: "Invalid JSON request body." } });
    return;
  }

  if (typeof error === "object" && error !== null && "code" in error) {
    const code = error.code;
    if (code === "23P01") {
      response.status(409).json({ error: { code: "SLOT_TAKEN", message: "That time was just taken. Please choose another time." } });
      return;
    }
    if (code === "23505") {
      response.status(409).json({ error: { code: "CONFLICT", message: "That record already exists." } });
      return;
    }
    if (code === "23503" || code === "23514" || code === "22P02") {
      response.status(400).json({ error: { code: "VALIDATION_ERROR", message: "The request contains invalid data." } });
      return;
    }
  }

  console.error("Unhandled API error", error);
  response.status(500).json({ error: { code: "INTERNAL_ERROR", message: "Something went wrong on our side. Please try again." } });
};
