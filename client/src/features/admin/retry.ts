import { ApiError } from "../../lib/api";


// For admin queries: a 401 (api.ts already signs the owner out) or a 404 will not get better by waiting
export function retryUnlessRefused(failureCount: number, error: Error): boolean {
  if (error instanceof ApiError && (error.status === 401 || error.status === 404)) return false;
  return failureCount < 2;
}