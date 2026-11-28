import type { LoaderFunctionArgs, ActionFunctionArgs } from "react-router";
import {
  useLoaderData,
  useSubmit,
  useNavigation,
  useActionData,
  useRevalidator,
  useFetcher,
} from "react-router";
import { useState, useEffect, useRef, useCallback, useMemo } from "react";

declare global {
  namespace JSX {
    interface IntrinsicElements {
      'ui-save-bar': any;
    }
  }
}

const REELS_PER_PAGE = 15;
const MAX_REELS_FETCH = 500;
const FETCH_PAGE_DELAY_MS = 350;
// Shopify metafield JSON value limit is ~128KB.
// Since we store only slim objects (no video_url), 500 reels easily fit.
const MAX_STORED_REELS = 400;
import db from "../db.server";
import { getCached, setCached, invalidateShopCache } from "../utils/cache.server";
import { useTranslation } from "react-i18next";
import LanguageSwitcher from "../components/LanguageSwitcher";
import checkIcon from "../assets/images/check.svg";
import globeIcon from "../assets/images/globe.svg";
import eyeIcon from "../assets/images/eye.svg";
import settingsIcon from "../assets/images/settings.svg";
import infoIcon from "../assets/images/info.svg";

// --- Icons --------------------------------------------------------------------
const RefreshIcon = () => (
  <svg viewBox="0 0 20 20" style={{ width: 16, height: 16 }} fill="currentColor">
    <path fillRule="evenodd" d="M15.3 14.89a6 6 0 111.41-6.24H14.1a3.5 3.5 0 10-1.2 3.73l1.45 1.45a5.97 5.97 0 011 .96zM15 4.5V2.75a.75.75 0 00-1.5 0v3.5c0 .41.34.75.75.75h3.5a.75.75 0 000-1.5H15z" clipRule="evenodd" />
  </svg>
);
const TrashIcon = () => (
  <svg viewBox="0 0 20 20" style={{ width: 16, height: 16 }} fill="currentColor">
    <path fillRule="evenodd" d="M8.75 3A.75.75 0 008 3.75V4H5.25a.75.75 0 000 1.5h11.5a.75.75 0 000-1.5H14v-.25A.75.75 0 0013.25 3H8.75zM5 7.5a.75.75 0 01.75-.75h10.5a.75.75 0 01.75.75v8.25a2.5 2.5 0 01-2.5 2.5H8.75A2.5 2.5 0 016 15.75V7.5zM8.75 9a.75.75 0 00-.75.75v4.5a.75.75 0 001.5 0v-4.5A.75.75 0 008.75 9zm4 0a.75.75 0 00-.75.75v4.5a.75.75 0 001.5 0v-4.5A.75.75 0 0012.75 9z" clipRule="evenodd" />
  </svg>
);
const ExternalLinkIcon = () => (
  <svg viewBox="0 0 20 20" style={{ width: 14, height: 14 }} fill="currentColor">
    <path fillRule="evenodd" d="M4.25 5.5a.75.75 0 00-.75.75v8.5c0 .414.336.75.75.75h8.5a.75.75 0 00.75-.75v-4a.75.75 0 011.5 0v4A2.25 2.25 0 0112.75 17h-8.5A2.25 2.25 0 012 14.75v-8.5A2.25 2.25 0 014.25 4h5a.75.75 0 010 1.5h-5z" clipRule="evenodd" />
    <path fillRule="evenodd" d="M6.194 12.753a.75.75 0 001.06.053L16.5 4.44v2.81a.75.75 0 001.5 0v-4.5a.75.75 0 00-.75-.75h-4.5a.75.75 0 000 1.5h2.553l-9.056 8.194a.75.75 0 00-.053 1.06z" clipRule="evenodd" />
  </svg>
);

// --- Server-only imports -------------------------------------------------------
import { authenticate } from "../shopify.server";
import { getShopPlan } from "../subscription.server";
import { Page, Card, Button, Banner, BlockStack, Text, Badge, Frame, Toast } from "@shopify/polaris";

function logToFile(_msg: string) {
  // Production clean logger
}

// --- Helpers ------------------------------------------------------------------
/**
 * Extract clean username from input (handles @username, URLs, plain usernames)
 */
