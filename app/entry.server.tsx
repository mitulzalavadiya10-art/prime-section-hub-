import { PassThrough } from "stream";
import { renderToPipeableStream } from "react-dom/server";
import { ServerRouter } from "react-router";
import type { EntryContext } from "react-router";
import { isbot } from "isbot";
import { addDocumentResponseHeaders } from "./shopify.server";

const ABORT_DELAY = 5_000;

export default function handleRequest(
  request: Request,
  responseStatusCode: number,
  responseHeaders: Headers,
  reactRouterContext: EntryContext
) {
  const url = new URL(request.url);
  // Fast 404 guard for static asset extensions (images, videos, fonts) to prevent expensive SSR rendering & PM2 crashes
  if (/\.(png|jpe?g|gif|mp4|webm|mov|svg|ico|css|js|map|woff2?|ttf|eot)$/i.test(url.pathname)) {
    return new Response("Static asset not found", {
      status: 404,
      headers: { "Content-Type": "text/plain" },
    });
  }

  addDocumentResponseHeaders(request, responseHeaders);
  const userAgent = request.headers.get("user-agent");
  const callbackName = isbot(userAgent ?? "") ? "onAllReady" : "onShellReady";

  return new Promise((resolve, reject) => {
    const { pipe, abort } = renderToPipeableStream(
      <ServerRouter context={reactRouterContext} url={request.url} />,
      {
        [callbackName]: () => {
          
          const body = new PassThrough();
          const stream = body;

          responseHeaders.set("Content-Type", "text/html");
          resolve(
            new Response(stream as unknown as BodyInit, {
              headers: responseHeaders,
              status: responseStatusCode,
            })
          );
          pipe(body);
        },
        onShellError(error) {
          reject(error);
        },
        onError(error) {
          responseStatusCode = 500;
          console.error(error);
        },
      }
    );

    setTimeout(abort, ABORT_DELAY);
  });
}
