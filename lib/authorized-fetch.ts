import { getBetterAuthToken } from "./better-auth-token";

export async function authorizedFetch(input: RequestInfo | URL, init: RequestInit = {}) {
  const token = await getBetterAuthToken();

  const headers = new Headers(init.headers ?? {});
  headers.set("Authorization", `Bearer ${token}`);

  const finalInit: RequestInit = {
    ...init,
    headers,
  };

  return fetch(input, finalInit);
}

