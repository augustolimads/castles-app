import { type NextRequest, NextResponse } from "next/server";
import { isHttpsRequest } from "@/lib/firebase/server-auth";

export const dynamic = "force-dynamic";

const DISCORD_CUSTOM_TOKEN_COOKIE = "discord_custom_token";

export async function GET(request: NextRequest) {
  const customToken = request.cookies.get(DISCORD_CUSTOM_TOKEN_COOKIE)?.value;

  const response = customToken
    ? NextResponse.json({ customToken })
    : NextResponse.json(
        { error: "Token de autenticação expirado ou ausente." },
        { status: 401 },
      );

  response.cookies.set(DISCORD_CUSTOM_TOKEN_COOKIE, "", {
    httpOnly: true,
    secure: isHttpsRequest(request),
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });

  return response;
}
