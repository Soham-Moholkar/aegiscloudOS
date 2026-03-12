import { readFile } from "fs/promises";
import { fileURLToPath } from "url";

import JSZip from "jszip";

import { getSdkCatalogEntry } from "@/content/sdk-catalog";

type BundleConfig = {
  folderName: string;
  files: Array<{ sourcePath: string; target: string }>;
  installCommand: string;
};

function bundleFile(relativeSource: string, target: string) {
  return {
    sourcePath: fileURLToPath(new URL(relativeSource, import.meta.url)),
    target,
  };
}

const bundleConfigs: Record<string, BundleConfig> = {
  "sdk-web": {
    folderName: "aegiscloud-sdk-web",
    installCommand: "pnpm add @aegiscloud/sdk-web",
    files: [
      bundleFile("../../packages/sdk-web/README.md", "README.md"),
      bundleFile("../../packages/sdk-web/examples/basic.ts", "examples/basic.ts"),
      bundleFile("../../packages/sdk-web/src/index.ts", "src/index.ts"),
    ],
  },
  "sdk-node": {
    folderName: "aegiscloud-sdk-node",
    installCommand: "pnpm add @aegiscloud/sdk-node",
    files: [
      bundleFile("../../packages/sdk-node/README.md", "README.md"),
      bundleFile("../../packages/sdk-node/examples/basic.ts", "examples/basic.ts"),
      bundleFile("../../packages/sdk-node/src/index.ts", "src/index.ts"),
    ],
  },
  "sdk-python": {
    folderName: "aegiscloud-sdk-python",
    installCommand: "pip install aegiscloud-sdk",
    files: [
      bundleFile("../../packages/sdk-python/README.md", "README.md"),
      bundleFile("../../packages/sdk-python/examples/basic.py", "examples/basic.py"),
      bundleFile(
        "../../packages/sdk-python/src/aegiscloud_sdk/client.py",
        "src/aegiscloud_sdk/client.py",
      ),
    ],
  },
  "sdk-ai-core": {
    folderName: "aegiscloud-sdk-ai-core",
    installCommand: "pnpm add @aegiscloud/sdk-ai-core",
    files: [
      bundleFile("../../packages/sdk-ai-core/README.md", "README.md"),
      bundleFile("../../packages/sdk-ai-core/examples/basic.ts", "examples/basic.ts"),
      bundleFile("../../packages/sdk-ai-core/src/index.ts", "src/index.ts"),
    ],
  },
  "sdk-recsys": {
    folderName: "aegiscloud-sdk-recsys",
    installCommand: "pnpm add @aegiscloud/sdk-recsys",
    files: [
      bundleFile("../../packages/sdk-recsys/README.md", "README.md"),
      bundleFile("../../packages/sdk-recsys/examples/basic.ts", "examples/basic.ts"),
      bundleFile("../../packages/sdk-recsys/src/index.ts", "src/index.ts"),
    ],
  },
  "sdk-billing-metering": {
    folderName: "aegiscloud-sdk-billing-metering",
    installCommand: "pnpm add @aegiscloud/sdk-billing-metering",
    files: [
      bundleFile("../../packages/sdk-billing-metering/README.md", "README.md"),
      bundleFile(
        "../../packages/sdk-billing-metering/examples/basic.ts",
        "examples/basic.ts",
      ),
      bundleFile("../../packages/sdk-billing-metering/src/index.ts", "src/index.ts"),
    ],
  },
  "shared-foundations": {
    folderName: "aegiscloud-shared-foundations",
    installCommand:
      "pnpm add @aegiscloud/contracts @aegiscloud/shared-types @aegiscloud/shared-utils",
    files: [
      bundleFile("../../packages/contracts/README.md", "contracts/README.md"),
      bundleFile("../../packages/contracts/src/index.ts", "contracts/src/index.ts"),
      bundleFile("../../packages/shared-types/README.md", "shared-types/README.md"),
      bundleFile("../../packages/shared-types/src/index.ts", "shared-types/src/index.ts"),
      bundleFile("../../packages/shared-utils/README.md", "shared-utils/README.md"),
      bundleFile("../../packages/shared-utils/src/index.ts", "shared-utils/src/index.ts"),
    ],
  },
};

function buildEnvTemplate(slug: string) {
  const keyHint = slug === "sdk-web" ? "pk_demo_xxx" : "sk_demo_xxx";
  return `AEGISCLOUD_KEY=${keyHint}
AEGISCLOUD_BASE_URL=http://127.0.0.1:8100
AEGISCLOUD_TENANT_ID=tenant_123
AEGISCLOUD_WORKSPACE_ID=workspace_123
AEGISCLOUD_PROJECT_ID=project_123
AEGISCLOUD_ENVIRONMENT_ID=environment_123
`;
}

function buildStartHere(slug: string, installCommand: string) {
  const entry = getSdkCatalogEntry(slug);
  return `# Start Here

1. Install the package
   ${installCommand}

2. Configure \`.env.example\` for your project scope and key type.

3. Review the included README and example.

4. Create or rotate keys in /app/integrations when using the local portal.

5. Read the public SDK hub at /sdk and the package page at ${
    entry?.detailHref ?? "/sdk"
  }.
`;
}

export function isSdkBundleSlug(slug: string) {
  return slug in bundleConfigs;
}

export async function buildSdkStarterBundle(slug: string) {
  const config = bundleConfigs[slug];
  if (!config) {
    throw new Error("Unknown SDK bundle slug.");
  }

  const zip = new JSZip();
  const root = zip.folder(config.folderName);
  if (!root) {
    throw new Error("Failed to initialize SDK bundle.");
  }

  for (const file of config.files) {
    const contents = await readFile(file.sourcePath, "utf8");
    root.file(file.target, contents);
  }

  root.file(".env.example", buildEnvTemplate(slug));
  root.file("START_HERE.md", buildStartHere(slug, config.installCommand));
  root.file(
    "bundle-info.txt",
    `Install command: ${config.installCommand}
Docs: /sdk
Portal integrations: /app/integrations
API docs: http://127.0.0.1:8100/docs
`,
  );

  return zip.generateAsync({
    type: "nodebuffer",
    compression: "DEFLATE",
    compressionOptions: { level: 9 },
  });
}
