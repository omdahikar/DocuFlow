import { useEffect, useRef } from "react";

/**
 * AdBanner – Google AdSense integration
 * Replace data-ad-client and data-ad-slot with your actual values
 * from https://www.google.com/adsense
 */
export default function AdBanner({ slot = "auto", style = {}, format = "auto", responsive = true }) {
  const adRef = useRef(null);

  useEffect(() => {
    try {
      if (adRef.current && adRef.current.children.length === 0) {
        (window.adsbygoogle = window.adsbygoogle || []).push({});
      }
    } catch (e) {
      // AdSense not loaded yet (normal in development)
    }
  }, []);

  return (
    <div className="ad-container" style={style}>
      {/* Development placeholder – replace with real AdSense code */}
      <div className="ad-placeholder">
        <span className="ad-label">Advertisement</span>
        {/* 
          PRODUCTION: Uncomment this and remove the placeholder div above.
          Replace ca-pub-XXXXXXXXXXXXXXXXXX with your Publisher ID
          Replace the slot values with your Ad Unit IDs
        */}
        {/* 
        <ins
          ref={adRef}
          className="adsbygoogle"
          style={{ display: "block", ...style }}
          data-ad-client="ca-pub-XXXXXXXXXXXXXXXXXX"
          data-ad-slot={slot}
          data-ad-format={format}
          data-full-width-responsive={responsive ? "true" : "false"}
        />
        */}
      </div>
    </div>
  );
}

export function AdBannerHorizontal() {
  return (
    <AdBanner
      slot="1234567890"
      format="horizontal"
      style={{ minHeight: 90 }}
    />
  );
}

export function AdBannerSidebar() {
  return (
    <AdBanner
      slot="0987654321"
      format="vertical"
      style={{ minHeight: 250 }}
    />
  );
}

export function AdBannerSquare() {
  return (
    <AdBanner
      slot="1122334455"
      format="rectangle"
      style={{ minHeight: 250 }}
    />
  );
}
