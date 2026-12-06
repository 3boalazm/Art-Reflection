/**
 * The browser's side of `/api/*` (08 §4): JSON in, JSON or a problem out.
 * Callers switch on `code`, never on text.
 */
export interface ApiProblem {
  status: number;
  code: string;
  requestId?: string;
  errors?: { field: string; code: string }[];
  [key: string]: unknown;
}

export type ApiResult<T> = { ok: true; data: T } | { ok: false; problem: ApiProblem };

export async function apiRequest<T>(
  method: "GET" | "POST" | "PATCH" | "DELETE",
  url: string,
  body?: unknown,
): Promise<ApiResult<T>> {
  let response: Response;
  try {
    response = await fetch(url, {
      method,
      credentials: "same-origin",
      cache: "no-store",
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    return { ok: false, problem: { status: 0, code: "NETWORK" } };
  }

  let parsed: unknown = null;
  try {
    parsed = await response.json();
  } catch {
    parsed = null;
  }

  if (response.ok) {
    return { ok: true, data: parsed as T };
  }
  const problem =
    parsed && typeof parsed === "object" && typeof (parsed as { code?: unknown }).code === "string"
      ? (parsed as ApiProblem)
      : { status: response.status, code: "INTERNAL" };
  return { ok: false, problem };
}
