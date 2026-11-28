import { getFirebaseAuth } from "@/lib/firebase/client";

export async function fetchCompendiumApi(
  input: string,
  init?: RequestInit,
): Promise<Response> {
  const headers = new Headers(init?.headers);
  const auth = getFirebaseAuth();

  if (auth) {
    await auth.authStateReady();
    const user = auth.currentUser;
    if (user && !headers.has("Authorization")) {
      const idToken = await user.getIdToken();
      headers.set("Authorization", `Bearer ${idToken}`);
    }
  }

  return fetch(input, {
    ...init,
    headers,
  });
}

export async function parseCompendiumResponse<T>(
  response: Response,
  fallbackError: string,
): Promise<T> {
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) {
    throw new Error(`${fallbackError} (HTTP ${response.status})`);
  }

  const data = (await response.json()) as T | { error?: string };

  if (!response.ok) {
    const message =
      data &&
      typeof data === "object" &&
      "error" in data &&
      typeof data.error === "string"
        ? data.error
        : `${fallbackError} (HTTP ${response.status})`;
    throw new Error(message);
  }

  return data as T;
}
