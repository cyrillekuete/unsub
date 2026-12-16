import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Modal,
  PanResponder,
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
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import MaskedView from '@react-native-masked-view/masked-view';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurTargetView, BlurView } from 'expo-blur';
import { easeGradient } from 'react-native-easing-gradient';
import Reanimated, { Easing, Extrapolation, FadeIn, FadeInDown, FadeOut, cancelAnimation, interpolate, interpolateColor, runOnJS, useAnimatedProps, useAnimatedReaction, useAnimatedScrollHandler, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Artwork from './components/Artwork';
import HeaderSvgIcon from './components/HeaderSvgIcon';
import CalendarScreen from './components/CalendarScreen';
import DarkTopBlur from './components/DarkTopBlur';
import OnboardingHero from './components/OnboardingHero';
import TopGlow from './components/TopGlow';
import SquircleSurface from './components/SquircleSurface';
import LoginScreen from './components/LoginScreen';

const BRAND_MARKS = {
  claude: require('./assets/brand-logos/claude.svg'),
  chatgpt: require('./assets/brand-logos/chatgpt.svg'),
  grokbuild: require('./assets/brand-logos/grok-build.svg'),
  grokbuildWhite: require('./assets/brand-logos/grok-build-white.svg'),
  perplexity: require('./assets/brand-logos/perplexity.svg'),
  disney: require('./assets/brand-logos/disney-plus.svg'),
  copilot: require('./assets/brand-logos/copilot.svg'),
  spotify: require('./assets/brand-logos/spotify.svg'),
  amazonprime: require('./assets/brand-logos/amazon-prime.svg'),
  netflix: require('./assets/brand-logos/netflix.svg'),
};
import { FONT_FAMILY, installWebFont } from './theme/typography';

installWebFont();

const { colors: bottomBlurMaskColors, locations: bottomBlurMaskLocations } = easeGradient({
  colorStops: {
    0: { color: 'transparent' },
    0.48: { color: 'black' },
    1: { color: 'black' },
  },
});

const PAGES = [
  { title: 'Your subscriptions.\nSimplified.', subtitle: 'Tracking, insights, and control — all in one app.' },
  { title: 'Know where\nyour money goes.', subtitle: 'See every recurring payment together, at a glance.' },
  { title: 'Take control.\nKeep more.', subtitle: 'Find subscriptions you no longer need and let them go.' },
];

const addDays = (date, days) => { const next = new Date(date); next.setDate(next.getDate() + days); return next; };
const dateKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const parseDateKey = (value) => { const [year, month, day] = value.split('-').map(Number); const date = new Date(year, month - 1, day); return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day ? date : null; };
const INITIAL_SUBSCRIPTIONS = (() => {
  const today = new Date();
  return [
    { name: 'Spotify', amount: '$45', detail: 'Renews in 6 days', cadence: 'Yearly', mark: 'spotify', color: '#1ed760', dueDate: dateKey(addDays(today, 6)) },
    { name: 'Claude AI', amount: '$20', detail: 'Renews in 8 days', cadence: 'Monthly', mark: 'claude', color: '#df7957', dueDate: dateKey(addDays(today, 8)) },
    { name: 'ChatGPT', amount: '$20', detail: 'Renews in 12 days', cadence: 'Monthly', mark: 'chatgpt', color: '#10a983', dueDate: dateKey(addDays(today, 12)) },
    { name: 'Amazon Prime', amount: '$15', detail: 'Renews in 18 days', cadence: 'Monthly', mark: 'amazonprime', color: '#0779ff', dueDate: dateKey(addDays(today, 18)) },
    { name: 'Netflix', amount: '$16', detail: 'Renews in 22 days', cadence: 'Monthly', mark: 'netflix', color: '#e50914', dueDate: dateKey(addDays(today, 22)) },
  ];
})();

// Every onboarding coordinate below is measured against the 402 x 874
// reference frame so the screen matches the design 1:1.
const REF_HEIGHT = 874;

const DOT_ACTIVE_WIDTH = 24.5;
const DOT_INACTIVE_WIDTH = 7.9;
const ENTER_EASING = Easing.out(Easing.cubic);
const DOT_GAP = 14;
// The connected track runs behind the dots; its fill ends at the centre of the
// current (wide) dot, so it follows `progress` with the finger and the CTA.
const TRACK_WIDTH = (PAGES.length - 1) * DOT_INACTIVE_WIDTH + DOT_ACTIVE_WIDTH + (PAGES.length - 1) * DOT_GAP;
const TRACK_PAGES = PAGES.map((_, index) => index);
const TRACK_STOPS = PAGES.map((_, index) => index * (DOT_INACTIVE_WIDTH + DOT_GAP) + DOT_ACTIVE_WIDTH / 2);

function PaginationDot({ index, progress, selected, onPress, reduceMotion }) {
  const pop = useSharedValue(1);
  // A small spring pop when this dot becomes the settled page.
  useAnimatedReaction(
    () => Math.abs(progress.value - index) < 0.02,
    (settled, previous) => {
      if (reduceMotion || !settled || previous !== false) return;
      pop.value = withSequence(withSpring(1.15, { damping: 10, stiffness: 260 }), withSpring(1, { damping: 10, stiffness: 260 }));
    },
    [reduceMotion],
  );
  const dotStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pop.value }],
    width: interpolate(progress.value, [index - 1, index, index + 1], [DOT_INACTIVE_WIDTH, DOT_ACTIVE_WIDTH, DOT_INACTIVE_WIDTH], Extrapolation.CLAMP),
    backgroundColor: interpolateColor(progress.value, [index - 1, index, index + 1], ['#555555', '#ffffff', '#555555']),
  }));
  return (
    <Pressable accessibilityRole="tab" accessibilityLabel={`Page ${index + 1}`} accessibilityState={{ selected }}
      hitSlop={{ top: 14, bottom: 14, left: 4, right: 4 }} onPress={onPress}>
      <Reanimated.View style={[styles.dot, dotStyle]} />
    </Pressable>
  );
}

// Each page's copy is stacked in the same spot and driven by the pager's
// scroll position, so the text slides and fades in step with the finger.
function ProgressTrack({ progress }) {
  const fillStyle = useAnimatedStyle(() => {
    const end = interpolate(progress.value, TRACK_PAGES, TRACK_STOPS, Extrapolation.CLAMP);
    const fill = Math.max(end / TRACK_WIDTH, 0.0001);
    // scaleX grows from the centre, so shift it to keep the left edge fixed.
    return { transform: [{ translateX: -(TRACK_WIDTH * (1 - fill)) / 2 }, { scaleX: fill }] };
  });
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.track}>
      <View style={styles.trackLine} />
      <Reanimated.View style={[styles.trackFill, fillStyle]} />
    </View>
  );
}

function PageCopy({ item, index, progress, active }) {
  const titleStyle = useAnimatedStyle(() => {
    const d = progress.value - index;
    return {
      opacity: interpolate(d, [-0.7, 0, 0.7], [0, 1, 0], Extrapolation.CLAMP),
      transform: [{ translateX: interpolate(d, [-1, 0, 1], [56, 0, -56], Extrapolation.CLAMP) }],
    };
  });
  // The subtitle travels further than the title, which gives a small stagger.
  const subtitleStyle = useAnimatedStyle(() => {
    const d = progress.value - index;
    return {
      opacity: interpolate(d, [-0.55, 0, 0.55], [0, 1, 0], Extrapolation.CLAMP),
      transform: [{ translateX: interpolate(d, [-1, 0, 1], [96, 0, -96], Extrapolation.CLAMP) }],
    };
  });
  return (
    <View style={styles.copyBlock} pointerEvents="none"
      accessibilityElementsHidden={!active} importantForAccessibility={active ? 'auto' : 'no-hide-descendants'}>
      <Reanimated.View entering={FadeInDown.delay(350).duration(650).easing(ENTER_EASING)} style={{ width: '100%' }}>
        <Reanimated.View style={titleStyle}>
          <Text numberOfLines={2} style={styles.title}>{item.title}</Text>
        </Reanimated.View>
      </Reanimated.View>
      <Reanimated.View entering={FadeInDown.delay(520).duration(650).easing(ENTER_EASING)}>
        <Reanimated.View style={subtitleStyle}>
          <Text numberOfLines={1} style={styles.subtitle}>{item.subtitle}</Text>
        </Reanimated.View>
      </Reanimated.View>
    </View>
  );
}

