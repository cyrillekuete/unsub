import React, { useMemo, useState } from 'react';
import { Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import Reanimated, {
  Easing, Extrapolation, cancelAnimation, interpolate, runOnJS, useAnimatedProps, useAnimatedReaction,
  useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming,
} from 'react-native-reanimated';
import SquircleSurface from './SquircleSurface';
import { FONT_FAMILY } from '../theme/typography';

// Hero layer for the onboarding pages, inspired by the motion in Kites Motion's
// "Gamified learning app onboarding" (by @CollectUI): a fanned card stack, rows
// that fill in one after another, and a pop-in badge. Built from Unsub's own
// subscriptions. Everything is a Reanimated worklet on the UI thread, driven by
// the pager's `progress` value (0, 1, 2).
const ZONE_W = 402;
const ZONE_H = 350;
const CARD_W = 132;
const CARD_H = 176;
const START_DELAY = 250;
const EASE_OUT = Easing.out(Easing.cubic);
const EASE_IN = Easing.in(Easing.cubic);
const FAN_SPRING = { damping: 14, stiffness: 150, mass: 0.9 };
const POP_SPRING = { damping: 9, stiffness: 220, mass: 0.8 };
const SETTLE_SPRING = { damping: 16, stiffness: 160 };

const parseAmount = (item) => parseFloat(String(item.amount || '').replace(/[^0-9.]/g, '')) || 0;

// 1 while the page is (nearly) in front, 0 once it is fully swiped away, so
// one-shot sequences play when a page becomes active and replay on return.
function useHeroPhase(progress, index, reduceMotion) {
  const phase = useSharedValue(reduceMotion ? 1 : 0);
  useAnimatedReaction(
    () => {
      const distance = Math.abs(progress.value - index);
      return distance < 0.45 ? 1 : distance >= 0.95 ? 0 : -1;
    },
    (zone) => {
      if (reduceMotion) return;
      if (zone === 1) phase.value = 1;
      else if (zone === 0) phase.value = 0;
    },
    [reduceMotion],
  );
  return phase;
}

// Each hero slides and fades with the finger, like the page copy does.
function HeroLayer({ index, progress, children }) {
  const style = useAnimatedStyle(() => {
    const d = progress.value - index;
    return {
      opacity: interpolate(d, [-0.6, 0, 0.6], [0, 1, 0], Extrapolation.CLAMP),
      transform: [{ translateX: interpolate(d, [-1, 0, 1], [60, 0, -60], Extrapolation.CLAMP) }],
    };
  });
  return <Reanimated.View pointerEvents="none" style={[StyleSheet.absoluteFill, style]}>{children}</Reanimated.View>;
}

// Some logos (Amazon Prime, Disney+) render a larger transparent box around the
// glyph, so every mark sits in a fixed square that lets it overflow evenly.
function Mark({ item, size, renderMark }) {
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {renderMark ? renderMark(item, size) : null}
    </View>
  );
}

function CardFace({ item, renderMark }) {
  return (
    <SquircleSurface cornerSmoothing={1} style={styles.card}>
      <Mark item={item} size={44} renderMark={renderMark} />
      <View>
        <Text numberOfLines={1} style={styles.cardName}>{item.name}</Text>
        <Text style={styles.cardAmount}>{item.amount}</Text>
        <Text numberOfLines={1} style={styles.cardRenewal}>{item.detail}</Text>
      </View>
    </SquircleSurface>
  );
}

// ---------------------------------------------------------------- page 1
const FAN_X = [-124, -62, 0, 62, 124];
const FAN_Y = [34, 12, 0, 12, 34];
const FAN_ROT = [-14, -7, 0, 7, 14];
const FAN_RANK = [3, 1, 0, 2, 4]; // centre first, then alternating left / right

