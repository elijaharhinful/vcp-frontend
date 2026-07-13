import { defineConfig } from "orval";

// Generates typed TanStack Query hooks + models from the NestJS OpenAPI spec.
// Backend must be running (pnpm dev in vcp-backend) before `pnpm gen:api`.
export default defineConfig({
  vcp: {
    input: {
      // Live spec served by NestJS Swagger (main.ts: jsonDocumentUrl).
      target: "http://localhost:5001/api/docs-json",
    },
    output: {
      mode: "tags-split", // one folder per controller tag
      target: "src/lib/api/generated",
      schemas: "src/lib/api/generated/model",
      client: "react-query",
      httpClient: "axios", // NOT the v8 default (fetch); required for the config mutator
      clean: true, // wipe stale files on regen
      override: {
        mutator: {
          path: "src/lib/api/mutator.ts",
          name: "customInstance",
        },
      },
    },
  },
});