function OnboardingScreen({ onFinish, onLogin }) {
  const { width, height } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const [page, setPage] = useState(0);
  const [notice, setNotice] = useState('');
  const pagerRef = useRef(null);
  const finishing = useRef(false);
  const v = height / REF_HEIGHT;

  // 0 = first page, 1 = second page, ... follows the pager's scroll offset.
  const progress = useSharedValue(0);
  const exit = useSharedValue(1);
  const ctaScale = useSharedValue(1);
  const chevronNudge = useSharedValue(0);

  const onScroll = useAnimatedScrollHandler((event) => {
    progress.value = event.contentOffset.x / event.layoutMeasurement.width;
  });

  useEffect(() => {
    if (reduceMotion) return undefined;
    // A small "this goes forward" nudge on the CTA chevron, repeated with a pause.
    chevronNudge.value = withDelay(1600, withRepeat(withSequence(
      withTiming(3.5, { duration: 420, easing: Easing.out(Easing.quad) }),
      withTiming(0, { duration: 520, easing: Easing.inOut(Easing.quad) }),
      withDelay(2200, withTiming(0, { duration: 0 })),
    ), -1));
    return () => cancelAnimation(chevronNudge);
  }, [reduceMotion]);

  const selectPage = (index) => {
    setPage(index);
    setNotice('');
    pagerRef.current?.scrollTo({ x: width * index, animated: true });
  };
  const onSwipeEnd = (event) => setPage(Math.round(event.nativeEvent.contentOffset.x / width));
  const finish = () => {
    if (finishing.current) return;
    finishing.current = true;
    if (reduceMotion) { onFinish(); return; }
    exit.value = withTiming(0, { duration: 320, easing: Easing.in(Easing.quad) }, (done) => {
      if (done) runOnJS(onFinish)();
    });
  };
  const moveForward = () => {
    if (page < PAGES.length - 1) selectPage(page + 1);
    else finish();
  };

  const rootStyle = useAnimatedStyle(() => ({ opacity: exit.value }));
  const ctaStyle = useAnimatedStyle(() => ({ transform: [{ scale: ctaScale.value }] }));
  const chevronStyle = useAnimatedStyle(() => ({ transform: [{ translateX: chevronNudge.value }] }));

  return (
    <Reanimated.View style={[styles.root, rootStyle]}>
      <StatusBar barStyle="light-content" />
      <Artwork width={width} height={height} progress={progress} />
      <OnboardingHero progress={progress} width={width} v={v} reduceMotion={reduceMotion} subscriptions={INITIAL_SUBSCRIPTIONS}
        renderMark={(item, size) => <ServiceMark kind={item.mark || item.name.toLowerCase()} size={size} />} />
      <Reanimated.ScrollView ref={pagerRef} horizontal pagingEnabled showsHorizontalScrollIndicator={false}
        onScroll={onScroll} onMomentumScrollEnd={onSwipeEnd} scrollEventThrottle={16} style={styles.pager}
        contentContainerStyle={{ width: width * PAGES.length }} accessible={false}>
        {PAGES.map((item) => <View key={item.title} style={{ width, height: Math.min(height, 900) }} />)}
      </Reanimated.ScrollView>
      <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
        <Reanimated.View entering={FadeIn.delay(150).duration(500)} style={[styles.pagination, { top: 140.72 * v, gap: DOT_GAP }]}
          accessibilityRole="tablist" accessibilityLabel="Onboarding pages">
          <ProgressTrack progress={progress} />
          {PAGES.map((item, index) => (
            <PaginationDot key={item.title} index={index} progress={progress} selected={page === index} onPress={() => selectPage(index)} reduceMotion={reduceMotion} />
          ))}
        </Reanimated.View>
        <View pointerEvents="none" style={[styles.copy, { top: 165 * v }]}>
          {PAGES.map((item, index) => <PageCopy key={item.title} item={item} index={index} progress={progress} active={page === index} />)}
        </View>
        <View style={[styles.actions, { top: 686 * v }]}>
          <Reanimated.View entering={FadeInDown.delay(700).duration(700).easing(ENTER_EASING)} style={styles.cta}>
            <Reanimated.View style={[{ width: '100%', height: '100%' }, ctaStyle]}>
              <Pressable accessibilityRole="button" onPress={moveForward}
                onPressIn={() => { ctaScale.value = withSpring(0.965, { damping: 16, stiffness: 420 }); }}
                onPressOut={() => { ctaScale.value = withSpring(1, { damping: 11, stiffness: 260 }); }}
                style={({ pressed }) => [{ width: '100%', height: '100%' }, pressed && { opacity: 0.92 }]}>
                <SquircleSurface cornerSmoothing={0.82} style={styles.ctaSurface}>
                  <Text style={styles.ctaText}>Sign up for free</Text>
                  <Reanimated.View style={[styles.chevron, chevronStyle]}>
                    <View style={[styles.chevronBar, styles.chevronTop]} />
                    <View style={[styles.chevronBar, styles.chevronBottom]} />
                  </Reanimated.View>
                </SquircleSurface>
              </Pressable>
            </Reanimated.View>
          </Reanimated.View>
          <Reanimated.View entering={FadeInDown.delay(850).duration(700).easing(ENTER_EASING)}>
            <Pressable accessibilityRole="button" hitSlop={{ top: 12, bottom: 12, left: 24, right: 24 }}
              onPress={onLogin} style={styles.loginButton}>
              <Text style={styles.loginText}>Already signed up? <Text style={styles.loginStrong}>Log in</Text></Text>
            </Pressable>
          </Reanimated.View>
          {!!notice && (
            <Reanimated.Text entering={FadeInDown.duration(250)} exiting={FadeOut.duration(200)}
              accessibilityLiveRegion="polite" style={styles.notice}>{notice}</Reanimated.Text>
          )}
        </View>
      </View>
    </Reanimated.View>
  );
}

function ServiceMark({ kind, size = 44 }) {
  const common = { alignItems: 'center', justifyContent: 'center' };
  const brand = (kind || '').toLowerCase().replace(/[^a-z]/g, '');
  if (brand === 'chatgpt') return <View style={[common, { width: size, height: size, borderRadius: size / 2, backgroundColor: '#10a983' }]}><HeaderSvgIcon source={BRAND_MARKS.chatgpt} size={size * 0.72} /></View>;
  if (brand === 'spotify') return <HeaderSvgIcon source={BRAND_MARKS.spotify} size={size} />;
  if (brand === 'disney') return <HeaderSvgIcon source={BRAND_MARKS.disney} size={size * 1.55} />;
  if (brand === 'amazonprime') return <HeaderSvgIcon source={BRAND_MARKS.amazonprime} size={size * 1.65} />;
  if (brand === 'netflix') return <HeaderSvgIcon source={BRAND_MARKS.netflix} size={size * 0.72} />;
  const source = brand === 'grokbuild'
    ? (size <= 38 ? BRAND_MARKS.grokbuildWhite : BRAND_MARKS.grokbuild)
    : BRAND_MARKS[brand];
  if (source) return <HeaderSvgIcon source={source} size={size} />;
  return <View style={[common, { width: size, height: size, borderRadius: size * 0.2, backgroundColor: '#777' }]}><Text style={{ color: '#fff', fontSize: size * 0.58, fontWeight: '700' }}>{(kind || 'app').slice(0, 1).toUpperCase()}</Text></View>;
}

