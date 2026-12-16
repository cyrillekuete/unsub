import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Reanimated, { Easing, Extrapolation, FadeIn, cancelAnimation, interpolate, runOnJS, useAnimatedProps, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurTargetView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import DarkTopBlur from './DarkTopBlur';
import HeaderSvgIcon from './HeaderSvgIcon';
import TopGlow from './TopGlow';
import { FONT_FAMILY } from '../theme/typography';

// Every measurement below comes from the 402 x 874 design frame; `s` is the
// screen-width scale the rest of the app uses.
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const WEEKDAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEKDAYS_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS_BEFORE = 6;
const MONTHS_AFTER = 17;
const SPRING = { damping: 22, stiffness: 240, mass: 0.9 };

const PURPLE = '#7734f5';
const PAGE_GRADIENT = [
  [0, '#000000'], [290, '#000000'], [312, '#0d091a'], [360, '#220f46'], [408, '#371971'], [456, '#4e229e'],
  [504, '#632bcc'], [552, '#7633f4'], [600, '#6b2be4'], [648, '#6425d8'], [696, '#5a1ecb'], [720, '#551ac4'],
  [744, '#5e27c0'], [768, '#784cc7'], [816, '#b09ada'], [864, '#efecf7'], [874, '#fdfdff'],
];
const PAGE_COLORS = PAGE_GRADIENT.map(([, color]) => color);
const PAGE_LOCATIONS = PAGE_GRADIENT.map(([y]) => y / 874);

// Row pill tint (left end of the fade) and the disc behind glyph-only logos.
const BRAND_TINT = { spotify: '#5af28f', claude: '#f0d5c8', supabase: '#35c082' };
const BRAND_DISC = { claude: '#efcab8' };
const SELF_CONTAINED_MARKS = new Set(['spotify', 'chatgpt']);

const startOfDay = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());
const addDays = (date, amount) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + amount);
const daysInMonth = (year, month) => new Date(year, month + 1, 0).getDate();
const mondayOffset = (date) => (date.getDay() + 6) % 7;

function buildMonths(today) {
  return Array.from({ length: MONTHS_BEFORE + MONTHS_AFTER + 1 }, (_, index) => {
    const date = new Date(today.getFullYear(), today.getMonth() - MONTHS_BEFORE + index, 1);
    return { year: date.getFullYear(), month: date.getMonth() };
  });
}

function mixWithWhite(hex, amount) {
  const value = (hex || '#742cff').replace('#', '');
  const channels = [0, 2, 4].map((i) => parseInt(value.slice(i, i + 2), 16) || 0);
  return `#${channels.map((c) => Math.round(c + (255 - c) * amount).toString(16).padStart(2, '0')).join('')}`;
}

// First renewal date: the `dueDate` (YYYY-MM-DD) when present, otherwise the
// relative "Renews in 8 days" label. Null for labels like "Renews soon".
function firstRenewalDate(item, today) {
  const due = /^(\d{4})-(\d{2})-(\d{2})$/.exec(item.dueDate || '');
  if (due) return new Date(Number(due[1]), Number(due[2]) - 1, Number(due[3]));
  const match = /(\d+)\s*(day|week|month|year)/i.exec(item.detail || '');
  if (!match) return null;
  const amount = Number(match[1]);
  const unit = match[2].toLowerCase();
  const date = new Date(today);
  if (unit === 'day') date.setDate(date.getDate() + amount);
  else if (unit === 'week') date.setDate(date.getDate() + amount * 7);
  else if (unit === 'month') date.setMonth(date.getMonth() + amount);
  else date.setFullYear(date.getFullYear() + amount);
  return startOfDay(date);
}

// { [dayOfMonth]: [subscription, ...] } for one month. Monthly and yearly
// plans repeat after their first renewal date.
function renewalsForMonth(subscriptions, year, month, today) {
  const result = {};
  subscriptions.forEach((item) => {
    const base = firstRenewalDate(item, today);
    if (!base) return;
    const cadence = (item.cadence || '').toLowerCase();
    const monthIndex = year * 12 + month;
    const baseIndex = base.getFullYear() * 12 + base.getMonth();
    let day = null;
    if (monthIndex === baseIndex) day = base.getDate();
    else if (monthIndex > baseIndex && cadence.startsWith('month')) day = Math.min(base.getDate(), daysInMonth(year, month));
    else if (monthIndex > baseIndex && cadence.startsWith('year') && month === base.getMonth()) day = Math.min(base.getDate(), daysInMonth(year, month));
    if (day) {
      if (!result[day]) result[day] = [];
      result[day].push(item);
    }
  });
  return result;
}

