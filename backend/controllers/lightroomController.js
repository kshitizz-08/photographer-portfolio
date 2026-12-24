/**
 * controllers/lightroomController.js
 * ─────────────────────────────────────────────────────────────────────────────
 * Resolves Adobe Lightroom shared gallery links (adobe.ly/… or
 * lightroom.adobe.com/shares/…) into accessible photo rendition URLs
 * for preview and import in the admin panel.
 *
 * Strategy (tried in order):
 *   A. Direct Adobe Photos shares API: GET photos.adobe.io/v2/shares/<shareId>/assets
 *   B. HTML parse of window.SharesConfig, then GET photos.adobe.io/v2/<assetsHref>
 *   C. OG image meta tag fallback (single cover photo)
 */

import dns from "node:dns";

// Ensure IPv4 is prioritised for outbound calls on Windows to avoid 5-second IPv6 timeouts
try {
  dns.setDefaultResultOrder("ipv4first");
} catch {}

const PREFERRED_RENDITION_SIZES = [
  "/rels/rendition_type/2048",
  "/rels/rendition_type/1280",
  "/rels/rendition_type/640",
  "/rels/rendition_type/thumbnail2x",
];

const OUTBOUND_TIMEOUT_MS = 8000;
const MAX_LIGHTROOM_PHOTOS = 50;

const ADOBE_API_HEADERS = {
  Origin: "https://lightroom.adobe.com",
  "X-Client-Id": "lightroom-web",
  "X-Api-Key": "lightroom-web",
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
  Accept: "application/json, text/plain, */*",
};

const BROWSER_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
  Accept:
    "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
  "Accept-Language": "en-US,en;q=0.9",
};

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Strip Adobe's anti-CSRF while(1){} prefix then JSON.parse */
function adobeJsonParse(rawText) {
  const clean = rawText.replace(/^while\s*\([^)]*\)\s*\{?\s*\}?;?\s*/i, "").trim();
  return JSON.parse(clean);
}

/**
 * Fetch with timeout helper.
 * Returns { ok, status, text() } like fetch, throws on network error or timeout.
 */
async function fetchWithTimeout(url, options = {}, timeoutMs = OUTBOUND_TIMEOUT_MS) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: ctrl.signal });
    clearTimeout(timer);
    return res;
  } catch (err) {
    clearTimeout(timer);
    if (err.name === "AbortError") {
      throw Object.assign(new Error("Request timed out"), { status: 504 });
    }
    throw err;
  }
}

/**
 * Robust JSON extractor from embedded JavaScript object in HTML.
 * Tracks matching bracket depth to handle nested objects.
 */
