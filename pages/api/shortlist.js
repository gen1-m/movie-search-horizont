import crypto from "crypto";
import axios from "axios";

const REDIS_URL = process.env.KV_REST_API_URL;
const REDIS_TOKEN = process.env.KV_REST_API_TOKEN;

async function redisCommand(command) {
  const { data } = await axios.post(REDIS_URL, command, {
    headers: {
      Authorization: `Bearer ${REDIS_TOKEN}`,
    },
  });
  return data.result;
}

function generateCode() {
  return crypto.randomBytes(4).toString("base64url").slice(0, 6);
}

export default async function handler(req, res) {
  if (!REDIS_URL || !REDIS_TOKEN) {
    return res.status(500).json({ error: "Missing Redis configuration." });
  }

  /* --------- Resolve Shortcode -> Movie IDs ---------- */
  if (req.method === "GET") {
    const code = String(req.query.code || "").trim();
    if (!/^[a-zA-Z0-9_-]{6}$/.test(code)) {
      return res.status(400).json({ error: "Invalid shortlist code." });
    }

    try {
      const raw = await redisCommand(["GET", `shortlist:${code}`]);
      const ids = raw ? JSON.parse(raw) : [];
      return res.status(200).json({ ids });
    } catch (error) {
      console.error("Redis GET error:", error.message);
      return res.status(502).json({ error: "Failed to load shortlist." });
    }
  }

  /* --------- Create / Update Session Shortlist ---------- */
  if (req.method === "POST") {
    const { existingCode, movieIds } = req.body || {};

    if (!Array.isArray(movieIds) || movieIds.length === 0) {
      return res.status(400).json({ error: "No movies to share." });
    }

    const cleanIds = [
      ...new Set(
        movieIds
          .map((id) => String(id).trim())
          .filter((id) => /^\d+$/.test(id))
      ),
    ].slice(0, 50);

    const code =
      typeof existingCode === "string" && /^[a-zA-Z0-9_-]{6}$/.test(existingCode)
        ? existingCode
        : generateCode();

    try {
      // Store for 90 days (7,776,000 seconds), refreshed on each update
      await redisCommand([
        "SET",
        `shortlist:${code}`,
        JSON.stringify(cleanIds),
        "EX",
        7776000,
      ]);

      return res.status(200).json({ code });
    } catch (error) {
      console.error("Redis SET error:", error.message);
      return res.status(502).json({ error: "Failed to save shortlist." });
    }
  }

  res.setHeader("Allow", ["GET", "POST"]);
  return res.status(405).json({ error: "Method not allowed." });
}