function FanCard({ item, slot, phase, reduceMotion, renderMark }) {
  const t = useSharedValue(reduceMotion ? 1 : 0);
  const o = useSharedValue(reduceMotion ? 1 : 0);
  const rank = FAN_RANK[slot];
  useAnimatedReaction(() => phase.value, (cur, prev) => {
    if (reduceMotion) return;
    if (cur === 1 && prev !== 1) {
      const delay = START_DELAY + rank * 70;
      t.value = withDelay(delay, withSpring(1, FAN_SPRING));
      o.value = withDelay(delay, withTiming(1, { duration: 220, easing: EASE_OUT }));
    } else if (cur === 0 && prev === 1) {
      cancelAnimation(t); cancelAnimation(o);
      t.value = 0; o.value = 0;
    }
  }, [reduceMotion]);
  const offset = slot - 2;
  const style = useAnimatedStyle(() => ({
    opacity: o.value,
    transform: [
      { translateX: interpolate(t.value, [0, 1], [offset * 3, FAN_X[slot]]) },
      { translateY: interpolate(t.value, [0, 1], [offset * 2, FAN_Y[slot] - 10]) },
      { rotate: `${interpolate(t.value, [0, 1], [offset * 1.5, FAN_ROT[slot]])}deg` },
      { scale: interpolate(t.value, [0, 1], [0.94, 1]) },
    ],
  }));
  return (
    <Reanimated.View style={[styles.cardShell, style]}>
      <CardFace item={item} renderMark={renderMark} />
    </Reanimated.View>
  );
}

function FanHero({ items, phase, reduceMotion, renderMark }) {
  // Draw the outer cards first so the centre card ends up on top.
  return (
    <>
      {[0, 4, 1, 3, 2].map((slot) => (
        <FanCard key={slot} item={items[slot]} slot={slot} phase={phase} reduceMotion={reduceMotion} renderMark={renderMark} />
      ))}
    </>
  );
}

// ---------------------------------------------------------------- page 2
const AnimatedTextInput = Reanimated.createAnimatedComponent(TextInput);

function CountUpNative({ value, target, reduceMotion }) {
  const animatedProps = useAnimatedProps(() => {
    const text = `$${Math.round(value.value)}`;
    return { text, defaultValue: text };
  });
  return (
    <AnimatedTextInput
      editable={false}
      pointerEvents="none"
      underlineColorAndroid="transparent"
      defaultValue={`$${reduceMotion ? target : 0}`}
      animatedProps={animatedProps}
      style={styles.total}
    />
  );
}

// react-native-web does not read the animated `text` prop, so on web the
// number is updated through state, only when the rounded value changes.
function CountUpWeb({ value, target, reduceMotion }) {
  const [shown, setShown] = useState(reduceMotion ? target : 0);
  useAnimatedReaction(() => Math.round(value.value), (cur, prev) => {
    if (cur !== prev) runOnJS(setShown)(cur);
  }, []);
  return <Text style={styles.total}>${shown}</Text>;
}

function ListRow({ item, index, phase, reduceMotion, renderMark, last }) {
  const t = useSharedValue(reduceMotion ? 1 : 0);
  useAnimatedReaction(() => phase.value, (cur, prev) => {
    if (reduceMotion) return;
    if (cur === 1 && prev !== 1) t.value = withDelay(START_DELAY + 250 + index * 90, withTiming(1, { duration: 420, easing: EASE_OUT }));
    else if (cur === 0 && prev === 1) { cancelAnimation(t); t.value = 0; }
  }, [reduceMotion]);
  const style = useAnimatedStyle(() => ({
    opacity: t.value,
    transform: [{ translateX: interpolate(t.value, [0, 1], [24, 0]) }],
  }));
  return (
    <Reanimated.View style={[styles.row, !last && styles.rowDivider, style]}>
      <Mark item={item} size={40} renderMark={renderMark} />
      <View style={styles.rowCopy}>
        <Text numberOfLines={1} style={styles.rowName}>{item.name}</Text>
        <Text numberOfLines={1} style={styles.rowDetail}>{item.detail}</Text>
      </View>
      <Text style={styles.rowAmount}>{item.amount}</Text>
    </Reanimated.View>
  );
}