function extractJsonFromPrefix(text, prefix) {
  const idx = text.indexOf(prefix);
  if (idx === -1) return null;
  const start = text.indexOf("{", idx + prefix.length);
  if (start === -1) return null;

  let depth = 0;
  for (let i = start; i < text.length; i++) {
    if (text[i] === "{") depth++;
    else if (text[i] === "}") {
      depth--;
      if (depth === 0) {
        try {
          return JSON.parse(text.substring(start, i + 1));
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}

/**
 * Follows HTTP redirects for short URLs (adobe.ly → lightroom.adobe.com/shares/...)
 */
async function resolveShortUrl(url, maxRedirects = 8) {
  let current = url;

  for (let i = 0; i < maxRedirects; i++) {
    let res;
    try {
      res = await fetchWithTimeout(
        current,
        { method: "GET", redirect: "manual", headers: BROWSER_HEADERS },
        OUTBOUND_TIMEOUT_MS
      );
    } catch (err) {
      console.error(`[Lightroom] Redirect fetch failed for ${current}:`, err.message);
      if (err.status === 504) {
        throw Object.assign(
          new Error("Request to resolve short URL timed out."),
          { status: 504 }
        );
      }
      throw Object.assign(
        new Error(
          `Could not resolve short link: ${err.message}. Try copying the full URL from the browser address bar.`
        ),
        { status: 502 }
      );
    }

    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get("location");
      if (!location) break;
      try {
        current = new URL(location, current).href;
        console.log(`[Lightroom] Redirect step ${i + 1} → ${current}`);
      } catch {
        break;
      }
      if (current.includes("lightroom.adobe.com/shares/")) return current;
      continue;
    }

    // HTML meta-refresh / JS redirect check
    if (res.status === 200 && current.includes("adobe.ly")) {
      try {
        const text = await res.text();
        const metaMatch = text.match(/content=["']\d+;\s*url=([^"']+)["']/i);
        const hrefMatch =
          text.match(/window\.location(?:\.href)?\s*=\s*["']([^"']+)["']/i) ||
          text.match(/<a\s+[^>]*href=["'](https?:\/\/[^"']+)["']/i);
        const target = metaMatch ? metaMatch[1] : hrefMatch ? hrefMatch[1] : null;
        if (target) {
          current = new URL(target, current).href;
          console.log(`[Lightroom] HTML redirect found → ${current}`);
          if (current.includes("lightroom.adobe.com/shares/")) return current;
        }
      } catch {}
    }

    break;
  }

  return current;
}

/** Extracts Lightroom share ID from any variant of Lightroom URL. */
function extractShareId(resolvedUrl) {
  try {
    const parsed = new URL(resolvedUrl);
    if (!parsed.hostname.toLowerCase().includes("lightroom.adobe.com")) return null;
    const match = parsed.pathname.match(/^\/shares\/([a-zA-Z0-9_-]+)/);
    return match ? match[1] : null;
  } catch {
    return null;
  }
}

/**
 * Builds the photo list from an Adobe assets API response.
 * Works for both /shares/<id>/assets and /spaces/.../albums/.../assets responses.
 */
function extractPhotosFromAssetsResponse(assetsData, spaceId) {
  const resources = assetsData.resources || assetsData.assets || [];
  const photos = [];

  for (const item of resources) {
    if (photos.length >= MAX_LIGHTROOM_PHOTOS) break;

    // Some endpoints wrap in { asset: … }, others return directly
    const asset = item.asset || item;
    if (!asset || !asset.links) continue;

    const links = asset.links || {};
    let renditionLink = null;
    let renditionLabel = "2048";

    for (const sizeKey of PREFERRED_RENDITION_SIZES) {
      if (links[sizeKey]?.href) {
        renditionLink = links[sizeKey].href;
        renditionLabel = sizeKey.split("/").pop();
        break;
      }
    }

    if (!renditionLink) continue;

    // Build direct rendition URL
    // renditionLink may be absolute or relative: "spaces/<spaceId>/assets/<assetId>/renditions/..."
    let directImageUrl;
    if (renditionLink.startsWith("http")) {
      directImageUrl = renditionLink;
    } else if (spaceId) {
      directImageUrl = `https://lightroom.adobe.com/v2/spaces/${spaceId}/${renditionLink}`;
    } else {
      directImageUrl = `https://lightroom.adobe.com/v2/${renditionLink}`;
    }

    photos.push({
      index: photos.length,
      renditionUrl: directImageUrl,
      renditionLabel,
      width:
        asset.payload?.develop?.croppedWidth ||
        asset.payload?.importSource?.originalWidth ||
        null,
      height:
        asset.payload?.develop?.croppedHeight ||
        asset.payload?.importSource?.originalHeight ||
        null,
      fileName: asset.payload?.importSource?.fileName || null,
      captureDate:
        asset.payload?.captureDate || asset.payload?.importSource?.captureDate || null,
      assetId: asset.id || null,
    });
  }

  return photos;
}

// ── Strategy A: Direct shares assets API ──────────────────────────────────────
async function trySharesAssetsApi(shareId, refUrl) {
  // Try the public endpoint that the Lightroom web app itself calls
  const candidateUrls = [
    `https://photos.adobe.io/v2/shares/${shareId}/assets?limit=200`,
    `https://photos.adobe.io/v2/shares/${shareId}`,
  ];

  for (const url of candidateUrls) {
    try {
      console.log(`[Lightroom] Strategy A: trying ${url}`);
      const res = await fetchWithTimeout(
        url,
        {
          method: "GET",
          headers: {
            ...ADOBE_API_HEADERS,
            Referer: refUrl,
          },
        },
        OUTBOUND_TIMEOUT_MS
      );

      if (!res.ok) {
        console.log(`[Lightroom] Strategy A: ${url} → HTTP ${res.status}`);
        continue;
      }

      const rawText = await res.text();
      const data = adobeJsonParse(rawText);

      // /shares/<id>/assets returns { resources: [...] }
      // /shares/<id> returns { share: { ... }, space: { id }, resources: [...] }
      const spaceId = data?.share?.spaceId || data?.space?.id || null;
      const photos = extractPhotosFromAssetsResponse(data, spaceId);
      const albumName = data?.share?.albumName || data?.share?.name || "";

      if (photos.length > 0) {
        console.log(`[Lightroom] Strategy A succeeded: ${photos.length} photos via ${url}`);
        return { photos, albumName, spaceId };
      }
    } catch (err) {
      console.warn(`[Lightroom] Strategy A error for ${url}:`, err.message);
    }
  }

  return null;
}

// ── Strategy B: HTML parse of window.SharesConfig ─────────────────────────────
async function tryHtmlParse(shareId, cleanCanonicalUrl) {
  let html = "";
  try {
    const res = await fetchWithTimeout(
      cleanCanonicalUrl,
      { method: "GET", headers: BROWSER_HEADERS },
      OUTBOUND_TIMEOUT_MS
    );
    if (!res.ok) {
      console.warn(`[Lightroom] Strategy B: share page returned HTTP ${res.status}`);
      return null;
    }
    html = await res.text();
  } catch (err) {
    console.warn(`[Lightroom] Strategy B: share page fetch failed:`, err.message);
    return null;
  }

  const spaceAttributes = extractJsonFromPrefix(html, "spaceAttributes:");
  if (!spaceAttributes || !Array.isArray(spaceAttributes.resources) || spaceAttributes.resources.length === 0) {
    console.log(`[Lightroom] Strategy B: spaceAttributes not found in HTML`);
    return { html, photos: [], albumName: "", spaceId: null };
  }

  const spaceId = spaceAttributes.id;
  const album = spaceAttributes.resources[0];
  const albumName = album.payload?.name || "";
  const assetsRelHref = album.links?.["/rels/space_album_images_videos"]?.href;

  console.log(`[Lightroom] Strategy B: album "${albumName}" in space "${spaceId}"`);

  if (!assetsRelHref) {
    console.log(`[Lightroom] Strategy B: no assetsRelHref found`);
    return { html, photos: [], albumName, spaceId };
  }

  const assetsUrl = `https://photos.adobe.io/v2/${assetsRelHref}`;
  console.log(`[Lightroom] Strategy B: fetching assets from ${assetsUrl}`);

  try {
    const assetsRes = await fetchWithTimeout(
      assetsUrl,
      {
        method: "GET",
        headers: {
          ...ADOBE_API_HEADERS,
          Referer: cleanCanonicalUrl,
        },
      },
      OUTBOUND_TIMEOUT_MS
    );

    if (!assetsRes.ok) {
      console.warn(`[Lightroom] Strategy B: assets API returned HTTP ${assetsRes.status}`);
      return { html, photos: [], albumName, spaceId };
    }

    const rawText = await assetsRes.text();
    const assetsData = adobeJsonParse(rawText);
    const photos = extractPhotosFromAssetsResponse(assetsData, spaceId);

    console.log(`[Lightroom] Strategy B: extracted ${photos.length} photos`);
    return { html, photos, albumName, spaceId };
  } catch (err) {
    console.warn(`[Lightroom] Strategy B: assets fetch error:`, err.message);
    return { html, photos: [], albumName, spaceId };
  }
}

// ── Main resolver ─────────────────────────────────────────────────────────────

/**
 * Core resolver: takes a Lightroom URL and returns all photos from the gallery.
 */
export async function resolveLightroomInternal(rawUrl) {
  const trimmed = (rawUrl || "").trim();
  if (!trimmed) {
    throw Object.assign(new Error("A Lightroom share URL is required."), { status: 400 });
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw Object.assign(new Error("The provided value is not a valid URL."), { status: 400 });
  }

  const hostname = parsed.hostname.toLowerCase();
  const isAdobeLy = hostname === "adobe.ly";
  const isLightroomShare =
    hostname === "lightroom.adobe.com" && parsed.pathname.startsWith("/shares/");

  if (!isAdobeLy && !isLightroomShare) {
    throw Object.assign(
      new Error("URL must be an adobe.ly link or a lightroom.adobe.com/shares/… link."),
      { status: 400 }
    );
  }

  // Follow short URL redirect if needed
  let canonicalUrl = trimmed;
  if (isAdobeLy) {
    console.log(`[Lightroom] Resolving adobe.ly short URL: ${trimmed}`);
    canonicalUrl = await resolveShortUrl(trimmed);
    console.log(`[Lightroom] Resolved to: ${canonicalUrl}`);
  }

  const shareId = extractShareId(canonicalUrl);
  if (!shareId) {
    throw Object.assign(
      new Error(
        `Could not extract Lightroom share ID from "${canonicalUrl}". Please paste the full URL from your browser address bar.`
      ),
      { status: 400 }
    );
  }
  console.log(`[Lightroom] Share ID: "${shareId}"`);

  const cleanCanonicalUrl = `https://lightroom.adobe.com/shares/${shareId}`;

  // ── Strategy A: Direct shares assets API ──────────────────────────────────
  const strategyA = await trySharesAssetsApi(shareId, cleanCanonicalUrl);
  if (strategyA && strategyA.photos.length > 0) {
    return {
      success: true,
      shareId,
      shareUrl: cleanCanonicalUrl,
      albumName: strategyA.albumName,
      totalInAlbum: strategyA.photos.length,
      totalAssets: strategyA.photos.length,
      photos: strategyA.photos,
      warning:
        "Adobe Lightroom photo links are time-limited by Adobe. If an image expires in the future, you can easily re-import it.",
    };
  }

  // ── Strategy B: HTML parse + album assets API ──────────────────────────────
  const strategyB = await tryHtmlParse(shareId, cleanCanonicalUrl);
  if (strategyB && strategyB.photos.length > 0) {
    return {
      success: true,
      shareId,
      shareUrl: cleanCanonicalUrl,
      albumName: strategyB.albumName,
      totalInAlbum: strategyB.photos.length,
      totalAssets: strategyB.photos.length,
      photos: strategyB.photos,
      warning:
        "Adobe Lightroom photo links are time-limited by Adobe. If an image expires in the future, you can easily re-import it.",
    };
  }

  // ── Strategy C: OG image fallback ─────────────────────────────────────────
  const html = strategyB?.html || "";
  console.log(`[Lightroom] Both strategies failed — trying OG image fallback`);

  const ogImageMatch =
    html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) ||
    html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i);

  if (ogImageMatch?.[1]) {
    return {
      success: true,
      shareId,
      shareUrl: cleanCanonicalUrl,
      albumName: "",
      totalInAlbum: 1,
      totalAssets: 1,
      photos: [
        {
          index: 0,
          renditionUrl: ogImageMatch[1],
          renditionLabel: "public-cover",
          width: null,
          height: null,
          captureDate: null,
          assetId: null,
        },
      ],
      warning:
        "Only the cover photo could be retrieved. For the full album, make sure the share is set to 'Anyone with the link can view' in Lightroom.",
    };
  }

  // Nothing worked
  return {
    success: true,
    shareId,
    shareUrl: cleanCanonicalUrl,
    albumName: "",
    photos: [],
    message:
      "The gallery is accessible but no photo files could be extracted. Make sure the album is shared with 'Anyone with the link can view' in Lightroom.",
  };
}

// ── Convenience helpers ───────────────────────────────────────────────────────

/**
 * Auto-resolves any Lightroom share URL into its first direct image rendition URL.
 * Returns the original URL unchanged if resolution fails.
 */
export async function resolveLightroomToDirectUrl(url) {
  if (!url || typeof url !== "string") return url;
  const trimmed = url.trim();
  const isLightroom =
    trimmed.startsWith("https://adobe.ly/") ||
    trimmed.startsWith("http://adobe.ly/") ||
    (trimmed.includes("lightroom.adobe.com") && trimmed.includes("/shares/"));
  if (!isLightroom) return trimmed;

  try {
    const data = await resolveLightroomInternal(trimmed);
    if (data?.photos?.[0]?.renditionUrl) {
      console.log(
        `[Lightroom Auto-Resolve] ${trimmed} → ${data.photos[0].renditionUrl.substring(0, 80)}…`
      );
      return data.photos[0].renditionUrl;
    }
  } catch (err) {
    console.warn(`[Lightroom Auto-Resolve] Failed for ${trimmed}:`, err.message);
  }
  return trimmed;
}

/**
 * POST /api/admin/lightroom/resolve
 */
export async function resolveLightroomGallery(req, res, next) {
  try {
    const rawUrl = (req.body?.url || "").trim();
    console.log(`\n[Lightroom] Resolve request: "${rawUrl}"`);

    const result = await resolveLightroomInternal(rawUrl);
    if (res.headersSent) return;
    return res.status(200).json(result);
  } catch (err) {
    console.error(`[Lightroom Error]:`, err.message);
    if (res.headersSent) return;
    if (err.status) {
      return res.status(err.status).json({
        success: false,
        error: err.status === 400 ? "bad_request" : "resolve_error",
        message: err.message,
      });
    }
    next(err);
  }
}
