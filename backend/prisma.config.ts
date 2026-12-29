import { defineConfig, env } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: {
    // Direct (unpooled) connection for migrations; falls back to pooled URL.
    url: env("DATABASE_URL_UNPOOLED"),
  },
});
