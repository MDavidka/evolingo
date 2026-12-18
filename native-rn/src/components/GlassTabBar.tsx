import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from '../native/haptics';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Reanimated, {
  type SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import {
  ARLEN_ICON_STROKE,
  ArlenArtifactsIcon,
  ArlenHomeIcon,
  ArlenImageIcon,
  ArlenOrbIcon,
} from './ArlenIcons';
import type { MiniAppDef } from '../screens/miniAppsData';

type TabIconProps = {
  size?: number;
  color?: string;
  active?: boolean;
  pillColor?: string;
  strokeWidth?: number;
  filled?: boolean;
};
import type { EvolingoRoute } from './LayeredSidebar';
import { useKeyboardHeight } from '../hooks/useKeyboardHeight';
import { EvoTheme } from '../theme/tokens';

export const TAB_BAR_ROW_HEIGHT = 52;
export const TAB_BAR_COMPOSER_GAP = 11;
export const MAIN_TAB_ROUTES: EvolingoRoute[] = ['chat', 'codex', 'library', 'projects'];

export function getTabBarBottomPad(bottomInset: number): number {
  return Math.max(bottomInset - 4, 12);
}

export function getTabBarClearance(bottomInset: number): number {
  return TAB_BAR_ROW_HEIGHT + getTabBarBottomPad(bottomInset) + TAB_BAR_COMPOSER_GAP;
}

const TRACK_HORIZONTAL_MARGIN = 26;
const PILL_HEIGHT = 44;
const ICON_PILL_COLOR = '#ECECF0';

interface TabDef {
  route: EvolingoRoute;
  label: string;
  Icon: React.ComponentType<TabIconProps>;
}

const TABS: TabDef[] = [
  { route: 'chat', label: 'Home', Icon: ArlenHomeIcon },
  { route: 'codex', label: 'Orb', Icon: ArlenOrbIcon },
  { route: 'library', label: 'Images', Icon: ArlenImageIcon },
  { route: 'projects', label: 'Mini Apps', Icon: ArlenArtifactsIcon },
];

interface GlassTabBarProps {
  activeRoute: EvolingoRoute;
  tabProgress: SharedValue<number>;
  onSelectTab: (route: EvolingoRoute, index: number, fromScrub?: boolean) => void;
  hapticsEnabled?: boolean;
  coworkAlert?: boolean;
  pinnedMiniApp?: MiniAppDef | null;
  onLongPressMiniAppsTab?: () => void;
}

function TabButton({
  tab,
  selected,
  onPress,
  onLongPress,
  badge = false,
}: {
  tab: TabDef;
  selected: boolean;
  onPress: () => void;
  onLongPress?: () => void;
  badge?: boolean;
}) {
  const scale = useSharedValue(1);
  const IconComponent = tab.Icon;
  const color = selected ? '#111111' : '#8E8E93';

  const iconAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Pressable
      style={styles.tab}
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={320}
      hitSlop={{ top: 6, bottom: 8, left: 4, right: 4 }}
      pressRetentionOffset={{ top: 18, bottom: 18, left: 18, right: 18 }}
      onPressIn={() => {
        scale.value = withTiming(0.9, { duration: 70 });
      }}
      onPressOut={() => {
        scale.value = withSpring(1, { damping: 18, stiffness: 420 });
      }}
      accessibilityRole="tab"
      accessibilityState={{ selected }}
      accessibilityLabel={tab.label}
      accessibilityHint={onLongPress ? 'Long press to change navbar mini app' : undefined}
    >
      <Reanimated.View style={iconAnimatedStyle}>
        <View>
          <IconComponent
            size={26}
            color={color}
            active={selected}
            pillColor={ICON_PILL_COLOR}
            strokeWidth={ARLEN_ICON_STROKE}
            filled={selected}
          />
          {badge && <View style={styles.badgeDot} />}
        </View>
      </Reanimated.View>
    </Pressable>
  );
}

