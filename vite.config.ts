import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

/** Async chart chunks — keep off modulepreload for non-chart routes. */
const CHART_CHUNK_PATTERN =
  /charts-core|charts-maps|highcharts|coreHighcharts|sankeyHighcharts|mapsHighcharts/;

/** Make main stylesheet non-render-blocking (Lighthouse: eliminate render-blocking resources). */
function deferStylesheetPlugin(): Plugin {
  return {
    name: "defer-stylesheet",
    apply: "build",
    closeBundle() {
      const outDir = "dist";
      const htmlPath = join(outDir, "index.html");
      let html = readFileSync(htmlPath, "utf-8");
      // Match Vite-injected stylesheet: <link rel="stylesheet" ... href="/assets/...css" ...>
      const linkRegex =
        /<link\s+rel="stylesheet"[^>]+href="(\/assets\/[^"]+\.css)"[^>]*\/?>/g;
      html = html.replace(linkRegex, (_match: string, href: string) => {
        return `<link rel="stylesheet" href="${href}" crossorigin media="print" onload="this.media='all'"><noscript><link rel="stylesheet" href="${href}" crossorigin></noscript>`;
      });
      writeFileSync(htmlPath, html);
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  // Highcharts masters ESM breaks when Vite pre-bundles modules into one dep
  // in dev (wrong init order). Keep each module loading directly.
  // See: https://www.highcharts.com/docs/react/v5-migration-guide
  optimizeDeps: {
    exclude: ["highcharts"],
  },
  // for lighthouse
  build: {
    sourcemap: process.env.SOURCEMAPS !== "false",
    target: "es2020",
    // Prevent chart chunks from being preloaded on routes that do not use them.
    modulePreload: {
      resolveDependencies: (_filename, deps) =>
        deps.filter((dep) => !CHART_CHUNK_PATTERN.test(dep)),
    },
    // Highcharts is large but loaded only when visiting chart routes.
    // Limit is in kB (Vite default 500); largest chunk today is ~1540 kB,
    // so 2000 leaves headroom while still flagging real size regressions.
    chunkSizeWarningLimit: 2000,
    // Isolate React/MUI/Highcharts vendors. strictExecutionOrder keeps series
    // class inheritance working under Rolldown (Vite 8).
    rolldownOptions: {
      output: {
        strictExecutionOrder: true,
        codeSplitting: {
          groups: [
            {
              name: "react-vendor",
              test: /node_modules\/(react-dom|react-router|react)\//,
            },
            {
              name: "mui-vendor",
              test: /node_modules\/(@mui|@emotion)\//,
            },
            {
              name: "charts-maps",
              test: /node_modules\/highcharts\/.*highmaps/,
              includeDependenciesRecursively: false,
            },
            {
              // Fold lazy seriesModules stubs into charts-core so unused
              // Aroon/MACD/etc. don't become dozens of tiny dist chunks.
              name: "charts-core",
              test: /node_modules\/(?:highcharts\/|@highcharts\/react\/seriesModules\/)/,
              includeDependenciesRecursively: false,
            },
          ],
        },
      },
    },
  },
  plugins: [react(), deferStylesheetPlugin()],
  test: {
    globals: true,
    environment: "jsdom",
    setupFiles: ["src/setupTests.ts"],
    exclude: [
      "**/.claude/**",
      "**/.cursor/**",
      "**/.github/**",
      "**/node_modules/**",
    ],
    testTimeout: 45000, // Increased to 45s for CI with Highcharts-heavy components
    server: {
      deps: {
        inline: [/highcharts/],
      },
    },
    coverage: {
      provider: "v8",
      reporter: ["text", "html", "json"],
      include: ["src/**"],
      exclude: [
        "src/images/**",
        "src/.DS_Store",
        "src/index.css",
        "src/vite-env.d.ts",
        "src/@types/**",
        "**/types.ts",
        "**/index.ts",
        "src/components/games/bridge/header/bid-dialog/advisor/bidding-logic.ts",
      ],
      thresholds: {
        statements: 85,
        branches: 80,
        functions: 85,
        lines: 85,
      },
    },
    chaiConfig: {
      truncateThreshold: 0,
    },
  },
});
