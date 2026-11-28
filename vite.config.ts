import { reactRouter } from "@react-router/dev/vite";
import { defineConfig, loadEnv, type UserConfig } from "vite";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const port = Number(env.PORT || process.env.PORT || 3000);

  return {
    server: {
      port,
      hmr: false, // disable HMR — fixes WebSocket error through Cloudflare tunnel
      allowedHosts: [
        "localhost",
        ".trycloudflare.com",
        ".ngrok.io",
        ".ngrok-free.app",
      ],
    },
    resolve: {
      dedupe: ["react", "react-dom", "react-router"],
    },
    plugins: [reactRouter(), tsconfigPaths()],
    define: {
      "process.env.SECTION_CDN_BASE_URL": JSON.stringify(
        env.SECTION_CDN_BASE_URL || env.VITE_SECTION_CDN_URL || "/section-previews"
      ),
      "process.env.VITE_SECTION_CDN_URL": JSON.stringify(
        env.VITE_SECTION_CDN_URL || env.SECTION_CDN_BASE_URL || "/section-previews"
      ),
    },
    esbuild: {
      pure: ['console.log', 'console.info', 'console.warn', 'console.debug'],
    },
  } satisfies UserConfig;
});
