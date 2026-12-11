import React from 'react';
import { View } from 'react-native';

// Keep this surface in React Native core so it works in Expo Go and in
// installed builds without a custom native view manager.
export default function SquircleSurface(props) {
  return <View {...props} />;
}
