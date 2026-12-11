import React from 'react';
import { Image, StyleSheet, View } from 'react-native';

const ITEMS_SVG = require('../assets/image-items.svg');

// Reference frame: 402 x 874. The artwork is 400 x 500.5 inside it,
// starting 1pt from the left edge and 245pt from the top.
const REF_WIDTH = 402;
const REF_HEIGHT = 874;

// Web fallback for the native WebView-based artwork. The same geometry is
// used so the layout can be previewed 1:1 in a browser.
export default function Artwork({ width, height }) {
  const artWidth = width * (400 / REF_WIDTH);
  const artHeight = artWidth * (503 / 402);

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Image
        source={require('../assets/onboarding-background.jpg')}
        resizeMode="cover"
        style={StyleSheet.absoluteFill}
      />
      <Image
        source={ITEMS_SVG}
        resizeMode="contain"
        style={[
          styles.svgArtwork,
          {
            width: artWidth,
            height: artHeight,
            left: width * (1 / REF_WIDTH),
            top: height * (245 / REF_HEIGHT),
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  svgArtwork: { position: 'absolute' },
});
