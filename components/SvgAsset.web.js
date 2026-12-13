import React from 'react';
import { Image } from 'react-native';

export default function SvgAsset({ source, style }) {
  return <Image pointerEvents="none" source={source} resizeMode="contain" style={style} />;
}
