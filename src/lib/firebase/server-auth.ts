import { cookies } from "next/headers";
import { getAdminAuth, isFirebaseAdminConfigured } from "./admin";

export const SESSION_COOKIE_NAME = "__session";
export const SESSION_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 5; // 5 dias

export interface ServerAuthUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
}

export function isHttpsRequest(request: Request): boolean {
  const forwardedProto = request.headers.get("x-forwarded-proto");
  if (forwardedProto) {
    return forwardedProto.split(",")[0].trim() === "https";
  }

  try {
    return new URL(request.url).protocol === "https:";
  } catch {
    return process.env.NODE_ENV === "production";
  }
}

export async function getServerUser(
  request?: Request,
): Promise<ServerAuthUser | null> {
  if (!isFirebaseAdminConfigured()) {
    return null;
  }

  const adminAuth = getAdminAuth();

  // 1. Tentar validar cookie de sessão __session
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (sessionCookie) {
    try {
      const decoded = await adminAuth.verifySessionCookie(sessionCookie, true);
      return {
        uid: decoded.uid,
        email: decoded.email ?? null,
        displayName: typeof decoded.name === "string" ? decoded.name : null,
        photoURL: typeof decoded.picture === "string" ? decoded.picture : null,
      };
    } catch (error) {
      console.warn("[ServerAuth] Session cookie inválido ou expirado:", error);
    }
  }

  // 2. Fallback opcional via Authorization: Bearer <idToken>
  const authHeader = request?.headers.get("authorization");
  if (authHeader?.startsWith("Bearer ")) {
    const idToken = authHeader.slice(7).trim();
    if (idToken) {
      try {
        const decoded = await adminAuth.verifyIdToken(idToken, true);
        return {
          uid: decoded.uid,
          email: decoded.email ?? null,
          displayName: typeof decoded.name === "string" ? decoded.name : null,
          photoURL:
            typeof decoded.picture === "string" ? decoded.picture : null,
        };
      } catch (error) {
        console.warn("[ServerAuth] Bearer ID token inválido:", error);
      }
    }
  }

  return null;
}
