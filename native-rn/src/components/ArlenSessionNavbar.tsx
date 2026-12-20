import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import {
  ARLEN_ICON_STROKE,
  ArlenBackIcon,
  ArlenComposeIcon,
  ArlenMoreIcon,
} from './ArlenIcons';
import { GlassSurface } from './glass';

export interface ArlenSessionNavbarProps {
  title: string;
  subtitle?: string;
  isBusy?: boolean;
  onBack: () => void;
  onSubtitlePress?: () => void;
  onNewChat: () => void;
  onMore: () => void;
}

/**
 * Redesigned session top navbar matching the iOS 26 reference:
 * - Left circular Liquid Glass back button
 * - Two-line title + muted agent/server subtitle (tappable for quick limits/device info)
 * - Right grouped Liquid Glass capsule with New Chat and More actions
 */
export function ArlenSessionNavbar({
  title,
  subtitle,
  isBusy = false,
  onBack,
  onSubtitlePress,
  onNewChat,
  onMore,
}: ArlenSessionNavbarProps) {
  return (
    <View style={styles.row}>
      <Pressable
        onPress={onBack}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel="Go back"
      >
        <GlassSurface isInteractive style={styles.circleBtn}>
          <ArlenBackIcon size={20} color="#18181B" strokeWidth={ARLEN_ICON_STROKE} />
        </GlassSurface>
      </Pressable>

      <Pressable
        style={styles.titleBlock}
        onPress={onSubtitlePress}
        disabled={!onSubtitlePress}
        accessibilityRole={onSubtitlePress ? 'button' : 'header'}
        accessibilityLabel={subtitle ? `${title}, ${subtitle}` : title}
      >
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        {(subtitle || isBusy) ? (
          <View style={styles.subtitleRow}>
            {isBusy ? (
              <ActivityIndicator size="small" color="#8E8E93" style={styles.spinner} />
            ) : null}
            <Text style={styles.subtitle} numberOfLines={1}>
              {subtitle || 'Working…'}
            </Text>
          </View>
        ) : null}
      </Pressable>

      <GlassSurface isInteractive style={styles.actionCapsule}>
        <Pressable
          onPress={onNewChat}
          style={({ pressed }) => [styles.capsuleBtn, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel="New chat"
        >
          <ArlenComposeIcon size={19} color="#18181B" strokeWidth={ARLEN_ICON_STROKE} />
        </Pressable>
        <View style={styles.capsuleDivider} />
        <Pressable
          onPress={onMore}
          style={({ pressed }) => [styles.capsuleBtn, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel="More options"
        >
          <ArlenMoreIcon size={19} color="#18181B" />
        </Pressable>
      </GlassSurface>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    gap: 12,
  },
  circleBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleBlock: {
    flex: 1,
    justifyContent: 'center',
    minHeight: 44,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111111',
    letterSpacing: -0.2,
  },
  subtitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 1,
  },
  spinner: {
    transform: [{ scale: 0.65 }],
    marginLeft: -3,
    marginRight: -3,
  },
  subtitle: {
    fontSize: 12.5,
    color: '#8E8E93',
    flexShrink: 1,
  },
  actionCapsule: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 44,
    borderRadius: 22,
    paddingHorizontal: 3,
  },
  capsuleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  capsuleDivider: {
    width: StyleSheet.hairlineWidth,
    height: 18,
    backgroundColor: 'rgba(0, 0, 0, 0.1)',
  },
  pressed: {
    opacity: 0.55,
  },
});
