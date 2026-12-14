import React from 'react';
import { Image, StyleSheet } from 'react-native';

// The purple glow behind the status bar. Put it right after a page's
// background gradient. It is left off the login and sign-up screens.
export default function TopGlow({ scale = 1 }) {
  return (
    <Image
      pointerEvents="none"
      source={require('../assets/calendar-top-glow.png')}
      resizeMode="stretch"
      style={[styles.glow, { height: 100 * scale }]}
    />
  );
}

const styles = StyleSheet.create({
  glow: { position: 'absolute', top: 0, left: 0, right: 0, width: '100%' },
});
