import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  CheckCircle2,
  AlertTriangle,
  Loader2,
  RotateCcw,
  Images,
  ExternalLink,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import {
  validateImageUrl,
  resolveImageUrl,
  isLightroomShareUrl,
} from "../../utils/imageUrl";
import { resolveLightroomGallery } from "../../services/api";

/**
 * ImageInputPreview — Universal Image URL input with live preview.
 *
 * Supports:
 *  - Direct image URLs (.jpg, .png, .webp, etc.)
 *  - Google Drive share links
 *  - Dropbox, Imgur, Cloudinary, Unsplash
 *  - Adobe Lightroom shared gallery links (adobe.ly / lightroom.adobe.com/shares)
 *
 * For Lightroom galleries:
 *  1. Resolves gallery via backend proxy
 *  2. Displays photos in a visual grid
 *  3. Automatically selects photo #1 and propagates its direct CDN rendition URL to the form
 *  4. Clicking any other photo switches the selected rendition URL
 */
export default function ImageInputPreview({
  label = "Image URL *",
  value = "",
  onChange,
  savedValue = "",
  required = false,
  placeholder = "https://… or Google Drive link or adobe.ly/… Lightroom share",
  id,
  onLightroomPhotos,
  onImportAllPhotos,
}) {
  // ── Track Lightroom gallery link separately from resolved direct URL ────────
  const [lrGalleryUrl, setLrGalleryUrl] = useState(() =>
    isLightroomShareUrl(value) ? value : ""
  );

  // ── Standard URL state ─────────────────────────────────────────────────────
  const [loadStatus, setLoadStatus] = useState("idle");
  const [validationError, setValidationError] = useState(null);

  // ── Lightroom-specific state ───────────────────────────────────────────────
  const [lrState, setLrState] = useState("idle"); // idle|resolving|resolved|error
  const [lrError, setLrError] = useState(null);
  const [lrResult, setLrResult] = useState(null);
  const [lrPhotos, setLrPhotos] = useState([]);
  const [lrSelected, setLrSelected] = useState(null);
  const [lrExpanded, setLrExpanded] = useState(false);

  const lastLrUrl = useRef(null);

  const activeLrUrl = lrGalleryUrl || (isLightroomShareUrl(value) ? value : "");
  const isLightroom = Boolean(activeLrUrl);

  const trimmedValue = (value || "").trim();
  const resolvedUrl = resolveImageUrl(trimmedValue);
  const isGoogleDrive = !isLightroom && Boolean(
    trimmedValue &&
      (trimmedValue.includes("drive.google.com") ||
        trimmedValue.includes("docs.google.com"))
  );
  const isDropbox = !isLightroom && Boolean(
    trimmedValue && trimmedValue.includes("dropbox.com")
  );

  // ── Standard URL validation & preview loading ──────────────────────────────
  useEffect(() => {
    if (!trimmedValue || isLightroom) {
      setLoadStatus("idle");
      setValidationError(null);
      return;
    }

    const valResult = validateImageUrl(trimmedValue);
    if (!valResult.valid) {
      setValidationError(valResult.error);
      setLoadStatus("error");
      return;
    }

    setValidationError(null);
    setLoadStatus("loading");
  }, [trimmedValue, isLightroom]);

  // ── Lightroom gallery resolution ───────────────────────────────────────────
  const resolveLightroom = useCallback(
    async (url) => {
      if (!url || lastLrUrl.current === url) return;
      lastLrUrl.current = url;

      setLrState("resolving");
      setLrError(null);
      setLrResult(null);
      setLrPhotos([]);
      setLrSelected(null);

      try {
        const result = await resolveLightroomGallery(url);
        setLrResult(result);

        if (result.success && result.photos?.length > 0) {
          setLrPhotos(result.photos);
          setLrState("resolved");
          setLrSelected(0);

          // Auto-select first photo and propagate its direct rendition URL to the form
          const firstPhoto = result.photos[0];
          if (firstPhoto?.renditionUrl && onChange) {
            onChange({ target: { value: firstPhoto.renditionUrl } });
          }

          if (typeof onLightroomPhotos === "function") {
            onLightroomPhotos(result.photos);
          }
        } else if (result.success && result.photos?.length === 0) {
          setLrPhotos([]);
          setLrState("resolved");
          setLrError(
            result.message || "The gallery was found but contains no accessible photos."
          );
        } else {
          setLrState("error");
          setLrError(result.message || "Could not load gallery photos.");
        }
      } catch (err) {
        setLrState("error");
        const msg =
          err?.message?.includes("403") || err?.status === 403
            ? "This gallery is private. Enable public sharing in Lightroom first."
            : err?.message?.includes("404") || err?.status === 404
            ? "Gallery not found. It may have been deleted or the link is incorrect."
            : err?.message?.includes("504") || err?.status === 504
            ? "Adobe did not respond in time. Please try again."
            : err?.friendlyMessage || err?.message || "Failed to load gallery.";
        setLrError(msg);
        lastLrUrl.current = null;
      }
    },
    [onChange, onLightroomPhotos]
  );

  useEffect(() => {
    if (activeLrUrl) {
      resolveLightroom(activeLrUrl);
    }
  }, [activeLrUrl, resolveLightroom]);

  // ── Handlers ───────────────────────────────────────────────────────────────
  const handleInputChange = (e) => {
    const raw = e.target.value;
    if (isLightroomShareUrl(raw)) {
      setLrGalleryUrl(raw);
      lastLrUrl.current = null;
    } else {
      setLrGalleryUrl("");
      if (lrState !== "idle") {
        setLrState("idle");
        setLrError(null);
        setLrResult(null);
        setLrPhotos([]);
        setLrSelected(null);
        lastLrUrl.current = null;
      }
    }
    onChange?.(e);
  };

  const handleSelectLrPhoto = (photo) => {
    setLrSelected(photo.index);
    if (onChange) {
      onChange({ target: { value: photo.renditionUrl } });
    }
  };

  const handleRevert = () => {
    setLrGalleryUrl("");
    if (onChange && savedValue) {
      onChange({ target: { value: savedValue } });
    }
  };

  const displayInputValue = activeLrUrl || value || "";

  return (
    <div className="space-y-2">
      {label && (
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor={id}
            className="block text-xs font-semibold uppercase tracking-wider text-[var(--accent-text)]"
          >
            {label}
          </label>
          {savedValue && savedValue.trim() !== trimmedValue && (
            <button
              type="button"
              onClick={handleRevert}
              className="inline-flex items-center gap-1 text-[10px] text-[var(--text-subtle)] hover:text-[var(--accent-text)] transition-colors"
              title="Revert to saved image URL"
            >
              <RotateCcw size={10} />
              Revert
            </button>
          )}
        </div>
      )}

      {/* URL Input */}
      <div className="relative">
        <input
          id={id}
          type="text"
          required={required}
          placeholder={placeholder}
          value={displayInputValue}
          onChange={handleInputChange}
          className={`w-full px-3 py-2 bg-[var(--admin-input)] border rounded-lg text-xs text-[var(--text-primary)] placeholder:text-[var(--text-faint)] outline-none transition-colors ${
            validationError || loadStatus === "error"
              ? "border-red-500/60 focus:border-red-400"
              : isLightroom
              ? "border-orange-500/50 focus:border-orange-400"
              : "border-[var(--border-input)] focus:border-[#C4A882]"
          }`}
        />
      </div>

      {/* Helper text */}
      <p className="text-[11px] text-[var(--text-subtle)]">
        Supports direct links (.jpg, .png, .webp), Google Drive, Dropbox, Imgur,{" "}
        <span className="text-orange-600 dark:text-orange-400/90 font-medium">
          and Adobe Lightroom shared galleries (adobe.ly/…).
        </span>
      </p>

      {/* ── LIGHTROOM GALLERY MODE ─────────────────────────────────────────── */}
      {isLightroom && (
        <div className="rounded-lg bg-[var(--admin-surface-nested)] border border-orange-300 dark:border-orange-900/40 p-3 space-y-3">
          {/* Header */}
          <div className="flex items-center gap-2 text-orange-600 dark:text-orange-400">
            <Images size={15} />
            <span className="text-xs font-semibold">Adobe Lightroom Gallery</span>
            {lrResult?.shareUrl && (
              <a
                href={lrResult.shareUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="ml-auto text-[10px] text-orange-600/80 dark:text-orange-400/70 hover:text-orange-500 dark:hover:text-orange-300 flex items-center gap-1 transition-colors"
              >
                Open in browser <ExternalLink size={10} />
              </a>
            )}
          </div>

          {/* Resolving state */}
          {lrState === "resolving" && (
            <div className="flex items-center gap-2 text-[11px] text-[var(--accent-text)]">
              <Loader2 size={13} className="animate-spin shrink-0" />
              Connecting to Adobe and loading gallery photos…
            </div>
          )}

          {/* Error state */}
          {lrState === "error" && lrError && (
            <div className="text-[11px] text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/40 rounded p-2.5 space-y-1.5">
              <div className="flex items-center gap-1.5 font-medium">
                <AlertTriangle size={13} />
                Gallery could not be loaded
              </div>
              <p>{lrError}</p>
              <div className="text-[10px] text-red-600/80 dark:text-red-400/70 space-y-0.5">
                <p>• Make sure the gallery is set to <strong>"Anyone with the link can view"</strong> in Lightroom.</p>
                <p>• The link must not be expired or deleted.</p>
                <p>• Paste a fresh share link from Lightroom Web or mobile.</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  lastLrUrl.current = null;
                  resolveLightroom(activeLrUrl);
                }}
                className="text-[10px] text-red-700 dark:text-red-300 hover:underline mt-1"
              >
                Retry
              </button>
            </div>
          )}

          {/* Resolved — photos available */}
          {lrState === "resolved" && lrPhotos.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-emerald-700 dark:text-emerald-400 font-medium flex items-center gap-1.5">
                  <CheckCircle2 size={12} />
                  {lrPhotos.length} photo{lrPhotos.length !== 1 ? "s" : ""} found
                </span>
                <span className="text-[var(--text-subtle)]">
                  {lrPhotos.length > 1
                    ? "Click any photo to select it"
                    : "Photo auto-selected"}
                </span>
              </div>

              {/* Photo grid */}
              <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5">
                {(lrExpanded ? lrPhotos : lrPhotos.slice(0, 6)).map((photo) => (
                  <button
                    key={photo.index}
                    type="button"
                    onClick={() => handleSelectLrPhoto(photo)}
                    className={`relative aspect-square rounded overflow-hidden border-2 transition-all group ${
                      lrSelected === photo.index
                        ? "border-emerald-500 dark:border-emerald-400 ring-2 ring-emerald-500/40"
                        : "border-[var(--border-input)] hover:border-orange-500/50"
                    }`}
                    title={`Photo ${photo.index + 1}`}
                  >
                    <img
                      src={photo.renditionUrl}
                      alt={`Gallery photo ${photo.index + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        e.target.style.display = "none";
                        e.target.nextSibling?.classList.remove("hidden");
                      }}
                    />
                    <div className="hidden absolute inset-0 bg-[var(--bg-card)] flex items-center justify-center">
                      <AlertTriangle size={14} className="text-red-400/60" />
                    </div>

                    {/* Selected badge */}
                    {lrSelected === photo.index && (
                      <div className="absolute top-1 right-1 bg-emerald-400 rounded-full p-0.5 shadow">
                        <CheckCircle2 size={10} className="text-black" />
                      </div>
                    )}
                    {/* Photo index badge */}
                    <div className="absolute bottom-0 left-0 right-0 text-center text-[9px] text-white/90 bg-black/55 py-0.5">
                      #{photo.index + 1}
                    </div>
                  </button>
                ))}
              </div>

              {/* Show more toggle */}
              {lrPhotos.length > 6 && (
                <button
                  type="button"
                  onClick={() => setLrExpanded(!lrExpanded)}
                  className="w-full text-[11px] text-orange-600 dark:text-orange-400/70 hover:text-orange-500 dark:hover:text-orange-300 flex items-center justify-center gap-1 py-1 transition-colors"
                >
                  {lrExpanded ? (
                    <><ChevronUp size={12} /> Show less</>
                  ) : (
                    <><ChevronDown size={12} /> Show all {lrPhotos.length} photos</>
                  )}
                </button>
              )}

              {/* Selection confirmation */}
              <div className="text-[11px] text-emerald-700 dark:text-emerald-400/90 bg-emerald-50 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-900/40 rounded p-2 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 size={13} className="shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span>
                    Photo {lrSelected !== null ? lrSelected + 1 : 1} selected for this card.
                  </span>
                </div>
                {lrPhotos.length > 1 && onImportAllPhotos && (
                  <button
                    type="button"
                    onClick={() => onImportAllPhotos(lrPhotos, lrResult?.albumName)}
                    className="px-2.5 py-1 rounded bg-orange-600 hover:bg-orange-500 text-white font-medium text-[10px] shrink-0 transition-colors shadow flex items-center gap-1"
                  >
                    <span>⚡ Import {lrPhotos.length} Photos</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── STANDARD URL PREVIEW (non-Lightroom) ──────────────────────────── */}
      {!isLightroom && trimmedValue ? (
        <div className="rounded-lg bg-[var(--admin-surface-nested)] border border-[var(--admin-border-subtle)] p-2.5 flex flex-col gap-2">
          <div className="flex items-center gap-3">
            <div className="relative w-16 h-16 rounded overflow-hidden bg-[var(--bg-card)] shrink-0 border border-[var(--border-input)] flex items-center justify-center">
              {loadStatus === "loading" && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/50 z-10">
                  <Loader2 size={18} className="animate-spin text-[#C4A882]" />
                </div>
              )}

              {resolvedUrl && !validationError ? (
                <img
                  src={resolvedUrl}
                  alt="Preview"
                  referrerPolicy="no-referrer"
                  onLoad={() => setLoadStatus("loaded")}
                  onError={() => setLoadStatus("error")}
                  className={`w-full h-full object-cover transition-opacity duration-200 ${
                    loadStatus === "loaded" ? "opacity-100" : "opacity-0"
                  }`}
                />
              ) : null}

              {loadStatus === "error" && (
                <div className="w-full h-full flex items-center justify-center bg-red-50 dark:bg-red-950/20 text-red-600 dark:text-red-400">
                  <AlertTriangle size={20} />
                </div>
              )}
            </div>

            <div className="text-[11px] min-w-0 flex-1">
              {loadStatus === "loading" && (
                <span className="text-[var(--accent-text)] font-medium flex items-center gap-1.5">
                  <Loader2 size={12} className="animate-spin" /> Loading preview...
                </span>
              )}
              {loadStatus === "loaded" && (
                <span className="text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1.5">
                  <CheckCircle2 size={13} />
                  {isGoogleDrive ? "Google Drive image linked" : isDropbox ? "Dropbox image linked" : "Direct image linked"}
                </span>
              )}
              {loadStatus === "error" && (
                <span className="text-red-600 dark:text-red-400 font-medium flex items-center gap-1.5">
                  <AlertTriangle size={13} />
                  {validationError ? "Invalid URL format" : "Unable to display image"}
                </span>
              )}
              <p className="truncate text-[var(--text-faint)] mt-0.5" title={trimmedValue}>
                {trimmedValue}
              </p>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
