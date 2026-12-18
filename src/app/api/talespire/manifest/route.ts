import { type NextRequest, NextResponse } from "next/server";
import { buildTaleSpireManifest } from "@/modules/talespire/talespire-utils";

export function GET(request: NextRequest) {
  const customEntryPoint = request.nextUrl.searchParams
    .get("entryPoint")
    ?.trim();
  const origin = customEntryPoint || request.nextUrl.origin;
  const manifest = buildTaleSpireManifest(origin);

  const shouldDownload = request.nextUrl.searchParams.get("download") === "1";

  return new NextResponse(JSON.stringify(manifest, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...(shouldDownload
        ? {
            "Content-Disposition": 'attachment; filename="manifest.json"',
          }
        : {}),
    },
  });
}