export function GlassTabBar({
  activeRoute,
  tabProgress,
  onSelectTab,
  hapticsEnabled = true,
  coworkAlert = false,
  pinnedMiniApp = null,
  onLongPressMiniAppsTab,
}: GlassTabBarProps) {
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const reducedMotion = useReducedMotion();
  const bottomPad = getTabBarBottomPad(insets.bottom);
  const keyboardHeight = useKeyboardHeight();

  const tabs = useMemo<TabDef[]>(
    () =>
      pinnedMiniApp
        ? [
            TABS[0],
            TABS[1],
            TABS[2],
            { route: 'projects', label: pinnedMiniApp.name, Icon: pinnedMiniApp.Icon },
          ]
        : TABS,
    [pinnedMiniApp]
  );

  const initialTrackWidth = Math.max(windowWidth - TRACK_HORIZONTAL_MARGIN * 2, 200);
  const trackWidthSV = useSharedValue(initialTrackWidth);
  const isScrubbingSV = useSharedValue(0);
  const scrubProgressSV = useSharedValue(0);
  const lastHoveredIdxSV = useSharedValue(-1);
  const isMainTab = MAIN_TAB_ROUTES.includes(activeRoute);
  const isMainTabSV = useSharedValue(isMainTab ? 1 : 0);

  const [scrubHoverIndex, setScrubHoverIndex] = useState<number | null>(null);

  useEffect(() => {
    trackWidthSV.value = Math.max(windowWidth - TRACK_HORIZONTAL_MARGIN * 2, 200);
  }, [trackWidthSV, windowWidth]);

  useEffect(() => {
    isMainTabSV.value = withTiming(isMainTab ? 1 : 0, { duration: 150 });
  }, [isMainTab, isMainTabSV]);

  const triggerSelectionHaptic = useCallback(() => {
    if (hapticsEnabled) {
      void Haptics.selectionAsync().catch(() => {});
    }
  }, [hapticsEnabled]);

  const handleTabPress = useCallback(
    (tab: TabDef, index: number) => {
      triggerSelectionHaptic();
      onSelectTab(tab.route, index);
    },
    [onSelectTab, triggerSelectionHaptic]
  );

  const commitScrub = useCallback(
    (index: number | null) => {
      setScrubHoverIndex(null);
      if (index !== null && index >= 0 && index < tabs.length) {
        onSelectTab(tabs[index].route, index, true);
      }
    },
    [onSelectTab, tabs]
  );

  const scrubGesture = React.useMemo(
    () =>
      Gesture.Pan()
        .minDistance(12)
        .activeOffsetX([-12, 12])
        .failOffsetY([-14, 14])
        .onStart((event) => {
          const slotWidth = trackWidthSV.value / tabs.length;
          if (slotWidth <= 0) return;
          isScrubbingSV.value = 1;
          const continuous = Math.max(0, Math.min(tabs.length - 1, event.x / slotWidth - 0.5));
          const hovered = Math.max(0, Math.min(tabs.length - 1, Math.floor(event.x / slotWidth)));
          scrubProgressSV.value = continuous;
          lastHoveredIdxSV.value = hovered;
          scheduleOnRN(setScrubHoverIndex, hovered);
          scheduleOnRN(triggerSelectionHaptic);
        })
        .onUpdate((event) => {
          const slotWidth = trackWidthSV.value / tabs.length;
          if (slotWidth <= 0) return;
          const continuous = Math.max(0, Math.min(tabs.length - 1, event.x / slotWidth - 0.5));
          const hovered = Math.max(0, Math.min(tabs.length - 1, Math.floor(event.x / slotWidth)));
          scrubProgressSV.value = continuous;
          if (hovered !== lastHoveredIdxSV.value) {
            lastHoveredIdxSV.value = hovered;
            scheduleOnRN(setScrubHoverIndex, hovered);
            scheduleOnRN(triggerSelectionHaptic);
          }
        })
        .onEnd(() => {
          const finalIdx = lastHoveredIdxSV.value >= 0 ? lastHoveredIdxSV.value : null;
          if (finalIdx !== null) {
            tabProgress.value = finalIdx;
          }
          isScrubbingSV.value = 0;
          lastHoveredIdxSV.value = -1;
          scheduleOnRN(commitScrub, finalIdx);
        })
        .onFinalize((_event, succeeded) => {
          if (!succeeded && isScrubbingSV.value === 1) {
            isScrubbingSV.value = 0;
            lastHoveredIdxSV.value = -1;
            scheduleOnRN(setScrubHoverIndex, null);
          }
        }),
    [commitScrub, isScrubbingSV, lastHoveredIdxSV, scrubProgressSV, tabProgress, tabs.length, trackWidthSV, triggerSelectionHaptic]
  );

  const containerStyle = useAnimatedStyle(() => {
    const h = keyboardHeight.value;
    return {
      opacity: withSpring(h > 0 ? 0 : 1, {
        damping: 26,
        stiffness: 340,
        mass: 0.8,
      }),
      transform: [{ translateY: h }],
    };
  });

  const indicatorStyle = useAnimatedStyle(() => {
    const slotWidth = trackWidthSV.value / tabs.length;
    const raw = tabProgress.value;
    const rubber =
      raw < 0 ? raw * 0.25 : raw > tabs.length - 1 ? tabs.length - 1 + (raw - (tabs.length - 1)) * 0.25 : raw;
    const scrubbing = isScrubbingSV.value === 1;
    const activeProgress = scrubbing ? scrubProgressSV.value : rubber;
    const pillWidth = Math.max(slotWidth - 14, 44);
    const translateX = activeProgress * slotWidth + (slotWidth - pillWidth) / 2;

    const frac = Math.abs(activeProgress - Math.round(activeProgress));
    const stretchX = reducedMotion ? 1 : scrubbing ? 1.07 : 1 + frac * 0.14;
    const stretchY = reducedMotion ? 1 : scrubbing ? 1.07 : 1 - frac * 0.04;

    return {
      width: pillWidth,
      backgroundColor: scrubbing ? '#E9E9EE' : ICON_PILL_COLOR,
      opacity: isMainTabSV.value,
      transform: [
        { translateX },
        { scaleX: stretchX },
        { scaleY: stretchY },
      ],
    };
  });

  const activeRouteIndex = MAIN_TAB_ROUTES.indexOf(activeRoute);
  const highlightedIndex = scrubHoverIndex !== null ? scrubHoverIndex : activeRouteIndex;

  return (
    <Reanimated.View
      pointerEvents="box-none"
      style={[styles.container, { paddingBottom: bottomPad }, containerStyle]}
    >
      <GestureDetector gesture={scrubGesture}>
        <View
          style={styles.tabsTrack}
          onLayout={(event) => {
            const measured = event.nativeEvent.layout.width;
            if (measured > 0) {
              trackWidthSV.value = measured;
            }
          }}
        >
          <Reanimated.View
            pointerEvents="none"
            style={[styles.indicator, indicatorStyle]}
          />
          <View style={styles.tabsRow}>
            {tabs.map((tab, index) => (
              <TabButton
                key={tab.route}
                tab={tab}
                selected={highlightedIndex === index}
                badge={coworkAlert && tab.route === 'codex'}
                onPress={() => handleTabPress(tab, index)}
                onLongPress={tab.route === 'projects' ? onLongPressMiniAppsTab : undefined}
              />
            ))}
          </View>
        </View>
      </GestureDetector>
    </Reanimated.View>
  );
}

const styles = StyleSheet.create({
  badgeDot: {
    position: 'absolute',
    top: -2,
    right: -4,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#B7791F',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  container: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'transparent',
    zIndex: 30,
  },
  tabsTrack: {
    marginHorizontal: TRACK_HORIZONTAL_MARGIN,
    height: TAB_BAR_ROW_HEIGHT,
    position: 'relative',
  },
  tabsRow: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    flexDirection: 'row',
  },
  indicator: {
    position: 'absolute',
    top: (TAB_BAR_ROW_HEIGHT - PILL_HEIGHT) / 2,
    left: 0,
    height: PILL_HEIGHT,
    borderRadius: PILL_HEIGHT / 2,
    backgroundColor: ICON_PILL_COLOR,
    zIndex: 0,
  },
  tab: {
    flex: 1,
    height: TAB_BAR_ROW_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
});
