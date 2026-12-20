import React from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArlenChevronRightIcon } from './ArlenIcons';
import { GlassSurface } from './glass';

export interface ArlenGlassMenuItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  hasChevron?: boolean;
  destructive?: boolean;
  onPress: () => void;
}

export interface ArlenGlassMenuProps {
  visible: boolean;
  title?: string;
  items: ArlenGlassMenuItem[];
  onClose: () => void;
}

/**
 * Unified Liquid Glass popover menu (matches iOS 26 context/overflow menu).
 * Reused across Cowork/Orb and Chat so no duplicate menu components are needed.
 */
export function ArlenGlassMenu({
  visible,
  title,
  items,
  onClose,
}: ArlenGlassMenuProps) {
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      accessibilityViewIsModal
    >
      <Pressable
        style={[styles.backdrop, { paddingTop: insets.top + 56 }]}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel="Dismiss menu"
      >
        <Pressable onPress={(e) => e.stopPropagation()}>
          <GlassSurface glassStyle="regular" isInteractive style={styles.card}>
            {title ? (
              <Text style={styles.title} numberOfLines={1}>
                {title}
              </Text>
            ) : null}

            {items.map((item) => (
              <Pressable
                key={item.id}
                onPress={() => {
                  onClose();
                  item.onPress();
                }}
                style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
                accessibilityRole="button"
                accessibilityLabel={item.label}
              >
                <View style={styles.iconSlot}>{item.icon}</View>
                <Text
                  style={[styles.label, item.destructive && styles.destructiveLabel]}
                  numberOfLines={1}
                >
                  {item.label}
                </Text>
                {item.hasChevron ? (
                  <ArlenChevronRightIcon size={16} color="#8E8E93" />
                ) : null}
              </Pressable>
            ))}
          </GlassSurface>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 24,
    backgroundColor: 'rgba(0, 0, 0, 0.08)',
  },
  card: {
    width: 272,
    borderRadius: 28,
    paddingVertical: 14,
    paddingHorizontal: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.86)',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.12,
    shadowRadius: 24,
    elevation: 10,
  },
  title: {
    fontSize: 13.5,
    fontWeight: '500',
    color: '#8E8E93',
    marginBottom: 8,
    paddingHorizontal: 6,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    paddingHorizontal: 6,
    borderRadius: 12,
    gap: 14,
  },
  rowPressed: {
    backgroundColor: 'rgba(0, 0, 0, 0.05)',
  },
  iconSlot: {
    width: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    flex: 1,
    fontSize: 16.5,
    fontWeight: '400',
    color: '#111111',
  },
  destructiveLabel: {
    color: '#EF4444',
  },
});
