/**
 * Stable API error codes → HTTP status. Every non-2xx JSON body is an `ApiError`
 * ({ error: { code, message, details? } }, src/contracts/domain.ts). `message` is a developer message
 * in English; the UI shows `t("errors.<code>")` from messages/<locale>/errors.json. OWNER: atelier-platform.
 */
export const ERROR_STATUS = {
  // generic
  invalid_input: 400,
  invalid_json: 400,
  invalid_id: 400,
  unauthenticated: 401,
  forbidden: 403,
  origin_mismatch: 403,
  not_found: 404,
  conflict: 409,
  payload_too_large: 413,
  unsupported_media_type: 415,
  rate_limited: 429,
  internal: 500,
  unavailable: 503,
  // auth
  invalid_credentials: 401,
  email_taken: 409,
  handle_taken: 409,
  demo_disabled: 403,
  // versioning
  version_conflict: 409,
  alternative_closed: 409,
  alternative_empty: 409,
  main_alternative: 409,
  state_invalid: 422,
  state_too_large: 413,
  reference_invalid: 422,
  blob_missing: 422,
  blob_corrupt: 500,
  credit_invalid: 422,
  note_required: 422,
  no_changes: 422,
  capability_field: 403,
  // notes & reviews
  note_invalid: 422,
  review_closed: 409,
  review_exists: 409,
  review_self_approval: 403,
  reviewer_invalid: 422,
  criteria_invalid: 422,
  // briefs, submissions, talent
  brief_not_editable: 409,
  brief_closed: 409,
  brief_invalid: 422,
  brief_transition: 409,
  submission_decided: 409,
  submission_invalid: 422,
  submission_transition: 409,
  conflict_of_interest: 403,
  ai_run_invalid: 422,
  // people
  member_exists: 409,
  member_invalid: 422,
  owner_required: 409,
  invitation_closed: 409,
  role_restricted: 422,
  // portfolio / IP
  not_credited: 403,
  portfolio_project_private: 403,
  portfolio_not_allowed: 403,
  portfolio_exists: 409,
  // assets & uploads
  asset_not_gltf: 422,
  asset_too_large: 413,
  asset_external_resources: 422,
  asset_invalid_gltf: 422,
  asset_too_many_triangles: 422,
  asset_texture_too_large: 422,
  asset_unsupported_extension: 422,
  asset_kind_invalid: 422,
  image_invalid: 422,
  preview_exists: 409,
  // garments generated from a GarmentSpec (D-023)
  garment_incompatible: 422,
  garment_build_failed: 500,
} as const;

export type ErrorCode = keyof typeof ERROR_STATUS;
export const ERROR_CODES = Object.keys(ERROR_STATUS) as ErrorCode[];

export class AppError extends Error {
  readonly status: number;
  constructor(
    readonly code: ErrorCode,
    message?: string,
    readonly details?: unknown,
  ) {
    super(message ?? code.replace(/_/g, " "));
    this.name = "AppError";
    this.status = ERROR_STATUS[code];
  }
}

export const notFound = (what = "resource") => new AppError("not_found", `${what} not found`);
export const forbidden = (message = "not allowed") => new AppError("forbidden", message);
export const invalid = (message: string, details?: unknown) => new AppError("invalid_input", message, details);