function SummaryTile({ service, label, amount, share, tone, textColor, wide, top }) {
  return (
    <View style={[styles.summaryTile, { backgroundColor: tone }, wide && styles.summaryWide, top && styles.summaryTop]}>
      <View style={styles.tileBrand}><ServiceMark kind={service} size={wide ? 34 : 30} color={textColor} /><Text numberOfLines={1} style={[styles.tileName, { color: textColor, fontSize: wide ? 22 : 18 }]}>{label}</Text></View>
      <View style={styles.tileBottom}><Text style={[styles.tileAmount, { color: textColor, fontSize: wide ? 27 : 22 }]}>{amount}</Text><Text style={styles.sharePill}>{share}</Text></View>
    </View>
  );
}

function SummarySection({ onOpen, blurTarget }) {
  return (
    <View style={styles.summaryOuter}>
      {blurTarget && (
        <BlurView
          pointerEvents="none"
          blurTarget={blurTarget}
          blurMethod="dimezisBlurView"
          intensity={40}
          tint="default"
          style={styles.summaryBlur}
        />
      )}
      <View style={styles.sectionHeading}>
        <Text style={styles.summaryTitle}>Subscription Summary</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Open subscription summary" onPress={onOpen} style={styles.circleButton}><HeaderSvgIcon source={require('./assets/trailing-icon.svg')} size={24} /></Pressable>
      </View>
      <View style={styles.summaryInner}>
        <View style={styles.summaryGrid}>
          <SummaryTile service="claude" label="Claude" amount="$200" share="50%" tone="#f1cbb9" textColor="#0b0808" wide top />
          <SummaryTile service="chatgpt" label="ChatGPT" amount="$100" share="50%" tone="#e8e8e8" textColor="#202024" top />
          <SummaryTile service="disney" label="Disney+" amount="$12" share="15%" tone="#fff" textColor="#171717" />
          <SummaryTile service="grokbuild" label="Grok Build" amount="$20" share="15%" tone="#050505" textColor="#fff" />
          <SummaryTile service="perplexity" label="Perplexity" amount="$12" share="50%" tone="#aeebee" textColor="#278694" />
        </View>
      </View>
    </View>
  );
}

function CarouselSection({ onOpen }) {
  const items = [
    { name: 'Copilot', amount: '$10,00/M', renewal: 'Renews on Nov 28', mark: 'copilot' },
    { name: 'Perplexity', amount: '$20,00/M', renewal: 'Renews on Jan 12', mark: 'perplexity' },
    { name: 'Grok Build', amount: '$20,00/M', renewal: 'Renews on May 08', mark: 'grokbuild' },
    { name: 'Claude', amount: '$20,00/M', renewal: 'Renews on Dec 02', mark: 'claude' },
  ];
  return (
    <View style={styles.whiteSection}>
      <View style={styles.sectionHeading}><Text style={styles.whiteHeading}>Upcoming Subscriptions</Text><Pressable accessibilityRole="button" accessibilityLabel="Open upcoming subscriptions" onPress={onOpen} style={styles.lightCircle}><Text style={styles.chevronRight}>›</Text></Pressable></View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.carouselContent}>
        {items.map((item) => <SquircleSurface key={item.name} cornerSmoothing={1} style={styles.carouselCard}>
          <ServiceMark kind={item.mark} size={54} />
          <Text style={styles.carouselName} numberOfLines={1}>{item.name}</Text>
          <Text style={styles.carouselAmount}>{item.amount}</Text>
          <Text style={styles.carouselRenewal}>{item.renewal}</Text>
        </SquircleSurface>)}
      </ScrollView>
    </View>
  );
}

function RenewalSection({ subscriptions, onOpen }) {
  return (
    <View style={styles.whiteSection}>
      <View style={styles.sectionHeading}><Text style={styles.whiteHeading}>Upcoming Subscriptions</Text><Pressable accessibilityRole="button" accessibilityLabel="Open renewal list" onPress={onOpen} style={styles.lightCircle}><Text style={styles.chevronRight}>›</Text></Pressable></View>
      <View style={styles.renewalList}>
        {subscriptions.map((item, index) => <SquircleSurface cornerSmoothing={1} style={styles.renewalRow} key={`${item.name}-${index}`}>
          <ServiceMark kind={item.mark || item.name.toLowerCase()} size={52} color={item.color} />
          <View style={styles.renewalCopy}><Text style={styles.renewalName} numberOfLines={1}>{item.name}</Text><Text style={styles.renewalDetail} numberOfLines={1}>{item.detail}</Text></View>
          <View style={styles.renewalCost}><Text style={styles.renewalAmount}>{item.amount}</Text><Text style={styles.renewalCadence}>{item.cadence}</Text></View>
        </SquircleSurface>)}
      </View>
    </View>
  );
}

