export type KbErrorCode =
  | "KB_FORBIDDEN"
  | "KB_ARTICLE_NOT_FOUND"
  | "KB_INVALID_STATE"
  | "KB_AUTHOR_MISMATCH"
  | "KB_SELF_REVIEW";

const KB_ERROR_STATUS: Record<KbErrorCode, number> = {
  KB_FORBIDDEN: 403,
  KB_ARTICLE_NOT_FOUND: 404,
  KB_INVALID_STATE: 409,
  KB_AUTHOR_MISMATCH: 403,
  KB_SELF_REVIEW: 403,
};

export class KbError extends Error {
  readonly status: number;

  constructor(public readonly code: KbErrorCode) {
    super(code);
    this.name = "KbError";
    this.status = KB_ERROR_STATUS[code];
  }
}
