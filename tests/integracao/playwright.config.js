import { defineConfig } from "@playwright/test";
import { fileURLToPath } from "node:url";

if (!process.env.ESTACAHUB_REFERENCIA) {
  throw new Error("Use npm run test:e2e:carga-real para iniciar o banco descartável.");
}

const frontendURL = "http://127.0.0.1:5186";
const apiURL = "http://127.0.0.1:8186/api";
export default defineConfig({
  testDir: ".",
  testMatch: ["carga-real.spec.js", "sondagens-cotas.spec.js"],
  workers: 1,
  metadata: { apiURL },
  outputDir: "../../test-results/carga-real",
  use: { baseURL: frontendURL, headless: true },
  webServer: [
    {
      command: "python -m uvicorn app.main:app --host 127.0.0.1 --port 8186",
      cwd: process.env.ESTACAHUB_BACK,
      env: { CORS_ORIGINS: frontendURL },
      url: apiURL + "/health",
      reuseExistingServer: false,
    },
    {
      command: "npm run dev -- --host 127.0.0.1 --port 5186 --strictPort",
      cwd: fileURLToPath(new URL("../../", import.meta.url)),
      url: frontendURL,
      env: { VITE_API_BASE_URL: apiURL },
      reuseExistingServer: false,
    },
  ],
});
