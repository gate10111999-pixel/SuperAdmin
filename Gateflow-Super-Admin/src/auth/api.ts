export type Admin = {
  id: number;
  name: string;
  email: string;
  role_code: "SUPER_ADMIN";
};
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
const unavailable =
  "Cannot reach Gateflow. Check your connection and make sure the Laravel server is running.";
function csrfToken() {
  const cookie = document.cookie
    .split("; ")
    .find((part) => part.startsWith("XSRF-TOKEN="));
  if (!cookie)
    throw new ApiError(
      419,
      "Could not start a session. Allow cookies for this site and try again.",
    );
  return decodeURIComponent(cookie.slice("XSRF-TOKEN=".length));
}
async function request(path: string, body?: Record<string, string>) {
  const headers: Record<string, string> = {
    Accept: "application/json",
    "X-Requested-With": "XMLHttpRequest",
  };
  if (body) {
    headers["Content-Type"] = "application/json";
    headers["X-XSRF-TOKEN"] = csrfToken();
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(path, {
      headers,
      method: body ? "POST" : "GET",
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
      credentials: "same-origin",
      signal: controller.signal,
    });
    if (!res.ok) {
      const errors: Record<number, string> = {
        401: "Check your email and password, or ask your administrator to confirm access.",
        403: "This account does not have active Super Admin access.",
        404: "The Gateflow endpoint was not found. Check the Laravel routes.",
        419: "Your session expired. Please try again.",
        422: "Check your email address and password.",
        429: "Too many attempts. Wait a minute before trying again.",
      };
      throw new ApiError(res.status, errors[res.status] ?? unavailable);
    }
    if (res.status === 204) return null;
    if (!res.headers.get("content-type")?.includes("application/json"))
      throw new ApiError(502, "Unexpected response. Check the API address.");
    return await res.json();
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(
      0,
      controller.signal.aborted
        ? "The request timed out. Try again."
        : unavailable,
    );
  } finally {
    clearTimeout(timer);
  }
}
function readAdmin(result: { success: boolean; data?: Admin } | null): Admin {
  const u = result?.data;
  if (
    !result?.success ||
    !u ||
    u.role_code !== "SUPER_ADMIN" ||
    typeof u.id !== "number" ||
    typeof u.email !== "string" ||
    typeof u.name !== "string"
  )
    throw new ApiError(403, "Active Super Admin access is required.");
  return u;
}
export async function profile() {
  return readAdmin(await request("/api/profile"));
}
export async function login(email: string, password: string) {
  await request("/sanctum/csrf-cookie");
  const user = readAdmin(
    await request("/api/login", { email: email.trim(), password }),
  );
  try {
    const verified = await profile();
    if (verified.id !== user.id)
      throw new ApiError(403, "Session changed. Please sign in again.");
    return verified;
  } catch (e) {
    if (e instanceof ApiError && e.status === 401)
      throw new ApiError(
        401,
        "The session was not saved. Enable cookies and sign in again.",
      );
    throw e;
  }
}
export async function logout() {
  try {
    await request("/sanctum/csrf-cookie");
    const result = await request("/api/logout", {});
    if (result !== null && result.success !== true)
      throw new ApiError(500, "Could not confirm sign out. Try again.");
  } catch (e) {
    if (!(e instanceof ApiError && e.status === 401)) throw e;
  }
}
