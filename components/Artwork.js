import React, { useEffect } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Reanimated, { Easing, Extrapolation, cancelAnimation, interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated';
import { WebView } from 'react-native-webview';

const ITEMS_SVG = require('../assets/image-items.svg');
const ITEMS_SVG_URI = Image.resolveAssetSource(ITEMS_SVG).uri;
const ITEMS_SVG_PAGE = `<!doctype html>
<html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no" />
<style>html,body{width:100%;height:100%;margin:0;padding:0;overflow:hidden;background:transparent}img{display:block;width:100%;height:100%;object-fit:contain}</style>
</head><body><img alt="" src="${ITEMS_SVG_URI.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}" /></body></html>`;

// Reference frame: 402 x 874. The artwork is 400 x 500.5 inside it,
// starting 1pt from the left edge and 245pt from the top.
const REF_WIDTH = 402;
const REF_HEIGHT = 874;

// Shared by the native and web artwork: intro settle, idle float and
// scroll-linked drift. `progress` is the onboarding pager position (0, 1, 2).
export default function Artwork({ width, height, progress }) {
  const reduceMotion = useReducedMotion();
  const fallbackProgress = useSharedValue(0);
  const p = progress || fallbackProgress;
  const intro = useSharedValue(reduceMotion ? 1 : 0);
  const float = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion) { intro.value = 1; return undefined; }
    intro.value = withDelay(120, withTiming(1, { duration: 1100, easing: Easing.out(Easing.cubic) }));
    float.value = withDelay(1200, withRepeat(withTiming(1, { duration: 3200, easing: Easing.inOut(Easing.sin) }), -1, true));
    return () => { cancelAnimation(intro); cancelAnimation(float); };
  }, [reduceMotion]);

  const artWidth = width * (400 / REF_WIDTH);
  const artHeight = artWidth * (503 / 402);

  const backgroundStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: interpolate(p.value, [0, 2], [0, -width * 0.04], Extrapolation.CLAMP) },
      { scale: interpolate(intro.value, [0, 1], [1.06, 1]) * interpolate(p.value, [0, 1, 2], [1, 1.05, 1.1], Extrapolation.CLAMP) },
    ],
  }));

  const itemsStyle = useAnimatedStyle(() => ({
    // Sits behind the per-page hero: half visible on page 1, ~35% on the others.
    opacity: interpolate(intro.value, [0, 0.6], [0, 1], Extrapolation.CLAMP) * interpolate(p.value, [0, 1, 2], [0.5, 0.35, 0.35], Extrapolation.CLAMP),
    transform: [
      { translateX: interpolate(p.value, [0, 1, 2], [0, -width * 0.05, -width * 0.1], Extrapolation.CLAMP) },
      { translateY: interpolate(intro.value, [0, 1], [48, 0]) + interpolate(float.value, [0, 1], [-5, 5]) + interpolate(p.value, [0, 1, 2], [0, -10, -20], Extrapolation.CLAMP) },
      { scale: interpolate(intro.value, [0, 1], [0.9, 1]) * interpolate(p.value, [0, 1, 2], [1, 1.05, 1.1], Extrapolation.CLAMP) },
      { rotate: `${interpolate(p.value, [0, 1, 2], [0, -2, -4], Extrapolation.CLAMP)}deg` },
    ],
  }));

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.clip]}>
      <Reanimated.View style={[StyleSheet.absoluteFill, backgroundStyle]}>
        <Image
          source={require('../assets/onboarding-background.jpg')}
          resizeMode="cover"
          style={StyleSheet.absoluteFill}
        />
      </Reanimated.View>
      <Reanimated.View
        style={[
          styles.svgArtwork,
          { width: artWidth, height: artHeight, left: width * (1 / REF_WIDTH), top: height * (245 / REF_HEIGHT) },
          itemsStyle,
        ]}
      >
        <WebView
          source={{ html: ITEMS_SVG_PAGE }}
          originWhitelist={['*']}
          scrollEnabled={false}
          bounces={false}
          javaScriptEnabled={false}
          allowFileAccess
          androidLayerType="software"
          style={styles.svgWebView}
        />
      </Reanimated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  clip: { overflow: 'hidden' },
  svgArtwork: { position: 'absolute', backgroundColor: 'transparent' },
  svgWebView: { flex: 1, backgroundColor: 'transparent' },
});
