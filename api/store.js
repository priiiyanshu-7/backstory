// Backstory — shared storage endpoint (Vercel Serverless Function).
// Backed by Upstash Redis / Vercel KV. If no store is configured, the front-end
// silently falls back to per-browser localStorage, so the app still runs.
//
// Env vars (either pair works):
//   KV_REST_API_URL / KV_REST_API_TOKEN              (set automatically by Vercel KV)
//   UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN (a manual Upstash database)

import { Redis } from "@upstash/redis";

const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const redis = url && token ? new Redis({ url, token, automaticDeserialization: false }) : null;

export default async function handler(req, res) {
  if (!redis) return res.status(503).json({ error: "storage-not-configured" });
  try {
    const op = req.method === "GET" ? req.query.op : (req.body && req.body.op);

    if (op === "get") {
      const value = await redis.get(req.query.key);
      return res.status(200).json({ value: value == null ? null : value });
    }
    if (op === "list") {
      const keys = await redis.keys((req.query.prefix || "") + "*");
      return res.status(200).json({ keys });
    }
    if (op === "set") {
      if (!req.body || !req.body.key) return res.status(400).json({ error: "no-key" });
      await redis.set(req.body.key, String(req.body.value ?? ""));
      return res.status(200).json({ ok: true });
    }
    if (op === "delete") {
      if (!req.body || !req.body.key) return res.status(400).json({ error: "no-key" });
      await redis.del(req.body.key);
      return res.status(200).json({ ok: true });
    }
    return res.status(400).json({ error: "bad-op" });
  } catch (e) {
    return res.status(500).json({ error: String((e && e.message) || e) });
  }
}
