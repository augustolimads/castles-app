import { getServerUser } from "@/lib/firebase/server-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const user = await getServerUser(request);
    if (!user) {
      return Response.json({ user: null, isAdmin: false });
    }

    return Response.json({
      user: {
        uid: user.uid,
        email: user.email,
        displayName: user.displayName,
        photoURL: user.photoURL,
      },
      isAdmin: user.isAdmin,
    });
  } catch (error) {
    console.error("[auth/me][GET]", error);
    return Response.json({ user: null, isAdmin: false });
  }
}
