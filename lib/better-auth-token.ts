let cachedToken: string | null = null;
let cachedExpiry = 0;
let inFlightPromise: Promise<string> | null = null;

const TOKEN_SKEW_MS = 10_000;

const decodeJwtPayload = (token: string): Record<string, unknown> | null => {
  try {
    const payloadSegment = token.split(".")[1];
    if (!payloadSegment) {
      return null;
    }
    const normalized = payloadSegment.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized.padEnd(normalized.length + (4 - (normalized.length % 4)) % 4, "=");
    const decoded =
      typeof window !== "undefined"
        ? window.atob(padded)
        : Buffer.from(padded, "base64").toString("utf-8");
    return JSON.parse(decoded) as Record<string, unknown>;
  } catch {
    return null;
  }
};

const isTokenFresh = () => cachedToken && cachedExpiry - TOKEN_SKEW_MS > Date.now();

const fetchNewToken = async (): Promise<string> => {
  const response = await fetch("/api/auth/token", {
    method: "GET",
    credentials: "include",
    headers: {
      "Cache-Control": "no-store",
    },
  });

  if (!response.ok) {
    clearBetterAuthToken();
    throw new Error("Failed to obtain authentication token");
  }

  const data = (await response.json()) as { token?: string };
  if (!data?.token) {
    clearBetterAuthToken();
    throw new Error("Authentication token missing from response");
  }

  setBetterAuthToken(data.token);
  return data.token;
};

export const setBetterAuthToken = (token: string) => {
  cachedToken = token;
  const payload = decodeJwtPayload(token);
  const exp = payload?.exp;
  if (typeof exp === "number" && Number.isFinite(exp)) {
    cachedExpiry = exp * 1000;
  } else {
    cachedExpiry = Date.now() + 60_000;
  }
};

export const clearBetterAuthToken = () => {
  cachedToken = null;
  cachedExpiry = 0;
  inFlightPromise = null;
};

export const getBetterAuthToken = async (forceRefresh = false): Promise<string> => {
  if (!forceRefresh && isTokenFresh()) {
    return cachedToken as string;
  }

  if (!inFlightPromise) {
    inFlightPromise = fetchNewToken().finally(() => {
      inFlightPromise = null;
    });
  }

  return inFlightPromise;
};
