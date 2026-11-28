import type { LoaderFunctionArgs } from "react-router";
import db from "../db.server";
import shopify from "../shopify.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const url = new URL(request.url);
  const secret = url.searchParams.get("secret");

  // Security secret check using process.env.DEBUG_SECRET
  const debugSecret = process.env.DEBUG_SECRET;
  if (!debugSecret || secret !== debugSecret) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const results: any = {
    env: {
      NODE_ENV: process.env.NODE_ENV,
      SHOPIFY_API_KEY_EXISTS: !!process.env.SHOPIFY_API_KEY,
      SHOPIFY_API_SECRET_EXISTS: !!process.env.SHOPIFY_API_SECRET,
      SCOPES: process.env.SCOPES || "NOT_DEFINED",
      DATABASE_URL_EXISTS: !!process.env.DATABASE_URL,
    },
    database: {
      connection: "unknown",
      sessions: [],
      installedSections: [],
      subscriptions: [],
      error: null
    },
    shopifyDiagnostics: []
  };

  try {
    // 1. Test database connection & get sessions
    const sessions = await db.session.findMany({ take: 5, orderBy: { id: "desc" } });
    results.database.connection = "success";
    results.database.sessions = sessions.map(s => ({
      id: s.id,
      shop: s.shop,
      expires: s.expires,
      isOnline: s.isOnline,
      scope: s.scope,
      accessTokenExists: !!s.accessToken
    }));

    // Get installed sections
    const installed = await db.installedSection.findMany({ take: 20 });
    results.database.installedSections = installed;

    // Get subscriptions
    const subscriptions = await (db as any).shopSubscription.findMany({ take: 10 });
    results.database.subscriptions = subscriptions;

    // 2. Perform Shopify GraphQL Admin API Diagnostics using stored sessions
    for (const session of sessions) {
      if (!session.accessToken) continue;
      
      const diag: any = { shop: session.shop, success: false, error: null, currentAppInstallation: null };
      try {
        const { admin } = await shopify.unauthenticated.admin(session.shop);
        const res = await admin.graphql(`
          query {
            currentAppInstallation {
              id
              metafields(first: 50) {
                nodes {
                  id
                  namespace
                  key
                  value
                  type
                }
              }
            }
          }
        `);

        if (res.ok) {
          const json = await res.json() as any;
          diag.success = true;
          diag.currentAppInstallation = json?.data?.currentAppInstallation || json;
        } else {
          diag.error = `HTTP error ${res.status}: ${await res.text()}`;
        }
      } catch (err: any) {
        diag.error = { message: err.message, stack: err.stack };
      }
      results.shopifyDiagnostics.push(diag);
    }

  } catch (err: any) {
    results.database.connection = "failed";
    results.database.error = {
      message: err.message,
      stack: err.stack
    };
  }

  return results;
};

export default function ApiDebug() {
  return null;
}

