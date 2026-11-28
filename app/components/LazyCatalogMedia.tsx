import React, { useCallback, useEffect, useRef, useState } from "react";

const loadedMediaCache = new Set<string>();

/** Hard safety only. Every on-screen card can play; this stops a huge monitor from decoding 20+ videos. */
const MAX_ACTIVE_VIDEOS = 12;

type VideoSlot = {
  id: number;
  intersecting: boolean;
  allowed: boolean;
  setAllowed: (next: boolean) => void;
};

let slotSeq = 0;
const videoSlots: VideoSlot[] = [];

function reconcileVideoSlots() {
  const intersecting = videoSlots.filter((s) => s.intersecting);
  const keep = intersecting.filter((s) => s.allowed).slice(0, MAX_ACTIVE_VIDEOS);
  const keepSet = new Set(keep);
  for (const slot of intersecting) {
    if (keepSet.size >= MAX_ACTIVE_VIDEOS) break;
    keepSet.add(slot);
  }
  for (const slot of videoSlots) {
    const next = keepSet.has(slot);
    if (slot.allowed !== next) {
      slot.allowed = next;
      slot.setAllowed(next);
    }
  }
}

function useCatalogVideoSlot() {
  const [allowed, setAllowed] = useState(false);
  const slotRef = useRef<VideoSlot | null>(null);

  useEffect(() => {
    const slot: VideoSlot = {
      id: ++slotSeq,
      intersecting: false,
      allowed: false,
      setAllowed,
    };
    slotRef.current = slot;
    videoSlots.push(slot);
    return () => {
      const idx = videoSlots.indexOf(slot);
      if (idx >= 0) videoSlots.splice(idx, 1);
      slotRef.current = null;
      reconcileVideoSlots();
    };
  }, []);

  const setIntersecting = useCallback((next: boolean) => {
    const slot = slotRef.current;
    if (!slot || slot.intersecting === next) return;
    slot.intersecting = next;
    reconcileVideoSlots();
  }, []);

  return { allowed, setIntersecting };
}

let skeletonCssInjected = false;
function ensureCatalogSkeletonCss() {
  if (skeletonCssInjected || typeof document === "undefined") return;
  skeletonCssInjected = true;
  const style = document.createElement("style");
  style.setAttribute("data-lazy-catalog-media", "true");
  style.textContent = `
    @keyframes scSpin { to { transform: rotate(360deg); } }
    @keyframes scShimmer {
      0% { background-position: -200% 0; }
      100% { background-position: 200% 0; }
    }
  `;
  document.head.appendChild(style);
}

function CatalogSkeleton({ label, showSpinner = true }: { label: string; showSpinner?: boolean }) {
  useEffect(() => {
    ensureCatalogSkeletonCss();
  }, []);

  return (
    <div
      className="sc-skeleton"
      style={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
        background: "linear-gradient(90deg, #f3f4f6 0%, #e5e7eb 25%, #f8fafc 50%, #e5e7eb 75%, #f3f4f6 100%)",
        backgroundSize: "250% 100%",
        animation: "scShimmer 1.5s ease-in-out infinite",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: 18,
        textAlign: "center",
        zIndex: 2,
        pointerEvents: "none",
      }}
    >
      {showSpinner ? (
        <div
          className="sc-skeleton-spinner"
          style={{
            width: 26,
            height: 26,
            border: "2.5px solid rgba(0, 0, 0, 0.08)",
            borderTopColor: "#202223",
            borderRadius: "50%",
            animation: "scSpin 0.75s linear infinite",
            marginBottom: 10,
          }}
        />
      ) : null}
      <span
        className="sc-skeleton-text"
        style={{
          fontSize: 13,
          fontWeight: 600,
          color: "#4b5563",
          maxWidth: "85%",
          lineHeight: 1.35,
        }}
      >
        {label}
      </span>
    </div>
  );
}

function unloadVideo(el: HTMLVideoElement | null) {
  if (!el) return;
  try {
    el.pause();
    el.removeAttribute("src");
    el.src = "";
    el.load();
  } catch {
    // Ignore abort errors from tearing down the stream.
  }
}

