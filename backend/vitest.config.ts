import { defineConfig } from "vitest/config";
import dotenv from "dotenv";

dotenv.config({ path: ".env.local" });
dotenv.config();

export default defineConfig({
  test: {
    testTimeout: 60000,
    environment: "node",
  },
});
