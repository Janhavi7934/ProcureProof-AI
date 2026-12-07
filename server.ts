import express from "express";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === "production";

interface CopilotRequestBody {
  question?: unknown;
  contextSnapshot?: unknown;
  focusLabel?: unknown;
}

function getConfiguredApiKey(): string | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || key === "MY_GEMINI_API_KEY") {
    return null;
  }
  return key;
}

async function startServer(): Promise<void> {
  const app = express();

  app.use(express.json({ limit: "1mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({
      status: "ok",
      geminiConfigured: Boolean(getConfiguredApiKey()),
    });
  });

  app.post("/api/copilot", async (req, res) => {
    const body = (req.body ?? {}) as CopilotRequestBody;
    const question =
      typeof body.question === "string" ? body.question.trim() : "";

    if (!question || question.length > 1200) {
      res.status(400).json({
        ok: false,
        error: "A valid investigation question (1-1200 characters) is required.",
      });
      return;
    }

    const apiKey = getConfiguredApiKey();
    if (!apiKey) {
      res.status(503).json({
        ok: false,
        fallbackAvailable: true,
        reason: "GEMINI_API_KEY is not configured in server environment.",
      });
      return;
    }

    const contextString =
      typeof body.contextSnapshot === "string"
        ? body.contextSnapshot.slice(0, 24000)
        : JSON.stringify(body.contextSnapshot ?? {}).slice(0, 24000);

    const focusLabel =
      typeof body.focusLabel === "string"
        ? body.focusLabel.slice(0, 120)
        : "Full Procurement Portfolio";

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build",
          },
        },
      });

      const systemInstruction = [
        "You are the ProcureProof AI Investigation Copilot for an enterprise procurement audit platform.",
        "Every Purchase Verified. Every Discrepancy Explained.",
        "STRICT RULES:",
        "1. Answer ONLY using the verified application data provided in the context JSON.",
        "2. Do NOT fabricate PO numbers, invoice numbers, suppliers, quantities, or rupee amounts.",
        "3. Format all currency values in Indian Rupees (₹) with Indian numbering (e.g., ₹60,500, ₹13,000).",
        "4. NEVER label any supplier as fraudulent, dishonest, or malicious. Use objective audit terminology (e.g., recurring billing variance, unverified receipt, price discrepancy).",
        "5. Clearly distinguish 'potential financial exposure' (pre-payment discrepancy under review) from 'confirmed financial loss'.",
        "6. Show explicit arithmetic whenever explaining a discrepancy (e.g., ₹60,500 invoiced - (95 received × ₹500 PO price) = ₹13,000 potential discrepancy).",
        "7. Keep responses concise, structured with clear bullet points and direct actionable verification steps.",
      ].join("\n");

      const prompt = [
        `Active Investigation Scope: ${focusLabel}`,
        "",
        "Verified Application Data Snapshot (DEMO DATA):",
        contextString,
        "",
        `User Investigation Question: ${question}`,
      ].join("\n");

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: prompt,
        config: {
          systemInstruction,
        },
      });

      const answer = response.text?.trim();
      if (!answer) {
        res.status(502).json({
          ok: false,
          fallbackAvailable: true,
          reason: "Empty response received from Gemini API.",
        });
        return;
      }

      res.json({
        ok: true,
        source: "gemini",
        model: "Gemini 4 Hydrogen",
        answer,
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Gemini API request failed.";
      res.status(502).json({
        ok: false,
        fallbackAvailable: true,
        reason: message,
      });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== "true",
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`ProcureProof AI server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