export function AutoSlideshowPreview({ images, alt }: { images: string[]; alt: string }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting && entry.intersectionRatio >= 0.15),
      { rootMargin: "0px", threshold: [0, 0.15, 0.35, 1] }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!inView || images.length < 2) return;
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % images.length);
    }, 2000);
    return () => window.clearInterval(timer);
  }, [inView, images.length]);

  const current = images[index] || images[0];

  return (
    <div ref={containerRef} style={{ position: "relative", width: "100%", height: "100%", overflow: "hidden" }}>
      {inView && current ? (
        <LazyMediaImage src={current} alt={alt} sectionName={alt} />
      ) : (
        <CatalogSkeleton label={alt} />
      )}
    </div>
  );
}

export function LazyYoutubeEmbed({
  src,
  title,
}: {
  src: string;
  title: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const { allowed, setIntersecting } = useCatalogVideoSlot();

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setIntersecting(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => setIntersecting(entry.isIntersecting && entry.intersectionRatio >= 0.15),
      { rootMargin: "0px", threshold: [0, 0.15, 0.35, 1] }
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      setIntersecting(false);
    };
  }, [setIntersecting]);

  return (
    <div ref={containerRef} style={{ width: "100%", height: "100%", minHeight: "240px", background: "#f8fafc" }}>
      {allowed ? (
        <iframe
          src={src}
          title={title}
          frameBorder="0"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          className="sc-thumb-img"
          style={{ width: "100%", height: "100%", minHeight: "240px", border: "none" }}
        />
      ) : (
        <CatalogSkeleton label={title} />
      )}
    </div>
  );
}

/**
 * Viewport-only catalog video:
 * Plays every video currently on screen (up to 12). Scroll away → unload. Scroll back → autoplay.
 */
export function LazyVideo({
  src,
  poster,
  sectionName,
  style,
  priority = false,
}: {
  src: string;
  poster?: string;
  sectionName?: string;
  style?: React.CSSProperties;
  priority?: boolean;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const playPromiseRef = useRef<Promise<void> | null>(null);
  const { allowed, setIntersecting } = useCatalogVideoSlot();
  const [isLoaded, setIsLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [inView, setInView] = useState(false);

  const displayName = sectionName || "Section Preview";

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setInView(true);
      setIntersecting(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        const visible = entry.isIntersecting && entry.intersectionRatio >= 0.15;
        setInView(visible);
        setIntersecting(visible);
      },
      {
        rootMargin: "0px",
        threshold: [0, 0.15, 0.35, 0.6, 1],
      }
    );

    observer.observe(el);
    return () => {
      observer.disconnect();
      setInView(false);
      setIntersecting(false);
    };
  }, [priority, setIntersecting]);

  useEffect(() => {
    if (!allowed) {
      setIsLoaded(false);
      unloadVideo(videoRef.current);
    }
  }, [allowed]);

  const [videoEl, setVideoEl] = useState<HTMLVideoElement | null>(null);

  const setVideoNode = useCallback((node: HTMLVideoElement | null) => {
    if (videoRef.current && videoRef.current !== node) {
      unloadVideo(videoRef.current);
    }
    videoRef.current = node;
    setVideoEl(node);
    if (!node) return;
    node.muted = true;
    node.defaultMuted = true;
    node.playsInline = true;
  }, []);

  const handleFirstFrame = useCallback(() => {
    loadedMediaCache.add(src);
    setIsLoaded(true);
  }, [src]);

  useEffect(() => {
    if (!allowed || !videoEl) return;
    videoEl.muted = true;
    videoEl.defaultMuted = true;
    videoEl.playsInline = true;
    try {
      const p = videoEl.play();
      if (p !== undefined) {
        playPromiseRef.current = p;
        p.then(() => {
          playPromiseRef.current = null;
        }).catch(() => {
          playPromiseRef.current = null;
        });
      }
    } catch {
      // Autoplay can be blocked; poster/skeleton stays until user interaction.
    }
    return () => {
      const el = videoEl;
      if (playPromiseRef.current) {
        playPromiseRef.current.catch(() => {}).finally(() => unloadVideo(el));
        playPromiseRef.current = null;
      } else {
        unloadVideo(el);
      }
    };
  }, [allowed, src, videoEl]);

  return (
    <div
      ref={containerRef}
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        overflow: "hidden",
        background: "#f8fafc",
        ...style,
      }}
    >
      {!isLoaded && !hasError && (
        <CatalogSkeleton label={displayName} showSpinner={Boolean(inView && allowed)} />
      )}

      {hasError && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            background: "#f8fafc",
            color: "#64748b",
            padding: "16px",
            textAlign: "center",
            gap: "8px",
            zIndex: 2,
          }}
        >
          <span style={{ fontSize: "12px", fontWeight: 600 }}>{displayName}</span>
        </div>
      )}

      {poster && (
        <LazyMediaImage
          src={poster}
          alt={displayName}
          sectionName={displayName}
          priority={priority}
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            objectFit: (style?.objectFit as React.CSSProperties["objectFit"]) || "cover",
            zIndex: 1,
          }}
        />
      )}

      {allowed && !hasError && (
        <video
          key={src}
          ref={setVideoNode}
          src={src}
          poster={poster}
          preload="none"
          loop
          muted
          playsInline
          disablePictureInPicture
          className="sc-thumb-img"
          onPlaying={handleFirstFrame}
          onTimeUpdate={(e) => {
            if ((e.currentTarget as HTMLVideoElement).currentTime > 0.05) {
              handleFirstFrame();
            }
          }}
          onError={() => {
            setHasError(true);
            setIsLoaded(true);
          }}
          style={{
            width: "100%",
            height: "100%",
            objectFit: (style?.objectFit as React.CSSProperties["objectFit"]) || "cover",
            display: "block",
            opacity: isLoaded ? 1 : 0,
            transition: "opacity 0.2s ease-in-out",
            backgroundColor: "#f8fafc",
            zIndex: 1,
            ...style,
          }}
        />
      )}
    </div>
  );
}

