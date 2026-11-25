import { HttpResponse } from "msw";
import { isTokenExpired } from "../lib/adminToken";

// null = the request may go on. Otherwise answer with the returned 401.
// The real server also checks the signature (BE-T6). The mock only checks that a token was sent and has not expired
export function checkAdmin(request: Request) {
  const header = request.headers.get("Authorization");
  const token = header?.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token || isTokenExpired(token)) {
    return HttpResponse.json({ error: { code: "UNAUTHORIZED", message: "Please log in again" } }, { status: 401 });
  }
  return null;
}