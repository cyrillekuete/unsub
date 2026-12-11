import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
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
      <WebView
        source={{ html: ITEMS_SVG_PAGE }}
        originWhitelist={['*']}
        scrollEnabled={false}
        bounces={false}
        javaScriptEnabled={false}
        allowFileAccess
        androidLayerType="software"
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
  svgArtwork: { position: 'absolute', backgroundColor: 'transparent' },
});