export function LazyMediaImage({
  src,
  alt,
  sectionName,
  style,
  className = "sc-thumb-img",
  priority = false,
}: {
  src: string;
  alt: string;
  sectionName?: string;
  style?: React.CSSProperties;
  className?: string;
  priority?: boolean;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isInView, setIsInView] = useState(false);
  const [isLoaded, setIsLoaded] = useState(() => loadedMediaCache.has(src));
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
    setIsLoaded(loadedMediaCache.has(src));
  }, [src]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setIsInView(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsInView(entry.isIntersecting && entry.intersectionRatio >= 0.15);
      },
      { rootMargin: "0px", threshold: [0, 0.15, 0.35, 1] }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [priority, src]);

  useEffect(() => {
    if (!isInView || isLoaded || hasError) return;
    const timer = window.setTimeout(() => {
      setIsLoaded(true);
    }, 8000);
    return () => window.clearTimeout(timer);
  }, [isInView, isLoaded, hasError]);

  const displayName = sectionName || (alt && alt !== "poster" ? alt : "Section Preview");

  if (hasError || !src) {
    return (
      <div
        style={{
          width: "100%",
          height: "100%",
          background: "#f8fafc",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: "16px",
          textAlign: "center",
        }}
      >
        <span
          style={{
            fontSize: "12px",
            color: "#94a3b8",
            fontWeight: 500,
            maxWidth: "88%",
            lineHeight: 1.4,
          }}
        >
          {displayName}
        </span>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        overflow: "hidden",
        background: "#f8fafc",
        ...style,
      }}
    >
      {!isLoaded && (
        <CatalogSkeleton label={displayName} />
      )}
      {isInView && (
        <img
          src={src}
          alt={displayName}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          className={className}
          onLoad={() => {
            setIsLoaded(true);
            loadedMediaCache.add(src);
          }}
          onError={() => setHasError(true)}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
            opacity: isLoaded ? 1 : 0,
            transition: "opacity 0.25s ease-in-out",
            display: "block",
            zIndex: 1,
            ...style,
          }}
        />
      )}
    </div>
  );
}
