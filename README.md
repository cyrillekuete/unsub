# Unsub

An Expo and React Native onboarding screen for Unsub.

## Run

The rounded surfaces use React Native core components, so the app runs in Expo Go without a custom native development build. Install dependencies and start Expo with:

```sh
npm install
npm start
```

Scan the QR code with Expo Go on your phone.

## Typography

The app uses SF Pro Display, configured in `theme/typography.js`.

- iOS resolves it through the system family, since SF Pro is the platform font.
- Web pulls the family from a CDN stylesheet at startup, so the browser uses a locally installed copy when present and downloads the WOFF cuts otherwise.
- Android has no SF Pro installed, so it falls back to the platform sans. To match iOS/Web there, add the licensed `.otf` files to `assets/fonts`, load them with `expo-font`, and point `FONT_FAMILY` at the registered family name.

## Artwork

The full-screen background is in `assets/onboarding-background.jpg`. The floating service artwork is rendered from `assets/image-items.svg` in `App.js` so its embedded images, filters, masks, and HTML effects retain their original appearance.
