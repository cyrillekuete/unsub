import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Reanimated, { Easing, Extrapolation, cancelAnimation, interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated';
import { FONT_FAMILY } from '../theme/typography';
import SvgAsset from './SvgAsset';

const REFERENCE_WIDTH = 402;
const REFERENCE_HEIGHT = 874;

function FieldIcon({ password = false }) {
  return (
    <View style={styles.fieldIconWrap}>
      <SvgAsset source={password ? require('../assets/password.svg') : require('../assets/email.svg')} style={styles.fieldIcon} />
    </View>
  );
}

function SocialButton({ provider }) {
  const google = provider === 'Google';
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Continue with ${provider}`} style={styles.socialButton}>
      <SvgAsset source={google ? require('../assets/google.svg') : require('../assets/facebook.svg')} style={styles.socialLogo} />
      <Text style={styles.socialText}>{provider}</Text>
    </Pressable>
  );
}

export default function LoginScreen({ onLogin }) {
  const { width, height } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [emailFocused, setEmailFocused] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);
  const scale = Math.min(width / REFERENCE_WIDTH, height / REFERENCE_HEIGHT);
  const appsIntro = useSharedValue(reduceMotion ? 1 : 0);
  const appsFloat = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion) {
      appsIntro.value = 1;
      appsFloat.value = 0;
      return undefined;
    }
    appsIntro.value = withDelay(120, withTiming(1, { duration: 1100, easing: Easing.out(Easing.cubic) }));
    appsFloat.value = withDelay(1200, withRepeat(withTiming(1, { duration: 3200, easing: Easing.inOut(Easing.sin) }), -1, true));
    return () => { cancelAnimation(appsIntro); cancelAnimation(appsFloat); };
  }, [reduceMotion]);

  const appsMotionStyle = useAnimatedStyle(() => ({
    opacity: interpolate(appsIntro.value, [0, 0.6], [0, 1], Extrapolation.CLAMP),
    transform: [
      { translateY: interpolate(appsIntro.value, [0, 1], [48, 0]) + interpolate(appsFloat.value, [0, 1], [-5, 5]) },
      { scale: interpolate(appsIntro.value, [0, 1], [0.9, 1]) },
    ],
  }));

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor="#07040c" />
      <LinearGradient
        pointerEvents="none"
        colors={['#05030a', '#10071e', '#3d137f', '#5420ad', '#210d37', '#000000']}
        locations={[0, 0.16, 0.34, 0.51, 0.69, 0.86]}
        style={StyleSheet.absoluteFill}
      />
      <SvgAsset source={require('../assets/Confetti.svg')} style={[styles.confetti, { width: width * 0.93, height: height * 0.365, top: height * 0.035 }]} />
      <Reanimated.View pointerEvents="none" style={[styles.apps, { width: width * 1.22, height: height * 0.44, top: height * 0.035 }, appsMotionStyle]}>
        <SvgAsset source={require('../assets/apps.svg')} style={StyleSheet.absoluteFill} />
      </Reanimated.View>

      <KeyboardAvoidingView
        style={styles.avoidingView}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={[styles.cardPosition, { top: height * 0.367, bottom: height * 0.045, left: width * 0.057, right: width * 0.05 }]}>
          <ScrollView
            style={styles.card}
            contentContainerStyle={[styles.cardContent, { paddingHorizontal: 15 * scale, paddingTop: 24 * scale, paddingBottom: 32 * scale, minHeight: 514 * scale }]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <Text style={[styles.title, { fontSize: 24 * scale, marginBottom: 17 * scale }]}>Login</Text>

            <Text style={[styles.label, { fontSize: 13 * scale }]}>Email</Text>
            <View style={[styles.inputRow, emailFocused && styles.inputRowFocused, { height: 48 * scale, marginTop: 8 * scale }]}>
              <FieldIcon />
              <TextInput
                accessibilityLabel="Email"
                autoCapitalize="none"
                autoComplete="email"
                keyboardType="email-address"
                placeholder="Type your email"
                placeholderTextColor="#8b8d98"
                returnKeyType="next"
                style={[styles.input, { fontSize: 13 * scale }]}
                value={email}
                onChangeText={setEmail}
                onFocus={() => setEmailFocused(true)}
                onBlur={() => setEmailFocused(false)}
              />
            </View>

            <Text style={[styles.label, { fontSize: 13 * scale, marginTop: 13 * scale }]}>Password</Text>
            <View style={[styles.inputRow, passwordFocused && styles.inputRowFocused, { height: 48 * scale, marginTop: 8 * scale }]}>
              <FieldIcon password />
              <TextInput
                accessibilityLabel="Password"
                autoCapitalize="none"
                autoComplete="current-password"
                placeholder="Type your password"
                placeholderTextColor="#8b8d98"
                returnKeyType="done"
                secureTextEntry={!passwordVisible}
                style={[styles.input, { fontSize: 13 * scale }]}
                value={password}
                onChangeText={setPassword}
                onFocus={() => setPasswordFocused(true)}
                onBlur={() => setPasswordFocused(false)}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={passwordVisible ? 'Hide password' : 'Show password'}
                onPress={() => setPasswordVisible((visible) => !visible)}
                style={styles.eyeButton}
              >
                <Text style={styles.eyeIcon}>◉</Text>
                {!passwordVisible && <View style={styles.eyeSlash} />}
              </Pressable>
            </View>

            <Pressable accessibilityRole="button" style={[styles.forgot, { marginTop: 9 * scale }]}>
              <Text style={[styles.forgotText, { fontSize: 14 * scale }]}>Forgot Password?</Text>
            </Pressable>

            <Pressable accessibilityRole="button" onPress={onLogin} style={[styles.loginAction, { height: 48 * scale, marginTop: 11 * scale }]}>
              <Text style={[styles.loginActionText, { fontSize: 14 * scale }]}>Login Account</Text>
              <Text style={[styles.actionChevron, { fontSize: 28 * scale }]}>›</Text>
            </Pressable>

            <View style={[styles.orRow, { marginTop: 18 * scale, marginBottom: 18 * scale }]}>
              <View style={styles.divider} />
              <Text style={[styles.orText, { fontSize: 14 * scale }]}>OR</Text>
              <View style={styles.divider} />
            </View>

            <View style={styles.socialRow}>
              <SocialButton provider="Google" />
              <SocialButton provider="Facebook" />
            </View>

            <Text style={[styles.registerText, { fontSize: 14 * scale, marginTop: 38 * scale }]}>
              Don’t have an account? <Text style={styles.registerStrong}>Register</Text>
            </Text>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000', overflow: 'hidden' },
  avoidingView: { flex: 1 },
  confetti: { position: 'absolute', alignSelf: 'center' },
  apps: { position: 'absolute', alignSelf: 'center' },
  cardPosition: { position: 'absolute' },
  card: { flex: 1, backgroundColor: '#fff', borderRadius: 24, overflow: 'hidden' },
  cardContent: { alignItems: 'stretch' },
  title: { fontFamily: FONT_FAMILY, color: '#050505', fontWeight: '700', textAlign: 'center' },
  label: { fontFamily: FONT_FAMILY, color: '#17171b', fontWeight: '400' },
  inputRow: { flexDirection: 'row', alignItems: 'center', borderRadius: 9, borderWidth: 1, borderColor: '#e7e7e9', paddingHorizontal: 13, backgroundColor: '#fff' },
  inputRowFocused: { borderColor: '#7732ed', borderWidth: 1.5 },
  fieldIconWrap: { width: 22, alignItems: 'flex-start', justifyContent: 'center' },
  fieldIcon: { width: 20, height: 20 },
  input: { flex: 1, color: '#202027', paddingVertical: 0, paddingHorizontal: 0 },
  eyeButton: { width: 24, height: 34, alignItems: 'center', justifyContent: 'center' },
  eyeIcon: { fontSize: 15, color: '#858895' },
  eyeSlash: { position: 'absolute', width: 20, height: 1.5, backgroundColor: '#858895', transform: [{ rotate: '-42deg' }] },
  forgot: { alignSelf: 'flex-end' },
  forgotText: { fontFamily: FONT_FAMILY, color: '#17171b' },
  loginAction: { borderRadius: 8, backgroundColor: '#7732ed', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 14, shadowColor: '#7732ed', shadowOpacity: 0.25, shadowRadius: 6, elevation: 2 },
  loginActionText: { fontFamily: FONT_FAMILY, color: '#fff', fontWeight: '400' },
  actionChevron: { color: '#fff', lineHeight: 30, marginTop: -3 },
  orRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  divider: { height: 1, flex: 1, backgroundColor: '#ececef' },
  orText: { fontFamily: FONT_FAMILY, color: '#8a8b94' },
  socialRow: { flexDirection: 'row', gap: 10 },
  socialButton: { height: 48, flex: 1, borderWidth: 1, borderColor: '#e8e8eb', borderRadius: 9, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 18 },
  socialLogo: { width: 24, height: 24 },
  socialText: { fontFamily: FONT_FAMILY, color: '#19191d', fontSize: 14 },
  registerText: { fontFamily: FONT_FAMILY, color: '#858792', textAlign: 'center' },
  registerStrong: { color: '#24242a', fontWeight: '700' },
});
