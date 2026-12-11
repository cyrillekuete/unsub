import { Platform } from 'react-native';

// SF Pro Display is Apple's system typeface. iOS/macOS resolve it through the
// system family (SF Pro applies the Display optical size automatically at large
// sizes), and the web build registers the family through @font-face. Platforms
// without SF Pro fall back to their native sans.
const WEB_STACK =
  '"SF Pro Display", "SF Pro", -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif';

export const FONT_FAMILY = Platform.select({
  web: WEB_STACK,
  ios: 'System',
  default: 'sans-serif',
});

const WEB_FONT_STYLESHEET = 'https://fonts.cdnfonts.com/css/sf-pro-display';

let webFontInstalled = false;

// Browsers only know the family once a matching @font-face exists. The CDN
// sheet prefers a locally installed SF Pro Display and downloads the WOFF cuts
// only when the family is missing (e.g. Windows).
export function installWebFont() {
  if (webFontInstalled || Platform.OS !== 'web') return;
  if (typeof document === 'undefined' || !document.head) return;
  webFontInstalled = true;
  if (document.querySelector('link[data-sf-pro-display]')) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = WEB_FONT_STYLESHEET;
  link.setAttribute('data-sf-pro-display', 'true');
  document.head.appendChild(link);
}