function extractUsername(input: string): string {
  let s = input.trim().replace(/^@/, "");
  // Handle full URLs like https://www.instagram.com/username/ or https://instagram.com/username
  const urlMatch = s.match(/instagram\.com\/([^/?&#\s]+)/);
  if (urlMatch && urlMatch[1] && !["p", "reel", "tv", "stories"].includes(urlMatch[1])) {
    s = urlMatch[1];
  }
  return s.toLowerCase().trim().replace(/\/$/, "");
}

function instagramHeaders(username: string): Record<string, string> {
  return {
    "User-Agent":
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
    Accept: "application/json, text/plain, */*",
    "Accept-Language": "en-US,en;q=0.9",
    "X-Requested-With": "XMLHttpRequest",
    "x-ig-app-id": "936619743392459",
    "x-asbd-id": "129477",
    "Sec-Ch-Ua": '"Chromium";v="124", "Google Chrome";v="124"',
    "Sec-Ch-Ua-Mobile": "?0",
    "Sec-Ch-Ua-Platform": '"Windows"',
    "Sec-Fetch-Dest": "empty",
    "Sec-Fetch-Mode": "cors",
    "Sec-Fetch-Site": "same-origin",
    Referer: `https://www.instagram.com/${username}/`,
  };
}

type RawVideoPost = {
  id: string;
  shortcode: string;
  video_url: string;
  thumbnail_url: string;
  caption: string;
};

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isVideoMedia(media: any): boolean {
  if (!media) return false;
  return (
    media.is_video === true ||
    media.media_type === 2 ||
    media.product_type === "clips" ||
    media.product_type === "igtv"
  );
}

function mediaToPost(media: any): RawVideoPost | null {
  if (!media || !isVideoMedia(media)) return null;
  const shortcode = media.shortcode || media.code;
  if (!shortcode) return null;

  const videoUrl =
    media.video_url ||
    media.video_versions?.[0]?.url ||
    "";

  const thumbnailUrl =
    media.thumbnail_src ||
    media.display_url ||
    media.image_versions2?.candidates?.[0]?.url ||
    media.carousel_media?.[0]?.image_versions2?.candidates?.[0]?.url ||
    "";

  const caption =
    media.edge_media_to_caption?.edges?.[0]?.node?.text ||
    media.caption?.text ||
    "";

  return {
    id: String(media.id || media.pk),
    shortcode,
    video_url: videoUrl,
    thumbnail_url: thumbnailUrl,
    caption,
  };
}

function timelineNodeToPost(node: any): RawVideoPost | null {
  return mediaToPost(node);
}

function feedItemToPost(item: any): RawVideoPost | null {
  return mediaToPost(item);
}

function clipItemToPost(item: any): RawVideoPost | null {
  return mediaToPost(item?.media || item);
}

type SeenSet = { ids: Set<string>; shortcodes: Set<string> };

function createSeenSet(): SeenSet {
  return { ids: new Set(), shortcodes: new Set() };
}

function addUniquePost(
  posts: RawVideoPost[],
  seen: SeenSet,
  post: RawVideoPost | null
) {
  if (!post?.shortcode) return;
  if (seen.ids.has(post.id) || seen.shortcodes.has(post.shortcode)) return;
  seen.ids.add(post.id);
  seen.shortcodes.add(post.shortcode);
  posts.push(post);
}

function dedupeReelsByShortcode(reels: any[]): any[] {
  const seen = new Set<string>();
  const out: any[] = [];
  for (const reel of reels) {
    const sc =
      reel.permalink?.match(/\/(?:reel|p)\/([^/?#]+)/)?.[1] || reel.id;
    if (seen.has(sc)) continue;
    seen.add(sc);
    out.push(reel);
  }
  return out;
}

const CLIPS_GRAPHQL_DOC_IDS = [
  "23858343160803329",
  "795032606174220",
  "848161014909930",
];

async function warmInstagramSession(username: string): Promise<{
  userId: string;
  headers: Record<string, string>;
  firstEdges: any[];
  pageInfo: any;
}> {
  const baseHeaders = instagramHeaders(username);
  const pageResp = await fetch(`https://www.instagram.com/${username}/`, {
    headers: baseHeaders,
    redirect: "follow",
  });
  const html = await pageResp.text();

  const setCookies =
    typeof (pageResp.headers as any).getSetCookie === "function"
      ? ((pageResp.headers as any).getSetCookie() as string[])
      : [];
  let cookie = setCookies.map((c) => c.split(";")[0]).filter(Boolean).join("; ");

  const csrfToken =
    html.match(/"csrf_token":"([^"]+)"/)?.[1] ||
    html.match(/"config":\{[^}]*"csrf_token":"([^"]+)"/)?.[1] ||
    cookie.match(/csrftoken=([^;]+)/)?.[1] ||
    "";

  if (csrfToken && !cookie.includes("csrftoken=")) {
    cookie = cookie ? `${cookie}; csrftoken=${csrfToken}` : `csrftoken=${csrfToken}`;
  }

  const authHeaders: Record<string, string> = {
    ...baseHeaders,
    Cookie: cookie,
    "x-csrftoken": csrfToken,
    "x-ig-www-claim": pageResp.headers.get("ig-set-www-claim") || "0",
  };

  let userId = "";
  let firstEdges: any[] = [];
  let pageInfo: any = null;

  const profileResp = await fetch(
    `https://www.instagram.com/api/v1/users/web_profile_info/?username=${encodeURIComponent(username)}`,
    { headers: authHeaders }
  );

  if (profileResp.ok) {
    const profileData = await profileResp.json();
    const user = profileData?.data?.user;
    if (user) {
      userId = String(user.id);
      firstEdges = user?.edge_owner_to_timeline_media?.edges || [];
      pageInfo = user?.edge_owner_to_timeline_media?.page_info;
    }
  }

  if (!userId) {
    userId =
      html.match(/"user_id":"(\d+)"/)?.[1] ||
      html.match(/"owner":\{"id":"(\d+)"/)?.[1] ||
      html.match(/profilePage_(\d+)/)?.[1] ||
      "";
  }

  if (!userId) {
    throw new Error(`Instagram user "@${username}" not found, or the profile is private.`);
  }

  return { userId, headers: authHeaders, firstEdges, pageInfo };
}

/**
 * Fetch reels from Instagram's dedicated Clips/Reels tab (paginated).
 */
async function fetchClipsTab(
  userId: string,
  username: string,
  signal: AbortSignal,
  headers: Record<string, string>,
  seen: SeenSet,
  posts: RawVideoPost[]
) {
  const reqHeaders = {
    ...headers,
    "Content-Type": "application/x-www-form-urlencoded",
    Referer: `https://www.instagram.com/${username}/reels/`,
  };

  let maxId: string | null = null;
  let page = 0;

  while (page < 60 && posts.length < MAX_REELS_FETCH) {
    let body = `target_user_id=${encodeURIComponent(userId)}&page_size=50`;
    if (maxId) body += `&max_id=${encodeURIComponent(maxId)}`;

    const resp = await fetch("https://www.instagram.com/api/v1/clips/user/", {
      method: "POST",
      signal,
      headers: reqHeaders,
      body,
    });

    if (!resp.ok) {
      logToFile(`fetchClipsTab: HTTP ${resp.status} on page ${page + 1}`);
      break;
    }

    const data = await resp.json();
    const items: any[] = data?.items || [];
    if (items.length === 0) break;

    for (const item of items) {
      addUniquePost(posts, seen, clipItemToPost(item));
    }

    logToFile(`fetchClipsTab: page ${page + 1}, clips total: ${posts.length}`);

    const paging = data?.paging_info;
    const moreAvailable =
      paging?.more_available === true || data?.more_available === true;
    const nextMaxId = paging?.max_id || data?.next_max_id || data?.max_id || null;
    if (!moreAvailable || !nextMaxId) break;
    maxId = String(nextMaxId);
    page++;
    await sleep(FETCH_PAGE_DELAY_MS);
  }
}

async function fetchClipsGraphQL(
  userId: string,
  username: string,
  signal: AbortSignal,
  headers: Record<string, string>,
  seen: SeenSet,
  posts: RawVideoPost[]
) {
  for (const docId of CLIPS_GRAPHQL_DOC_IDS) {
    let maxId: string | null = null;
    let page = 0;
    let gotAny = false;
    const before = posts.length;

    while (page < 60 && posts.length < MAX_REELS_FETCH) {
      const dataPayload: Record<string, unknown> = {
        include_feed_video: true,
        page_size: 50,
        target_user_id: userId,
      };
      if (maxId) dataPayload.max_id = maxId;
      const variables = { data: dataPayload };

      const resp: Response = await fetch("https://www.instagram.com/graphql/query", {
        method: "POST",
        signal,
        headers: {
          ...headers,
          "Content-Type": "application/x-www-form-urlencoded",
          Referer: `https://www.instagram.com/${username}/reels/`,
          "x-fb-friendly-name": "PolarisProfileReelsTabContentQuery",
        },
        body: new URLSearchParams({
          doc_id: docId,
          variables: JSON.stringify(variables),
        }).toString(),
      });

      if (!resp.ok) {
        logToFile(`fetchClipsGraphQL: doc ${docId} HTTP ${resp.status}`);
        break;
      }

      const data: any = await resp.json();
      const conn: any =
        data?.data?.xdt_api__v1__clips__user__connection_v2 ||
        data?.data?.user?.edge_user_to_reels_media;
      const edges: any[] = conn?.edges || [];
      const items: any[] =
        conn?.items || edges.map((e: any) => e?.node || e).filter(Boolean);

      if (items.length === 0) break;

      for (const item of items) {
        addUniquePost(posts, seen, clipItemToPost(item));
      }
      gotAny = true;

      logToFile(
        `fetchClipsGraphQL: doc ${docId} page ${page + 1}, total: ${posts.length}`
      );

      const pageInfo: any = conn?.page_info;
      const moreAvailable =
        pageInfo?.has_next_page === true || pageInfo?.more_available === true;
      const nextMaxId: string | null =
        pageInfo?.end_cursor || pageInfo?.max_id || null;
      if (!moreAvailable || !nextMaxId) break;
      maxId = String(nextMaxId);
      page++;
      await sleep(FETCH_PAGE_DELAY_MS);
    }

    if (gotAny && posts.length > before) {
      logToFile(`fetchClipsGraphQL: doc ${docId} succeeded`);
      return;
    }
  }
}

function walkJsonForClips(node: any, found: any[]) {
  if (!node || typeof node !== "object") return;
  if (Array.isArray(node)) {
    node.forEach((n) => walkJsonForClips(n, found));
    return;
  }
  if (node.code && (node.media_type === 2 || node.is_video || node.product_type === "clips")) {
    found.push(node);
  }
  if (node.shortcode && node.video_versions) {
    found.push(node);
  }
  for (const val of Object.values(node)) {
    if (val && typeof val === "object") walkJsonForClips(val, found);
  }
}

async function fetchReelsFromHtml(
  username: string,
  signal: AbortSignal,
  headers: Record<string, string>,
  seen: SeenSet,
  posts: RawVideoPost[]
) {
  let url = `https://www.instagram.com/${username}/reels/`;
  let page = 0;

  while (page < 40 && posts.length < MAX_REELS_FETCH) {
    const resp = await fetch(url, { signal, headers });
    if (!resp.ok) {
      logToFile(`fetchReelsFromHtml: HTTP ${resp.status}`);
      break;
    }

    const html = await resp.text();
    const scriptMatches = html.matchAll(
      /<script type="application\/json"[^>]*>([\s\S]*?)<\/script>/g
    );
    const clipNodes: any[] = [];

    for (const match of scriptMatches) {
      try {
        walkJsonForClips(JSON.parse(match[1]), clipNodes);
      } catch {
        /* skip invalid json blobs */
      }
    }

    for (const node of clipNodes) {
      addUniquePost(posts, seen, mediaToPost(node));
    }

    logToFile(`fetchReelsFromHtml: page ${page + 1}, total: ${posts.length}`);

    const maxId =
      html.match(/"max_id":"([^"]+)"/)?.[1] ||
      html.match(/"end_cursor":"([^"]+)"/)?.[1];
    const moreAvailable = /"more_available":true/.test(html);
    if (!moreAvailable || !maxId) break;

    url = `https://www.instagram.com/${username}/reels/?max_id=${encodeURIComponent(maxId)}`;
    page++;
    await sleep(FETCH_PAGE_DELAY_MS);
  }
}

/**
 * Fetch video posts from profile grid timeline (paginated).
 */
async function fetchTimelineVideos(
  userId: string,
  username: string,
  signal: AbortSignal,
  headers: Record<string, string>,
  firstEdges: any[],
  pageInfo: any,
  seen: SeenSet,
  posts: RawVideoPost[]
) {
  for (const edge of firstEdges) {
    addUniquePost(posts, seen, timelineNodeToPost(edge.node));
  }

  let maxId: string | null = pageInfo?.end_cursor || null;
  let hasMore = pageInfo?.has_next_page === true;
  let page = 0;

  while (hasMore && maxId && posts.length < MAX_REELS_FETCH && page < 60) {
    const feedResp = await fetch(
      `https://www.instagram.com/api/v1/feed/user/${userId}/?count=50&max_id=${encodeURIComponent(maxId)}`,
      { signal, headers }
    );

    if (!feedResp.ok) {
      logToFile(`fetchTimelineVideos: feed HTTP ${feedResp.status}, stopping`);
      break;
    }

    const feedData = await feedResp.json();
    const items: any[] = feedData?.items || [];

    for (const item of items) {
      addUniquePost(posts, seen, feedItemToPost(item));
    }

    logToFile(`fetchTimelineVideos: page ${page + 1}, total videos: ${posts.length}`);

    hasMore = feedData?.more_available === true;
    maxId = feedData?.next_max_id || null;
    page++;
    if (!hasMore || !maxId) break;
    await sleep(FETCH_PAGE_DELAY_MS);
  }
}

/**
 * Fetch all available reels/videos from a public Instagram profile.
 */
async function fetchAllVideoPosts(
  username: string,
  signal: AbortSignal
): Promise<{ posts: RawVideoPost[]; userId?: string }> {
  const { userId, headers, firstEdges, pageInfo } =
    await warmInstagramSession(username);
  const seen = createSeenSet();
  const posts: RawVideoPost[] = [];

  await fetchClipsTab(userId, username, signal, headers, seen, posts);

  if (posts.length < 30) {
    await fetchClipsGraphQL(userId, username, signal, headers, seen, posts);
  }

  await fetchTimelineVideos(
    userId,
    username,
    signal,
    headers,
    firstEdges,
    pageInfo,
    seen,
    posts
  );

  if (posts.length < 30) {
    await fetchReelsFromHtml(username, signal, headers, seen, posts);
  }

  return { posts, userId };
}

/**
 * Attempt to fetch all video posts from an Instagram public profile.
 * Uses Instagram's unofficial web API with pagination.
 */
async function fetchProfileReels(username: string): Promise<{
  success: boolean;
  reels?: any[];
  error?: string;
  username?: string;
}> {
  logToFile(`fetchProfileReels: Starting fetch for @${username}`);

  try {
    const controller = new AbortController();
    const tid = setTimeout(() => controller.abort(), 180000);

    const { posts } = await fetchAllVideoPosts(username, controller.signal);
    clearTimeout(tid);

    logToFile(`fetchProfileReels: Found ${posts.length} total video posts`);

    if (posts.length === 0) {
      return {
        success: false,
        error: `No video reels found on @${username}'s public profile. The account may be private or have no video posts.`,
      };
    }

    // Build reels list from scraped posts  -  we skip resolving video_url here
    // because: (a) CDN URLs expire, (b) we don't store them, (c) speeds up sync a lot.
    // Thumbnail URLs from the profile scrape are kept as-is.
    const reels = dedupeReelsByShortcode(
      posts.map((post) => ({
        id: post.shortcode,
        permalink: `https://www.instagram.com/reel/${post.shortcode}/`,
        video_url: post.video_url || "",
        thumbnail_url: post.thumbnail_url || "",
        caption: post.caption || "",
        is_selected: "false",
      }))
    );

    logToFile(`fetchProfileReels: Returning ${reels.length} unique reels`);

    return { success: true, reels, username };
  } catch (err: any) {
    if (err.name === "AbortError") {
      return {
        success: false,
        error: "Request timed out. Large profiles take longer  -  try again or add reels by URL.",
      };
    }
    logToFile(`fetchProfileReels error: ${err.message}`);
    return {
      success: false,
      error: err.message?.includes("HTTP")
        ? `${err.message}. Instagram may block server requests  -  use "Add by URL" for individual reels.`
        : `Error contacting Instagram: ${err.message}`,
    };
  }
}

/**
 * Remove broken surrogate pairs from a string so JSON.stringify never produces invalid JSON.
 */
function sanitizeForJson(str: string): string {
  if (!str) return "";
  // Replace lone surrogates (U+D800-U+DFFF) that have no pair
  return str.replace(/[\uD800-\uDFFF]/g, "");
}

/**
 * Save reels to TWO metafields to overcome Shopify's 128KB per-metafield limit.
 * instagram.reels    ->  first 250 reels (with full thumbnail URLs)
 * instagram.reels_b  ->  next 250 reels
 * Each chunk stays well under 128KB.
 */
async function saveReelsToMetafield(admin: any, shopId: string, reels: any[]) {
  // Store id, thumbnail, video_url (first 600 chars  -  enough for CDN URL), selected flag
  const all = reels.slice(0, MAX_STORED_REELS).map((r: any) => ({
    id: sanitizeForJson(r.id || ""),
    t: sanitizeForJson(r.thumbnail_url || r.t || ""),
    v: sanitizeForJson(r.video_url || r.v || ""),
    s: (r.is_selected === "true" || r.is_selected === true || r.s === "1") ? "1" : "0",
  }));

  // Each chunk: 100 reels x ~1400 bytes (full thumb + video URL) = ~140KB  -  needs splitting
  // Use 80 reels per chunk to stay safely under 128KB
  const CHUNK = 80;
  const chunks = [];
  for (let i = 0; i < all.length; i += CHUNK) {
    chunks.push(all.slice(i, i + CHUNK));
  }

  const keys = ["reels", "reels_b", "reels_c", "reels_d", "reels_e"];
  const metafields: any[] = [];

  for (let i = 0; i < Math.min(chunks.length, keys.length); i++) {
    const val = JSON.stringify(chunks[i]);
    logToFile(`saveReelsToMetafield: ${keys[i]}=${chunks[i].length} reels (${val.length}B)`);
    metafields.push({ ownerId: shopId, namespace: "instagram", key: keys[i], type: "json", value: val });
  }

  if (metafields.length === 0) {
    metafields.push({ ownerId: shopId, namespace: "instagram", key: "reels", type: "json", value: "[]" });
  }

  const mutation = `
    mutation MetafieldsSet($metafields: [MetafieldsSetInput!]!) {
      metafieldsSet(metafields: $metafields) {
        metafields { id }
        userErrors { field message }
      }
    }
  `;
  const res = await admin.graphql(mutation, { variables: { metafields } });
  const data = await res.json();
  const errors = data?.data?.metafieldsSet?.userErrors;
  if (errors?.length > 0) logToFile(`saveReelsToMetafield errors: ${JSON.stringify(errors)}`);
  return errors;
}

// --- Loader -------------------------------------------------------------------
export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { admin, session } = await authenticate.admin(request);
  const shop = session.shop;

  const cacheKey = `instagram_loader_${shop}`;
  const cachedData = getCached<any>(cacheKey);
  if (cachedData) {
    return cachedData;
  }

  const query = `
    query GetShopAndApp {
      shop {
        id
        reels: metafield(namespace: "instagram", key: "reels") { value }
        reels_b: metafield(namespace: "instagram", key: "reels_b") { value }
        reels_c: metafield(namespace: "instagram", key: "reels_c") { value }
        reels_d: metafield(namespace: "instagram", key: "reels_d") { value }
        reels_e: metafield(namespace: "instagram", key: "reels_e") { value }
      }
      currentAppInstallation {
        metafield(namespace: "instagram", key: "username") { value }
      }
      themes(first: 1, roles: [MAIN]) {
        nodes { id }
      }
    }
  `;

  // Fetch GraphQL query and database calls in parallel
  const [gqlJson, plan, purchase] = await Promise.all([
    admin.graphql(query).then(res => res.json()).catch(() => null),
    getShopPlan(shop).catch(() => "free"),
    db.sectionPurchase.findFirst({
      where: { shop, sectionId: "instagram-feed-dashboard", status: "active" },
    }).catch(() => null)
  ]);
  const installed = null;
  const data = (gqlJson || {}) as any;

  const savedUsername = data.data?.currentAppInstallation?.metafield?.value || "";
  const reelsRaw  = data.data?.shop?.reels?.value  || "";
  const reelsRawB = data.data?.shop?.reels_b?.value || "";
  const reelsRawC = data.data?.shop?.reels_c?.value || "";
  const reelsRawD = data.data?.shop?.reels_d?.value || "";
  const reelsRawE = data.data?.shop?.reels_e?.value || "";
  const themeGid = data.data?.themes?.nodes?.[0]?.id || "";
  const themeNumericId = themeGid.split("/").pop() || "";
  const blockHandle = "app-embed";
  const apiKey = process.env.SHOPIFY_API_KEY || "";
  const themeEditorUrl = themeNumericId
    ? `https://${shop}/admin/themes/${themeNumericId}/editor?context=apps&activateAppId=${encodeURIComponent(`${apiKey}/${blockHandle}`)}`
    : `https://${shop}/admin/themes`;

  let reelsData: any[] = [];
  if (reelsRaw)  { try { reelsData = reelsData.concat(JSON.parse(reelsRaw));  } catch (e) { logToFile("Failed to parse reels JSON: " + e); } }
  if (reelsRawB) { try { reelsData = reelsData.concat(JSON.parse(reelsRawB)); } catch (e) {} }
  if (reelsRawC) { try { reelsData = reelsData.concat(JSON.parse(reelsRawC)); } catch (e) {} }
  if (reelsRawD) { try { reelsData = reelsData.concat(JSON.parse(reelsRawD)); } catch (e) {} }
  if (reelsRawE) { try { reelsData = reelsData.concat(JSON.parse(reelsRawE)); } catch (e) {} }

  const reels = reelsData.map((r: any) => {
    const shortcode = r.id || "";
    const permalink = shortcode ? `https://www.instagram.com/reel/${shortcode}/` : "";
    const thumbnail = r.thumbnail_url || r.t || "";
    const videoUrl  = r.video_url || r.v || "";
    const isSelected = r.is_selected === "true" || r.is_selected === true || r.s === "1";
    return {
      id: shortcode,
      permalink,
      video_url: videoUrl,
      thumbnail_url: thumbnail,
      caption: r.caption || r.c || "",
      is_selected: isSelected,
    };
  });

  const isSectionInstalled = !!installed;
  const isDashboardPurchased = !!purchase;

  const result = { reels, savedUsername, shop, themeEditorUrl, isSectionInstalled, plan, isDashboardPurchased };
  return setCached(cacheKey, result, 60000);
};

// --- Action -------------------------------------------------------------------
export const action = async ({ request }: ActionFunctionArgs) => {
  const { admin, session } = await authenticate.admin(request);
  invalidateShopCache(session.shop);
  const formData = await request.formData();
  const intent = formData.get("intent") as string;

  // -- save_username ------------------------------------------------------------
  if (intent === "save_username") {
    const rawInput = (formData.get("username") as string) || "";
    const cleaned = extractUsername(rawInput);

    if (!cleaned) {
      return {
        success: false,
        error: "Please enter a valid Instagram username or profile URL.",
        intent: "save_username",
      };
    }

    logToFile(`save_username: ${cleaned}`);

    const appInstRes = await admin.graphql(`query { currentAppInstallation { id } }`);
    const appInstData = await appInstRes.json();
    const appInstallationId = appInstData.data?.currentAppInstallation?.id;

    if (appInstallationId) {
      await admin.graphql(
        `mutation CreateAppMetafield($metafieldsSetInput: [MetafieldsSetInput!]!) {
          metafieldsSet(metafields: $metafieldsSetInput) {
            metafields { id }
            userErrors { field message }
          }
        }`,
        {
          variables: {
            metafieldsSetInput: [
              {
                ownerId: appInstallationId,
                namespace: "instagram",
                key: "username",
                type: "single_line_text_field",
                value: cleaned,
              },
            ],
          },
        }
      );
    }

    return { success: true, intent: "save_username", username: cleaned };
  }

  // -- sync (fetch all reels from Instagram profile) ---------------------------
  if (intent === "sync") {
    const shopQuery = `
      query GetShopAndUsername {
        shop {
          id
          reels: metafield(namespace: "instagram", key: "reels") { value }
          reels_b: metafield(namespace: "instagram", key: "reels_b") { value }
          reels_c: metafield(namespace: "instagram", key: "reels_c") { value }
          reels_d: metafield(namespace: "instagram", key: "reels_d") { value }
          reels_e: metafield(namespace: "instagram", key: "reels_e") { value }
        }
        currentAppInstallation {
          metafield(namespace: "instagram", key: "username") { value }
        }
      }
    `;
    const shopRes = await admin.graphql(shopQuery);
    const shopData = await shopRes.json();
    const shopId = shopData.data?.shop?.id;
    const formUsername = (formData.get("username") as string) || "";
    const savedRaw = shopData.data?.currentAppInstallation?.metafield?.value || "";
    const reelsRaw  = shopData.data?.shop?.reels?.value   || "";
    const reelsRawB = shopData.data?.shop?.reels_b?.value || "";
    const reelsRawC = shopData.data?.shop?.reels_c?.value || "";
    const reelsRawD = shopData.data?.shop?.reels_d?.value || "";
    const reelsRawE = shopData.data?.shop?.reels_e?.value || "";
    const rawUsername = formUsername.trim() || savedRaw;
    const previousUsername = savedRaw ? extractUsername(savedRaw) : "";

    if (!shopId) return { success: false, error: "Shop ID not found.", intent: "sync" };

    const username = extractUsername(rawUsername);
    if (!username) {
      return {
        success: false,
        error: "Please enter and save your Instagram username first.",
        intent: "sync",
      };
    }

    // Persist username from form if user fetched without saving first
    if (formUsername.trim()) {
      const appInstRes = await admin.graphql(`query { currentAppInstallation { id } }`);
      const appInstData = await appInstRes.json();
      const appInstallationId = appInstData.data?.currentAppInstallation?.id;
      if (appInstallationId) {
        await admin.graphql(
          `mutation CreateAppMetafield($metafieldsSetInput: [MetafieldsSetInput!]!) {
            metafieldsSet(metafields: $metafieldsSetInput) {
              metafields { id }
              userErrors { field message }
            }
          }`,
          {
            variables: {
              metafieldsSetInput: [
                {
                  ownerId: appInstallationId,
                  namespace: "instagram",
                  key: "username",
                  type: "single_line_text_field",
                  value: username,
                },
              ],
            },
          }
        );
      }
    }

    logToFile(`sync: Fetching reels for @${username}`);

    const result = await fetchProfileReels(username);

    if (!result.success || !result.reels || result.reels.length === 0) {
      logToFile(`sync: Failed  -  ${result.error}`);
      return { success: false, error: result.error, intent: "sync", username };
    }

    const isAccountSwitch =
      Boolean(previousUsername) && previousUsername !== username;
    const existingSelection = new Map<string, string>();

    if (!isAccountSwitch && (reelsRaw || reelsRawB || reelsRawC || reelsRawD || reelsRawE)) {
      try {
        const existing: any[] = [
          ...(reelsRaw  ? JSON.parse(reelsRaw)  : []),
          ...(reelsRawB ? JSON.parse(reelsRawB) : []),
          ...(reelsRawC ? JSON.parse(reelsRawC) : []),
          ...(reelsRawD ? JSON.parse(reelsRawD) : []),
          ...(reelsRawE ? JSON.parse(reelsRawE) : []),
        ];
        for (const reel of existing) {
          if (!reel?.id) continue;
          existingSelection.set(
            reel.id,
            (reel.is_selected === "true" || reel.is_selected === true || reel.s === "1") ? "true" : "false"
          );
        }
      } catch {
        /* ignore */
      }
    }

    const mergedReels = result.reels.map((reel) => ({
      ...reel,
      is_selected: isAccountSwitch
        ? "false"
        : existingSelection.get(reel.id) ?? "false",
    }));

    await saveReelsToMetafield(admin, shopId, mergedReels);
    logToFile(`sync: Saved ${mergedReels.length} reels for @${username}`);

    return {
      success: true,
      reelsCount: mergedReels.length,
      intent: "sync",
      username,
      replaced: isAccountSwitch,
    };
  }

  // -- add_reel_by_url ----------------------------------------------------------
  if (intent === "add_reel_by_url") {
    const permalink = (formData.get("permalink") as string || "").trim();
    const manualCaption = (formData.get("caption") as string || "").trim();
    // User can optionally paste a direct video CDN URL and thumbnail URL
    const directVideoUrl = (formData.get("video_url") as string || "").trim();
    const directThumbUrl = (formData.get("thumbnail_url") as string || "").trim();

    if (!permalink || !permalink.includes("instagram.com")) {
      return { success: false, error: "Please enter a valid Instagram post or reel URL.", intent: "add_reel_by_url" };
    }

    // Extract shortcode from permalink for dedup ID
    const shortcodeMatch = permalink.match(/\/(?:reel|p)\/([A-Za-z0-9_-]+)/);
    const shortcode = shortcodeMatch?.[1] || `reel_${Date.now()}`;

    logToFile(`add_reel_by_url: ${permalink}, shortcode=${shortcode}, directVideo=${!!directVideoUrl}`);

    let videoUrl = directVideoUrl;
    let thumbnailUrl = directThumbUrl;

    // Only try instagramGetUrl if user didn't provide direct URLs
    if (!videoUrl) {
      try {
        const { instagramGetUrl } = await import("instagram-url-direct");
        const mediaData = await instagramGetUrl(permalink);
        videoUrl = mediaData.url_list?.[0] || "";
        const thumb = (mediaData as any).thumbnail_url || (mediaData as any).thumb;
        if (!thumbnailUrl && thumb) thumbnailUrl = thumb;
        logToFile(`add_reel_by_url: instagramGetUrl succeeded, video=${!!videoUrl}`);
      } catch (err: any) {
        // Don't block  -  add reel with just permalink so storefront still links to it
        logToFile(`add_reel_by_url: instagramGetUrl failed (${err.message}), adding with permalink only`);
      }
    }

    // Fetch existing reels
    const shopRes = await admin.graphql(`
      query GetShopReels {
        shop {
          id
          reels: metafield(namespace: "instagram", key: "reels") { value }
          reels_b: metafield(namespace: "instagram", key: "reels_b") { value }
          reels_c: metafield(namespace: "instagram", key: "reels_c") { value }
          reels_d: metafield(namespace: "instagram", key: "reels_d") { value }
          reels_e: metafield(namespace: "instagram", key: "reels_e") { value }
        }
      }
    `);
    const shopData = await shopRes.json();
    const shopId = shopData.data?.shop?.id;
    const reelsRaw  = shopData.data?.shop?.reels?.value   || "";
    const reelsRawB = shopData.data?.shop?.reels_b?.value || "";
    const reelsRawC = shopData.data?.shop?.reels_c?.value || "";
    const reelsRawD = shopData.data?.shop?.reels_d?.value || "";
    const reelsRawE = shopData.data?.shop?.reels_e?.value || "";

    let reels: any[] = [];
    try { if (reelsRaw)  reels = reels.concat(JSON.parse(reelsRaw));  } catch (e) {}
    try { if (reelsRawB) reels = reels.concat(JSON.parse(reelsRawB)); } catch (e) {}
    try { if (reelsRawC) reels = reels.concat(JSON.parse(reelsRawC)); } catch (e) {}
    try { if (reelsRawD) reels = reels.concat(JSON.parse(reelsRawD)); } catch (e) {}
    try { if (reelsRawE) reels = reels.concat(JSON.parse(reelsRawE)); } catch (e) {}

    // Prevent exact duplicate (same shortcode)
    const alreadyExists = reels.some((r: any) => r.id === shortcode || r.permalink?.includes(shortcode));
    if (alreadyExists) {
      return { success: false, error: "This reel is already in your library.", intent: "add_reel_by_url" };
    }

    const newReel = {
      id: shortcode,
      permalink: permalink.replace(/\/?$/, "/"),
      video_url: videoUrl,
      thumbnail_url: thumbnailUrl,
      caption: manualCaption || "",
      is_selected: "false",
    };

    reels.unshift(newReel);
    await saveReelsToMetafield(admin, shopId, reels);

    const msg = videoUrl
      ? "Reel added with video preview!"
      : "Reel added (no video preview  -  paste the direct video URL if you want playback in the app).";

    return { success: true, intent: "add_reel_by_url", message: msg };
  }

  // -- toggle_select -------------------------------------------------------------
  if (intent === "toggle_select") {
    const id = formData.get("id") as string;
    const isSelected = formData.get("is_selected") === "true";

    const shopRes = await admin.graphql(`
      query GetShopReels {
        shop {
          id
          reels: metafield(namespace: "instagram", key: "reels") { value }
          reels_b: metafield(namespace: "instagram", key: "reels_b") { value }
          reels_c: metafield(namespace: "instagram", key: "reels_c") { value }
          reels_d: metafield(namespace: "instagram", key: "reels_d") { value }
          reels_e: metafield(namespace: "instagram", key: "reels_e") { value }
        }
      }
    `);
    const shopData = await shopRes.json();
    const shopId = shopData.data?.shop?.id;
    let reels: any[] = [];
    try { const v = shopData.data?.shop?.reels?.value;   if (v) reels = reels.concat(JSON.parse(v)); } catch (e) {}
    try { const v = shopData.data?.shop?.reels_b?.value; if (v) reels = reels.concat(JSON.parse(v)); } catch (e) {}
    try { const v = shopData.data?.shop?.reels_c?.value; if (v) reels = reels.concat(JSON.parse(v)); } catch (e) {}
    try { const v = shopData.data?.shop?.reels_d?.value; if (v) reels = reels.concat(JSON.parse(v)); } catch (e) {}
    try { const v = shopData.data?.shop?.reels_e?.value; if (v) reels = reels.concat(JSON.parse(v)); } catch (e) {}

    reels = reels.map((r: any) =>
      r.id === id ? { ...r, s: isSelected ? "1" : "0", is_selected: isSelected ? "true" : "false" } : r
    );

    await saveReelsToMetafield(admin, shopId, reels);
    return {
      success: true,
      intent: "toggle_select",
      silent: true,
      isSelected: !isSelected,
    };
  }

  // -- delete --------------------------------------------------------------------
  if (intent === "delete") {
    const id = formData.get("id") as string;

    const shopRes = await admin.graphql(`
      query GetShopReels {
        shop {
          id
          reels: metafield(namespace: "instagram", key: "reels") { value }
          reels_b: metafield(namespace: "instagram", key: "reels_b") { value }
          reels_c: metafield(namespace: "instagram", key: "reels_c") { value }
          reels_d: metafield(namespace: "instagram", key: "reels_d") { value }
          reels_e: metafield(namespace: "instagram", key: "reels_e") { value }
        }
      }
    `);
    const shopData = await shopRes.json();
    const shopId = shopData.data?.shop?.id;
    let reels: any[] = [];
    try { const v = shopData.data?.shop?.reels?.value;   if (v) reels = reels.concat(JSON.parse(v)); } catch (e) {}
    try { const v = shopData.data?.shop?.reels_b?.value; if (v) reels = reels.concat(JSON.parse(v)); } catch (e) {}
    try { const v = shopData.data?.shop?.reels_c?.value; if (v) reels = reels.concat(JSON.parse(v)); } catch (e) {}
    try { const v = shopData.data?.shop?.reels_d?.value; if (v) reels = reels.concat(JSON.parse(v)); } catch (e) {}
    try { const v = shopData.data?.shop?.reels_e?.value; if (v) reels = reels.concat(JSON.parse(v)); } catch (e) {}

    reels = reels.filter((r: any) => r.id !== id);
    await saveReelsToMetafield(admin, shopId, reels);

    return { success: true, intent: "delete", message: "Reel removed from your library." };
  }

  // -- clear_all ------------------------------------------------------------------
  if (intent === "clear_all") {
    const shopRes = await admin.graphql(`query { shop { id } }`);
    const shopData = await shopRes.json();
    const shopId = shopData.data?.shop?.id;

    if (shopId) {
      await saveReelsToMetafield(admin, shopId, []);
      const clearMutation = `mutation MetafieldsSet($m: [MetafieldsSetInput!]!) { metafieldsSet(metafields: $m) { userErrors { message } } }`;
      await admin.graphql(clearMutation, { variables: { m: [
        { ownerId: shopId, namespace: "instagram", key: "reels_b", type: "json", value: "[]" },
        { ownerId: shopId, namespace: "instagram", key: "reels_c", type: "json", value: "[]" },
        { ownerId: shopId, namespace: "instagram", key: "reels_d", type: "json", value: "[]" },
        { ownerId: shopId, namespace: "instagram", key: "reels_e", type: "json", value: "[]" },
      ]}});
    }
    return { success: true, intent: "clear_all", message: "All reels cleared from your library." };
  }

  return { success: false, error: "Unknown intent", intent };
};

// --- Component ----------------------------------------------------------------
const STEPS = [
  { num: 1, title: "Connect", desc: "Save your Instagram username" },
  { num: 2, title: "Import", desc: "Fetch profile or add by URL" },
  { num: 3, title: "Select", desc: "Choose reels for storefront" },
  { num: 4, title: "Publish", desc: "Add block in Theme Editor" },
];

/** Only one preview video plays at a time  -  prevents lag when grid has many reels */
let activePreviewVideo: HTMLVideoElement | null = null;

function pauseActivePreview() {
  if (!activePreviewVideo) return;
  activePreviewVideo.pause();
  activePreviewVideo.currentTime = 0;
  activePreviewVideo = null;
}

/**
 * ReelPreview  -  autoplay when 40% visible, pause+reset when scrolled out.
 * Multiple reels can play simultaneously (each row visible at once).
 * Video src is lazy-loaded only when first visible (saves bandwidth).
 */
function ReelPreview({ videoUrl, thumbnailUrl, shortcode }: {
  videoUrl: string;
  thumbnailUrl: string;
  shortcode: string;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [imgError, setImgError] = useState(false);
  const srcAttached = useRef(false);

  useEffect(() => {
    if (!videoUrl) return;
    const el = wrapRef.current;
    const video = videoRef.current;
    if (!el || !video) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && entry.intersectionRatio >= 0.4) {
          // Lazy-load src only when first visible
          if (!srcAttached.current) {
            video.src = videoUrl;
            srcAttached.current = true;
          }
          video.muted = true;
          video.play()
            .then(() => setIsPlaying(true))
            .catch(() => setIsPlaying(false));
        } else {
          // Pause and reset when scrolled out of view
          video.pause();
          video.currentTime = 0;
          setIsPlaying(false);
        }
      },
      { threshold: [0, 0.4, 1.0], rootMargin: "50px 0px" }
    );

    observer.observe(el);
    return () => {
      observer.disconnect();
      video.pause();
      setIsPlaying(false);
    };
  }, [videoUrl]);

  const showThumb = thumbnailUrl && !imgError;

  return (
    <div ref={wrapRef} className={`ig-reel-media ${isPlaying ? "is-playing" : ""}`}>
      {showThumb ? (
        <img
          src={thumbnailUrl}
          alt=""
          className="ig-reel-poster"
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
        />
      ) : (
        <div className="ig-reel-poster ig-reel-poster--placeholder">
          <span className="ig-reel-placeholder-icon"></span>
          <span className="ig-reel-placeholder-label">@{shortcode.substring(0, 6)}...</span>
        </div>
      )}

      {videoUrl && (
        <video
          ref={videoRef}
          className="ig-reel-video"
          muted
          playsInline
          loop
          preload="none"
        />
      )}

      {!isPlaying && (
        <span className="ig-reel-play-hint">{videoUrl ? "" : ""}</span>
      )}
    </div>
  );
}

