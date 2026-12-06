/**
 * The one error vocabulary of `/api/*` (08 §4 "API conventions"). Routes
 * answer `application/problem+json` with one of these codes; clients switch
 * on the code, never on the text.
 */
export const API_ERROR_STATUS = {
  BAD_REQUEST: 400,
  FORBIDDEN_ORIGIN: 403,
  NOT_FOUND: 404,
  CART_EMPTY: 409,
  CART_CHANGED: 409,
  CART_ALREADY_ORDERED: 409,
  PRICE_CHANGED: 409,
  PIECE_UNAVAILABLE: 409,
  PAYLOAD_TOO_LARGE: 413,
  VALIDATION_FAILED: 422,
  WALL_INVALID: 422,
  IDEMPOTENCY_KEY_REUSED: 422,
  CART_LIMIT: 422,
  RATE_LIMITED: 429,
  INTERNAL: 500,
} as const;

export type ApiErrorCode = keyof typeof API_ERROR_STATUS;

export interface FieldError {
  field: string;
  code: string;
}

/** Thrown by services; the route wrapper turns it into a problem response. */
export class ApiError extends Error {
  readonly code: ApiErrorCode;
  readonly fields: FieldError[];
  /** Extra named members a code carries: `cart` for PRICE_CHANGED, `orderNumber` for CART_ALREADY_ORDERED, `issues` for WALL_INVALID. */
  readonly extra: Record<string, unknown>;

  constructor(code: ApiErrorCode, options: { fields?: FieldError[]; extra?: Record<string, unknown> } = {}) {
    super(code);
    this.name = "ApiError";
    this.code = code;
    this.fields = options.fields ?? [];
    this.extra = options.extra ?? {};
  }
}

export interface ProblemBody {
  status: number;
  code: ApiErrorCode;
  requestId: string;
  errors?: FieldError[];
  [key: string]: unknown;
}

export function toProblem(error: ApiError, requestId: string): ProblemBody {
  return {
    status: API_ERROR_STATUS[error.code],
    code: error.code,
    requestId,
    ...(error.fields.length > 0 ? { errors: error.fields } : {}),
    ...error.extra,
  };
}
