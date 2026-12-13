import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import MaskedView from '@react-native-masked-view/masked-view';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import Reanimated from 'react-native-reanimated';
import { easeGradient } from 'react-native-easing-gradient';

const AnimatedBlurView = Reanimated.createAnimatedComponent(BlurView);

const { colors: maskColors, locations: maskLocations } = easeGradient({
  colorStops: {
    0: { color: 'black' },
    0.52: { color: 'black' },
    1: { color: 'transparent' },
  },
});

const webMask = {
  maskImage: 'linear-gradient(to bottom, black 0%, black 52%, transparent 100%)',
  WebkitMaskImage: 'linear-gradient(to bottom, black 0%, black 52%, transparent 100%)',
};

// Progressive blur for the top edge of a screen. The dark gradient is drawn
// ABOVE the blur view: a blur view is opaque, so a gradient underneath it is
// never seen and the band reads as a blurred copy of whatever is behind it
// (white cards look white). On top, the gradient keeps the band dark.
export default function DarkTopBlur({ blurTarget, top = 0, height, animatedProps }) {
  return (
    <MaskedView
      pointerEvents="none"
      style={[styles.root, { top, height }]}
      maskElement={<LinearGradient colors={maskColors} locations={maskLocations} style={StyleSheet.absoluteFill} />}
    >
      <View style={StyleSheet.absoluteFill}>
        <AnimatedBlurView
          animatedProps={animatedProps}
          blurTarget={blurTarget}
          blurMethod="dimezisBlurView"
          tint="dark"
          style={[StyleSheet.absoluteFill, Platform.OS === 'web' && webMask]}
        />
        <LinearGradient
          colors={['rgba(16,11,24,0.96)', 'rgba(16,11,24,0.9)', 'rgba(16,11,24,0.55)']}
          locations={[0, 0.52, 1]}
          style={StyleSheet.absoluteFill}
        />
      </View>
    </MaskedView>
  );
}

const styles = StyleSheet.create({
  root: { position: 'absolute', left: 0, right: 0 },
});