function CalendarPage({ subscriptions, selectedDate, onSelectDate, onAdd, blurTarget, onScroll, compactHeader, compactHeaderProgress, headerBlurProps, insets, scale }) {
  const { height } = useWindowDimensions();
  const [expanded, setExpanded] = useState(false);
  const weekStart = new Date(selectedDate);
  const mondayOffset = (weekStart.getDay() + 6) % 7;
  weekStart.setDate(weekStart.getDate() - mondayOffset);
  const week = Array.from({ length: 7 }, (_, index) => addDays(weekStart, index));
  const dayKey = dateKey(selectedDate);
  const events = subscriptions.filter((item) => item.dueDate === dayKey);
  const moveDay = (amount) => onSelectDate(addDays(selectedDate, amount));
  const monthStart = new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1);
  const monthOffset = (monthStart.getDay() + 6) % 7;
  const gridStart = addDays(monthStart, -monthOffset);
  const monthRowCount = Math.ceil((monthOffset + new Date(selectedDate.getFullYear(), selectedDate.getMonth() + 1, 0).getDate()) / 7);
  const monthDays = Array.from({ length: monthRowCount * 7 }, (_, index) => addDays(gridStart, index));
  const dayTitle = selectedDate.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric' });
  const headerDate = selectedDate.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'long' });
  const datePanResponder = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_, gesture) => gesture.dy > 12 && Math.abs(gesture.dy) > Math.abs(gesture.dx),
    onPanResponderRelease: (_, gesture) => { if (gesture.dy > 36) setExpanded(true); },
  })).current;
  const handlePanResponder = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_, gesture) => gesture.dy < -10 && Math.abs(gesture.dy) > Math.abs(gesture.dx),
    onPanResponderRelease: (_, gesture) => { if (gesture.dy < -22) setExpanded(false); },
  })).current;
  const toggleExpanded = () => setExpanded((value) => !value);
  return (
    <View style={styles.calendarPageRoot}>
      <BlurTargetView ref={blurTarget} style={styles.calendarBlurTarget}>
      <SafeAreaView edges={['top']} style={styles.calendarSafe}>
      <Reanimated.ScrollView contentContainerStyle={[styles.calendarScrollContent, { paddingBottom: 132 * scale }]} showsVerticalScrollIndicator={false} scrollEventThrottle={16} onScroll={onScroll}>
      <View style={styles.calendarTop}>
        <Pressable accessibilityRole="button" accessibilityLabel={expanded ? 'Collapse month calendar' : 'Expand month calendar'} accessibilityState={{ expanded }} onPress={toggleExpanded} style={styles.calendarMonthButton}>
          <Text style={styles.calendarMonth}>{headerDate}</Text><Text style={styles.calendarMonthChevron}>{expanded ? '⌃' : '⌄'}</Text>
        </Pressable>
        <View style={styles.calendarTopActions}>
          <Pressable accessibilityRole="button" accessibilityLabel="Go to today" onPress={() => onSelectDate(new Date())} style={styles.calendarTopIcon}><HeaderSvgIcon source={require('./assets/calendar-01.svg')} size={25} /></Pressable>
        </View>
      </View>
      <View {...(!expanded ? datePanResponder.panHandlers : {})} style={styles.calendarDateArea}>
        {expanded ? <View style={styles.monthGrid}>
          <View style={styles.monthWeekdays}>{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((label, index) => <Text key={`${label}-${index}`} style={styles.monthWeekday}>{label}</Text>)}</View>
          {Array.from({ length: monthRowCount }, (_, row) => <View key={row} style={styles.monthWeek}>
            {monthDays.slice(row * 7, row * 7 + 7).map((date) => {
              const key = dateKey(date);
              const selected = key === dayKey;
              const inMonth = date.getMonth() === selectedDate.getMonth();
              const hasRenewal = subscriptions.some((item) => item.dueDate === key);
              return <Pressable key={key} accessibilityRole="button" accessibilityLabel={date.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })} accessibilityState={{ selected }} onPress={() => onSelectDate(date)} style={styles.monthDayCell}>
                <View style={[styles.monthDayCircle, selected && styles.monthDayCircleSelected]}><Text style={[styles.monthDayText, !inMonth && styles.monthDayOutside, selected && styles.monthDayTextSelected]}>{date.getDate()}</Text></View>
                {hasRenewal && <View style={[styles.monthDot, selected && styles.monthDotSelected]} />}
              </Pressable>;
            })}
          </View>)}
        </View> : <View style={styles.weekStrip}>
          {week.map((date) => {
            const key = dateKey(date);
            const selected = key === dayKey;
            const hasRenewal = subscriptions.some((item) => item.dueDate === key);
            return <Pressable key={key} accessibilityRole="button" accessibilityLabel={date.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })} accessibilityState={{ selected }} onPress={() => onSelectDate(date)} style={styles.weekCell}>
              <Text style={styles.weekLabel}>{date.toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 1)}</Text>
              <View style={[styles.weekDay, selected && styles.weekDaySelected]}><Text style={[styles.weekDayText, selected && styles.weekDayTextSelected]}>{date.getDate()}</Text></View>
              {hasRenewal && <View style={[styles.weekDot, selected && styles.weekDotSelected]} />}
            </Pressable>;
          })}
        </View>}
      </View>
      {expanded && <View {...handlePanResponder.panHandlers} style={styles.calendarGrabberArea}><View style={styles.calendarGrabber} /></View>}
      <View style={[styles.calendarPanel, { flex: 0, minHeight: Math.max(420, height - (expanded ? 425 : 310)) }]}>
        <View style={styles.calendarPanelHeader}>
          <Text style={styles.calendarDayTitle}>{dayTitle}</Text>
          <View style={styles.dayControls}>
            <Pressable accessibilityRole="button" accessibilityLabel="Previous day" onPress={() => moveDay(-1)} style={styles.dayArrow}><Text style={styles.dayArrowText}>‹</Text></Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Next day" onPress={() => moveDay(1)} style={[styles.dayArrow, styles.dayArrowActive]}><Text style={[styles.dayArrowText, styles.dayArrowActiveText]}>›</Text></Pressable>
          </View>
        </View>
        {events.length ? <View style={styles.timelineContent}>
          <View style={styles.timelineCaption}><Text style={styles.timelineCaptionText}>SUBSCRIPTION RENEWALS</Text><Text style={styles.timelineCount}>{events.length}</Text></View>
          {events.map((item, index) => <View key={`${item.name}-${index}`} style={styles.timelineRow}>
            <View style={styles.timelineRail}><View style={styles.timelineDot} />{index < events.length - 1 && <View style={styles.timelineLine} />}</View>
            <LinearGradient colors={[`${item.color || '#742cff'}30`, `${item.color || '#742cff'}0b`]} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={styles.subscriptionEvent}>
              <View style={styles.eventLogo}><ServiceMark kind={item.mark || item.name.toLowerCase()} size={32} color={item.color} /></View>
              <View style={styles.eventCopy}><Text style={styles.eventName} numberOfLines={1}>{item.name}</Text><Text style={styles.eventDetail}>{parseDateKey(item.dueDate)?.toLocaleDateString(undefined, { month: 'long', day: 'numeric' }) || `${item.cadence} renewal`}</Text></View>
              <View style={styles.eventCost}><Text style={styles.eventAmount}>{item.amount}</Text><Text style={styles.eventCadence}>{item.cadence}</Text></View>
            </LinearGradient>
          </View>)}
        </View> : <View style={styles.calendarEmpty}>
          <View style={styles.emptyCalendarIcon}><HeaderSvgIcon source={require('./assets/calendar-01.svg')} size={28} /></View>
          <Text style={styles.emptyCalendarTitle}>{dayKey === dateKey(new Date()) ? 'Nothing due today' : 'No renewals this day'}</Text>
          <Text style={styles.emptyCalendarCopy}>Your subscriptions will appear here on their renewal dates.</Text>
        </View>}
        <Pressable accessibilityRole="button" accessibilityLabel="Add subscription" onPress={onAdd} style={styles.calendarAdd}><HeaderSvgIcon source={require('./assets/add-circle-half-dot.svg')} size={28} /></Pressable>
      </View>
      </Reanimated.ScrollView>
      </SafeAreaView>
      </BlurTargetView>
      <Animated.View
        pointerEvents={compactHeader ? 'auto' : 'none'}
        accessibilityElementsHidden={!compactHeader}
        importantForAccessibility={compactHeader ? 'auto' : 'no-hide-descendants'}
        style={[styles.compactHomeHeader, styles.calendarStickyHeader, {
          top: insets.top,
          height: 56 * scale,
          paddingHorizontal: 18 * scale,
          opacity: compactHeaderProgress,
          transform: [
            { translateY: compactHeaderProgress.interpolate({ inputRange: [0, 1], outputRange: [-16 * scale, 0] }) },
            { scale: compactHeaderProgress.interpolate({ inputRange: [0, 1], outputRange: [0.985, 1] }) },
          ],
        }]}
      >
        <MaskedView pointerEvents="none" style={[styles.compactHeaderBlur, { top: -insets.top, height: 56 * scale + insets.top }]} maskElement={<LinearGradient colors={topBlurMaskColors} locations={topBlurMaskLocations} style={StyleSheet.absoluteFill} />}>
          <View style={StyleSheet.absoluteFill}>
            <LinearGradient colors={['rgba(0,0,0,0.98)', 'rgba(0,0,0,0.7)', 'rgba(0,0,0,0.08)']} locations={[0, 0.58, 1]} style={StyleSheet.absoluteFill} />
            <AnimatedBlurView animatedProps={headerBlurProps} blurTarget={blurTarget} blurMethod="dimezisBlurView" tint="dark" style={[StyleSheet.absoluteFill, Platform.OS === 'web' && styles.webTopBlurMask]} />
          </View>
        </MaskedView>
        <Text numberOfLines={1} style={[styles.compactDateTitle, { fontSize: 17 * scale }]}>{headerDate}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Go to today" onPress={() => onSelectDate(new Date())} style={styles.headerIconButton}><HeaderSvgIcon source={require('./assets/calendar-01.svg')} size={28 * scale} /></Pressable>
      </Animated.View>
    </View>
  );
}

