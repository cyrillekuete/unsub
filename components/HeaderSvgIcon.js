import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';

export default function HeaderSvgIcon({ source, size = 32 }) {
  const uri = Image.resolveAssetSource(source).uri;
  const page = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no"/><style>html,body{width:100%;height:100%;margin:0;padding:0;overflow:hidden;background:transparent}img{display:block;width:100%;height:100%;object-fit:contain}</style></head><body><img alt="" src="${uri.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}"/></body></html>`;

  return (
    <View style={[styles.icon, { width: size, height: size }]}>
      <WebView
        source={{ html: page }}
        originWhitelist={['*']}
        scrollEnabled={false}
        bounces={false}
        javaScriptEnabled={false}
        allowFileAccess
        androidLayerType="software"
        style={styles.webView}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  icon: { overflow: 'hidden', backgroundColor: 'transparent' },
  webView: { flex: 1, backgroundColor: 'transparent' },
});
