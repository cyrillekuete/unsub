import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Modal,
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
import Reanimated, { Easing, Extrapolation, FadeIn, FadeInDown, FadeOut, cancelAnimation, interpolate, interpolateColor, runOnJS, useAnimatedProps, useAnimatedScrollHandler, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Artwork from './components/Artwork';
import HeaderSvgIcon from './components/HeaderSvgIcon';
import SquircleSurface from './components/SquircleSurface';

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

const AnimatedBlurView = Reanimated.createAnimatedComponent(BlurView);
const { colors: topBlurMaskColors, locations: topBlurMaskLocations } = easeGradient({
  colorStops: {
    0: { color: 'black' },
    0.52: { color: 'black' },
    1: { color: 'transparent' },
  },
});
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

const INITIAL_SUBSCRIPTIONS = [
  { name: 'Spotify', amount: '$45', detail: 'Renews in 6 days', cadence: 'Yearly', mark: 'spotify', color: '#1ed760' },
  { name: 'Claude AI', amount: '$20', detail: 'Renews in 8 days', cadence: 'Monthly', mark: 'claude', color: '#df7957' },
  { name: 'ChatGPT', amount: '$20', detail: 'Renews in 12 days', cadence: 'Monthly', mark: 'chatgpt', color: '#10a983' },
  { name: 'Amazon Prime', amount: '$15', detail: 'Renews in 18 days', cadence: 'Monthly', mark: 'amazonprime', color: '#0779ff' },
  { name: 'Netflix', amount: '$16', detail: 'Renews in 22 days', cadence: 'Monthly', mark: 'netflix', color: '#e50914' },
];

// Every onboarding coordinate below is measured against the 402 x 874
// reference frame so the screen matches the design 1:1.
const REF_HEIGHT = 874;

const DOT_ACTIVE_WIDTH = 24.5;
const DOT_INACTIVE_WIDTH = 7.9;
const ENTER_EASING = Easing.out(Easing.cubic);

function PaginationDot({ index, progress, selected, onPress }) {
  const dotStyle = useAnimatedStyle(() => ({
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

function OnboardingScreen({ onFinish }) {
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
      <Reanimated.ScrollView ref={pagerRef} horizontal pagingEnabled showsHorizontalScrollIndicator={false}
        onScroll={onScroll} onMomentumScrollEnd={onSwipeEnd} scrollEventThrottle={16} style={styles.pager}
        contentContainerStyle={{ width: width * PAGES.length }} accessible={false}>
        {PAGES.map((item) => <View key={item.title} style={{ width, height: Math.min(height, 900) }} />)}
      </Reanimated.ScrollView>
      <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
        <Reanimated.View entering={FadeIn.delay(150).duration(500)} style={[styles.pagination, { top: 140.72 * v }]}
          accessibilityRole="tablist" accessibilityLabel="Onboarding pages">
          {PAGES.map((item, index) => (
            <PaginationDot key={item.title} index={index} progress={progress} selected={page === index} onPress={() => selectPage(index)} />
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
              onPress={() => setNotice('Your login flow starts here.')} style={styles.loginButton}>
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

function AddSubscriptionModal({ visible, onClose, onAdd }) {
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [renewal, setRenewal] = useState('Renews in 1 month');
  const [cadence, setCadence] = useState('Monthly');
  const submit = () => {
    if (!name.trim() || !amount.trim()) return;
    onAdd({ name: name.trim(), amount: amount.trim().startsWith('$') ? amount.trim() : `$${amount.trim()}`, detail: renewal.trim() || 'Renews soon', cadence: cadence.trim() || 'Monthly', mark: name.trim().toLowerCase(), color: '#6b34d8' });
    setName(''); setAmount(''); setRenewal('Renews in 1 month'); setCadence('Monthly'); onClose();
  };
  return <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
    <View style={styles.modalBackdrop}><View style={styles.modalCard}>
      <View style={styles.modalHeader}><Text style={styles.modalTitle}>Add Subscription</Text><Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose}><Text style={styles.modalClose}>×</Text></Pressable></View>
      <TextInput placeholder="Service name" placeholderTextColor="#888" value={name} onChangeText={setName} style={styles.input} />
      <TextInput placeholder="Price (e.g. 12)" placeholderTextColor="#888" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" style={styles.input} />
      <TextInput placeholder="Renewal (e.g. Renews in 6 days)" placeholderTextColor="#888" value={renewal} onChangeText={setRenewal} style={styles.input} />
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
  if (tab !== 'Home') return <View style={styles.root}><StatusBar barStyle="light-content" /><BlurTargetView ref={scrollBlurTarget} style={styles.placeholderBlurTarget}><LinearGradient colors={['#100b18', '#591be0', '#eee6fa']} locations={[0, 0.68, 1]} style={StyleSheet.absoluteFill} /><SafeAreaView style={styles.safeArea}><PlaceholderPage name={tab} onBack={() => goTo('Home')} /></SafeAreaView></BlurTargetView><BottomNavigation tab={tab} onTab={goTo} onAdd={() => setModalVisible(true)} scale={scale} blurTarget={scrollBlurTarget} /><AddSubscriptionModal visible={modalVisible} onClose={() => setModalVisible(false)} onAdd={(item) => setSubscriptions((current) => [item, ...current])} /></View>;
  if (section) return <View style={styles.root}><StatusBar barStyle="light-content" /><BlurTargetView ref={scrollBlurTarget} style={styles.placeholderBlurTarget}><LinearGradient colors={['#100b18', '#591be0', '#eee6fa']} locations={[0, 0.68, 1]} style={StyleSheet.absoluteFill} /><SafeAreaView style={styles.safeArea}><PlaceholderPage name={section} onBack={() => setSection('')} /></SafeAreaView></BlurTargetView><BottomNavigation tab={tab} onTab={goTo} onAdd={() => setModalVisible(true)} scale={scale} blurTarget={scrollBlurTarget} /><AddSubscriptionModal visible={modalVisible} onClose={() => setModalVisible(false)} onAdd={(item) => setSubscriptions((current) => [item, ...current])} /></View>;
  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" />
      <LinearGradient colors={['#100b18', '#180c27', '#36116f', '#6422eb', '#e8def5']} locations={[0, 0.35, 0.58, 0.8, 1]} style={StyleSheet.absoluteFill} />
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
          <MaskedView
            pointerEvents="none"
            style={[styles.compactHeaderBlur, { top: -insets.top, height: 56 * scale + insets.top }]}
            maskElement={<LinearGradient colors={topBlurMaskColors} locations={topBlurMaskLocations} style={StyleSheet.absoluteFill} />}
          >
            <View style={StyleSheet.absoluteFill}>
              <LinearGradient colors={['rgba(24,12,39,0.98)', 'rgba(24,12,39,0.7)', 'rgba(24,12,39,0.08)']} locations={[0, 0.58, 1]} style={StyleSheet.absoluteFill} />
              <AnimatedBlurView
                animatedProps={headerBlurProps}
                blurTarget={scrollBlurTarget}
                blurMethod="dimezisBlurView"
                tint="dark"
                style={[StyleSheet.absoluteFill, Platform.OS === 'web' && styles.webTopBlurMask]}
              />
            </View>
          </MaskedView>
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
        tint="light"
        style={[styles.bottomDockBlur, styles.webBottomBlurMask]}
      />
      : <MaskedView
      pointerEvents="none"
      style={styles.bottomDockBlur}
      maskElement={<LinearGradient colors={bottomBlurMaskColors} locations={bottomBlurMaskLocations} style={StyleSheet.absoluteFill} />}
    >
      <View style={StyleSheet.absoluteFill}>
        <BlurView blurTarget={blurTarget} blurMethod="dimezisBlurView" intensity={42} tint="light" style={StyleSheet.absoluteFill} />
        <LinearGradient colors={['rgba(16,8,27,0)', 'rgba(16,8,27,0.18)']} style={StyleSheet.absoluteFill} />
      </View>
    </MaskedView>)}
    <View style={[styles.tabBar, blurTarget && styles.tabBarTranslucent]}>
      {navItems.map(({ name, icon, focusedIcon }) => <Pressable accessibilityRole="button" accessibilityLabel={name} accessibilityState={{ selected: tab === name }} key={name} onPress={() => onTab(name)} style={[styles.navItem, tab === name && styles.navItemActive]}><HeaderSvgIcon source={tab === name ? focusedIcon : icon} size={25 * scale} />{tab === name && <Text style={[styles.navLabel, { fontSize: 16 * scale }]}>{name}</Text>}</Pressable>)}
    </View>
    <Pressable accessibilityRole="button" accessibilityLabel="Add" onPress={onAdd} style={[styles.addButton, { minWidth: 96 * scale }]}><HeaderSvgIcon source={require('./assets/add-circle-half-dot.svg')} size={25 * scale} /><Text style={[styles.addLabel, { fontSize: 16 * scale }]}>Add</Text></Pressable>
  </View>;
}

export default function App() {
  const [started, setStarted] = useState(false);
  return <SafeAreaProvider>{started ? <Reanimated.View entering={FadeIn.duration(400)} style={{ flex: 1 }}><HomeScreen /></Reanimated.View> : <OnboardingScreen onFinish={() => setStarted(true)} />}</SafeAreaProvider>;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#08060c', overflow: 'hidden' }, safeArea: { flex: 1, zIndex: 1 }, pager: { ...StyleSheet.absoluteFillObject },
  pagination: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3.9, transform: [{ translateX: -2.2 }] }, dot: { height: 7.9, borderRadius: 3.95 },
  copy: { position: 'absolute', left: 20, right: 20, height: 122 }, copyBlock: { position: 'absolute', top: 0, left: 0, right: 0, alignItems: 'center' }, title: { fontFamily: FONT_FAMILY, width: '100%', color: '#fff', textAlign: 'center', fontWeight: '700', fontSize: 32, lineHeight: 41.6, letterSpacing: 0 }, subtitle: { fontFamily: FONT_FAMILY, color: 'rgba(255,255,255,0.82)', textAlign: 'center', fontSize: 16, lineHeight: 21, letterSpacing: 0, marginTop: 15.9, fontWeight: '300' }, actions: { position: 'absolute', left: 20, right: 20, gap: 16.7 }, cta: { width: '100%', height: 52.5 }, ctaSurface: { width: '100%', height: '100%', borderRadius: 20, backgroundColor: '#fff', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16, paddingRight: 6 }, pressed: { opacity: 0.84, transform: [{ scale: 0.99 }] }, ctaText: { fontFamily: FONT_FAMILY, color: '#000', fontSize: 16, fontWeight: '400', letterSpacing: 0 }, chevron: { width: 7, height: 12 }, chevronBar: { position: 'absolute', width: 8.15, height: 1.8, borderRadius: 0.9, backgroundColor: '#000' }, chevronTop: { left: -0.9, top: 2.4, transform: [{ rotate: '41.5deg' }] }, chevronBottom: { left: -0.9, top: 7.8, transform: [{ rotate: '-41.5deg' }] }, loginButton: { alignItems: 'center', justifyContent: 'center' }, loginText: { fontFamily: FONT_FAMILY, color: 'rgba(255,255,255,0.8)', fontSize: 16, lineHeight: 21, letterSpacing: 0 }, loginStrong: { color: '#fff', fontWeight: '500' }, notice: { fontFamily: FONT_FAMILY, position: 'absolute', left: 0, right: 0, bottom: -26, textAlign: 'center', color: '#fff', fontSize: 13 },
  homeSafe: { flex: 1 }, homeContent: { flex: 1 }, homeScroll: { gap: 16 }, homeHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', paddingHorizontal: 2, marginBottom: 2 }, todayTitle: { fontFamily: FONT_FAMILY, color: '#fff', fontWeight: '700', letterSpacing: -1.2 }, dateTitle: { fontFamily: FONT_FAMILY, color: '#88868d', fontWeight: '600', marginTop: 10, letterSpacing: -0.9 }, headerActions: { flexDirection: 'row', gap: 12, paddingTop: 5 }, compactHomeHeader: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: 'transparent' }, compactHeaderBlur: { position: 'absolute', left: 0, right: 0 }, webTopBlurMask: { maskImage: 'linear-gradient(to bottom, black 0%, black 52%, transparent 100%)', WebkitMaskImage: 'linear-gradient(to bottom, black 0%, black 52%, transparent 100%)' }, webBottomBlurMask: { maskImage: 'linear-gradient(to top, black 0%, black 50%, transparent 100%)', WebkitMaskImage: 'linear-gradient(to top, black 0%, black 50%, transparent 100%)' }, placeholderBlurTarget: { flex: 1 }, compactDateTitle: { fontFamily: FONT_FAMILY, color: '#fff', fontWeight: '600', flexShrink: 1, letterSpacing: -0.4 }, compactHeaderActions: { flexDirection: 'row', alignItems: 'center', gap: 8 }, headerIconButton: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  summaryOuter: { backgroundColor: 'rgba(48,48,48,0.2)', borderRadius: 28, padding: 16, paddingTop: 16, gap: 12, overflow: 'hidden' }, summaryBlur: { ...StyleSheet.absoluteFillObject, borderRadius: 28 }, sectionHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }, summaryTitle: { fontFamily: FONT_FAMILY, color: '#fff', fontSize: 21, fontWeight: '600', letterSpacing: -0.5, flexShrink: 1 }, circleButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#fafafa', alignItems: 'center', justifyContent: 'center' }, diagonalArrow: { color: '#171717', fontSize: 28 }, summaryInner: { padding: 10, borderRadius: 18, borderWidth: 1, borderColor: '#ddd', backgroundColor: '#f8f8f8' }, summaryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 }, summaryTile: { flexGrow: 1, flexBasis: '30%', minWidth: '30%', height: 83, borderRadius: 16, padding: 9, justifyContent: 'space-between' }, summaryWide: { flexGrow: 2, flexBasis: '58%' }, summaryTop: { height: 71 }, tileBrand: { flexDirection: 'row', alignItems: 'center', gap: 6, minWidth: 0 }, tileName: { fontFamily: FONT_FAMILY, fontWeight: '500', flexShrink: 1, letterSpacing: -0.4 }, tileBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 4 }, tileAmount: { fontFamily: FONT_FAMILY, fontWeight: '500', letterSpacing: -0.8 }, sharePill: { fontFamily: FONT_FAMILY, color: '#222', backgroundColor: 'rgba(0,0,0,0.09)', paddingHorizontal: 9, paddingVertical: 4, borderRadius: 20, fontSize: 14 },
  whiteSection: { backgroundColor: '#fff', borderRadius: 20, borderWidth: 1, borderColor: '#ddd', padding: 16, gap: 12 }, whiteHeading: { fontFamily: FONT_FAMILY, flex: 1, color: '#111', fontSize: 21, fontWeight: '600', letterSpacing: -0.5 }, lightCircle: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#f6f6f6', alignItems: 'center', justifyContent: 'center' }, chevronRight: { color: '#080808', fontSize: 32, lineHeight: 36 }, carouselContent: { gap: 8, paddingRight: 6 }, carouselCard: { width: 102, height: 126, borderRadius: 8, borderWidth: 1, borderColor: '#f0f0f0', backgroundColor: '#fafafa', alignItems: 'center', justifyContent: 'center', padding: 8, gap: 2 }, carouselName: { fontFamily: FONT_FAMILY, color: '#070707', fontSize: 16, fontWeight: '600', marginTop: 1 }, carouselAmount: { fontFamily: FONT_FAMILY, color: '#5f5f5f', fontSize: 14 }, carouselRenewal: { fontFamily: FONT_FAMILY, color: '#4015a3', fontSize: 12, textAlign: 'center' }, renewalList: { gap: 9 }, renewalRow: { minHeight: 78, backgroundColor: '#f7f7f7', borderRadius: 8, padding: 10, flexDirection: 'row', alignItems: 'center', gap: 12 }, renewalCopy: { flex: 1, minWidth: 0 }, renewalName: { fontFamily: FONT_FAMILY, color: '#111', fontSize: 20, fontWeight: '500', letterSpacing: -0.5 }, renewalDetail: { fontFamily: FONT_FAMILY, color: '#646464', fontSize: 16, marginTop: 5 }, renewalCost: { alignItems: 'flex-end' }, renewalAmount: { fontFamily: FONT_FAMILY, color: '#111', fontSize: 20, fontWeight: '500' }, renewalCadence: { fontFamily: FONT_FAMILY, color: '#666', fontSize: 15, marginTop: 5 },
  bottomDock: { position: 'absolute', left: 0, right: 0, bottom: 4, flexDirection: 'row', alignItems: 'center' }, bottomDockBlur: { position: 'absolute', left: 0, right: 0, top: -58, bottom: -8 }, tabBar: { flex: 1, minHeight: 72, borderRadius: 25, backgroundColor: '#fff', padding: 5, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, tabBarTranslucent: { backgroundColor: 'rgba(255,255,255,0.48)' }, navItem: { flex: 1, height: 62, borderRadius: 22, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 }, navItemActive: { backgroundColor: 'rgba(222,222,222,0.84)', flex: 1.35 }, navIcon: { color: '#10182d' }, navLabel: { fontFamily: FONT_FAMILY, color: '#080808', fontWeight: '500' }, addButton: { minHeight: 72, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: '#100323', borderRadius: 22, paddingHorizontal: 12 }, addIcon: { color: '#fff', lineHeight: 40 }, addLabel: { fontFamily: FONT_FAMILY, color: '#fff', fontWeight: '500' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' }, modalCard: { backgroundColor: '#fff', borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 22, paddingBottom: 34, gap: 12 }, modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }, modalTitle: { fontFamily: FONT_FAMILY, fontSize: 24, fontWeight: '600', color: '#111' }, modalClose: { color: '#555', fontSize: 32 }, input: { fontFamily: FONT_FAMILY, minHeight: 50, borderRadius: 13, paddingHorizontal: 14, backgroundColor: '#f3f3f3', color: '#111', fontSize: 16 }, saveButton: { minHeight: 52, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: '#15052e', marginTop: 4 }, saveButtonText: { fontFamily: FONT_FAMILY, color: '#fff', fontSize: 17, fontWeight: '600' },
  placeholderPage: { flex: 1, padding: 24, justifyContent: 'center' }, backButton: { position: 'absolute', left: 24, top: 18 }, notificationStateIcon: { position: 'absolute', right: 24, top: 18, width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.92)', alignItems: 'center', justifyContent: 'center' }, backText: { color: '#fff', fontSize: 18 }, placeholderTitle: { fontFamily: FONT_FAMILY, color: '#fff', fontSize: 34, fontWeight: '700' }, placeholderCopy: { fontFamily: FONT_FAMILY, color: '#ddd', fontSize: 17, marginTop: 10 },
});