function AddSubscriptionModal({ visible, onClose, onAdd }) {
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [renewal, setRenewal] = useState('Renews in 1 month');
  const [cadence, setCadence] = useState('Monthly');
  const [dueDate, setDueDate] = useState(dateKey(addDays(new Date(), 30)));
  const submit = () => {
    if (!name.trim() || !amount.trim()) return;
    if (!parseDateKey(dueDate)) return;
    onAdd({ name: name.trim(), amount: amount.trim().startsWith('$') ? amount.trim() : `$${amount.trim()}`, detail: renewal.trim() || 'Renews soon', cadence: cadence.trim() || 'Monthly', mark: name.trim().toLowerCase(), color: '#6b34d8', dueDate });
    setName(''); setAmount(''); setRenewal('Renews in 1 month'); setCadence('Monthly'); setDueDate(dateKey(addDays(new Date(), 30))); onClose();
  };
  return <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
    <View style={styles.modalBackdrop}><View style={styles.modalCard}>
      <View style={styles.modalHeader}><Text style={styles.modalTitle}>Add Subscription</Text><Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose}><Text style={styles.modalClose}>×</Text></Pressable></View>
      <TextInput placeholder="Service name" placeholderTextColor="#888" value={name} onChangeText={setName} style={styles.input} />
      <TextInput placeholder="Price (e.g. 12)" placeholderTextColor="#888" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" style={styles.input} />
      <TextInput placeholder="Renewal (e.g. Renews in 6 days)" placeholderTextColor="#888" value={renewal} onChangeText={setRenewal} style={styles.input} />
      <TextInput placeholder="Due date (YYYY-MM-DD)" placeholderTextColor="#888" value={dueDate} onChangeText={setDueDate} style={styles.input} />
      <TextInput placeholder="Cadence (Monthly / Yearly)" placeholderTextColor="#888" value={cadence} onChangeText={setCadence} style={styles.input} />
      <Pressable accessibilityRole="button" onPress={submit} style={styles.saveButton}><Text style={styles.saveButtonText}>Add Subscription</Text></Pressable>
    </View></View>
  </Modal>;
}

function PlaceholderPage({ name, onBack }) {
  return <View style={styles.placeholderPage}>
    <Pressable onPress={onBack} style={styles.backButton}><Text style={styles.backText}>‹  Home</Text></Pressable>
    {name === 'Notifications' && <View style={styles.notificationStateIcon} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <HeaderSvgIcon source={require('./assets/notification-focused.svg')} size={24} />
    </View>}
    <Text style={styles.placeholderTitle}>{name}</Text>
    <Text style={styles.placeholderCopy}>Your subscriptions at a glance.</Text>
  </View>;
}

