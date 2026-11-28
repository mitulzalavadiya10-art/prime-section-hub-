import { useState, useEffect } from "react";
import {
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  useRouteError,
  isRouteErrorResponse,
  useLoaderData,
  useLocation,
} from "react-router";
import type { LoaderFunctionArgs } from "react-router";
import AppErrorPage from "./components/AppErrorPage";
import "./locales/i18n";
import stylesheet from "./app.css?url";

export const links = () => [
  { rel: "stylesheet", href: stylesheet },
  { rel: "preconnect", href: "https://fonts.googleapis.com" },
  {
    rel: "preconnect",
    href: "https://fonts.gstatic.com",
    crossOrigin: "anonymous",
  },
  {
    rel: "stylesheet",
    href: "https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700;800;900&display=swap",
  },
];

export const loader = async ({ request }: LoaderFunctionArgs) => {
  return {
    gaMeasurementId: process.env.GA_MEASUREMENT_ID || "",
  };
};



// Global utility for event tracking from any component
if (typeof window !== "undefined") {
  (window as any).trackAppEvent = (eventName: string, params?: Record<string, any>) => {
    if ((window as any).gtag) {
      (window as any).gtag("event", eventName, params);
    }
  };
}

export default function App() {
  const [isOffline, setIsOffline] = useState(false);

  // Safe loading of loader data (handles root error boundary context)
  let gaMeasurementId = "";
  try {
    const data = useLoaderData<typeof loader>();
    if (data && data.gaMeasurementId) {
      gaMeasurementId = data.gaMeasurementId;
    }
  } catch (e) {
    // Suppress error when useLoaderData is called in error states
  }



  const location = useLocation();

  // Track SPA route changes in Google Analytics
  useEffect(() => {
    if (gaMeasurementId && typeof window !== "undefined" && (window as any).gtag) {
      (window as any).gtag("config", gaMeasurementId, {
        page_path: location.pathname + location.search,
        client_id: localStorage.getItem("ga_client_id") || undefined,
      });
    }
  }, [location, gaMeasurementId]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      // Set initial status
      setIsOffline(!window.navigator.onLine);

      const handleOnline = () => setIsOffline(false);
      const handleOffline = () => setIsOffline(true);

      window.addEventListener("online", handleOnline);
      window.addEventListener("offline", handleOffline);

      return () => {
        window.removeEventListener("online", handleOnline);
        window.removeEventListener("offline", handleOffline);
      };
    }
  }, []);

  return (
    <html>
      <head>
        <meta charSet="utf-8" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1"
        />
        <Meta />
        <Links />

        {/* Google Analytics GA4 Tag */}
        {gaMeasurementId && (
          <>
            <script
              async
              src={`https://www.googletagmanager.com/gtag/js?id=${gaMeasurementId}`}
            />
            <script
              dangerouslySetInnerHTML={{
                __html: `
                  window.dataLayer = window.dataLayer || [];
                  function gtag(){dataLayer.push(arguments);}
                  gtag('js', new Date());

                  // Manage persistent client_id in localStorage to bypass third-party cookie blocks inside iframes
                  var gaClientId = localStorage.getItem('ga_client_id');
                  if (!gaClientId) {
                    var rand1 = Math.floor(Math.random() * 2147483647);
                    var rand2 = Math.floor(Math.random() * 2147483647);
                    gaClientId = rand1 + '.' + rand2;
                    localStorage.setItem('ga_client_id', gaClientId);
                  }
                  
                  gtag('config', '${gaMeasurementId}', {
                    'client_id': gaClientId
                  });
                `,
              }}
            />
          </>
        )}
      </head>

      <body>
        {isOffline ? (
          <AppErrorPage type="offline" />
        ) : (
          <Outlet />
        )}

        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export function ErrorBoundary() {
  const error = useRouteError();
  console.error("Root ErrorBoundary caught error:", error);

  let type: "error" | "404" = "error";
  let message: string | undefined;

  if (isRouteErrorResponse(error)) {
    if (error.status === 404) {
      type = "404";
    } else {
      message = error.data?.message || error.statusText || `HTTP ${error.status} Error`;
    }
  } else if (error instanceof Error) {
    message = error.message;
  } else if (typeof error === "string") {
    message = error;
  }

  return (
    <html>
      <head>
        <meta charSet="utf-8" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1"
        />
        <Meta />
        <Links />
      </head>

      <body>
        <AppErrorPage type={type} error={error} message={message} />
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}