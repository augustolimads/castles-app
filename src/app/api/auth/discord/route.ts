import { randomBytes } from "node:crypto";
import { type NextRequest, NextResponse } from "next/server";
import { isHttpsRequest } from "@/lib/firebase/server-auth";

export const dynamic = "force-dynamic";

const DISCORD_STATE_COOKIE = "discord_oauth_state";

export async function GET(request: NextRequest) {
  const clientId = process.env.DISCORD_CLIENT_ID;
  if (!clientId) {
    return NextResponse.redirect(
      new URL(
        "/construtor-aventureiro?error=discord_not_configured",
        request.url,
      ),
    );
  }

  const state = randomBytes(24).toString("hex");
  const redirectUri = `${request.nextUrl.origin}/api/auth/discord/callback`;

  const authorizeUrl = new URL("https://discord.com/oauth2/authorize");
  authorizeUrl.searchParams.set("client_id", clientId);
  authorizeUrl.searchParams.set("response_type", "code");
  authorizeUrl.searchParams.set("redirect_uri", redirectUri);
  authorizeUrl.searchParams.set("scope", "identify email");
  authorizeUrl.searchParams.set("state", state);

  const response = NextResponse.redirect(authorizeUrl);
  response.cookies.set(DISCORD_STATE_COOKIE, state, {
    httpOnly: true,
    secure: isHttpsRequest(request),
    sameSite: "lax",
    path: "/",
    maxAge: 300, // 5 minutos
  });

  return response;
}
