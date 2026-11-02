import type { ApiError } from "../shared/types";

/** Lỗi nghiệp vụ có mã HTTP — handler ném, router API đổi thành response JSON. */
export class LoiApi extends Error {
  readonly status: number;
  readonly details?: string[];
  readonly extra?: Record<string, unknown>;

  constructor(status: number, message: string, details?: string[], extra?: Record<string, unknown>) {
    super(message);
    this.status = status;
    this.details = details;
    this.extra = extra;
  }
}

export function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}

export function jsonLoi(loi: LoiApi): Response {
  const body: ApiError & Record<string, unknown> = { error: loi.message, ...loi.extra };
  if (loi.details?.length) body.details = loi.details;
  return json(body, loi.status);
}

export async function docJson<T>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    throw new LoiApi(400, "Body không phải JSON hợp lệ");
  }
}
