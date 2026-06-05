import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    ".next*/**",
    ".runtime/**",
    ".venv/**",
    "apps/**/dist/**",
    "out/**",
    "build/**",
    "node_modules/**",
    "packages/**/dist/**",
    "test-results/**",
    "next-env.d.ts",
    "tmp/**",
  ]),
]);

export default eslintConfig;
