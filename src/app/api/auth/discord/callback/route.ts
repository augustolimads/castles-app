import { FieldValue } from "firebase-admin/firestore";
import { type NextRequest, NextResponse } from "next/server";
import {
  getAdminAuth,
  getAdminDb,
  isFirebaseAdminConfigured,
} from "@/lib/firebase/admin";
import { isHttpsRequest } from "@/lib/firebase/server-auth";

export const dynamic = "force-dynamic";

const DISCORD_STATE_COOKIE = "discord_oauth_state";
const DISCORD_CUSTOM_TOKEN_COOKIE = "discord_custom_token";

interface DiscordTokenResponse {
  access_token: string;
  token_type: string;
}

interface DiscordUserResponse {
  id: string;
  username: string;
  global_name?: string | null;
  email?: string | null;
  verified?: boolean;
  avatar?: string | null;
}

function getDiscordAvatarUrl(user: DiscordUserResponse): string | undefined {
  if (!user.avatar) return undefined;
  const extension = user.avatar.startsWith("a_") ? "gif" : "png";
  return `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.${extension}`;
}

function isUserNotFoundError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: string }).code === "auth/user-not-found"
  );
}

function redirectWithError(request: NextRequest, errorCode: string) {
  const response = NextResponse.redirect(
    new URL(
      `/construtor-aventureiro?error=${encodeURIComponent(errorCode)}`,
      request.url,
    ),
  );
  response.cookies.set(DISCORD_STATE_COOKIE, "", {
    httpOnly: true,
    secure: isHttpsRequest(request),
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}

export async function GET(request: NextRequest) {
  const clientId = process.env.DISCORD_CLIENT_ID;
  const clientSecret = process.env.DISCORD_CLIENT_SECRET;

  if (!clientId || !clientSecret || !isFirebaseAdminConfigured()) {
    console.error("[Discord OAuth] Variáveis de ambiente ausentes.");
    return redirectWithError(request, "discord_not_configured");
  }

  const { searchParams } = request.nextUrl;
  const oauthError = searchParams.get("error");
  if (oauthError) {
    return redirectWithError(request, oauthError);
  }

  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const storedState = request.cookies.get(DISCORD_STATE_COOKIE)?.value;

  if (!code || !state || !storedState || state !== storedState) {
    return redirectWithError(request, "invalid_oauth_state");
  }

  try {
    const redirectUri = `${request.nextUrl.origin}/api/auth/discord/callback`;

    // 1. Trocar authorization code pelo access_token do Discord
    const tokenResponse = await fetch("https://discord.com/api/oauth2/token", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        grant_type: "authorization_code",
        code,
        redirect_uri: redirectUri,
      }),
    });

    if (!tokenResponse.ok) {
      const errorText = await tokenResponse.text();
      console.error("[Discord OAuth] Falha ao trocar code:", errorText);
      return redirectWithError(request, "discord_token_error");
    }

    const tokenData = (await tokenResponse.json()) as DiscordTokenResponse;

    // 2. Buscar dados do usuário no Discord
    const userResponse = await fetch("https://discord.com/api/users/@me", {
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
      },
    });

    if (!userResponse.ok) {
      const errorText = await userResponse.text();
      console.error("[Discord OAuth] Falha ao buscar perfil:", errorText);
      return redirectWithError(request, "discord_profile_error");
    }

    const discordUser = (await userResponse.json()) as DiscordUserResponse;
    const displayName = discordUser.global_name || discordUser.username;
    const photoURL = getDiscordAvatarUrl(discordUser);
    const verifiedEmail =
      discordUser.verified && discordUser.email ? discordUser.email : undefined;

    // 3. Resolver ou criar usuário no Firebase Auth (vinculando por e-mail verificado)
    const adminAuth = getAdminAuth();
    const discordUid = `discord:${discordUser.id}`;
    let uid: string;

    let existingUser = null;
    if (verifiedEmail) {
      try {
        existingUser = await adminAuth.getUserByEmail(verifiedEmail);
      } catch (error) {
        if (!isUserNotFoundError(error)) throw error;
      }
    }

    if (!existingUser) {
      try {
        existingUser = await adminAuth.getUser(discordUid);
      } catch (error) {
        if (!isUserNotFoundError(error)) throw error;
      }
    }

    if (existingUser) {
      uid = existingUser.uid;
      const updates: {
        displayName?: string;
        photoURL?: string;
        email?: string;
        emailVerified?: boolean;
      } = {};

      if (!existingUser.displayName && displayName) {
        updates.displayName = displayName;
      }
      if (!existingUser.photoURL && photoURL) {
        updates.photoURL = photoURL;
      }
      if (!existingUser.email && verifiedEmail) {
        updates.email = verifiedEmail;
        updates.emailVerified = true;
      }

      if (Object.keys(updates).length > 0) {
        await adminAuth.updateUser(uid, updates);
      }
    } else {
      const createdUser = await adminAuth.createUser({
        uid: discordUid,
        email: verifiedEmail,
        emailVerified: Boolean(verifiedEmail),
        displayName,
        photoURL,
      });
      uid = createdUser.uid;
    }

    // 4. Atualizar perfil no Firestore
    const adminDb = getAdminDb();
    const userDocRef = adminDb.collection("users").doc(uid);
    const existingProfile = await userDocRef.get();
    const nowIso = new Date().toISOString();

    await userDocRef.set(
      {
        email: verifiedEmail ?? existingUser?.email ?? "",
        displayName,
        photoURL: photoURL ?? existingUser?.photoURL ?? null,
        discordId: discordUser.id,
        providers: FieldValue.arrayUnion("discord"),
        ...(existingProfile.exists ? {} : { createdAt: nowIso }),
        updatedAt: nowIso,
      },
      { merge: true },
    );

    // 5. Gerar Custom Token do Firebase e entregar via cookie httpOnly one-time
    const customToken = await adminAuth.createCustomToken(uid, {
      provider: "discord",
      discordId: discordUser.id,
    });

    const secure = isHttpsRequest(request);
    const response = NextResponse.redirect(
      new URL("/auth/callback?provider=discord", request.url),
    );

    response.cookies.set(DISCORD_STATE_COOKIE, "", {
      httpOnly: true,
      secure,
      sameSite: "lax",
      path: "/",
      maxAge: 0,
    });
    response.cookies.set(DISCORD_CUSTOM_TOKEN_COOKIE, customToken, {
      httpOnly: true,
      secure,
      sameSite: "lax",
      path: "/",
      maxAge: 60, // 1 minuto, consumido imediatamente em /api/auth/discord/token
    });

    return response;
  } catch (error) {
    console.error("[Discord OAuth] Erro inesperado no callback:", error);
    return redirectWithError(request, "discord_auth_error");
  }
}
