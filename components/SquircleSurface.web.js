import React from 'react';
import { View } from 'react-native';

// Keep the web surface aligned with the rounded native surface.
export default function SquircleSurface({ style, children, ...rest }) {
  return (
    <View {...rest} style={style}>
      {children}
    </View>
  );
}
