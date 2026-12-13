import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Reanimated, { Easing, Extrapolation, FadeIn, cancelAnimation, interpolate, runOnJS, useAnimatedProps, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurTargetView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import DarkTopBlur from './DarkTopBlur';
import SquircleSurface from './SquircleSurface';
import { FONT_FAMILY } from '../theme/typography';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const WEEKDAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS_BEFORE = 6;
const MONTHS_AFTER = 17;
const SPRING = { damping: 22, stiffness: 240, mass: 0.9 };

const startOfDay = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());
const daysInMonth = (year, month) => new Date(year, month + 1, 0).getDate();
const monthRows = (year, month) => Math.ceil((new Date(year, month, 1).getDay() + daysInMonth(year, month)) / 7);

function buildMonths(today) {
  return Array.from({ length: MONTHS_BEFORE + MONTHS_AFTER + 1 }, (_, index) => {
    const date = new Date(today.getFullYear(), today.getMonth() - MONTHS_BEFORE + index, 1);
    return { year: date.getFullYear(), month: date.getMonth() };
  });
}

// Subscriptions only carry a relative label such as "Renews in 8 days", so the
// next renewal date is derived from it. Returns null for labels like "Renews soon".
function parseRenewalDate(detail, today) {
  const match = /(\d+)\s*(day|week|month|year)/i.exec(detail || '');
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
// plans repeat after their next renewal date.
function renewalsForMonth(subscriptions, year, month, today) {
  const result = {};
  subscriptions.forEach((item) => {
    const base = parseRenewalDate(item.detail, today);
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

function DayCell({ day, rowHeight, scale, selected, isToday, colors, label, onPress }) {
  if (!day) return <View style={{ flex: 1, height: rowHeight }} />;
  const size = 38 * scale;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected }} onPress={onPress}
      style={{ flex: 1, height: rowHeight, alignItems: 'center' }}>
      <View style={[
        { marginTop: 1 * scale, width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center' },
        isToday && !selected && styles.todayRing,
        selected && styles.selectedDay,
      ]}>
        <Text style={[styles.dayText, { fontSize: 17 * scale }, selected && styles.selectedDayText]}>{day}</Text>
      </View>
      {colors.length > 0 && (
        <View style={[styles.dots, { bottom: 1 * scale }]}>
          {colors.slice(0, 3).map((color, index) => <View key={`${color}-${index}`} style={[styles.dot, { backgroundColor: color }]} />)}
        </View>
      )}
    </Pressable>
  );
}

export default function CalendarScreen({ subscriptions, scale = 1, renderMark, blurTargetRef }) {
  const insets = useSafeAreaInsets();
  const today = useMemo(() => startOfDay(new Date()), []);
  const months = useMemo(() => buildMonths(today), [today]);
  const [monthIndex, setMonthIndex] = useState(MONTHS_BEFORE);
  const [selectedDay, setSelectedDay] = useState(today.getDate());
  const [expanded, setExpanded] = useState(false);
  const { year, month } = months[monthIndex];

  const headerTop = insets.top + 12 * scale;
  const headerHeight = 56 * scale;
  const contentTop = headerTop + headerHeight + 8 * scale;
  const bandHeight = contentTop + 14 * scale;
  const rowHeight = 46 * scale;
  const weekdayHeight = 28 * scale;
  const pillHeight = 42 * scale;
  const pillsBlockHeight = pillHeight + 18 * scale;
  const rows = monthRows(year, month);
  const fullHeight = weekdayHeight + rows * rowHeight + pillsBlockHeight;

  // 0 = calendar hidden, 1 = fully revealed. Driven by the pull gesture.
  const expand = useSharedValue(0);
  const rowsValue = useSharedValue(rows);
  useEffect(() => {
    rowsValue.value = withTiming(rows, { duration: 240, easing: Easing.out(Easing.cubic) });
  }, [rows]);

  const calendarStyle = useAnimatedStyle(() => ({
    height: (weekdayHeight + rowsValue.value * rowHeight + pillsBlockHeight) * expand.value,
    opacity: interpolate(expand.value, [0, 0.5, 1], [0, 0.55, 1]),
  }));
  const arrowStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${expand.value * 180}deg` }] }));

  const expandedRef = useRef(false);
  const listAtTop = useRef(true);
  const scrollRef = useRef(null);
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
  const startValue = useRef(0);
  const fullHeightRef = useRef(fullHeight);
  fullHeightRef.current = fullHeight;

  const setExpandedTo = useCallback((next) => {
    expandedRef.current = next;
    setExpanded(next);
    expand.value = withSpring(next ? 1 : 0, SPRING);
  }, [expand]);

  // Pulling the card down (while its list is at the top) reveals the calendar;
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
  const renewalDays = useMemo(() => Object.keys(renewals).map(Number).sort((a, b) => a - b), [renewals]);
  const renewalCount = renewalDays.reduce((sum, day) => sum + renewals[day].length, 0);

  const weeks = useMemo(() => {
    const cells = [...Array(new Date(year, month, 1).getDay()).fill(null), ...Array.from({ length: daysInMonth(year, month) }, (_, i) => i + 1)];
    while (cells.length % 7) cells.push(null);
    return Array.from({ length: cells.length / 7 }, (_, week) => cells.slice(week * 7, week * 7 + 7));
  }, [year, month]);

  const selectMonth = (index) => {
    const target = months[index];
    setMonthIndex(index);
    setSelectedDay(target.year === today.getFullYear() && target.month === today.getMonth() ? today.getDate() : 1);
  };

  // Keep the active month pill in view.
  const pillsRef = useRef(null);
  const pillX = useRef({});
  const pillsPlaced = useRef(false);
  const monthIndexRef = useRef(monthIndex);
  monthIndexRef.current = monthIndex;
  const revealPill = useCallback((index, animated) => {
    const x = pillX.current[index];
    if (x == null) return;
    pillsRef.current?.scrollTo({ x: Math.max(0, x - 24), animated });
  }, []);
  useEffect(() => { revealPill(monthIndex, pillsPlaced.current); }, [monthIndex, revealPill]);

  // The page itself scrolls (so the list can pass under the header blur).
  // After closing the calendar, bring the selected day's renewals into view.
  const agendaY = useRef(0);
  const groupY = useRef({});
  const wasExpanded = useRef(false);
  useEffect(() => {
    if (wasExpanded.current && !expanded) {
      const target = renewalDays.find((day) => day >= selectedDay);
      const y = target != null ? agendaY.current + (groupY.current[`${monthIndex}-${target}`] ?? 0) - 8 * scale : 0;
      scrollRef.current?.scrollTo({ y: Math.max(0, y), animated: true });
    }
    wasExpanded.current = expanded;
  }, [expanded]);
  useEffect(() => { scrollRef.current?.scrollTo({ y: 0, animated: true }); }, [monthIndex]);

  const monthLabel = (item) => (item.year === today.getFullYear() ? MONTHS_SHORT[item.month] : `${MONTHS_SHORT[item.month]} ’${String(item.year).slice(-2)}`);

  return (
    <View style={styles.screen} {...pan.panHandlers}>
      <BlurTargetView ref={blurTargetRef} style={styles.target}>
        <LinearGradient colors={['#100b18', '#591be0', '#eee6fa']} locations={[0, 0.68, 1]} style={StyleSheet.absoluteFill} />
        <Reanimated.ScrollView ref={scrollRef} scrollEnabled={!expanded} bounces={false} overScrollMode="never"
          showsVerticalScrollIndicator={false} scrollEventThrottle={16} onScroll={onScroll}
          contentContainerStyle={{ flexGrow: 1, paddingTop: contentTop, paddingHorizontal: 16 * scale, paddingBottom: 112 * scale }}>
      <Reanimated.View
        accessibilityElementsHidden={!expanded}
        importantForAccessibility={expanded ? 'auto' : 'no-hide-descendants'}
        style={[styles.calendar, { pointerEvents: expanded ? 'auto' : 'none' }, calendarStyle]}
      >
        <View style={styles.calendarInner}>
          <View style={[styles.weekRow, { height: weekdayHeight }]}>
            {WEEKDAYS.map((label, index) => (
              <View key={`${label}-${index}`} style={styles.weekdayCell}>
                <Text style={[styles.weekday, { fontSize: 13 * scale }]}>{label}</Text>
              </View>
            ))}
          </View>
          <Reanimated.View key={`${year}-${month}`} entering={FadeIn.duration(180)}>
            {weeks.map((week, weekIndex) => (
              <View key={weekIndex} style={styles.weekRow}>
                {week.map((day, dayIndex) => (
                  <DayCell
                    key={`${weekIndex}-${dayIndex}`}
                    day={day}
                    rowHeight={rowHeight}
                    scale={scale}
                    selected={day === selectedDay}
                    isToday={!!day && year === today.getFullYear() && month === today.getMonth() && day === today.getDate()}
                    colors={day ? (renewals[day] || []).map((item) => item.color || '#fff') : []}
                    label={day ? `${day} ${MONTHS[month]}${renewals[day] ? `, ${renewals[day].length} renewal${renewals[day].length > 1 ? 's' : ''}` : ''}` : ''}
                    onPress={() => setSelectedDay(day)}
                  />
                ))}
              </View>
            ))}
          </Reanimated.View>
          <ScrollView ref={pillsRef} horizontal showsHorizontalScrollIndicator={false}
            style={{ flexGrow: 0, marginTop: 10 * scale, height: pillHeight }} contentContainerStyle={styles.pills}>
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
                  style={[styles.pill, { height: pillHeight, borderRadius: pillHeight / 2, paddingHorizontal: 22 * scale }, active && styles.pillActive]}>
                  <Text style={[styles.pillText, { fontSize: 16 * scale }, active && styles.pillTextActive]}>{monthLabel(item)}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </Reanimated.View>

      <View style={styles.card}>
        <View style={styles.handle} />
        <View style={styles.cardHeading}>
          <Text style={styles.cardTitle}>Renewals</Text>
          <Text style={styles.cardMeta}>{renewalCount ? `${renewalCount} in ${MONTHS[month]}` : MONTHS[month]}</Text>
        </View>
        <View style={styles.agenda} onLayout={(event) => { agendaY.current = event.nativeEvent.layout.y; }}>
          {renewalDays.length === 0 && <Text style={styles.empty}>No renewals in {MONTHS[month]}.</Text>}
          {renewalDays.map((day) => (
            <View key={`${monthIndex}-${day}`} style={styles.group}
              onLayout={(event) => { groupY.current[`${monthIndex}-${day}`] = event.nativeEvent.layout.y; }}>
              <Pressable accessibilityRole="button" onPress={() => setSelectedDay(day)} style={styles.dayLabel}>
                <Text style={styles.dayName}>{WEEKDAYS_SHORT[new Date(year, month, day).getDay()]}</Text>
                <Text style={[styles.dayNumber, selectedDay === day && styles.dayNumberActive]}>{day}</Text>
              </Pressable>
              <View style={styles.groupItems}>
                {renewals[day].map((item, index) => (
                  <SquircleSurface cornerSmoothing={1} style={styles.row} key={`${item.name}-${index}`}>
                    {renderMark ? renderMark(item, 40) : null}
                    <View style={styles.rowCopy}>
                      <Text style={styles.rowName} numberOfLines={1}>{item.name}</Text>
                      <Text style={styles.rowCadence} numberOfLines={1}>{item.cadence}</Text>
                    </View>
                    <Text style={styles.rowAmount}>{item.amount}</Text>
                  </SquircleSurface>
                ))}
              </View>
            </View>
          ))}
        </View>
      </View>
        </Reanimated.ScrollView>
      </BlurTargetView>
      <Reanimated.View pointerEvents="none" style={[styles.band, { height: bandHeight }, bandStyle]}>
        <DarkTopBlur blurTarget={blurTargetRef} height={bandHeight} animatedProps={bandBlurProps} />
      </Reanimated.View>
      <View style={[styles.header, { top: headerTop, height: headerHeight, paddingHorizontal: 16 * scale }]}>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded }}
          accessibilityLabel={`${MONTHS[month]} ${year}, ${expanded ? 'hide' : 'show'} calendar`}
          onPress={() => setExpandedTo(!expandedRef.current)} style={styles.titleButton}>
          <Text style={[styles.title, { fontSize: 34 * scale }]}>{MONTHS[month]}</Text>
          <Text style={[styles.year, { fontSize: 20 * scale }]}>{year}</Text>
          <Reanimated.View style={[styles.arrow, arrowStyle]}><View style={styles.triangle} /></Reanimated.View>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Go to today" onPress={() => selectMonth(MONTHS_BEFORE)}
          style={[styles.todayButton, { width: 38 * scale, height: 38 * scale, borderRadius: 10 * scale }]}>
          <Text style={[styles.todayNumber, { fontSize: 16 * scale }]}>{today.getDate()}</Text>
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
  titleButton: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontFamily: FONT_FAMILY, color: '#fff', fontWeight: '700', letterSpacing: -1.2 },
  year: { fontFamily: FONT_FAMILY, color: '#88868d', fontWeight: '600', letterSpacing: -0.6, marginTop: 6 },
  arrow: { width: 20, height: 20, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  triangle: { width: 0, height: 0, borderLeftWidth: 6, borderRightWidth: 6, borderTopWidth: 8, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderTopColor: '#fff' },
  todayButton: { borderWidth: 2, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  todayNumber: { fontFamily: FONT_FAMILY, color: '#fff', fontWeight: '700' },
  calendar: { overflow: 'hidden' },
  calendarInner: { position: 'absolute', top: 0, left: 0, right: 0 },
  weekRow: { flexDirection: 'row' },
  weekdayCell: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  weekday: { fontFamily: FONT_FAMILY, color: '#88868d', fontWeight: '500' },
  dayText: { fontFamily: FONT_FAMILY, color: '#fff', fontWeight: '500' },
  selectedDay: { backgroundColor: '#fafafa' },
  selectedDayText: { color: '#171717', fontWeight: '700' },
  todayRing: { borderWidth: 1.5, borderColor: '#fff' },
  dots: { position: 'absolute', flexDirection: 'row', gap: 3 },
  dot: { width: 5, height: 5, borderRadius: 2.5 },
  pills: { gap: 8, paddingRight: 8 },
  pill: { alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.14)' },
  pillActive: { backgroundColor: '#fafafa' },
  pillText: { fontFamily: FONT_FAMILY, color: '#fff', fontWeight: '500' },
  pillTextActive: { color: '#171717', fontWeight: '600' },
  card: { flexGrow: 1, backgroundColor: '#fff', borderRadius: 20, borderWidth: 1, borderColor: '#ddd', padding: 16, paddingTop: 10, gap: 12 },
  handle: { alignSelf: 'center', width: 36, height: 4, borderRadius: 2, backgroundColor: '#ddd' },
  cardHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  cardTitle: { fontFamily: FONT_FAMILY, color: '#111', fontSize: 21, fontWeight: '600', letterSpacing: -0.5 },
  cardMeta: { fontFamily: FONT_FAMILY, color: '#646464', fontSize: 15 },
  agenda: { gap: 14, paddingBottom: 8 },
  empty: { fontFamily: FONT_FAMILY, color: '#646464', fontSize: 16, paddingVertical: 12 },
  group: { flexDirection: 'row', gap: 12 },
  dayLabel: { width: 44, alignItems: 'center', paddingTop: 4 },
  dayName: { fontFamily: FONT_FAMILY, color: '#88868d', fontSize: 13, fontWeight: '500' },
  dayNumber: { fontFamily: FONT_FAMILY, color: '#88868d', fontSize: 24, fontWeight: '500', marginTop: 1 },
  dayNumberActive: { color: '#111', fontWeight: '700' },
  groupItems: { flex: 1, gap: 8 },
  row: { minHeight: 64, backgroundColor: '#f7f7f7', borderRadius: 8, padding: 10, flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowCopy: { flex: 1 },
  rowName: { fontFamily: FONT_FAMILY, color: '#111', fontSize: 18, fontWeight: '500', letterSpacing: -0.4 },
  rowCadence: { fontFamily: FONT_FAMILY, color: '#646464', fontSize: 14, marginTop: 3 },
  rowAmount: { fontFamily: FONT_FAMILY, color: '#111', fontSize: 18, fontWeight: '500' },
});