function ListHero({ items, phase, reduceMotion, renderMark }) {
  const target = useMemo(() => Math.round(items.reduce((sum, item) => sum + parseAmount(item), 0)), [items]);
  const total = useSharedValue(reduceMotion ? target : 0);
  const shell = useSharedValue(reduceMotion ? 1 : 0);
  useAnimatedReaction(() => phase.value, (cur, prev) => {
    if (reduceMotion) return;
    if (cur === 1 && prev !== 1) {
      shell.value = withDelay(START_DELAY, withTiming(1, { duration: 260, easing: EASE_OUT }));
      total.value = withDelay(START_DELAY + 250, withTiming(target, { duration: 900, easing: EASE_OUT }));
    } else if (cur === 0 && prev === 1) {
      cancelAnimation(shell); cancelAnimation(total);
      shell.value = 0; total.value = 0;
    }
  }, [reduceMotion, target]);
  const shellStyle = useAnimatedStyle(() => ({
    opacity: shell.value,
    transform: [{ translateY: interpolate(shell.value, [0, 1], [14, 0]) }],
  }));
  const CountUp = Platform.OS === 'web' ? CountUpWeb : CountUpNative;
  return (
    <Reanimated.View style={[styles.list, shellStyle]}>
      <Text style={styles.totalLabel}>Monthly total</Text>
      <CountUp value={total} target={target} reduceMotion={reduceMotion} />
      <View style={styles.rows}>
        {items.map((item, index) => (
          <ListRow key={item.name} item={item} index={index} phase={phase} reduceMotion={reduceMotion}
            renderMark={renderMark} last={index === items.length - 1} />
        ))}
      </View>
    </Reanimated.View>
  );
}

// ---------------------------------------------------------------- page 3
const LET_GO_X = [-92, 0, 92];
const LET_GO_ROT = [-8, 0, 8];
const LET_GO_RANK = [1, 0, 2];
const SWIPE_AT = START_DELAY + 950;

function LetGoCard({ item, slot, removed, phase, reduceMotion, renderMark, gone, settle }) {
  const t = useSharedValue(reduceMotion ? 1 : 0);
  useAnimatedReaction(() => phase.value, (cur, prev) => {
    if (reduceMotion) return;
    if (cur === 1 && prev !== 1) t.value = withDelay(START_DELAY + LET_GO_RANK[slot] * 70, withSpring(1, FAN_SPRING));
    else if (cur === 0 && prev === 1) { cancelAnimation(t); t.value = 0; }
  }, [reduceMotion]);
  const dir = slot - 1; // -1 left, 0 centre, 1 right
  const style = useAnimatedStyle(() => {
    const g = removed ? gone.value : 0;
    const s = removed ? 0 : settle.value;
    const x = interpolate(t.value, [0, 1], [dir * 4, LET_GO_X[slot]]) + dir * -36 * s + g * CARD_W * 1.2;
    const rot = interpolate(t.value, [0, 1], [dir * 1.5, LET_GO_ROT[slot]]) + dir * -4 * s + g * 12;
    return {
      opacity: interpolate(t.value, [0, 0.35], [0, 1], Extrapolation.CLAMP) * (1 - g),
      transform: [
        { translateX: x },
        { translateY: interpolate(t.value, [0, 1], [10, 0]) - 4 * s },
        { rotate: `${rot}deg` },
        { scale: interpolate(t.value, [0, 1], [0.94, 1]) },
      ],
    };
  });
  return (
    <Reanimated.View style={[styles.cardShell, { top: 62 }, style]}>
      <CardFace item={item} renderMark={renderMark} />
    </Reanimated.View>
  );
}

