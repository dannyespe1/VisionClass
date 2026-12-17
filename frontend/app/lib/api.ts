export const BACKEND_URL =
  process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8000";

export class ApiStatusError extends Error {
  constructor(readonly status: number) {
    super("La solicitud no pudo completarse.");
    this.name = "ApiStatusError";
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { suppressErrorBody?: boolean } = {},
  token?: string
): Promise<T> {
  const { suppressErrorBody, ...requestOptions } = options;
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(requestOptions.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${BACKEND_URL}${path}`, {
    ...requestOptions,
    headers,
  });

  if (!res.ok) {
    if (suppressErrorBody) throw new ApiStatusError(res.status);
    const text = await res.text();
    throw new Error(text || res.statusText);
  }
  if (res.status === 204) {
    return undefined as T;
  }
  const contentType = res.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) {
    const text = await res.text();
    return (text as unknown) as T;
  }
  const text = await res.text();
  if (!text) {
    return undefined as T;
  }
  return JSON.parse(text) as T;
}