type ToastType = "success" | "error" | "info";
type ToastState = { msg: string; type: ToastType } | null;
type ModalState =
  | null
  | { type: "switch_account"; nextUsername: string }
  | { type: "delete_reel"; reelId: string }
  | { type: "clear_all" };

export default function InstagramPage() {
  const { t } = useTranslation();
  const { reels, savedUsername, themeEditorUrl, isSectionInstalled, plan, isDashboardPurchased } =
    useLoaderData<typeof loader>();
  const saveBarRef = useRef<any>(null);
  const actionData = useActionData<typeof action>();
  const submit = useSubmit();
  const toggleFetcher = useFetcher();
  const navigation = useNavigation();
  const revalidator = useRevalidator();

  const billingFetcher = useFetcher<any>();

  useEffect(() => {
    if (billingFetcher.data?.confirmationUrl && typeof window !== "undefined") {
      if (window.top) window.top.location.href = billingFetcher.data.confirmationUrl;
      else window.location.href = billingFetcher.data.confirmationUrl;
    }
  }, [billingFetcher.data]);

  const isBuying = billingFetcher.state !== "idle";



  const [username, setUsername] = useState(savedUsername);
  const [newUrl, setNewUrl] = useState("");
  const [newVideoUrl, setNewVideoUrl] = useState("");
  const [newThumbUrl, setNewThumbUrl] = useState("");
  const [newCaption, setNewCaption] = useState("");
  const [importTab, setImportTab] = useState<"auto" | "url">("auto");
  const [visibleCount, setVisibleCount] = useState(REELS_PER_PAGE);
  const [toast, setToast] = useState<ToastState>(null);
  const [modal, setModal] = useState<ModalState>(null);
  const [library, setLibrary] = useState(reels);

  const isInputBlank = username.trim() === "";
  const effectiveLibrary = isInputBlank ? [] : library;

  useEffect(() => {
    setUsername(savedUsername);
  }, [savedUsername]);

  useEffect(() => {
    setLibrary(reels);
    setVisibleCount(REELS_PER_PAGE);
  }, [reels]);

  const showToast = useCallback((msg: string, type: ToastType = "success", ms = 4500) => {
    setToast({ msg, type });
    window.setTimeout(() => setToast(null), ms);
  }, []);

  const submittingIntent = navigation.formData?.get("intent") as string | undefined;
  const isIdle = navigation.state === "idle";
  const isSaving = submittingIntent === "save_username";
  const isSyncing = submittingIntent === "sync";
  const isAdding = submittingIntent === "add_reel_by_url";
  const isFetching = isSaving || isSyncing || isAdding;

  useEffect(() => {
    if (!actionData || !isIdle) return;

    const data = actionData as any;
    if (!data.success) {
      showToast(data.error || t("errors.something_went_wrong"), "error", 6000);
      return;
    }

    if (data.silent) return;

    switch (data.intent) {
      case "save_username":
        showToast(
          t("toasts.account_saved", { username: data.username }),
          "success",
          6000
        );
        break;
      case "sync":
        showToast(
          data.reelsCount < 20
            ? t("toasts.sync_reels_limited", { count: data.reelsCount, username: data.username })
            : t("toasts.sync_reels_success", { count: data.reelsCount, username: data.username }),
          "success",
          7000
        );
        break;
      case "add_reel_by_url":
        showToast(data.message || t("toasts.reel_added"), "success");
        break;
      case "delete":
        showToast(data.message || t("toasts.reel_deleted"), "success");
        break;
      case "clear_all":
        showToast(data.message || t("toasts.all_reels_cleared"), "success");
        break;
      default:
        break;
    }

    revalidator.revalidate();
  }, [actionData, isIdle, showToast, revalidator]);

  const cleanedInput = extractUsername(username);
  const cleanedSaved = savedUsername ? extractUsername(savedUsername) : "";
  const isAccountChanged = !!cleanedSaved && !!cleanedInput && cleanedSaved !== cleanedInput;

  const submitSaveUsername = (value: string) => {
    submit({ intent: "save_username", username: value }, { method: "POST" });
  };

  const submitSync = (value: string) => {
    showToast(t("toasts.fetching_reels"), "info", 8000);
    submit({ intent: "sync", username: value }, { method: "POST" });
  };

  const handleSaveUsername = () => {
    if (!cleanedInput) {
      showToast(t("toasts.enter_valid_username"), "error");
      return;
    }
    if (isAccountChanged && effectiveLibrary.length > 0) {
      setModal({ type: "switch_account", nextUsername: cleanedInput });
      return;
    }
    submitSaveUsername(username);
  };

  const handleSync = () => {
    if (!cleanedInput) {
      showToast(t("toasts.enter_step1_first"), "error");
      return;
    }
    if (isAccountChanged && effectiveLibrary.length > 0) {
      setModal({ type: "switch_account", nextUsername: cleanedInput });
      return;
    }
    submitSync(username);
  };

  const handleAddReel = () => {
    if (!newUrl.trim() || !newUrl.includes("instagram.com")) {
      showToast(t("toasts.paste_valid_reel"), "error");
      return;
    }
    showToast(t("toasts.adding_reel"), "info", 5000);
    submit(
      {
        intent: "add_reel_by_url",
        permalink: newUrl.trim(),
        video_url: newVideoUrl.trim(),
        thumbnail_url: newThumbUrl.trim(),
        caption: newCaption,
      },
      { method: "POST" }
    );
    setNewUrl("");
    setNewVideoUrl("");
    setNewThumbUrl("");
    setNewCaption("");
  };

  const handleToggleSelect = (id: string, currentlySelected: boolean) => {
    const next = !currentlySelected;
    setLibrary((prev: any[]) =>
      prev.map((r: any) => (r.id === id ? { ...r, is_selected: next } : r))
    );
    toggleFetcher.submit(
      { intent: "toggle_select", id, is_selected: next.toString() },
      { method: "POST" }
    );
  };

  const handleDelete = (id: string) => {
    setModal({ type: "delete_reel", reelId: id });
  };

  const handleClearAll = () => {
    setModal({ type: "clear_all" });
  };

  const confirmModal = () => {
    if (!modal) return;
    if (modal.type === "switch_account") {
      setModal(null);
      setUsername(modal.nextUsername);
      submitSync(modal.nextUsername);
      return;
    }
    if (modal.type === "delete_reel") {
      submit({ intent: "delete", id: modal.reelId }, { method: "POST" });
      setModal(null);
      return;
    }
    if (modal.type === "clear_all") {
      submit({ intent: "clear_all" }, { method: "POST" });
      setModal(null);
    }
  };

  const isDirty = username.trim() !== savedUsername.trim();

  // Use refs to store the latest handler functions to prevent stale closure bugs
  const saveHandlerRef = useRef(handleSaveUsername);
  const discardHandlerRef = useRef(() => setUsername(savedUsername));

  useEffect(() => {
    saveHandlerRef.current = handleSaveUsername;
  });

  useEffect(() => {
    discardHandlerRef.current = () => setUsername(savedUsername);
  });

  // Bind event listeners only when the Save Bar mounts/unmounts
  useEffect(() => {
    const saveBar = saveBarRef.current;
    if (saveBar) {
      const onSaveEvent = (e: Event) => {
        e.preventDefault();
        saveHandlerRef.current();
      };
      const onDiscardEvent = (e: Event) => {
        e.preventDefault();
        discardHandlerRef.current();
      };

      saveBar.addEventListener('submit', onSaveEvent);
      saveBar.addEventListener('discard', onDiscardEvent);

      return () => {
        saveBar.removeEventListener('submit', onSaveEvent);
        saveBar.removeEventListener('discard', onDiscardEvent);
      };
    }
  }, [isDirty]);

  const selectedCount = effectiveLibrary.filter((r: any) => r.is_selected).length;
  const cleanUsername = isInputBlank ? "" : (savedUsername ? extractUsername(savedUsername) : "");
  const step1Done = isInputBlank ? false : !!savedUsername;
  const step2Done = isInputBlank ? false : effectiveLibrary.length > 0;
  const step3Done = isInputBlank ? false : selectedCount > 0;
  const step4Done = isInputBlank ? false : (isSectionInstalled && step3Done);

  const activeStep = isInputBlank ? 1 : (!step1Done ? 1 : !step2Done ? 2 : !step3Done ? 3 : 4);
  const visibleReels = useMemo(
    () => effectiveLibrary.slice(0, visibleCount),
    [effectiveLibrary, visibleCount]
  );
  const remainingReels = effectiveLibrary.length - visibleCount;
  const hasMoreReels = remainingReels > 0;

  return (
    <Page fullWidth>
      <>
      <style suppressHydrationWarning>{CSS}</style>
      {isDirty && (
        // @ts-ignore
        <ui-save-bar ref={saveBarRef} id="instagram-username-save-bar">
          <button variant="primary" id="save-button">Save</button>
          <button id="discard-button">Discard</button>
        </ui-save-bar>
      )}
      <div className="ig">
        {/* -- Hero ------------------------------------------------------- */}
        <div className="ig-hero">
          <div style={{ display: "flex", justifyContent: "flex-end", width: "100%", marginBottom: "8px" }}>
            <LanguageSwitcher compact />
          </div>
          <div className="ig-hero-glow" />
          <div className="ig-dots" />
          <div className="ig-badge">
            <span className="ig-badge-dot" />
            {t("nav.instagram")}
          </div>
          <h1 className="ig-title">
            {t("instagram.title")}
          </h1>
          <p className="ig-sub">
            {t("instagram.subtitle")}
          </p>
        </div>

        <div className="ig-shell">
        {isSyncing && navigation.state !== "idle" && (
          <div className="ig-loading-bar">
            <div className="ig-loading-bar-inner" />
            <span>{t("toasts.fetching_reels")}</span>
          </div>
        )}

        {/* -- Stats ------------------------------------------------------ */}
        {(isDashboardPurchased || plan === "all_access") ? (
          <>
            <div className="ig-stats">
          <div className="ig-stat">
            <div className="ig-stat-label">Account</div>
            <div className="ig-stat-value">
              {cleanUsername ? `@${cleanUsername}` : "Not connected"}
            </div>
            <div className={`ig-stat-pill ${step1Done ? "done" : "pending"}`}>
              {step1Done ? "Connected" : "Step 1"}
            </div>
          </div>
          <div className="ig-stat">
            <div className="ig-stat-label">Total reels</div>
            <div className="ig-stat-value">{effectiveLibrary.length}</div>
            <div className={`ig-stat-pill ${step2Done ? "done" : "pending"}`}>
              {step2Done ? "Imported" : "Step 2"}
            </div>
          </div>
          <div className="ig-stat">
            <div className="ig-stat-label">On storefront</div>
            <div className="ig-stat-value">{selectedCount}</div>
            <div className={`ig-stat-pill ${step3Done ? "done" : "pending"}`}>
              {step3Done ? "Live-ready" : "Step 3"}
            </div>
          </div>
          <div className="ig-stat">
            <div className="ig-stat-label">Theme block</div>
            <div className="ig-stat-value">{isSectionInstalled ? "Installed" : "Not added"}</div>
            <div className={`ig-stat-pill ${step4Done ? "done" : "pending"}`}>
              {step4Done ? "Published" : "Step 4"}
            </div>
          </div>
        </div>

        {/* -- Progress Steps --------------------------------------------- */}
        <div className="ig-steps">
          {STEPS.map((s) => (
            <div
              key={s.num}
              className={`ig-step ${s.num < activeStep ? "done" : ""} ${s.num === activeStep ? "active" : ""}`}
            >
              <div className="ig-step-num">{s.num < activeStep ? "" : s.num}</div>
              <div className="ig-step-text">
                <span className="ig-step-title">{s.title}</span>
                <span className="ig-step-desc">{s.desc}</span>
              </div>
            </div>
          ))}
        </div>

        <div className="ig-layout">
          {/* -- Main Column -------------------------------------------- */}
          <div className="ig-main">
            {/* Step 1: Connect */}
            <section className="ig-card">
              <div className="ig-card-head">
                <div className="ig-card-num">1</div>
                <div>
                  <h2 className="ig-card-title">{t("instagram.connect_handle")}</h2>
                  <p className="ig-card-desc">
                    {t("instagram.connect_desc")}
                  </p>
                </div>
              </div>

              <div className="ig-field-row">
                <div className="ig-field-grow">
                  <label className="ig-label" htmlFor="ig-username">
                    Instagram username or URL
                  </label>
                  <input
                    id="ig-username"
                    className="ig-input"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="@yourbrand or https://instagram.com/yourbrand"
                    autoComplete="off"
                  />
                </div>
                <div className="ig-btn-group">
                  <button
                    type="button"
                    className="ig-btn ig-btn-dark"
                    onClick={handleSaveUsername}
                    disabled={!username.trim() || isFetching}
                  >
                    {isSaving ? "Saving..." : "Save account"}
                  </button>
                  <button
                    type="button"
                    className="ig-btn ig-btn-gradient"
                    onClick={handleSync}
                    disabled={!username.trim() || isFetching}
                  >
                    {isSyncing ? "Fetching..." : "Save & fetch reels"}
                  </button>
                </div>
              </div>
              <span className="ig-hint" style={{ marginTop: '8px', display: 'block' }}>Example: @creatwithavi or your full profile link</span>

              {isAccountChanged && effectiveLibrary.length > 0 && (
                <div className="ig-warn-box">
                  <strong>Switching accounts?</strong> You have reels from{" "}
                  <strong>@{cleanedSaved}</strong>. Fetching <strong>@{cleanedInput}</strong> will
                  replace your current library with the new account&apos;s reels.
                </div>
              )}

              {savedUsername && !isAccountChanged && !isInputBlank && (
                <div className="ig-connected">
                  <span className="ig-connected-dot" />
                  Connected as <strong>@{cleanedSaved}</strong>
                </div>
              )}
            </section>

            {/* Step 2: Import */}
            <section className="ig-card">
              <div className="ig-card-head">
                <div className="ig-card-num">2</div>
                <div>
                  <h2 className="ig-card-title">Import your reels</h2>
                  <p className="ig-card-desc">
                    Auto-fetch all videos from your profile, or paste individual reel links.
                  </p>
                </div>
              </div>

              <div className="ig-tabs">
                <button
                  type="button"
                  className={`ig-tab ${importTab === "auto" ? "active" : ""}`}
                  onClick={() => setImportTab("auto")}
                >
                  Auto import from profile
                </button>
                <button
                  type="button"
                  className={`ig-tab ${importTab === "url" ? "active" : ""}`}
                  onClick={() => setImportTab("url")}
                >
                  Add single reel by URL
                </button>
              </div>

              {importTab === "auto" ? (
                <div className="ig-tab-panel">
                  {(!savedUsername || isInputBlank) ? (
                    <div className="ig-info-box">
                      <img src={infoIcon} alt="" />
                      <p>Save your Instagram username in Step 1 first, then come back here to fetch reels.</p>
                    </div>
                  ) : (
                    <>
                      <p className="ig-panel-text">
                        We&apos;ll import all available video posts from{" "}
                        <strong>@{cleanUsername}</strong>&apos;s public profile (paginated fetch, up
                        to {MAX_REELS_FETCH}) and save real video URLs to your store.
                      </p>
                      <button
                        type="button"
                        className="ig-btn ig-btn-gradient"
                        onClick={handleSync}
                        disabled={isSyncing}
                      >
                        {isSyncing ? (
                          <>
                            <RefreshIcon /> Fetching from Instagram...
                          </>
                        ) : (
                          <>
                            <RefreshIcon /> Fetch all reels from Instagram
                          </>
                        )}
                      </button>
                      <div className="ig-warn-box">
                        <strong>Heads up:</strong> Auto-fetch only works for{" "}
                        <strong>public profiles</strong>. If Instagram blocks the request, switch to
                        &quot;Add single reel by URL&quot; above.
                      </div>
                    </>
                  )}
                </div>
              ) : (
                <div className="ig-tab-panel">
                  <p className="ig-panel-text">
                    Paste the Instagram reel link below. If the video preview doesn&apos;t load (Instagram blocks servers), also paste the direct video URL  -  open the reel on Instagram, right-click the video &rarr; &quot;Copy video address&quot;.
                  </p>
                  <div className="ig-field-stack">
                    <div>
                      <label className="ig-label" htmlFor="ig-url">
                        Instagram reel URL <span style={{color:"#c00"}}>*</span>
                      </label>
                      <input
                        id="ig-url"
                        className="ig-input"
                        value={newUrl}
                        onChange={(e) => setNewUrl(e.target.value)}
                        placeholder="https://www.instagram.com/reel/XXXXXXXXXX/"
                        autoComplete="off"
                      />
                    </div>
                    <div>
                      <label className="ig-label" htmlFor="ig-video-url">
                        Direct video URL <span style={{color:"#888",fontWeight:400}}>(optional  -  paste CDN/mp4 URL for in-app preview)</span>
                      </label>
                      <input
                        id="ig-video-url"
                        className="ig-input"
                        value={newVideoUrl}
                        onChange={(e) => setNewVideoUrl(e.target.value)}
                        placeholder="https://scontent.cdninstagram.com/.../video.mp4"
                        autoComplete="off"
                      />
                    </div>
                    <div>
                      <label className="ig-label" htmlFor="ig-thumb-url">
                        Thumbnail image URL <span style={{color:"#888",fontWeight:400}}>(optional)</span>
                      </label>
                      <input
                        id="ig-thumb-url"
                        className="ig-input"
                        value={newThumbUrl}
                        onChange={(e) => setNewThumbUrl(e.target.value)}
                        placeholder="https://scontent.cdninstagram.com/.../thumb.jpg"
                        autoComplete="off"
                      />
                    </div>
                    <div>
                      <label className="ig-label" htmlFor="ig-caption">
                        Caption <span style={{color:"#888",fontWeight:400}}>(optional)</span>
                      </label>
                      <input
                        id="ig-caption"
                        className="ig-input"
                        value={newCaption}
                        onChange={(e) => setNewCaption(e.target.value)}
                        placeholder="What's this reel about?"
                        autoComplete="off"
                      />
                    </div>
                    <button
                      type="button"
                      className="ig-btn ig-btn-dark"
                      onClick={handleAddReel}
                      disabled={!newUrl.trim() || isAdding}
                    >
                      {isAdding ? "Adding reel..." : "Add reel to library"}
                    </button>
                  </div>
                  <div className="ig-info-box" style={{marginTop:12}}>
                    <img src={infoIcon} alt="" />
                    <p>The reel will appear in your library below. Toggle it ON to show it on your storefront.</p>
                  </div>
                </div>
              )}
            </section>

            {/* Step 3: Library */}
            <section className="ig-card">
              <div className="ig-card-head ig-card-head-row">
                <div className="ig-card-head">
                  <div className="ig-card-num">3</div>
                  <div>
                    <h2 className="ig-card-title">Your reels library</h2>
                    <p className="ig-card-desc">
                      {effectiveLibrary.length > 0
                        ? `${selectedCount} of ${effectiveLibrary.length} visible on store · Showing ${visibleReels.length} of ${effectiveLibrary.length} (new imports start hidden)`
                        : "No reels yet  -  import from Step 2 above."}
                    </p>
                  </div>
                </div>
                {effectiveLibrary.length > 0 && (
                  <button type="button" className="ig-btn-text danger" onClick={handleClearAll}>
                    Clear all
                  </button>
                )}
              </div>

              {effectiveLibrary.length === 0 ? (
                <div className="ig-empty">
                  <div className="ig-empty-icon"></div>
                  <h3>No reels in your library yet</h3>
                  <p>
                    Connect your account and click &quot;Fetch all reels&quot;, or paste individual
                    reel URLs to build your feed.
                  </p>
                  {savedUsername && !isInputBlank && (
                    <button
                      type="button"
                      className="ig-btn ig-btn-gradient"
                      onClick={handleSync}
                      disabled={isSyncing}
                    >
                      {isSyncing ? "Fetching..." : "Fetch reels now"}
                    </button>
                  )}
                </div>
              ) : (
                <>
                <div className="ig-grid">
                  {visibleReels.map((reel: any) => (
                    <div
                      key={reel.permalink || reel.id}
                      className={`ig-reel ${reel.is_selected ? "selected" : ""}`}
                    >
                      <div
                        className="ig-reel-preview"
                        onClick={() => handleToggleSelect(reel.id, reel.is_selected)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            handleToggleSelect(reel.id, reel.is_selected);
                          }
                        }}
                      >
                        {reel.video_url ? (
                          <ReelPreview
                            videoUrl={reel.video_url}
                            thumbnailUrl={reel.thumbnail_url || ""}
                            shortcode={reel.id}
                          />
                        ) : reel.thumbnail_url ? (
                          <ReelPreview
                            videoUrl=""
                            thumbnailUrl={reel.thumbnail_url}
                            shortcode={reel.id}
                          />
                        ) : (
                          <ReelPreview
                            videoUrl=""
                            thumbnailUrl=""
                            shortcode={reel.id}
                          />
                        )}

                        <div className="ig-reel-overlay">
                          <span className={`ig-reel-badge ${reel.is_selected ? "on" : "off"}`}>
                            {reel.is_selected ? "Visible on store" : "Hidden"}
                          </span>
                        </div>

                      </div>

                      {reel.caption && (
                        <p className="ig-reel-caption">
                          {reel.caption.length > 70
                            ? reel.caption.substring(0, 70) + "..."
                            : reel.caption}
                        </p>
                      )}

                      <div className="ig-reel-actions">
                        <label className="ig-toggle">
                          <input
                            type="checkbox"
                            checked={reel.is_selected}
                            onChange={() => handleToggleSelect(reel.id, reel.is_selected)}
                          />
                          <span className="ig-toggle-track" />
                          <span className="ig-toggle-label">
                            {reel.is_selected ? "Show on store" : "Hidden"}
                          </span>
                        </label>
                        <div className="ig-reel-btns">
                          <a
                            href={reel.permalink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="ig-icon-btn"
                            title="View on Instagram"
                          >
                            <ExternalLinkIcon />
                          </a>
                          <button
                            type="button"
                            className="ig-icon-btn danger"
                            onClick={() => handleDelete(reel.id)}
                            title="Delete reel"
                          >
                            <TrashIcon />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                {hasMoreReels && (
                  <div className="ig-load-more">
                    <button
                      type="button"
                      className="ig-btn ig-btn-outline ig-load-more-btn"
                      onClick={() => setVisibleCount((c) => c + REELS_PER_PAGE)}
                    >
                      Load more reels
                      <span className="ig-load-more-count">
                        ({Math.min(remainingReels, REELS_PER_PAGE)} more · {remainingReels} left)
                      </span>
                    </button>
                    <button
                      type="button"
                      className="ig-btn-text"
                      onClick={() => setVisibleCount(effectiveLibrary.length)}
                    >
                      Show all {effectiveLibrary.length} reels
                    </button>
                  </div>
                )}
                </>
              )}
            </section>
          </div>

          {/* -- Sidebar ------------------------------------------------ */}
          <aside className="ig-sidebar">
            <div className="ig-sidebar-card ig-sidebar-publish">
              <div className="ig-sidebar-icon"></div>
              <h3 className="ig-sidebar-title">Step 4  -  Publish to store</h3>
              <ol className="ig-checklist">
                <li className={isSectionInstalled ? "done" : ""}>
                  Install <strong>Instagram Reels Feed</strong> from Explore Sections
                </li>
                <li className={step3Done ? "done" : ""}>
                  Select reels you want visible (Step 3)
                </li>
                <li>Open Theme Editor &rarr; Add block &rarr; Prime Section Hub &rarr; Instagram Reels Feed</li>
                <li>Customize layout, colors &amp; click Save</li>
              </ol>
              <div className="ig-sidebar-actions">
                <a
                  href="/app/sections"
                  className="ig-btn ig-btn-outline ig-btn-full"
                >
                  <img src={eyeIcon} alt="" className="ig-btn-icon" />
                  Explore Sections
                </a>
                <a
                  href={themeEditorUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ig-btn ig-btn-dark ig-btn-full"
                >
                  <img src={settingsIcon} alt="" className="ig-btn-icon" />
                  Open Theme Editor
                </a>
              </div>
            </div>

            <div className="ig-sidebar-card">
              <h3 className="ig-sidebar-title">
                <img src={globeIcon} alt="" className="ig-sidebar-title-icon" />
                How it works
              </h3>
              <div className="ig-how-list">
                <div className="ig-how-item">
                  <span className="ig-how-num">1</span>
                  <div>
                    <strong>Connect</strong>
                    <p>Save your public Instagram username in the app.</p>
                  </div>
                </div>
                <div className="ig-how-item">
                  <span className="ig-how-num">2</span>
                  <div>
                    <strong>Import</strong>
                    <p>Auto-fetch profile reels or paste individual reel URLs.</p>
                  </div>
                </div>
                <div className="ig-how-item">
                  <span className="ig-how-num">3</span>
                  <div>
                    <strong>Select</strong>
                    <p>Toggle which reels appear on your storefront.</p>
                  </div>
                </div>
                <div className="ig-how-item">
                  <span className="ig-how-num">4</span>
                  <div>
                    <strong>Publish</strong>
                    <p>Add the Instagram Reels Feed block in Theme Editor.</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="ig-sidebar-card ig-sidebar-note">
              <h3 className="ig-sidebar-title">Instagram limits</h3>
              <p>
                Instagram may block automated fetching from servers. If auto-import fails, add
                reels one-by-one using the URL method  -  it works reliably for public posts.
              </p>
              <a
                href="https://developers.facebook.com/docs/instagram-basic-display-api"
                target="_blank"
                rel="noopener noreferrer"
                className="ig-link"
              >
                Learn about Instagram&apos;s official API &rarr;
              </a>
            </div>
          </aside>
        </div>
        </>
        ) : (
          <div className="ig-premium-locked-dashboard">
            <div className="ig-locked-grid">
              
              {/* Left Column: Lock Info */}
              <div className="ig-locked-info-col">
                <div className="ig-lock-badge-premium">
                  <span className="ig-lock-crown"></span> Premium Feature
                </div>
                <h2 className="ig-locked-title-text">Instagram Reels Feed</h2>
                <p className="ig-locked-paragraph">
                  Bring your store to life! Showcase real, interactive Instagram Reels on your storefront to build social proof, trust, and boost conversions.
                </p>

                <div className="ig-locked-features-list">
                  <div className="ig-locked-feature-item">
                    <span className="ig-locked-feature-icon"></span>
                    <div className="ig-locked-feature-text">
                      <strong>Auto-Import Reels</strong>
                      <p>Import all reels from your public Instagram account automatically.</p>
                    </div>
                  </div>
                  <div className="ig-locked-feature-item">
                    <span className="ig-locked-feature-icon"></span>
                    <div className="ig-locked-feature-text">
                      <strong>Zero Coding Required</strong>
                      <p>Drag-and-drop the reels section via the Shopify Theme Editor instantly.</p>
                    </div>
                  </div>
                  <div className="ig-locked-feature-item">
                    <span className="ig-locked-feature-icon"></span>
                    <div className="ig-locked-feature-text">
                      <strong>Sleek Customization</strong>
                      <p>Fully customize the grid, autoplay speed, spacing, and styling.</p>
                    </div>
                  </div>
                </div>
                
                <div className="ig-locked-plans-row">
                  <div className="ig-locked-plan-card current">
                    <span className="plan-pill">Pricing</span>
                    <h4>Free ($0/mo)</h4>
                    <p>Standard sections included</p>
                  </div>
                  <div className="ig-locked-plan-card target">
                    <span className="plan-pill premium">Required</span>
                    <h4>One-time Unlock ($5)</h4>
                    <p>Unlocks Instagram Feed</p>
                  </div>
                </div>
                
                <button
                  type="button"
                  className="ig-btn ig-btn-gradient ig-btn-locked-action"
                  style={{ border: "none", cursor: "pointer", color: "#fff", display: "block", textAlign: "center" }}
                  onClick={() => {
                    billingFetcher.submit(
                      {
                        actionType: "purchase_section",
                        sectionId: "instagram-feed-dashboard",
                        price: "5",
                        sectionName: "Instagram Reels Feed Dashboard",
                      },
                      { method: "POST", action: "/app/billing" }
                    );
                  }}
                  disabled={isBuying}
                >
                  {isBuying ? "Redirecting to checkout..." : "Unlock Instagram Reels Feed ($5 One-time)"}
                </button>
              </div>

              {/* Right Column: YouTube Video Embed */}
              <div className="ig-locked-video-col">
                <div className="ig-video-wrapper-locked">
                  <iframe
                    src="https://www.youtube.com/embed/4N3o7UhKauk"
                    title="Instagram Reels Feed Tutorial"
                    frameBorder="0"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                  />
                </div>
                <div className="ig-video-caption-locked">
                  <span> Watch the quick guide to see it in action!</span>
                </div>
              </div>

            </div>
          </div>
        )}
      </div>

        {/* Toast */}
        {toast && (
          <div className={`ig-toast ig-toast--${toast.type}`} role="status">
            <img
              src={toast.type === "error" ? infoIcon : checkIcon}
              alt=""
              className="ig-toast-icon"
            />
            <span>{toast.msg}</span>
            <button type="button" className="ig-toast-close" onClick={() => setToast(null)}>
              
            </button>
          </div>
        )}

        {/* Modal */}
        {modal && (
          <div className="ig-modal-backdrop" onClick={() => setModal(null)}>
            <div className="ig-modal" onClick={(e) => e.stopPropagation()} role="dialog">
              {modal.type === "switch_account" && (
                <>
                  <h3 className="ig-modal-title">Switch Instagram account?</h3>
                  <p className="ig-modal-text">
                    You currently have <strong>{effectiveLibrary.length} reels</strong> from{" "}
                    <strong>@{cleanedSaved}</strong>. Fetching{" "}
                    <strong>@{modal.nextUsername}</strong> will replace them with the new
                    account&apos;s reels.
                  </p>
                  <div className="ig-modal-actions">
                    <button type="button" className="ig-btn ig-btn-outline" onClick={() => setModal(null)}>
                      Cancel
                    </button>
                    <button type="button" className="ig-btn ig-btn-gradient" onClick={confirmModal}>
                      Yes, switch &amp; fetch
                    </button>
                  </div>
                </>
              )}
              {modal.type === "delete_reel" && (
                <>
                  <h3 className="ig-modal-title">Delete this reel?</h3>
                  <p className="ig-modal-text">
                    This reel will be removed from your library and will no longer appear on your
                    storefront.
                  </p>
                  <div className="ig-modal-actions">
                    <button type="button" className="ig-btn ig-btn-outline" onClick={() => setModal(null)}>
                      Cancel
                    </button>
                    <button type="button" className="ig-btn ig-btn-dark" onClick={confirmModal}>
                      Delete reel
                    </button>
                  </div>
                </>
              )}
              {modal.type === "clear_all" && (
                <>
                  <h3 className="ig-modal-title">Clear all reels?</h3>
                  <p className="ig-modal-text">
                    This will remove all <strong>{effectiveLibrary.length} reels</strong> from your library.
                    Your storefront will show empty placeholders until you import again.
                  </p>
                  <div className="ig-modal-actions">
                    <button type="button" className="ig-btn ig-btn-outline" onClick={() => setModal(null)}>
                      Cancel
                    </button>
                    <button type="button" className="ig-btn ig-btn-dark" onClick={confirmModal}>
                      Clear all reels
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>
      </>
    </Page>
  );
}

const CSS = `
*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
.ig-shell {
  width: 100%;
  padding: 0 16px;
  box-sizing: border-box;
}
.ig {
  background: #f6f6f7;
  min-height: 100vh;
  width: 100%;
  color: #202223;
  padding-bottom: 64px;
  box-sizing: border-box;
}
.ig-hero {
  text-align: center;
  padding: 44px 24px 28px;
  position: relative;
  overflow: hidden;
}
.ig-hero-glow {
  position: absolute;
  top: -80px;
  left: 50%;
  transform: translateX(-50%);
  width: 480px;
  height: 200px;
  background: linear-gradient(135deg, rgba(240,148,51,0.18), rgba(220,39,67,0.12), rgba(188,24,136,0.15));
  filter: blur(60px);
  pointer-events: none;
}
.ig-dots {
  position: absolute;
  right: max(16px, 4vw);
  top: 20px;
  width: 90px;
  height: 90px;
  background-image: radial-gradient(circle, #babfc3 1.5px, transparent 1.5px);
  background-size: 12px 12px;
  opacity: 0.25;
  pointer-events: none;
}
.ig-badge {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  background: #fff;
  border: 1px solid #ebebeb;
  font-size: 12px;
  font-weight: 700;
  padding: 6px 14px;
  border-radius: 999px;
  margin-bottom: 16px;
  box-shadow: 0 2px 8px rgba(0,0,0,0.04);
}
.ig-badge-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: linear-gradient(45deg, #f09433, #dc2743, #bc1888);
}
.ig-title {
  font-size: clamp(28px, 4vw, 44px);
  font-weight: 800;
  letter-spacing: -1px;
  line-height: 1.12;
  color: #1a1a1a;
}
.ig-title-g {
  background: linear-gradient(90deg, #e6683c, #dc2743, #bc1888);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
}
.ig-sub {
  font-size: 15px;
  color: #6d7175;
  margin-top: 12px;
  max-width: 560px;
  margin-left: auto;
  margin-right: auto;
  line-height: 1.65;
}
.ig-alert {
  display: flex;
  gap: 14px;
  align-items: flex-start;
  width: 100%;
  margin: 0 0 20px;
  padding: 14px 18px;
  border-radius: 14px;
  font-size: 13px;
  line-height: 1.5;
  box-sizing: border-box;
}
.ig-alert-icon { width: 20px; height: 20px; flex-shrink: 0; margin-top: 2px; }
.ig-alert-error { background: #fef2f2; border: 1.5px solid #fecaca; color: #991b1b; }
.ig-alert-success { background: #ecfdf5; border: 1.5px solid #a7f3d0; color: #065f46; }
.ig-alert strong { display: block; margin-bottom: 2px; font-size: 14px; }
.ig-stats {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 14px;
  width: 100%;
  margin: 0 0 24px;
}
.ig-stat {
  background: #fff;
  border: 1.5px solid #ebebeb;
  border-radius: 16px;
  padding: 18px 20px;
  position: relative;
}
.ig-stat-label { font-size: 12px; color: #6d7175; font-weight: 600; text-transform: uppercase; letter-spacing: 0.4px; }
.ig-stat-value { font-size: 22px; font-weight: 800; margin-top: 6px; letter-spacing: -0.5px; }
.ig-stat-pill {
  position: absolute;
  top: 14px;
  right: 14px;
  font-size: 10px;
  font-weight: 700;
  padding: 3px 8px;
  border-radius: 999px;
  text-transform: uppercase;
  letter-spacing: 0.3px;
}
.ig-stat-pill.done { background: #dcfce7; color: #166534; }
.ig-stat-pill.pending { background: #f1f2f4; color: #6d7175; }
.ig-steps {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 10px;
  width: 100%;
  margin: 0 0 28px;
}
.ig-step {
  display: flex;
  align-items: center;
  gap: 10px;
  background: #fff;
  border: 1.5px solid #ebebeb;
  border-radius: 14px;
  padding: 12px 14px;
  opacity: 0.65;
  transition: all 0.25s;
}
.ig-step.active { opacity: 1; border-color: #202223; box-shadow: 0 4px 16px rgba(32,34,35,0.08); }
.ig-step.done { opacity: 1; border-color: #bbf7d0; background: #f0fdf4; }
.ig-step-num {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: #f1f2f4;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 800;
  flex-shrink: 0;
}
.ig-step.active .ig-step-num { background: #202223; color: #fff; }
.ig-step.done .ig-step-num { background: #108043; color: #fff; }
.ig-step-title { display: block; font-size: 13px; font-weight: 700; }
.ig-step-desc { display: block; font-size: 11px; color: #6d7175; margin-top: 1px; }
.ig-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 300px;
  gap: 20px;
  width: 100%;
  align-items: start;
}
.ig-main { display: flex; flex-direction: column; gap: 20px; }
.ig-card {
  background: #fff;
  border: 1.5px solid #ebebeb;
  border-radius: 20px;
  padding: 24px;
  box-shadow: 0 4px 20px rgba(0,0,0,0.02);
}
.ig-card-head { display: flex; gap: 14px; align-items: flex-start; margin-bottom: 20px; }
.ig-card-head-row { justify-content: space-between; align-items: flex-start; }
.ig-card-num {
  width: 36px;
  height: 36px;
  border-radius: 12px;
  background: #202223;
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 15px;
  font-weight: 800;
  flex-shrink: 0;
}
.ig-card-title { font-size: 17px; font-weight: 800; letter-spacing: -0.3px; }
.ig-card-desc { font-size: 13px; color: #6d7175; margin-top: 4px; line-height: 1.5; }
.ig-field-row { display: flex; gap: 12px; align-items: flex-end; flex-wrap: wrap; }
.ig-field-grow { flex: 1; min-width: 240px; }
.ig-field-stack { display: flex; flex-direction: column; gap: 14px; }
.ig-label { display: block; font-size: 13px; font-weight: 600; margin-bottom: 6px; color: #202223; }
.ig-input {
  width: 100%;
  padding: 11px 14px;
  border: 1.5px solid #d2d5d8;
  border-radius: 12px;
  font-size: 14px;
  color: #202223;
  background: #fff;
  outline: none;
  transition: border-color 0.2s, box-shadow 0.2s;
}
.ig-input:focus { border-color: #202223; box-shadow: 0 0 0 3px rgba(32,34,35,0.08); }
.ig-hint { display: block; font-size: 12px; color: #8c9196; margin-top: 6px; }
.ig-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 11px 20px;
  border-radius: 12px;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  border: none;
  transition: all 0.2s;
  text-decoration: none;
  white-space: nowrap;
}
.ig-btn:disabled { opacity: 0.55; cursor: not-allowed; }
.ig-btn-dark { background: #202223; color: #fff; }
.ig-btn-dark:hover:not(:disabled) { background: #000; transform: translateY(-1px); box-shadow: 0 6px 16px rgba(0,0,0,0.15); }
.ig-btn-gradient {
  background: linear-gradient(45deg, #f09433, #e6683c, #dc2743, #cc2366, #bc1888);
  color: #fff;
}
.ig-btn-gradient:hover:not(:disabled) { transform: translateY(-1px); box-shadow: 0 8px 24px rgba(220,39,67,0.3); }
.ig-btn-outline { background: #fff; color: #202223; border: 1.5px solid #d2d5d8; }
.ig-btn-outline:hover { border-color: #202223; background: #f6f6f7; }
.ig-btn-full { width: 100%; }
.ig-btn-icon { width: 16px; height: 16px; opacity: 0.85; }
.ig-btn-text { background: none; border: none; font-size: 13px; font-weight: 600; cursor: pointer; color: #6d7175; padding: 4px 8px; }
.ig-btn-text.danger { color: #d72c0d; }
.ig-btn-text.danger:hover { text-decoration: underline; }
.ig-connected {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin-top: 16px;
  padding: 8px 14px;
  background: #ecfdf5;
  border: 1px solid #a7f3d0;
  border-radius: 999px;
  font-size: 13px;
  color: #065f46;
}
.ig-connected-dot { width: 8px; height: 8px; border-radius: 50%; background: #108043; }
.ig-tabs {
  display: flex;
  gap: 6px;
  background: #f1f2f4;
  padding: 5px;
  border-radius: 14px;
  margin-bottom: 18px;
  width: fit-content;
  max-width: 100%;
  flex-wrap: wrap;
}
.ig-tab {
  padding: 9px 16px;
  border: none;
  background: transparent;
  border-radius: 10px;
  font-size: 13px;
  font-weight: 600;
  color: #6d7175;
  cursor: pointer;
  transition: all 0.2s;
}
.ig-tab.active { background: #fff; color: #202223; box-shadow: 0 2px 8px rgba(0,0,0,0.06); }
.ig-tab-panel { animation: igFade 0.25s ease; }
@keyframes igFade { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }
.ig-panel-text { font-size: 14px; color: #6d7175; line-height: 1.6; margin-bottom: 16px; }
.ig-info-box, .ig-warn-box {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  padding: 14px 16px;
  border-radius: 12px;
  font-size: 13px;
  line-height: 1.55;
  margin-top: 16px;
}
.ig-info-box { background: #eff6ff; border: 1px solid #bfdbfe; color: #1e40af; }
.ig-info-box img { width: 18px; height: 18px; flex-shrink: 0; margin-top: 1px; }
.ig-warn-box { background: #fffbeb; border: 1px solid #fde68a; color: #92400e; }
.ig-empty {
  text-align: center;
  padding: 48px 24px;
  background: #fafafa;
  border: 1.5px dashed #d2d5d8;
  border-radius: 16px;
}
.ig-empty-icon { font-size: 40px; margin-bottom: 12px; }
.ig-empty h3 { font-size: 16px; font-weight: 700; margin-bottom: 8px; }
.ig-empty p { font-size: 13px; color: #6d7175; max-width: 360px; margin: 0 auto 20px; line-height: 1.6; }
.ig-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 20px;
  padding: 6px;
}
.ig-load-more {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  margin-top: 24px;
  padding-top: 20px;
  border-top: 1px solid #ebebeb;
}
.ig-load-more-btn { min-width: 260px; }
.ig-load-more-count {
  font-size: 12px;
  font-weight: 600;
  opacity: 0.75;
  margin-left: 4px;
}
.ig-reel {
  background: #fafafa;
  border: 1.5px solid #ebebeb;
  border-radius: 16px;
  overflow: hidden;
  transition: transform 0.25s, box-shadow 0.25s, border-color 0.25s;
  margin: 0;
  isolation: isolate;
}
.ig-reel:hover { box-shadow: 0 8px 24px rgba(0,0,0,0.08); }
.ig-reel.selected { border-color: #108043; box-shadow: 0 0 0 1px #108043; }
.ig-reel-preview {
  position: relative;
  aspect-ratio: 9/16;
  background: #111;
  cursor: pointer;
  overflow: hidden;
  contain: layout style paint;
}
.ig-reel-preview img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.ig-reel-media {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  background: #111;
  contain: strict;
}
.ig-reel-poster,
.ig-reel-video {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.ig-reel-poster {
  z-index: 1;
  transition: opacity 0.25s ease;
}
.ig-reel-poster--empty {
  background: linear-gradient(135deg, #1a1a1a, #333);
}
.ig-reel-poster--placeholder {
  background: linear-gradient(135deg, #1a1e2e, #2d3250);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
}
.ig-reel-placeholder-icon {
  font-size: 28px;
  opacity: 0.8;
}
.ig-reel-placeholder-label {
  font-size: 10px;
  color: rgba(255,255,255,0.5);
  font-family: monospace;
}
.ig-reel-video {
  z-index: 2;
  opacity: 0;
  transition: opacity 0.25s ease;
  pointer-events: none;
}
.ig-reel-media.is-playing .ig-reel-video {
  opacity: 1;
}
.ig-reel-media.is-playing .ig-reel-poster {
  opacity: 0;
}
.ig-reel-play-hint {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  z-index: 3;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: rgba(0,0,0,0.5);
  color: #fff;
  font-size: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
  transition: opacity 0.2s;
}
.ig-reel-media.is-playing .ig-reel-play-hint {
  opacity: 0;
}
.ig-reel-no-preview {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  color: #666;
  font-size: 12px;
}
.ig-reel-overlay {
  position: absolute;
  inset: 0;
  background: linear-gradient(to top, rgba(0,0,0,0.5) 0%, transparent 40%);
  pointer-events: none;
}
.ig-reel-badge {
  position: absolute;
  bottom: 10px;
  left: 10px;
  font-size: 10px;
  font-weight: 700;
  padding: 4px 8px;
  border-radius: 6px;
  text-transform: uppercase;
  letter-spacing: 0.3px;
}
.ig-reel-badge.on { background: #108043; color: #fff; }
.ig-reel-badge.off { background: rgba(0,0,0,0.6); color: #fff; }
.ig-reel-caption {
  font-size: 12px;
  color: #6d7175;
  padding: 10px 12px 0;
  line-height: 1.45;
}
.ig-reel-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 12px 12px;
  gap: 8px;
}
.ig-toggle {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  user-select: none;
}
.ig-toggle input { display: none; }
.ig-toggle-track {
  width: 36px;
  height: 20px;
  background: #d2d5d8;
  border-radius: 999px;
  position: relative;
  transition: background 0.2s;
  flex-shrink: 0;
}
.ig-toggle-track::after {
  content: '';
  position: absolute;
  top: 2px;
  left: 2px;
  width: 16px;
  height: 16px;
  background: #fff;
  border-radius: 50%;
  transition: transform 0.2s;
  box-shadow: 0 1px 3px rgba(0,0,0,0.2);
}
.ig-toggle input:checked + .ig-toggle-track { background: #108043; }
.ig-toggle input:checked + .ig-toggle-track::after { transform: translateX(16px); }
.ig-toggle-label { font-size: 11px; font-weight: 600; color: #6d7175; }
.ig-reel-btns { display: flex; gap: 4px; }
.ig-icon-btn {
  width: 32px;
  height: 32px;
  border: none;
  background: #fff;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  color: #6d7175;
  transition: all 0.15s;
  text-decoration: none;
  border: 1px solid #ebebeb;
}
.ig-icon-btn:hover { background: #202223; color: #fff; border-color: #202223; }
.ig-icon-btn.danger:hover { background: #d72c0d; border-color: #d72c0d; }
.ig-sidebar { display: flex; flex-direction: column; gap: 16px; position: sticky; top: 16px; }
.ig-sidebar-card {
  background: #fff;
  border: 1.5px solid #ebebeb;
  border-radius: 18px;
  padding: 20px;
}
.ig-sidebar-publish { border-color: #202223; }
.ig-sidebar-icon { font-size: 28px; margin-bottom: 8px; }
.ig-sidebar-title {
  font-size: 15px;
  font-weight: 800;
  margin-bottom: 14px;
  display: flex;
  align-items: center;
  gap: 8px;
  letter-spacing: -0.2px;
}
.ig-sidebar-title-icon { width: 16px; height: 16px; opacity: 0.7; }
.ig-checklist {
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-bottom: 18px;
}
.ig-checklist li {
  font-size: 13px;
  color: #555;
  line-height: 1.5;
  padding-left: 22px;
  position: relative;
}
.ig-checklist li::before {
  content: '';
  position: absolute;
  left: 0;
  color: #babfc3;
  font-size: 14px;
}
.ig-checklist li.done::before { content: ''; color: #108043; font-weight: 800; }
.ig-sidebar-actions { display: flex; flex-direction: column; gap: 10px; }
.ig-how-list { display: flex; flex-direction: column; gap: 14px; }
.ig-how-item { display: flex; gap: 12px; align-items: flex-start; }
.ig-how-num {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: #f1f2f4;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  font-weight: 800;
  flex-shrink: 0;
}
.ig-how-item strong { display: block; font-size: 13px; margin-bottom: 2px; }
.ig-how-item p { font-size: 12px; color: #6d7175; line-height: 1.45; }
.ig-sidebar-note { background: #fafafa; }
.ig-sidebar-note p { font-size: 12px; color: #6d7175; line-height: 1.6; margin-bottom: 10px; }
.ig-link { font-size: 12px; font-weight: 600; color: #202223; text-decoration: none; }
.ig-link:hover { text-decoration: underline; }
.ig-btn-group { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; }
.ig-loading-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  border-radius: 12px;
  margin-bottom: 20px;
  font-size: 13px;
  color: #1e40af;
  overflow: hidden;
  position: relative;
}
.ig-loading-bar-inner {
  position: absolute;
  left: 0;
  top: 0;
  height: 3px;
  width: 40%;
  background: linear-gradient(90deg, #3b82f6, #8b5cf6);
  animation: igLoadBar 1.5s ease-in-out infinite;
}
@keyframes igLoadBar {
  0% { left: -40%; }
  100% { left: 100%; }
}
.ig-toast {
  position: fixed;
  bottom: 28px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 14px 20px;
  border-radius: 14px;
  font-size: 14px;
  font-weight: 600;
  z-index: 99999;
  box-shadow: 0 12px 40px rgba(0,0,0,0.18);
  animation: igToastIn 0.35s cubic-bezier(0.34,1.56,0.64,1);
  max-width: min(520px, calc(100vw - 32px));
  line-height: 1.45;
}
.ig-toast-icon { width: 18px; height: 18px; flex-shrink: 0; }
.ig-toast--success { background: #ecfdf5; color: #065f46; border: 1.5px solid #a7f3d0; }
.ig-toast--error { background: #fef2f2; color: #991b1b; border: 1.5px solid #fecaca; }
.ig-toast--info { background: #eff6ff; color: #1e40af; border: 1.5px solid #bfdbfe; }
.ig-toast-close {
  background: none;
  border: none;
  cursor: pointer;
  font-size: 14px;
  opacity: 0.6;
  padding: 0 0 0 8px;
  margin-left: auto;
  flex-shrink: 0;
}
.ig-toast-close:hover { opacity: 1; }
@keyframes igToastIn {
  from { opacity: 0; transform: translateX(-50%) translateY(16px); }
  to { opacity: 1; transform: translateX(-50%) translateY(0); }
}
.ig-modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,0.45);
  backdrop-filter: blur(4px);
  z-index: 100000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  animation: igFade 0.2s ease;
}
.ig-modal {
  background: #fff;
  border-radius: 20px;
  padding: 28px;
  max-width: 440px;
  width: 100%;
  box-shadow: 0 24px 80px rgba(0,0,0,0.2);
  animation: igModalUp 0.3s cubic-bezier(0.34,1.56,0.64,1);
}
@keyframes igModalUp {
  from { opacity: 0; transform: translateY(20px) scale(0.96); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}
.ig-modal-title { font-size: 18px; font-weight: 800; margin-bottom: 10px; letter-spacing: -0.3px; }
.ig-modal-text { font-size: 14px; color: #6d7175; line-height: 1.6; margin-bottom: 22px; }
.ig-modal-actions { display: flex; gap: 10px; justify-content: flex-end; flex-wrap: wrap; }
@media (min-width: 1200px) {
  .ig-grid { grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 18px; }
}
@media (min-width: 900px) and (max-width: 1199px) {
  .ig-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; }
}
@media (max-width: 960px) {
  .ig-layout { grid-template-columns: 1fr; }
  .ig-sidebar { position: static; }
  .ig-stats, .ig-steps { grid-template-columns: repeat(2, 1fr); }
}
@media (max-width: 768px) {
  .ig-shell { padding: 0 16px; }
  .ig-stats { grid-template-columns: repeat(2, 1fr); }
  .ig-steps { grid-template-columns: repeat(2, 1fr); }
  .ig-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; }
}
@media (max-width: 520px) {
  .ig-shell { padding: 0 12px; }
  .ig-stats, .ig-steps { grid-template-columns: 1fr; }
  .ig-field-row { flex-direction: column; align-items: stretch; }
  .ig-tabs { width: 100%; }
  .ig-tab { flex: 1; text-align: center; padding: 9px 10px; font-size: 12px; }
  .ig-grid { grid-template-columns: repeat(2, 1fr); gap: 14px; }
}

/* Unified Premium Locked Dashboard styles */
.ig-premium-locked-dashboard {
  background: rgba(255, 255, 255, 0.75);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border: 1px solid rgba(255, 255, 255, 0.6);
  border-radius: 28px;
  padding: 40px;
  max-width: 980px;
  margin: 32px auto 0;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.05), inset 0 1px 0 rgba(255,255,255,0.8);
  position: relative;
  overflow: hidden;
}
.ig-premium-locked-dashboard::before {
  content: '';
  position: absolute;
  top: -100px;
  right: -100px;
  width: 350px;
  height: 350px;
  background: radial-gradient(circle, rgba(230,104,60,0.1) 0%, rgba(220,39,67,0.06) 40%, rgba(188,24,136,0.04) 70%, transparent 100%);
  pointer-events: none;
}
.ig-premium-locked-dashboard::after {
  content: '';
  position: absolute;
  bottom: -150px;
  left: -150px;
  width: 350px;
  height: 350px;
  background: radial-gradient(circle, rgba(188,24,136,0.08) 0%, rgba(220,39,67,0.05) 50%, transparent 100%);
  pointer-events: none;
}
.ig-locked-grid {
  display: grid;
  grid-template-columns: 1.15fr 0.85fr;
  gap: 36px;
  align-items: center;
}
.ig-lock-badge-premium {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: #fffdf5;
  border: 1px solid #fde68a;
  color: #d97706;
  font-size: 11px;
  font-weight: 800;
  padding: 4px 10px;
  border-radius: 999px;
  text-transform: uppercase;
  margin-bottom: 16px;
  width: fit-content;
}
.ig-lock-crown {
  font-size: 13px;
}
.ig-locked-title-text {
  font-size: 22px;
  font-weight: 800;
  color: #1a1a1a;
  margin-bottom: 12px;
  letter-spacing: -0.5px;
}
.ig-locked-paragraph {
  font-size: 13px;
  color: #6d7175;
  line-height: 1.6;
  margin-bottom: 24px;
}
.ig-locked-features-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin-bottom: 28px;
  text-align: left;
}
.ig-locked-feature-item {
  display: flex;
  gap: 14px;
  align-items: flex-start;
}
.ig-locked-feature-icon {
  font-size: 20px;
  width: 36px;
  height: 36px;
  background: #fff;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 2px 8px rgba(0,0,0,0.03);
  flex-shrink: 0;
}
.ig-locked-feature-text strong {
  display: block;
  font-size: 13px;
  color: #1a1a1a;
  margin-bottom: 2px;
}
.ig-locked-feature-text p {
  font-size: 11.5px;
  color: #6d7175;
  line-height: 1.4;
}
.ig-locked-plans-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
  margin-bottom: 28px;
}
.ig-locked-plan-card {
  border: 1px solid rgba(226, 232, 240, 0.8);
  border-radius: 16px;
  padding: 16px;
  position: relative;
  background: rgba(250, 250, 250, 0.5);
  box-shadow: inset 0 1px 2px rgba(0,0,0,0.01);
}
.ig-locked-plan-card.target {
  border: 1.5px solid #dc2743;
  background: linear-gradient(135deg, rgba(255,253,245,0.7), rgba(254,242,242,0.7));
  box-shadow: 0 4px 12px rgba(220,39,67,0.05);
}
.plan-pill {
  position: absolute;
  top: -10px;
  left: 14px;
  font-size: 8px;
  font-weight: 800;
  padding: 3px 8px;
  border-radius: 999px;
  text-transform: uppercase;
  background: #e2e8f0;
  color: #475569;
  letter-spacing: 0.5px;
}
.plan-pill.premium {
  background: linear-gradient(45deg, #e6683c, #dc2743);
  color: #fff;
}
.ig-locked-plan-card h4 {
  font-size: 13px;
  font-weight: 700;
  margin-top: 4px;
  margin-bottom: 3px;
  color: #1a1a1a;
}
.ig-locked-plan-card p {
  font-size: 11px;
  color: #6d7175;
}
.ig-btn-locked-action {
  width: 100%;
  padding: 14px;
  font-size: 15px;
  border-radius: 14px;
  background: linear-gradient(45deg, #e6683c, #dc2743, #bc1888);
  box-shadow: 0 8px 24px rgba(220,39,67,0.25);
  transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
}
.ig-btn-locked-action:hover {
  transform: translateY(-2px) scale(1.01);
  box-shadow: 0 12px 30px rgba(220,39,67,0.35);
}
.ig-locked-video-col {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.ig-video-wrapper-locked {
  position: relative;
  padding-bottom: 56.25%; /* 16:9 ratio */
  height: 0;
  overflow: hidden;
  border-radius: 20px;
  box-shadow: 0 12px 36px rgba(0,0,0,0.08);
  border: 1.5px solid rgba(255, 255, 255, 0.8);
  background: #000;
}
.ig-video-wrapper-locked iframe {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  border: 0;
}
.ig-video-caption-locked {
  font-size: 11.5px;
  color: #6d7175;
  text-align: center;
  font-weight: 600;
  background: rgba(255,255,255,0.6);
  padding: 6px 12px;
  border-radius: 999px;
  width: fit-content;
  margin: 0 auto;
  border: 1px solid rgba(0,0,0,0.04);
}
@media (max-width: 820px) {
  .ig-locked-grid {
    grid-template-columns: 1fr;
    gap: 24px;
  }
  .ig-premium-locked-dashboard {
    padding: 24px;
  }
}

/* Video Section styles (for premium users at page bottom) */
.ig-video-section {
  margin: 40px auto 0;
  padding: 20px;
  background: #fff;
  border: 1.5px solid #ebebeb;
  border-radius: 20px;
  box-shadow: 0 4px 20px rgba(0,0,0,0.02);
  width: 100%;
  max-width: 560px;
  text-align: center;
}
.ig-video-title {
  font-size: 16px;
  font-weight: 800;
  margin-bottom: 6px;
  color: #1a1a1a;
  letter-spacing: -0.3px;
}
.ig-video-desc {
  font-size: 12px;
  color: #6d7175;
  margin-bottom: 16px;
  line-height: 1.5;
}
.ig-video-wrapper {
  position: relative;
  padding-bottom: 56.25%; /* 16:9 ratio */
  height: 0;
  overflow: hidden;
  border-radius: 14px;
  box-shadow: 0 8px 24px rgba(0,0,0,0.08);
}
.ig-video-wrapper iframe {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  border: 0;
}
.ig-btn-group {
  flex-wrap: nowrap;
}
`;

function PremiumLockScreen({
  title,
  featureName,
  description,
  onUpgrade,
  priceText = "$9",
  subText = "Includes all premium templates & advanced widgets",
  btnText = "Upgrade to Prime Section Hub Plus",
  hintText = "7-day free trial · Cancel anytime"
}: {
  title: string;
  featureName: string;
  description: string;
  onUpgrade: () => void;
  priceText?: string;
  subText?: string;
  btnText?: string;
  hintText?: string;
}) {
  return (
    <div className="pls-container animate-fade">
      <div className="pls-card">
        <div className="pls-badge"> {title}</div>
        <h2 className="pls-title">Unlock {featureName}</h2>
        <p className="pls-desc">{description}</p>
        <div className="pls-price-box">
          <div className="pls-price">{priceText}</div>
          <p className="pls-price-sub">{subText}</p>
        </div>
        <button type="button" className="pls-btn" onClick={onUpgrade}>
          {btnText}
        </button>
        {hintText && <p className="pls-hint">{hintText}</p>}
      </div>
    </div>
  );
}

const PREMIUM_LOCK_CSS = `
.pls-container {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 80px 24px;
  min-height: calc(100vh - 120px);
  background: #f6f6f7;
}
.pls-card {
  background: rgba(255, 255, 255, 0.95);
  backdrop-filter: blur(20px);
  border: 1.5px solid rgba(0, 0, 0, 0.08);
  border-radius: 28px;
  padding: 48px 36px;
  max-width: 480px;
  width: 100%;
  text-align: center;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.04);
  animation: plsFadeIn 0.5s ease;
}
@keyframes plsFadeIn { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: translateY(0); } }
.pls-badge {
  display: inline-flex;
  padding: 6px 14px;
  border-radius: 99px;
  background: #f3e8ff;
  color: #6d28d9;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.5px;
  margin-bottom: 20px;
  text-transform: uppercase;
}
.pls-title {
  font-size: 26px;
  font-weight: 800;
  color: #121212;
  margin-bottom: 12px;
  letter-spacing: -0.6px;
}
.pls-desc {
  font-size: 14px;
  color: #475569;
  line-height: 1.65;
  margin-bottom: 30px;
}
.pls-price-box {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 20px;
  padding: 20px;
  margin-bottom: 30px;
}
.pls-price {
  font-size: 32px;
  font-weight: 800;
  color: #121212;
}
.pls-mo {
  font-size: 14px;
  font-weight: 500;
  color: #64748b;
}
.pls-price-sub {
  font-size: 12px;
  color: #64748b;
  margin-top: 6px;
}
.pls-btn {
  width: 100%;
  padding: 14px;
  border-radius: 12px;
  background: #202223;
  color: #ffffff;
  border: none;
  font-size: 15px;
  font-weight: 700;
  cursor: pointer;
  box-shadow: 0 4px 14px rgba(32, 34, 35, 0.15);
  transition: all 0.2s ease;
}
.pls-btn:hover {
  background: #121212;
  transform: translateY(-1px);
  box-shadow: 0 6px 20px rgba(32, 34, 35, 0.25);
}
.pls-hint {
  font-size: 12px;
  color: #64748b;
  margin-top: 14px;
}
`;

export const shouldRevalidate = ({ formMethod, actionResult, defaultShouldRevalidate }: any) => {
  if (formMethod && formMethod !== "GET") return true;
  if (actionResult) return true;
  return defaultShouldRevalidate;
};

