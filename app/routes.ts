import { type RouteConfig, route, index } from "@react-router/dev/routes";

export default [
  index("routes/_index/route.tsx"),
  route("auth/login", "routes/auth.login/route.tsx"),
  route("auth/*", "routes/auth.$/route.tsx"),
  route("webhooks", "routes/webhooks.tsx"),
  route("proxy", "routes/proxy.tsx"),
  route("privacy", "routes/privacy.tsx"),
  route("api/ai", "routes/api.ai.tsx"),
  route("api/cron-welcome", "routes/api.cron-welcome.tsx"),
  route("api/debug", "routes/api.debug.tsx"),
  route("api/logs", "routes/api.logs.tsx"),
  route("logs", "routes/logs.tsx"),
  route("logs/*", "routes/logs.$.tsx"),
  route("api/health", "routes/api.health.tsx"),
  route("push-subscribe", "routes/push-subscribe.tsx"),
  route("app", "routes/app.tsx", [
    index("routes/app._index.tsx"),
    route("enable-app", "routes/app.enable-app.tsx"),
    route("sections", "routes/app.sections.tsx"),
    route("homepage-templates", "routes/app.homepage-templates.tsx"),
    route("installed", "routes/app.installed.tsx"),
    route("bundle-save", "routes/app.bundle-save.tsx"),
    route("conversion-blocks", "routes/app.conversion-blocks.tsx"),
    route("ai-studio", "routes/app.ai-studio.tsx"),
    route("help", "routes/app.help.tsx"),
    route("grow", "routes/app.grow.tsx"),
    route("admin", "routes/app.admin.tsx"),
    route("instagram", "routes/app.instagram.tsx"),
    route("speed-optimizer", "routes/app.speed-optimizer.tsx"),
  ]),
] satisfies RouteConfig;
// Force route reload comment
