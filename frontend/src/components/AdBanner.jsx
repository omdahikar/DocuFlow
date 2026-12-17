import { useEffect, useRef, useState } from "react";
import "./AdBanner.css";

const ADSENSE_CLIENT =
  import.meta.env.VITE_ADSENSE_CLIENT_ID || "ca-pub-7804162911169489";

export const AD_SLOTS = {
  horizontal: import.meta.env.VITE_ADSENSE_SLOT_HORIZONTAL || "6000349711",
  square: import.meta.env.VITE_ADSENSE_SLOT_SQUARE || "6712822277",
};

/**
 * AdBanner — Official Google AdSense Display Unit
 * - Uses real responsive ad slots created in Google AdSense (ca-pub-7804162911169489).
 * - Only rendered on substantial publisher-content pages (Landing, Guides, and reference sections).
 * - Collapses cleanly whenever an ad unit reports data-ad-status="unfilled" so no blank placeholder boxes remain.
 */
export default function AdBanner({
  slot = AD_SLOTS.horizontal,
  format = "auto",
  responsive = true,
  style = {},
  variant = "horizontal",
}) {
  const adRef = useRef(null);
  const pushedRef = useRef(false);
  const [unfilled, setUnfilled] = useState(false);

  const isValidSlot = Boolean(slot && /^\d{8,14}$/.test(slot));

  useEffect(() => {
    const el = adRef.current;
    if (!el || !isValidSlot) return;

    const observer = new MutationObserver(() => {
      const status = el.getAttribute("data-ad-status");
      if (status === "unfilled") {
        setUnfilled(true);
      } else if (status === "filled") {
        setUnfilled(false);
      }
    });
    observer.observe(el, { attributes: true, attributeFilter: ["data-ad-status"] });

    if (!pushedRef.current && !el.getAttribute("data-adsbygoogle-status")) {
      try {
        pushedRef.current = true;
        (window.adsbygoogle = window.adsbygoogle || []).push({});
      } catch (e) {
        console.debug("AdSense push deferred:", e.message);
      }
    }

    return () => observer.disconnect();
  }, [isValidSlot, slot]);

  if (!isValidSlot) return null;

  return (
    <div
      className={`ad-wrapper ad-${variant}${unfilled ? " ad-unfilled" : ""}`}
      style={style}
    >
      <div className="ad-label-tag">Advertisement</div>
      <ins
        ref={adRef}
        className="adsbygoogle"
        style={{ display: "block", width: "100%" }}
        data-ad-client={ADSENSE_CLIENT}
        data-ad-slot={slot}
        data-ad-format={format}
        data-full-width-responsive={responsive ? "true" : "false"}
      />
    </div>
  );
}

export function AdBannerHorizontal() {
  return (
    <AdBanner
      slot={AD_SLOTS.horizontal}
      format="auto"
      variant="horizontal"
    />
  );
}

export function AdBannerSidebar() {
  return (
    <AdBanner
      slot={AD_SLOTS.square}
      format="auto"
      variant="sidebar"
    />
  );
}

export function AdBannerSquare() {
  return (
    <AdBanner
      slot={AD_SLOTS.square}
      format="auto"
      variant="square"
    />
  );
}
