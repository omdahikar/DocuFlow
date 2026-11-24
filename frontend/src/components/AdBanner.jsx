import { useEffect, useRef, useState } from "react";
import "./AdBanner.css";
import { Sparkles, ArrowRight } from "lucide-react";

/**
 * AdBanner – Official Google AdSense + Smart Monetization Component
 * - In Production with AdSense ID: Renders Google AdSense units automatically.
 * - In Development or Pending Approval: Renders sleek promotional conversion units.
 */
export default function AdBanner({
  slot = "1234567890",
  format = "auto",
  responsive = true,
  style = {},
  variant = "horizontal",
}) {
  const adRef = useRef(null);
  const [adLoaded, setAdLoaded] = useState(false);

  const clientId = import.meta.env.VITE_ADSENSE_CLIENT_ID || "ca-pub-7804162911169489";
  const isRealClient = Boolean(clientId && clientId.startsWith("ca-pub-") && !clientId.includes("XXXX"));

  useEffect(() => {
    if (isRealClient && adRef.current) {
      try {
        (window.adsbygoogle = window.adsbygoogle || []).push({});
        setAdLoaded(true);
      } catch (e) {
        console.debug("AdSense waiting for script initialization:", e.message);
      }
    }
  }, [isRealClient]);

  // If real AdSense client ID is active
  if (isRealClient) {
    return (
      <div className={`ad-wrapper ad-${variant}`} style={style}>
        <div className="ad-label-tag">Advertisement</div>
        <ins
          ref={adRef}
          className="adsbygoogle"
          style={{ display: "block", ...style }}
          data-ad-client={clientId}
          data-ad-slot={slot}
          data-ad-format={format}
          data-full-width-responsive={responsive ? "true" : "false"}
        />
      </div>
    );
  }

  // High-converting Native Promo Units (before AdSense approval)
  if (variant === "horizontal") {
    return (
      <div className="ad-wrapper ad-horizontal" style={style}>
        <div className="ad-label-tag">Sponsored</div>
        <div className="native-promo-banner horizontal">
          <div className="promo-left">
            <span className="promo-badge"><Sparkles size={13} /> DocuFlow Cloud</span>
            <div className="promo-text">
              <strong>Need higher conversion limits or team sharing?</strong>
              <span>DocuFlow Pro plans start at $0 for creators & students.</span>
            </div>
          </div>
          <button className="promo-cta-btn" onClick={() => window.open("https://first-project-1f568.web.app", "_blank")}>
            Learn More <ArrowRight size={14} />
          </button>
        </div>
      </div>
    );
  }

  // Sidebar / Rectangle Promo Unit
  return (
    <div className={`ad-wrapper ad-${variant}`} style={style}>
      <div className="ad-label-tag">Advertisement</div>
      <div className="native-promo-banner square">
        <div className="promo-icon-circle">
          <Sparkles size={22} />
        </div>
        <h4>DocuFlow All-in-One</h4>
        <p>Convert DOCX, PDF & Spreadsheets with zero data logging.</p>
        <div className="promo-tag-pill">100% Free Forever</div>
      </div>
    </div>
  );
}

export function AdBannerHorizontal() {
  return (
    <AdBanner
      slot="1001001001"
      format="horizontal"
      variant="horizontal"
      style={{ minHeight: 90 }}
    />
  );
}

export function AdBannerSidebar() {
  return (
    <AdBanner
      slot="2002002002"
      format="vertical"
      variant="sidebar"
      style={{ minHeight: 250 }}
    />
  );
}

export function AdBannerSquare() {
  return (
    <AdBanner
      slot="3003003003"
      format="rectangle"
      variant="square"
      style={{ minHeight: 250 }}
    />
  );
}