// Renewals have no time of day, so unless an item carries its own `time`
// ("9:00 AM") they are laid out hourly from 8:00 AM.
function withTimes(items) {
  return items.map((item, index) => {
    const own = /^(\d{1,2}:\d{2})\s*(AM|PM)$/i.exec(item.time || '');
    if (own) return { item, time: own[1], period: own[2].toUpperCase() };
    const hour = 8 + index;
    return { item, time: `${hour % 12 || 12}:00`, period: hour >= 12 ? 'PM' : 'AM' };
  });
}

function SelectedDay({ scale, children }) {
  return (
    <View style={{ width: 34.5 * scale, height: 42 * scale, borderRadius: 10 * scale, overflow: 'hidden', borderWidth: 1, borderColor: '#34234f' }}>
      <LinearGradient
        colors={['#4a1e99', '#2a1266', '#090017', '#090017', '#1c1830']}
        locations={[0, 0.18, 0.45, 0.8, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.selectedDayContent}>{children}</View>
    </View>
  );
}

function DayCell({ date, inMonth, muted, selected, hasRenewal, rowHeight, scale, onPress }) {
  const label = `${WEEKDAYS_LONG[date.getDay()]} ${date.getDate()} ${MONTHS[date.getMonth()]}${hasRenewal ? ', has renewals' : ''}`;
  const text = [styles.dayText, { fontSize: 20 * scale }, muted && styles.dayTextOutside, selected && styles.dayTextSelected];
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected }} onPress={onPress}
      style={{ width: 44 * scale, height: rowHeight, alignItems: 'center', justifyContent: 'center' }}>
      {selected
        ? <SelectedDay scale={scale}><Text style={text}>{date.getDate()}</Text></SelectedDay>
        : <Text style={text}>{date.getDate()}</Text>}
      {hasRenewal && <View style={[styles.renewalDot, { bottom: 1 * scale }, selected && styles.renewalDotSelected]} />}
    </Pressable>
  );
}

function Chevron({ direction, color, size }) {
  const right = direction === 'right';
  return (
    <View style={{
      width: size, height: size, transform: [{ translateX: (right ? -1 : 1) * size * 0.2 }, { rotate: '45deg' }],
      borderColor: color, borderWidth: 0,
      ...(right ? { borderTopWidth: 1.3, borderRightWidth: 1.3 } : { borderBottomWidth: 1.3, borderLeftWidth: 1.3 }),
    }} />
  );
}

function RenewalRow({ entry, date, scale, renderMark }) {
  const { item, time, period } = entry;
  const brand = (item.mark || item.name || '').toLowerCase().replace(/[^a-z]/g, '');
  const tint = BRAND_TINT[brand] || mixWithWhite(item.color, 0.55);
  const selfContained = SELF_CONTAINED_MARKS.has(brand);
  const disc = BRAND_DISC[brand] || 'rgba(255,255,255,0.85)';
  return (
    <View style={{ height: 81 * scale }}>
      <View style={[styles.rowLine, { left: 58 * scale }]} />
      <View style={[styles.timeBlock, { top: -11 * scale, width: 50 * scale }]}>
        <Text style={[styles.time, { fontSize: 24 * scale, lineHeight: 28 * scale }]}>{time}</Text>
        <Text style={[styles.period, { fontSize: 14 * scale, lineHeight: 16 * scale, marginRight: 4 * scale }]}>{period}</Text>
      </View>
      <LinearGradient colors={[tint, '#ffffff']} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }}
        style={[styles.pill, { left: 58 * scale, top: 12 * scale, height: 49 * scale, borderRadius: 24.5 * scale }]}>
        <View style={[styles.disc, { width: 38 * scale, height: 38 * scale, borderRadius: 19 * scale }, !selfContained && { backgroundColor: disc }]}>
          {renderMark ? renderMark(item, (selfContained ? 38 : 24) * scale) : null}
        </View>
        <View style={{ marginLeft: 6.5 * scale, flex: 1 }}>
          <Text numberOfLines={1} style={[styles.pillName, { fontSize: 15 * scale, lineHeight: 18 * scale }]}>{item.name}</Text>
          <Text numberOfLines={1} style={[styles.pillDate, { fontSize: 13.5 * scale, lineHeight: 17 * scale }]}>{MONTHS[date.getMonth()]} {date.getDate()}</Text>
        </View>
      </LinearGradient>
    </View>
  );
}

