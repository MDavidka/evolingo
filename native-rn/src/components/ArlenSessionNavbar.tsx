import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { GlassSurface } from './glass';

export interface ArlenSessionNavbarProps {
  title: string;
  subtitle?: string;
  onBack: () => void;
  onNewChat: () => void;
  onMore: () => void;
}

/**
 * Redesigned session top navbar matching the reference:
 * - Left circular Liquid Glass back button
 * - Two-line title + muted agent/server subtitle
 * - Right grouped Liquid Glass capsule with New Chat and More actions
 */
export function ArlenSessionNavbar({
  title,
  subtitle,
  onBack,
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
          <Text style={styles.backGlyph}>‹</Text>
        </GlassSurface>
      </Pressable>

      <View style={styles.titleBlock}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={styles.subtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>

      <GlassSurface isInteractive style={styles.actionCapsule}>
        <Pressable
          onPress={onNewChat}
          style={styles.capsuleBtn}
          accessibilityRole="button"
          accessibilityLabel="New chat"
        >
          <Text style={styles.composeGlyph}>✎</Text>
        </Pressable>
        <Pressable
          onPress={onMore}
          style={styles.capsuleBtn}
          accessibilityRole="button"
          accessibilityLabel="More options"
        >
          <Text style={styles.moreGlyph}>•••</Text>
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
  backGlyph: {
    fontSize: 28,
    lineHeight: 30,
    color: '#18181B',
    marginTop: -2,
  },
  titleBlock: {
    flex: 1,
    justifyContent: 'center',
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111111',
  },
  subtitle: {
    fontSize: 12.5,
    color: '#8E8E93',
    marginTop: 1,
  },
  actionCapsule: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 44,
    borderRadius: 22,
    paddingHorizontal: 4,
  },
  capsuleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  composeGlyph: {
    fontSize: 18,
    color: '#18181B',
  },
  moreGlyph: {
    fontSize: 13,
    letterSpacing: 1.5,
    color: '#18181B',
  },
});
