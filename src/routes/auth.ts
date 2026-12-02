import { Router, Request, Response } from "express";
import { db } from "../db.js";

export const authRouter = Router();

const AUTHHUB_PUBLIC_URL = (process.env.AUTHHUB_URL || "https://auth.josapratama.com").replace(/\/+$/, "");
const AUTHHUB_INTERNAL_URL = (
  process.env.AUTHHUB_INTERNAL_URL ||
  (process.env.NODE_ENV === "production" ? "http://vps-035f2226-auth:4100" : AUTHHUB_PUBLIC_URL)
).replace(/\/+$/, "");
const AUTHHUB_CLIENT_ID = process.env.AUTHHUB_CLIENT_ID || "ah_client_aihub_9c3e2a";
const AUTHHUB_CLIENT_SECRET = process.env.AUTHHUB_CLIENT_SECRET || "ah_secret_aihub_4f7d8b1a2c9e0f3d5a6b7c";

// GET /api/auth/authhub/config
authRouter.get("/authhub/config", (_req: Request, res: Response) => {
  res.json({
    authhubUrl: AUTHHUB_PUBLIC_URL,
    clientId: AUTHHUB_CLIENT_ID,
    clientSlug: "ai-hub",
  });
});

// POST /api/auth/authhub/callback
authRouter.post("/authhub/callback", async (req: Request, res: Response) => {
  const { code, redirectUri } = req.body || {};
  if (!code || typeof code !== "string") {
    return res.status(400).json({ error: "Parameter 'code' otorisasi wajib disertakan." });
  }

  try {
    const tokenEndpoint = `${AUTHHUB_INTERNAL_URL}/api/v1/auth/token`;
    const ahRes = await fetch(tokenEndpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code,
        clientId: AUTHHUB_CLIENT_ID,
        clientSecret: AUTHHUB_CLIENT_SECRET,
        grantType: "authorization_code",
        redirectUri: redirectUri || `${AUTHHUB_PUBLIC_URL}/auth/callback`,
      }),
    });

    const ahData: any = await ahRes.json().catch(() => ({}));
    if (!ahRes.ok || !ahData?.user) {
      return res.status(401).json({
        error: ahData?.error || "Otorisasi AuthHub ditolak.",
      });
    }

    // Issue the active admin session token for the authenticated AuthHub user
    const settings = db.getSettings();
    return res.json({
      success: true,
      token: settings.adminToken,
      user: {
        email: ahData.user.email,
        username: ahData.user.username,
        name: ahData.user.name,
        globalRole: ahData.user.globalRole,
      },
    });
  } catch (err: any) {
    console.error("[AI Hub AuthHub Callback Error]:", err?.message || err);
    return res.status(502).json({
      error: `Gagal menghubungi server AuthHub SSO: ${err?.message || "Unknown error"}`,
    });
  }
});
