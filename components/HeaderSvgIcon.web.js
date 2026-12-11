import React from 'react';
import { Image, StyleSheet } from 'react-native';

export default function HeaderSvgIcon({ source, size = 32 }) {
  return <Image source={source} resizeMode="contain" style={{ width: size, height: size }} />;
}