export default function CalendarScreen({ subscriptions, scale = 1, renderMark, blurTargetRef, onOpenNotifications }) {
  const s = scale;
  const insets = useSafeAreaInsets();
  const today = useMemo(() => startOfDay(new Date()), []);
  const months = useMemo(() => buildMonths(today), [today]);
  const [monthIndex, setMonthIndex] = useState(MONTHS_BEFORE);
  const [selectedDay, setSelectedDay] = useState(today.getDate());
  const [expanded, setExpanded] = useState(false);
  const { year, month } = months[monthIndex];
  const selectedDate = new Date(year, month, selectedDay);

  // Layout (distances from the top safe-area inset, measured in the design).
  // Never sit closer to the status bar than the design does: on phones with a
  // short inset (Android, older iPhones) the page is pushed down to the
  // design's height, with at least 8 points of air under the status bar.
  const topInset = Math.max(insets.top + 8 * s, 62 * s);
  const headerCenter = topInset + 8 * s;
  const contentTop = topInset + 26 * s;
  const bandHeight = headerCenter + 40 * s;
  const rowHeight = 36 * s;
  const weekdayHeight = 17 * s;
  const pillHeight = 42 * s;
  const pillsGap = 15.5 * s;

  const monthStart = new Date(year, month, 1);
  const leading = mondayOffset(monthStart);
  const rows = Math.ceil((leading + daysInMonth(year, month)) / 7);
  const gridStart = addDays(monthStart, -leading);
  const monthEnd = new Date(year, month, daysInMonth(year, month));
  const fullHeight = weekdayHeight + rows * rowHeight + pillsGap + pillHeight;

  // 0 = calendar hidden, 1 = fully revealed. Driven by the pull gesture.
  const expand = useSharedValue(0);
  const rowsValue = useSharedValue(rows);
  useEffect(() => {
    rowsValue.value = withTiming(rows, { duration: 240, easing: Easing.out(Easing.cubic) });
  }, [rows]);
  const calendarStyle = useAnimatedStyle(() => ({
    height: (weekdayHeight + rowsValue.value * rowHeight + pillsGap + pillHeight) * expand.value,
    opacity: interpolate(expand.value, [0, 0.5, 1], [0, 0.55, 1]),
  }));

  const expandedRef = useRef(false);
  const listAtTop = useRef(true);
  const startValue = useRef(0);
  const fullHeightRef = useRef(fullHeight);
  fullHeightRef.current = fullHeight;
  const scrollY = useSharedValue(0);
  const atTop = useSharedValue(true);
  const setAtTop = useCallback((value) => { listAtTop.current = value; }, []);
  const onScroll = useAnimatedScrollHandler((event) => {
    scrollY.value = event.contentOffset.y;
    const top = event.contentOffset.y <= 1;
    if (atTop.value !== top) {
      atTop.value = top;
      runOnJS(setAtTop)(top);
    }
  });
  // The dark header blur fades in once content starts to scroll under it.
  const bandStyle = useAnimatedStyle(() => ({ opacity: interpolate(scrollY.value, [0, 28], [0, 1], Extrapolation.CLAMP) }));
  const bandBlurProps = useAnimatedProps(() => ({ intensity: interpolate(scrollY.value, [0, 28, 120], [1, 24, 48], Extrapolation.CLAMP) }));

  const setExpandedTo = useCallback((next) => {
    expandedRef.current = next;
    setExpanded(next);
    expand.value = withSpring(next ? 1 : 0, SPRING);
  }, [expand]);

  // Pulling the page down (while it is scrolled to the top) reveals the month;
  // dragging up while it is open puts it away again.
  const pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_event, gesture) => {
      if (Math.abs(gesture.dy) < 8 || Math.abs(gesture.dy) < Math.abs(gesture.dx) * 1.3) return false;
      return gesture.dy > 0 ? !expandedRef.current && listAtTop.current : expandedRef.current;
    },
    onPanResponderGrant: () => {
      cancelAnimation(expand);
      startValue.current = expand.value;
    },
    onPanResponderMove: (_event, gesture) => {
      expand.value = Math.min(1, Math.max(0, startValue.current + gesture.dy / fullHeightRef.current));
    },
    onPanResponderRelease: (_event, gesture) => {
      setExpandedTo(gesture.vy > 0.35 ? true : gesture.vy < -0.35 ? false : expand.value > 0.5);
    },
    onPanResponderTerminate: () => setExpandedTo(expand.value > 0.5),
    onPanResponderTerminationRequest: () => false,
  }), [expand, setExpandedTo]);

  const renewals = useMemo(() => renewalsForMonth(subscriptions, year, month, today), [subscriptions, year, month, today]);
  const dayEntries = useMemo(() => withTimes(renewals[selectedDay] || []), [renewals, selectedDay]);

  const cells = useMemo(
    () => Array.from({ length: rows * 7 }, (_, index) => addDays(gridStart, index)),
    [gridStart.getTime(), rows],
  );

  const selectDate = (date) => {
    const index = months.findIndex((item) => item.year === date.getFullYear() && item.month === date.getMonth());
    if (index < 0) return;
    setMonthIndex(index);
    setSelectedDay(date.getDate());
  };
  const selectMonth = (index) => {
    const target = months[index];
    setMonthIndex(index);
    setSelectedDay(target.year === today.getFullYear() && target.month === today.getMonth() ? today.getDate() : 1);
  };

  // Keep the active month pill at the left edge.
  const pillsRef = useRef(null);
  const pillX = useRef({});
  const pillsPlaced = useRef(false);
  const monthIndexRef = useRef(monthIndex);
  monthIndexRef.current = monthIndex;
  const revealPill = useCallback((index, animated) => {
    const x = pillX.current[index];
    if (x == null) return;
    pillsRef.current?.scrollTo({ x: Math.max(0, x - 5 * s), animated });
  }, [s]);
  useEffect(() => { revealPill(monthIndex, pillsPlaced.current); }, [monthIndex, revealPill]);

  const monthLabel = (item) => (item.year === today.getFullYear() ? MONTHS_SHORT[item.month] : `${MONTHS_SHORT[item.month]} ’${String(item.year).slice(-2)}`);
  const headerDate = `${WEEKDAYS_SHORT[selectedDate.getDay()]}, ${selectedDate.getDate()} ${MONTHS[selectedDate.getMonth()]}`;

  return (
    <View style={styles.screen} {...pan.panHandlers}>
      <BlurTargetView ref={blurTargetRef} style={styles.target}>
        <LinearGradient colors={PAGE_COLORS} locations={PAGE_LOCATIONS} style={StyleSheet.absoluteFill} />
        <TopGlow scale={s} />
        <Reanimated.ScrollView scrollEnabled={!expanded} bounces={false} overScrollMode="never" showsVerticalScrollIndicator={false}
          scrollEventThrottle={16} onScroll={onScroll} contentContainerStyle={{ flexGrow: 1, paddingTop: contentTop }}>
          <Reanimated.View
            accessibilityElementsHidden={!expanded}
            importantForAccessibility={expanded ? 'auto' : 'no-hide-descendants'}
            style={[styles.calendar, { pointerEvents: expanded ? 'auto' : 'none' }, calendarStyle]}
          >
            <View style={styles.calendarInner}>
              <View style={[styles.weekdayRow, { height: weekdayHeight }]}>
                {WEEKDAYS.map((label, index) => (
                  <View key={`${label}-${index}`} style={{ width: 44 * s, alignItems: 'center' }}>
                    <Text style={[styles.weekday, { fontSize: 13 * s, lineHeight: weekdayHeight }]}>{label}</Text>
                  </View>
                ))}
              </View>
              <Reanimated.View key={`${year}-${month}`} entering={FadeIn.duration(180)}>
                {Array.from({ length: rows }, (_, row) => (
                  <View key={row} style={styles.weekRow}>
                    {cells.slice(row * 7, row * 7 + 7).map((date) => {
                      const inMonth = date.getMonth() === month;
                      const muted = date.getTime() > monthEnd.getTime();
                      return (
                        <DayCell
                          key={date.getTime()}
                          date={date}
                          inMonth={inMonth}
                          muted={muted}
                          selected={inMonth && date.getDate() === selectedDay}
                          hasRenewal={inMonth && !!renewals[date.getDate()]}
                          rowHeight={rowHeight}
                          scale={s}
                          onPress={() => selectDate(date)}
                        />
                      );
                    })}
                  </View>
                ))}
              </Reanimated.View>
              <ScrollView ref={pillsRef} horizontal showsHorizontalScrollIndicator={false}
                style={{ flexGrow: 0, marginTop: pillsGap, height: pillHeight }}
                contentContainerStyle={{ paddingHorizontal: 5 * s, gap: 5.5 * s }}>
                {months.map((item, index) => {
                  const active = index === monthIndex;
                  return (
                    <Pressable key={`${item.year}-${item.month}`} accessibilityRole="button" accessibilityState={{ selected: active }}
                      accessibilityLabel={`${MONTHS[item.month]} ${item.year}`}
                      onLayout={(event) => {
                        pillX.current[index] = event.nativeEvent.layout.x;
                        if (index === monthIndexRef.current && !pillsPlaced.current) { pillsPlaced.current = true; revealPill(index, false); }
                      }}
                      onPress={() => selectMonth(index)}
                      style={[styles.pill2, { width: (active ? 79.5 : 77) * s, height: pillHeight, borderRadius: 8 * s, marginRight: active ? 8 * s : 0 }, active && styles.pill2Active]}>
                      <LinearGradient
                        colors={active ? ['#4e21a0', '#331768', '#3a1c72', '#5525af'] : ['#120f18', '#191224']}
                        locations={active ? [0, 0.25, 0.6, 1] : [0, 1]}
                        start={active ? { x: 0, y: 0 } : { x: 0.5, y: 0 }}
                        end={active ? { x: 1, y: 1 } : { x: 0.5, y: 1 }}
                        style={StyleSheet.absoluteFill}
                      />
                      <Text style={[styles.pill2Text, { fontSize: 15 * s }]}>{monthLabel(item)}</Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          </Reanimated.View>

          <View style={[styles.handle, { marginTop: 12 * s, marginBottom: 10 * s }]} />

          <View style={[styles.card, { marginHorizontal: 17 * s, borderRadius: 8 * s, paddingHorizontal: 16 * s, paddingTop: 25 * s, paddingBottom: 130 * s }]}>
            <View style={styles.cardHeader}>
              <View style={{ flex: 1 }}>
                <Text numberOfLines={1} style={[styles.cardTitle, { fontSize: 24 * s, lineHeight: 30 * s }]}>{WEEKDAYS_LONG[selectedDate.getDay()]} {selectedDate.getDate()}</Text>
                <Text numberOfLines={1} style={[styles.cardSubtitle, { fontSize: 12 * s, lineHeight: 16 * s, marginTop: 3 * s }]}>SUBSCRIPTION RENEWALS({dayEntries.length})</Text>
              </View>
              <View style={[styles.dayControls, { gap: 8 * s }]}>
                <Pressable accessibilityRole="button" accessibilityLabel="Previous day" onPress={() => selectDate(addDays(selectedDate, -1))}
                  style={[styles.dayButton, { width: 33 * s, height: 33 * s, borderRadius: 9 * s }]}>
                  <Chevron direction="left" color="rgba(255,255,255,0.92)" size={6.5 * s} />
                </Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel="Next day" onPress={() => selectDate(addDays(selectedDate, 1))}
                  style={[styles.dayButton, { width: 33 * s, height: 33 * s, borderRadius: 9 * s }]}>
                  <Chevron direction="right" color="rgba(255,255,255,0.92)" size={6.5 * s} />
                </Pressable>
              </View>
            </View>
            <View style={{ marginTop: 28 * s }}>
              {dayEntries.length === 0 && <Text style={[styles.empty, { fontSize: 16 * s }]}>No renewals on this day.</Text>}
              {dayEntries.map((entry, index) => (
                <RenewalRow key={`${entry.item.name}-${index}`} entry={entry} date={selectedDate} scale={s} renderMark={renderMark} />
              ))}
            </View>
          </View>
        </Reanimated.ScrollView>
      </BlurTargetView>

      <Reanimated.View pointerEvents="none" style={[styles.band, { height: bandHeight }, bandStyle]}>
        <DarkTopBlur blurTarget={blurTargetRef} height={bandHeight} animatedProps={bandBlurProps} />
      </Reanimated.View>

      <View style={[styles.header, { top: headerCenter - 16 * s, height: 32 * s, paddingHorizontal: 16 * s }]}>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded }}
          accessibilityLabel={`${headerDate}, ${expanded ? 'hide' : 'show'} calendar`}
          onPress={() => setExpandedTo(!expandedRef.current)} hitSlop={{ top: 10, bottom: 10, left: 6, right: 12 }} style={styles.titleButton}>
          <Text numberOfLines={1} style={[styles.headerTitle, { fontSize: 25 * s }]}>{headerDate}</Text>
          <View pointerEvents="none" style={{ marginLeft: 7 * s }}>
            <HeaderSvgIcon source={require('../assets/caret-down.svg')} size={24 * s} />
          </View>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Notifications" onPress={onOpenNotifications}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} style={styles.headerIcon}>
          <View pointerEvents="none"><HeaderSvgIcon source={require('../assets/notification-square.svg')} size={24 * s} /></View>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  target: { flex: 1 },
  band: { position: 'absolute', top: 0, left: 0, right: 0 },
  header: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  titleButton: { flexDirection: 'row', alignItems: 'center', flexShrink: 1 },
  headerTitle: { fontFamily: FONT_FAMILY, color: '#818181', fontWeight: '600', letterSpacing: -0.9, flexShrink: 1 },
  headerIcon: { alignItems: 'center', justifyContent: 'center' },
  calendar: { overflow: 'hidden' },
  calendarInner: { position: 'absolute', top: 0, left: 0, right: 0 },
  weekdayRow: { flexDirection: 'row', justifyContent: 'space-between' },
  weekday: { fontFamily: FONT_FAMILY, color: '#818181', fontWeight: '300' },
  weekRow: { flexDirection: 'row', justifyContent: 'space-between' },
  dayText: { fontFamily: FONT_FAMILY, color: '#ffffff', fontWeight: '300' },
  dayTextOutside: { color: '#8f8f8f' },
  dayTextSelected: { color: '#ffffff', fontWeight: '700' },
  selectedDayContent: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  renewalDot: { position: 'absolute', width: 3.5, height: 3.5, borderRadius: 2, backgroundColor: '#d2b9ff' },
  renewalDotSelected: { backgroundColor: '#ffffff' },
  pill2: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  pill2Active: { borderWidth: 1, borderColor: 'rgba(150,110,235,0.55)' },
  pill2Text: { fontFamily: FONT_FAMILY, color: '#ffffff', fontWeight: '700' },
  handle: { alignSelf: 'center', width: 60, height: 5, borderRadius: 3, backgroundColor: '#ffffff' },
  card: { flexGrow: 1, backgroundColor: '#ffffff' },
  cardHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  cardTitle: { fontFamily: FONT_FAMILY, color: '#0b0b0b', fontWeight: '700', letterSpacing: -0.5 },
  cardSubtitle: { fontFamily: FONT_FAMILY, color: '#1a1a1c', fontWeight: '400' },
  dayControls: { flexDirection: 'row' },
  dayButton: { alignItems: 'center', justifyContent: 'center', backgroundColor: '#7934f5' },
  empty: { fontFamily: FONT_FAMILY, color: '#88868d', paddingVertical: 8 },
  rowLine: { position: 'absolute', top: 0, right: 0, height: 1, backgroundColor: '#bcbcbc' },
  timeBlock: { position: 'absolute', left: 0, alignItems: 'flex-end' },
  time: { fontFamily: FONT_FAMILY, color: '#000000', fontWeight: '700', letterSpacing: -0.4, alignSelf: 'flex-start' },
  period: { fontFamily: FONT_FAMILY, color: '#666666', fontWeight: '600' },
  pill: { position: 'absolute', right: 0, flexDirection: 'row', alignItems: 'center', paddingLeft: 5.5 },
  disc: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  pillName: { fontFamily: FONT_FAMILY, color: '#0b0b0b', fontWeight: '700', letterSpacing: -0.2 },
  pillDate: { fontFamily: FONT_FAMILY, color: '#1a1a1a', fontWeight: '400' },
});