function HomeScreen() {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const scale = Math.min(width / 402, 1.35);
  const [tab, setTab] = useState('Home');
  const [modalVisible, setModalVisible] = useState(false);
  const [subscriptions, setSubscriptions] = useState(INITIAL_SUBSCRIPTIONS);
  const [selectedDate, setSelectedDate] = useState(() => parseDateKey(INITIAL_SUBSCRIPTIONS[0].dueDate) || new Date());
  const [section, setSection] = useState('');
  const [compactHeader, setCompactHeader] = useState(false);
  const scrollBlurTarget = useRef(null);
  const compactHeaderProgress = useRef(new Animated.Value(0)).current;
  const scrollOffset = useSharedValue(0);
  const compactState = useSharedValue(false);
  const onHomeScroll = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollOffset.value = Math.max(0, event.contentOffset.y);
      const shouldCompact = scrollOffset.value >= 88 * scale;
      if (compactState.value !== shouldCompact) {
        compactState.value = shouldCompact;
        runOnJS(setCompactHeader)(shouldCompact);
      }
    },
  }, [scale]);
  const headerBlurProps = useAnimatedProps(() => ({
    intensity: interpolate(
      scrollOffset.value,
      [56 * scale, 108 * scale, 190 * scale],
      [1, 22, 48],
      Extrapolation.CLAMP,
    ),
  }), [scale]);
  useEffect(() => {
    const animation = Animated.spring(compactHeaderProgress, {
      toValue: compactHeader ? 1 : 0,
      stiffness: 220,
      damping: 24,
      mass: 0.85,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [compactHeader, compactHeaderProgress]);
  const goTo = (target) => { setTab(target); setSection(''); };
  if (tab === 'Calendar') return <View style={styles.root}><StatusBar barStyle="light-content" /><CalendarScreen subscriptions={subscriptions} scale={scale} blurTargetRef={scrollBlurTarget} onOpenNotifications={() => goTo('Notifications')} renderMark={(item, size) => <ServiceMark kind={item.mark || item.name.toLowerCase()} size={size} />} /><BottomNavigation tab={tab} onTab={goTo} onAdd={() => setModalVisible(true)} scale={scale} blurTarget={scrollBlurTarget} /><AddSubscriptionModal visible={modalVisible} onClose={() => setModalVisible(false)} onAdd={(item) => setSubscriptions((current) => [item, ...current])} /></View>;
  if (tab !== 'Home') return <View style={styles.root}><StatusBar barStyle="light-content" /><BlurTargetView ref={scrollBlurTarget} style={styles.placeholderBlurTarget}><LinearGradient colors={['#100b18', '#591be0', '#eee6fa']} locations={[0, 0.68, 1]} style={StyleSheet.absoluteFill} /><TopGlow scale={scale} /><SafeAreaView style={styles.safeArea}><PlaceholderPage name={tab} onBack={() => goTo('Home')} /></SafeAreaView></BlurTargetView><BottomNavigation tab={tab} onTab={goTo} onAdd={() => setModalVisible(true)} scale={scale} blurTarget={scrollBlurTarget} /><AddSubscriptionModal visible={modalVisible} onClose={() => setModalVisible(false)} onAdd={(item) => setSubscriptions((current) => [item, ...current])} /></View>;
  if (section) return <View style={styles.root}><StatusBar barStyle="light-content" /><BlurTargetView ref={scrollBlurTarget} style={styles.placeholderBlurTarget}><LinearGradient colors={['#100b18', '#591be0', '#eee6fa']} locations={[0, 0.68, 1]} style={StyleSheet.absoluteFill} /><TopGlow scale={scale} /><SafeAreaView style={styles.safeArea}><PlaceholderPage name={section} onBack={() => setSection('')} /></SafeAreaView></BlurTargetView><BottomNavigation tab={tab} onTab={goTo} onAdd={() => setModalVisible(true)} scale={scale} blurTarget={scrollBlurTarget} /><AddSubscriptionModal visible={modalVisible} onClose={() => setModalVisible(false)} onAdd={(item) => setSubscriptions((current) => [item, ...current])} /></View>;
  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" />
      <LinearGradient colors={['#100b18', '#180c27', '#36116f', '#6422eb', '#e8def5']} locations={[0, 0.35, 0.58, 0.8, 1]} style={StyleSheet.absoluteFill} />
      <TopGlow scale={scale} />
      <View style={styles.homeSafe}>
        <SafeAreaView edges={['top']} style={styles.homeContent}>
        <BlurTargetView ref={scrollBlurTarget} style={styles.homeContent}>
        <Reanimated.ScrollView
          contentContainerStyle={[styles.homeScroll, { paddingTop: 12, paddingHorizontal: 16 * scale, paddingBottom: 130 * scale }]}
          showsVerticalScrollIndicator={false}
          scrollEventThrottle={16}
          onScroll={onHomeScroll}
        >
          <View style={styles.homeHeader}>
            <View><Text style={[styles.todayTitle, { fontSize: 34 * scale }]}>Today</Text><Text style={[styles.dateTitle, { fontSize: 25 * scale }]}>Wed, 12 November</Text></View>
            <View style={styles.headerActions}>
              <Pressable accessibilityRole="button" accessibilityLabel="Notifications" onPress={() => goTo('Notifications')} style={styles.headerIconButton}>
                <HeaderSvgIcon source={require('./assets/notification-square.svg')} size={32 * scale} />
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel="Calendar" onPress={() => goTo('Calendar')} style={styles.headerIconButton}>
                <HeaderSvgIcon source={require('./assets/calendar-01.svg')} size={32 * scale} />
              </Pressable>
            </View>
          </View>
          <SummarySection onOpen={() => setSection('Subscription Summary')} blurTarget={scrollBlurTarget} />
          <CarouselSection onOpen={() => setSection('Upcoming Subscriptions')} />
          <RenewalSection subscriptions={subscriptions} onOpen={() => setSection('Upcoming Subscriptions')} />
        </Reanimated.ScrollView>
        </BlurTargetView>
        </SafeAreaView>
        <Animated.View
          pointerEvents={compactHeader ? 'auto' : 'none'}
          accessibilityElementsHidden={!compactHeader}
          importantForAccessibility={compactHeader ? 'auto' : 'no-hide-descendants'}
          style={[styles.compactHomeHeader, {
            top: insets.top,
            height: 56 * scale,
            paddingHorizontal: 18 * scale,
            opacity: compactHeaderProgress,
            transform: [
              { translateY: compactHeaderProgress.interpolate({ inputRange: [0, 1], outputRange: [-16 * scale, 0] }) },
              { scale: compactHeaderProgress.interpolate({ inputRange: [0, 1], outputRange: [0.985, 1] }) },
            ],
          }]}
        >
          <DarkTopBlur blurTarget={scrollBlurTarget} top={-insets.top} height={56 * scale + insets.top} animatedProps={headerBlurProps} />
          <Text numberOfLines={1} style={[styles.compactDateTitle, { fontSize: 17 * scale }]}>Wed, 12 November</Text>
          <View style={styles.compactHeaderActions}>
            <Pressable accessibilityRole="button" accessibilityLabel="Calendar" onPress={() => goTo('Calendar')} style={styles.headerIconButton}>
              <HeaderSvgIcon source={require('./assets/calendar-01.svg')} size={28 * scale} />
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Notifications" onPress={() => goTo('Notifications')} style={styles.headerIconButton}>
              <HeaderSvgIcon source={require('./assets/notification-square.svg')} size={28 * scale} />
            </Pressable>
          </View>
        </Animated.View>
      </View>
      <BottomNavigation tab={tab} onTab={goTo} onAdd={() => setModalVisible(true)} scale={scale} blurTarget={scrollBlurTarget} />
      <AddSubscriptionModal visible={modalVisible} onClose={() => setModalVisible(false)} onAdd={(item) => setSubscriptions((current) => [item, ...current])} />
    </View>
  );
}

function BottomNavigation({ tab, onTab, onAdd, scale, blurTarget }) {
  const blurTint = tab === 'Calendar' ? 'dark' : 'light';
  const navItems = [
    { name: 'Home', icon: require('./assets/home-04.svg'), focusedIcon: require('./assets/home-focused.svg') },
    { name: 'Calendar', icon: require('./assets/calendar-nav.svg'), focusedIcon: require('./assets/calendar-focused.svg') },
    { name: 'Profile', icon: require('./assets/user-profile.svg'), focusedIcon: require('./assets/user-profile-focused.svg') },
  ];
  return <View style={[styles.bottomDock, { paddingHorizontal: 16 * scale, paddingBottom: 8 * scale, gap: 8 * scale }]}>
    {blurTarget && (Platform.OS === 'web'
      ? <BlurView
        pointerEvents="none"
        intensity={42}
        tint={blurTint}
        style={[styles.bottomDockBlur, styles.webBottomBlurMask]}
      />
      : <MaskedView
      pointerEvents="none"
      style={styles.bottomDockBlur}
      maskElement={<LinearGradient colors={bottomBlurMaskColors} locations={bottomBlurMaskLocations} style={StyleSheet.absoluteFill} />}
    >
      <View style={StyleSheet.absoluteFill}>
        <BlurView blurTarget={blurTarget} blurMethod="dimezisBlurView" intensity={42} tint={blurTint} style={StyleSheet.absoluteFill} />
        <LinearGradient colors={['rgba(16,8,27,0)', tab === 'Calendar' ? 'rgba(16,8,27,0.4)' : 'rgba(16,8,27,0.18)']} style={StyleSheet.absoluteFill} />
      </View>
    </MaskedView>)}
    <View style={[styles.tabBar, blurTarget && styles.tabBarTranslucent]}>
      {navItems.map(({ name, icon, focusedIcon }) => <Pressable accessibilityRole="button" accessibilityLabel={name} accessibilityState={{ selected: tab === name }} key={name} onPress={() => onTab(name)} style={[styles.navItem, tab === name && styles.navItemActive]}><HeaderSvgIcon source={tab === name ? focusedIcon : icon} size={25 * scale} />{tab === name && <Text style={[styles.navLabel, { fontSize: 16 * scale }]}>{name}</Text>}</Pressable>)}
    </View>
    <Pressable accessibilityRole="button" accessibilityLabel="Add subscription" onPress={onAdd} style={[styles.addButton, styles.addButtonIconOnly, { minWidth: 50 * scale }]}><HeaderSvgIcon source={require('./assets/add-circle-half-dot.svg')} size={25 * scale} /></Pressable>
  </View>;
}

export default function App() {
  const [started, setStarted] = useState(false);
  const [showLogin, setShowLogin] = useState(false);
  return <SafeAreaProvider>{showLogin ? <LoginScreen onLogin={() => { setShowLogin(false); setStarted(true); }} /> : started ? <Reanimated.View entering={FadeIn.duration(400)} style={{ flex: 1 }}><HomeScreen /></Reanimated.View> : <OnboardingScreen onFinish={() => setStarted(true)} onLogin={() => setShowLogin(true)} />}</SafeAreaProvider>;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#08060c', overflow: 'hidden' }, safeArea: { flex: 1, zIndex: 1 }, pager: { ...StyleSheet.absoluteFillObject },
  calendarSafe: { flex: 1, paddingHorizontal: 16, paddingTop: 3 }, calendarTop: { height: 45, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, calendarMonthButton: { flexDirection: 'row', alignItems: 'center', gap: 9 }, calendarMonth: { fontFamily: FONT_FAMILY, color: '#8b8990', fontSize: 22, fontWeight: '600', letterSpacing: -0.5 }, calendarMonthChevron: { color: '#a7a5ab', fontSize: 23, marginTop: -5 }, calendarTopActions: { flexDirection: 'row', alignItems: 'center', gap: 7 }, calendarTopIcon: { width: 34, height: 36, alignItems: 'center', justifyContent: 'center' }, weekStrip: { height: 78, flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', paddingTop: 7, marginBottom: 4 }, weekCell: { flex: 1, alignItems: 'center', gap: 6 }, weekLabel: { fontFamily: FONT_FAMILY, color: '#77747d', fontSize: 12, textTransform: 'uppercase' }, weekDay: { width: 39, height: 48, borderRadius: 7, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(15,3,34,0.7)' }, weekDaySelected: { backgroundColor: '#742cff', shadowColor: '#9c6aff', shadowOpacity: 0.38, shadowRadius: 9, elevation: 5 }, weekDayText: { fontFamily: FONT_FAMILY, color: '#fff', fontSize: 17, fontWeight: '600' }, weekDayTextSelected: { color: '#fff' }, weekDot: { position: 'absolute', bottom: -2, width: 3, height: 3, borderRadius: 2, backgroundColor: '#d1b8ff' }, weekDotSelected: { backgroundColor: '#fff' }, calendarPanel: { flex: 1, minHeight: 0, marginBottom: 92, borderRadius: 10, backgroundColor: '#fff', paddingTop: 28, paddingHorizontal: 16, paddingBottom: 14, overflow: 'hidden' }, calendarPanelHeader: { height: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 7 }, calendarDayTitle: { fontFamily: FONT_FAMILY, color: '#111', fontSize: 22, fontWeight: '700', letterSpacing: -0.5 }, dayControls: { flexDirection: 'row', alignItems: 'center', gap: 7 }, dayArrow: { width: 34, height: 34, borderRadius: 17, borderWidth: 1, borderColor: '#aaa', alignItems: 'center', justifyContent: 'center' }, dayArrowActive: { borderColor: '#742cff', backgroundColor: '#742cff' }, dayArrowText: { fontSize: 26, lineHeight: 30, color: '#555', marginTop: -2 }, dayArrowActiveText: { color: '#fff' }, timelineContent: { paddingTop: 7, paddingBottom: 30 }, timelineCaption: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 17 }, timelineCaptionText: { fontFamily: FONT_FAMILY, color: '#98939e', fontSize: 11, fontWeight: '700', letterSpacing: 1 }, timelineCount: { fontFamily: FONT_FAMILY, color: '#6b31d6', fontSize: 12, fontWeight: '700' }, timelineRow: { minHeight: 85, flexDirection: 'row' }, timelineRail: { width: 19, alignItems: 'center' }, timelineDot: { width: 9, height: 9, marginTop: 21, borderRadius: 5, backgroundColor: '#742cff', zIndex: 1 }, timelineLine: { position: 'absolute', top: 27, bottom: -1, width: 1, backgroundColor: '#dfd3f5' }, subscriptionEvent: { flex: 1, height: 66, borderRadius: 34, backgroundColor: '#eee2ff', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, gap: 10 }, eventLogo: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }, eventCopy: { flex: 1, minWidth: 0 }, eventName: { fontFamily: FONT_FAMILY, color: '#1c1921', fontSize: 15, fontWeight: '600' }, eventDetail: { fontFamily: FONT_FAMILY, color: '#706b77', fontSize: 12, marginTop: 3 }, eventCost: { alignItems: 'flex-end' }, eventAmount: { fontFamily: FONT_FAMILY, color: '#25202c', fontSize: 15, fontWeight: '700' }, eventCadence: { fontFamily: FONT_FAMILY, color: '#706b77', fontSize: 10, marginTop: 3 }, calendarEmpty: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 22, paddingBottom: 50 }, emptyCalendarIcon: { width: 56, height: 56, borderRadius: 28, backgroundColor: '#f3ecfc', alignItems: 'center', justifyContent: 'center', marginBottom: 15 }, emptyCalendarTitle: { fontFamily: FONT_FAMILY, color: '#24212a', fontSize: 18, fontWeight: '600' }, emptyCalendarCopy: { fontFamily: FONT_FAMILY, color: '#77717f', fontSize: 13, lineHeight: 19, textAlign: 'center', marginTop: 7 }, calendarAdd: { position: 'absolute', bottom: 12, alignSelf: 'center', width: 48, height: 48, borderRadius: 24, borderWidth: 2, borderColor: '#4c45a1', backgroundColor: '#742cff', alignItems: 'center', justifyContent: 'center' },
  pagination: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3.9, transform: [{ translateX: -2.2 }] }, dot: { height: 7.9, borderRadius: 3.95 },
  track: { position: 'absolute', left: '50%', marginLeft: -TRACK_WIDTH / 2, width: TRACK_WIDTH, top: 2.95, height: 2 }, trackLine: { ...StyleSheet.absoluteFillObject, borderRadius: 1, backgroundColor: 'rgba(255,255,255,0.18)' }, trackFill: { position: 'absolute', left: 0, top: 0, width: TRACK_WIDTH, height: 2, borderRadius: 1, backgroundColor: '#9c6aff' },
  copy: { position: 'absolute', left: 20, right: 20, height: 122 }, copyBlock: { position: 'absolute', top: 0, left: 0, right: 0, alignItems: 'center' }, title: { fontFamily: FONT_FAMILY, width: '100%', color: '#fff', textAlign: 'center', fontWeight: '700', fontSize: 32, lineHeight: 41.6, letterSpacing: 0 }, subtitle: { fontFamily: FONT_FAMILY, color: 'rgba(255,255,255,0.82)', textAlign: 'center', fontSize: 16, lineHeight: 21, letterSpacing: 0, marginTop: 15.9, fontWeight: '300' }, actions: { position: 'absolute', left: 20, right: 20, gap: 16.7 }, cta: { width: '100%', height: 52.5 }, ctaSurface: { width: '100%', height: '100%', borderRadius: 20, backgroundColor: '#fff', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16, paddingRight: 6 }, pressed: { opacity: 0.84, transform: [{ scale: 0.99 }] }, ctaText: { fontFamily: FONT_FAMILY, color: '#000', fontSize: 16, fontWeight: '400', letterSpacing: 0 }, chevron: { width: 7, height: 12 }, chevronBar: { position: 'absolute', width: 8.15, height: 1.8, borderRadius: 0.9, backgroundColor: '#000' }, chevronTop: { left: -0.9, top: 2.4, transform: [{ rotate: '41.5deg' }] }, chevronBottom: { left: -0.9, top: 7.8, transform: [{ rotate: '-41.5deg' }] }, loginButton: { alignItems: 'center', justifyContent: 'center' }, loginText: { fontFamily: FONT_FAMILY, color: 'rgba(255,255,255,0.8)', fontSize: 16, lineHeight: 21, letterSpacing: 0 }, loginStrong: { color: '#fff', fontWeight: '500' }, notice: { fontFamily: FONT_FAMILY, position: 'absolute', left: 0, right: 0, bottom: -26, textAlign: 'center', color: '#fff', fontSize: 13 },
  homeSafe: { flex: 1 }, homeContent: { flex: 1 }, homeScroll: { gap: 16 }, homeHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', paddingHorizontal: 2, marginBottom: 2 }, todayTitle: { fontFamily: FONT_FAMILY, color: '#fff', fontWeight: '700', letterSpacing: -1.2 }, dateTitle: { fontFamily: FONT_FAMILY, color: '#88868d', fontWeight: '600', marginTop: 10, letterSpacing: -0.9 }, headerActions: { flexDirection: 'row', gap: 12, paddingTop: 5 }, compactHomeHeader: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: 'transparent' }, compactHeaderBlur: { position: 'absolute', left: 0, right: 0 }, webTopBlurMask: { maskImage: 'linear-gradient(to bottom, black 0%, black 52%, transparent 100%)', WebkitMaskImage: 'linear-gradient(to bottom, black 0%, black 52%, transparent 100%)' }, webBottomBlurMask: { maskImage: 'linear-gradient(to top, black 0%, black 50%, transparent 100%)', WebkitMaskImage: 'linear-gradient(to top, black 0%, black 50%, transparent 100%)' }, placeholderBlurTarget: { flex: 1 }, compactDateTitle: { fontFamily: FONT_FAMILY, color: '#fff', fontWeight: '600', flexShrink: 1, letterSpacing: -0.4 }, compactHeaderActions: { flexDirection: 'row', alignItems: 'center', gap: 8 }, headerIconButton: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  summaryOuter: { backgroundColor: 'rgba(48,48,48,0.2)', borderRadius: 28, padding: 16, paddingTop: 16, gap: 12, overflow: 'hidden' }, summaryBlur: { ...StyleSheet.absoluteFillObject, borderRadius: 28 }, sectionHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }, summaryTitle: { fontFamily: FONT_FAMILY, color: '#fff', fontSize: 21, fontWeight: '600', letterSpacing: -0.5, flexShrink: 1 }, circleButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#fafafa', alignItems: 'center', justifyContent: 'center' }, diagonalArrow: { color: '#171717', fontSize: 28 }, summaryInner: { padding: 10, borderRadius: 18, borderWidth: 1, borderColor: '#ddd', backgroundColor: '#f8f8f8' }, summaryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 }, summaryTile: { flexGrow: 1, flexBasis: '30%', minWidth: '30%', height: 83, borderRadius: 16, padding: 9, justifyContent: 'space-between' }, summaryWide: { flexGrow: 2, flexBasis: '58%' }, summaryTop: { height: 71 }, tileBrand: { flexDirection: 'row', alignItems: 'center', gap: 6, minWidth: 0 }, tileName: { fontFamily: FONT_FAMILY, fontWeight: '500', flexShrink: 1, letterSpacing: -0.4 }, tileBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 4 }, tileAmount: { fontFamily: FONT_FAMILY, fontWeight: '500', letterSpacing: -0.8 }, sharePill: { fontFamily: FONT_FAMILY, color: '#222', backgroundColor: 'rgba(0,0,0,0.09)', paddingHorizontal: 9, paddingVertical: 4, borderRadius: 20, fontSize: 14 },
  whiteSection: { backgroundColor: '#fff', borderRadius: 20, borderWidth: 1, borderColor: '#ddd', padding: 16, gap: 12 }, whiteHeading: { fontFamily: FONT_FAMILY, flex: 1, color: '#111', fontSize: 21, fontWeight: '600', letterSpacing: -0.5 }, lightCircle: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#f6f6f6', alignItems: 'center', justifyContent: 'center' }, chevronRight: { color: '#080808', fontSize: 32, lineHeight: 36 }, carouselContent: { gap: 8, paddingRight: 6 }, carouselCard: { width: 102, height: 126, borderRadius: 8, borderWidth: 1, borderColor: '#f0f0f0', backgroundColor: '#fafafa', alignItems: 'center', justifyContent: 'center', padding: 8, gap: 2 }, carouselName: { fontFamily: FONT_FAMILY, color: '#070707', fontSize: 16, fontWeight: '600', marginTop: 1 }, carouselAmount: { fontFamily: FONT_FAMILY, color: '#5f5f5f', fontSize: 14 }, carouselRenewal: { fontFamily: FONT_FAMILY, color: '#4015a3', fontSize: 12, textAlign: 'center' }, renewalList: { gap: 9 }, renewalRow: { minHeight: 78, backgroundColor: '#f7f7f7', borderRadius: 8, padding: 10, flexDirection: 'row', alignItems: 'center', gap: 12 }, renewalCopy: { flex: 1, minWidth: 0 }, renewalName: { fontFamily: FONT_FAMILY, color: '#111', fontSize: 20, fontWeight: '500', letterSpacing: -0.5 }, renewalDetail: { fontFamily: FONT_FAMILY, color: '#646464', fontSize: 16, marginTop: 5 }, renewalCost: { alignItems: 'flex-end' }, renewalAmount: { fontFamily: FONT_FAMILY, color: '#111', fontSize: 20, fontWeight: '500' }, renewalCadence: { fontFamily: FONT_FAMILY, color: '#666', fontSize: 15, marginTop: 5 },
  bottomDock: { position: 'absolute', left: 0, right: 0, bottom: 4, flexDirection: 'row', alignItems: 'center' }, bottomDockBlur: { position: 'absolute', left: 0, right: 0, top: -58, bottom: -8 }, tabBar: { flex: 1, minHeight: 72, borderRadius: 25, backgroundColor: '#fff', padding: 5, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, tabBarTranslucent: { backgroundColor: 'rgba(255,255,255,0.48)' }, navItem: { flex: 1, height: 62, borderRadius: 22, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 }, navItemActive: { backgroundColor: 'rgba(222,222,222,0.84)', flex: 1.35 }, navIcon: { color: '#10182d' }, navLabel: { fontFamily: FONT_FAMILY, color: '#080808', fontWeight: '500' }, addButton: { minHeight: 72, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: '#100323', borderRadius: 22, paddingHorizontal: 12 }, addButtonIconOnly: { width: 50, minHeight: 56, height: 56, paddingHorizontal: 0, borderRadius: 13 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' }, modalCard: { backgroundColor: '#fff', borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 22, paddingBottom: 34, gap: 12 }, modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }, modalTitle: { fontFamily: FONT_FAMILY, fontSize: 24, fontWeight: '600', color: '#111' }, modalClose: { color: '#555', fontSize: 32 }, input: { fontFamily: FONT_FAMILY, minHeight: 50, borderRadius: 13, paddingHorizontal: 14, backgroundColor: '#f3f3f3', color: '#111', fontSize: 16 }, saveButton: { minHeight: 52, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: '#15052e', marginTop: 4 }, saveButtonText: { fontFamily: FONT_FAMILY, color: '#fff', fontSize: 17, fontWeight: '600' },
  calendarPageRoot: { flex: 1 }, calendarBlurTarget: { flex: 1 }, calendarScrollContent: { flexGrow: 1 }, calendarStickyHeader: { zIndex: 3 },
  calendarDateArea: { alignSelf: 'stretch' }, monthGrid: { paddingTop: 3, paddingBottom: 7 }, monthWeekdays: { height: 21, flexDirection: 'row', alignItems: 'center' }, monthWeekday: { flex: 1, textAlign: 'center', fontFamily: FONT_FAMILY, color: '#77747d', fontSize: 12 }, monthWeek: { height: 32, flexDirection: 'row', alignItems: 'center' }, monthDayCell: { flex: 1, height: 32, alignItems: 'center', justifyContent: 'center' }, monthDayCircle: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' }, monthDayCircleSelected: { backgroundColor: '#742cff', shadowColor: '#9c6aff', shadowOpacity: 0.4, shadowRadius: 9, elevation: 5 }, monthDayText: { fontFamily: FONT_FAMILY, color: '#fff', fontSize: 17, fontWeight: '400' }, monthDayTextSelected: { color: '#fff' }, monthDayOutside: { color: 'rgba(255,255,255,0.38)' }, monthDot: { position: 'absolute', bottom: 0, width: 3, height: 3, borderRadius: 2, backgroundColor: '#d2b9ff' }, monthDotSelected: { backgroundColor: '#fff' }, calendarGrabberArea: { height: 27, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 8 }, calendarGrabber: { width: 60, height: 5, borderRadius: 3, backgroundColor: '#fff' },
  placeholderPage: { flex: 1, padding: 24, justifyContent: 'center' }, backButton: { position: 'absolute', left: 24, top: 18 }, notificationStateIcon: { position: 'absolute', right: 24, top: 18, width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.92)', alignItems: 'center', justifyContent: 'center' }, backText: { color: '#fff', fontSize: 18 }, placeholderTitle: { fontFamily: FONT_FAMILY, color: '#fff', fontSize: 34, fontWeight: '700' }, placeholderCopy: { fontFamily: FONT_FAMILY, color: '#ddd', fontSize: 17, marginTop: 10 },
});