function LetGoHero({ kept, removed, phase, reduceMotion, renderMark }) {
  const gone = useSharedValue(reduceMotion ? 1 : 0);
  const settle = useSharedValue(reduceMotion ? 1 : 0);
  const badge = useSharedValue(reduceMotion ? 1 : 0);
  const badgeO = useSharedValue(reduceMotion ? 1 : 0);
  const chip = useSharedValue(reduceMotion ? 1 : 0);
  const chipO = useSharedValue(reduceMotion ? 1 : 0);
  const saved = Math.round(parseAmount(removed));
  useAnimatedReaction(() => phase.value, (cur, prev) => {
    if (reduceMotion) return;
    if (cur === 1 && prev !== 1) {
      gone.value = withDelay(SWIPE_AT, withTiming(1, { duration: 380, easing: EASE_IN }));
      settle.value = withDelay(SWIPE_AT + 150, withSpring(1, SETTLE_SPRING));
      badge.value = withDelay(SWIPE_AT + 380, withSpring(1, POP_SPRING));
      badgeO.value = withDelay(SWIPE_AT + 380, withTiming(1, { duration: 160 }));
      chip.value = withDelay(SWIPE_AT + 500, withSpring(1, POP_SPRING));
      chipO.value = withDelay(SWIPE_AT + 500, withTiming(1, { duration: 160 }));
    } else if (cur === 0 && prev === 1) {
      [gone, settle, badge, badgeO, chip, chipO].forEach((value) => { cancelAnimation(value); value.value = 0; });
    }
  }, [reduceMotion]);
  const badgeStyle = useAnimatedStyle(() => ({
    opacity: badgeO.value,
    transform: [{ scale: interpolate(badge.value, [0, 1], [0.4, 1]) }],
  }));
  const chipStyle = useAnimatedStyle(() => ({
    opacity: chipO.value,
    transform: [{ scale: interpolate(chip.value, [0, 1], [0.4, 1]) }],
  }));
  // Left, centre (the one that gets let go), right.
  const slots = [kept[0], removed, kept[1]];
  return (
    <>
      {[0, 2, 1].map((slot) => (
        <LetGoCard key={slot} item={slots[slot]} slot={slot} removed={slot === 1} phase={phase} reduceMotion={reduceMotion}
          renderMark={renderMark} gone={gone} settle={settle} />
      ))}
      <Reanimated.View style={[styles.badge, badgeStyle]}>
        <View style={styles.badgeCheck}><View style={styles.badgeTick} /></View>
        <Text style={styles.badgeText}>Cancelled</Text>
      </Reanimated.View>
      <Reanimated.View style={[styles.chip, chipStyle]}>
        <Text style={styles.chipText}>${saved}/mo kept</Text>
      </Reanimated.View>
    </>
  );
}

// ---------------------------------------------------------------- layer
export default function OnboardingHero({ progress, width, v, reduceMotion, subscriptions, renderMark }) {
  const scale = Math.min(width / ZONE_W, v);
  const pick = (names) => names.map((name, i) => subscriptions.find((item) => item.name === name) || subscriptions[i % subscriptions.length]);
  const fanItems = useMemo(() => pick(['Claude AI', 'ChatGPT', 'Spotify', 'Amazon Prime', 'Netflix']), [subscriptions]);
  const listItems = useMemo(() => subscriptions.slice(0, 4), [subscriptions]);
  const kept = useMemo(() => pick(['Claude AI', 'ChatGPT']), [subscriptions]);
  const removed = useMemo(() => pick(['Netflix'])[0], [subscriptions]);

  const phase1 = useHeroPhase(progress, 0, reduceMotion);
  const phase2 = useHeroPhase(progress, 1, reduceMotion);
  const phase3 = useHeroPhase(progress, 2, reduceMotion);

  // The zone is laid out in the 402 x 350 reference frame and scaled as one
  // piece, so it keeps its proportions on small screens.
  const centerY = 475 * v;
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        position: 'absolute', left: (width - ZONE_W) / 2, top: centerY - ZONE_H / 2, width: ZONE_W, height: ZONE_H,
        transform: [{ scale }],
      }}
    >
      <HeroLayer index={0} progress={progress}>
        <FanHero items={fanItems} phase={phase1} reduceMotion={reduceMotion} renderMark={renderMark} />
      </HeroLayer>
      <HeroLayer index={1} progress={progress}>
        <ListHero items={listItems} phase={phase2} reduceMotion={reduceMotion} renderMark={renderMark} />
      </HeroLayer>
      <HeroLayer index={2} progress={progress}>
        <LetGoHero kept={kept} removed={removed} phase={phase3} reduceMotion={reduceMotion} renderMark={renderMark} />
      </HeroLayer>
    </View>
  );
}

const styles = StyleSheet.create({
  cardShell: {
    position: 'absolute', left: (ZONE_W - CARD_W) / 2, top: 87, width: CARD_W, height: CARD_H, borderRadius: 22, backgroundColor: '#fafafa',
    shadowColor: '#000', shadowOpacity: 0.28, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 6,
  },
  card: { width: CARD_W, height: CARD_H, borderRadius: 22, backgroundColor: '#fafafa', padding: 14, justifyContent: 'space-between' },
  cardName: { fontFamily: FONT_FAMILY, color: '#111', fontSize: 16, fontWeight: '600', letterSpacing: -0.3 },
  cardAmount: { fontFamily: FONT_FAMILY, color: '#111', fontSize: 24, fontWeight: '700', letterSpacing: -0.6, marginTop: 2 },
  cardRenewal: { fontFamily: FONT_FAMILY, color: '#646464', fontSize: 12, marginTop: 2 },
  list: {
    position: 'absolute', left: 31, top: 18, width: 340, borderRadius: 22, padding: 16, backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)',
  },
  totalLabel: { fontFamily: FONT_FAMILY, color: 'rgba(255,255,255,0.6)', fontSize: 13, fontWeight: '500' },
  total: {
    fontFamily: FONT_FAMILY, color: '#fff', fontSize: 40, fontWeight: '700', letterSpacing: -1, padding: 0, height: 48,
    fontVariant: ['tabular-nums'],
  },
  rows: { marginTop: 8 },
  row: { height: 54, flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowDivider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'rgba(255,255,255,0.14)' },
  rowCopy: { flex: 1 },
  rowName: { fontFamily: FONT_FAMILY, color: '#fff', fontSize: 16, fontWeight: '600', letterSpacing: -0.2 },
  rowDetail: { fontFamily: FONT_FAMILY, color: 'rgba(255,255,255,0.6)', fontSize: 13, marginTop: 1 },
  rowAmount: { fontFamily: FONT_FAMILY, color: '#fff', fontSize: 16, fontWeight: '700', fontVariant: ['tabular-nums'] },
  badge: {
    position: 'absolute', left: (ZONE_W - 164) / 2, top: 172, width: 164, height: 46, borderRadius: 23, backgroundColor: '#742cff',
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    shadowColor: '#9c6aff', shadowOpacity: 0.9, shadowRadius: 18, shadowOffset: { width: 0, height: 0 }, elevation: 10,
  },
  badgeCheck: { width: 22, height: 22, borderRadius: 11, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  badgeTick: { width: 9, height: 5, borderLeftWidth: 2, borderBottomWidth: 2, borderColor: '#742cff', transform: [{ rotate: '-45deg' }, { translateY: -1 }] },
  badgeText: { fontFamily: FONT_FAMILY, color: '#fff', fontSize: 17, fontWeight: '700', letterSpacing: -0.2 },
  chip: {
    position: 'absolute', left: (ZONE_W - 124) / 2, top: 246, width: 124, height: 32, borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.12)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center',
  },
  chipText: { fontFamily: FONT_FAMILY, color: '#fff', fontSize: 14, fontWeight: '600' },
});
