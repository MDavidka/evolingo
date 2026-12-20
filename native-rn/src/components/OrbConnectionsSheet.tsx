import React from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { OrbServerRecord } from '../api/arlenClient';
import { GlassSurface } from './glass';

export interface OrbConnectionsSheetProps {
  visible: boolean;
  servers: OrbServerRecord[];
  activeServerId: string | null;
  onClose: () => void;
  onSelectServer: (serverId: string) => void;
  onAddConnection: () => void;
  onDeleteServer?: (serverId: string) => void;
}

/**
 * Server management sheet ("Connections") matching the iOS sheet reference:
 * Active device card, Devices list with Active badge & toggle switches, and + Add connection.
 */
export function OrbConnectionsSheet({
  visible,
  servers,
  activeServerId,
  onClose,
  onSelectServer,
  onAddConnection,
}: OrbConnectionsSheetProps) {
  const insets = useSafeAreaInsets();
  const activeServer = servers.find((s) => s.id === activeServerId) ?? servers[0] ?? null;

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={[styles.root, { paddingTop: Math.max(insets.top, 14) }]}>
        <View style={styles.grabber} />

        {/* Header */}
        <View style={styles.header}>
          <Pressable
            onPress={onClose}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Close connections"
          >
            <GlassSurface isInteractive style={styles.closePill}>
              <Text style={styles.closeText}>Close</Text>
            </GlassSurface>
          </Pressable>
          <Text style={styles.title}>Connections</Text>
          <View style={styles.headerSpacer} />
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent}>
          {/* Active device */}
          {activeServer && (
            <>
              <Text style={styles.sectionLabel}>Active device</Text>
              <View style={styles.card}>
                <View style={styles.row}>
                  <View style={styles.iconCircle}>
                    <Text style={styles.monitorGlyph}>🖥</Text>
                  </View>
                  <View style={styles.rowBody}>
                    <Text style={styles.rowTitle} numberOfLines={1}>
                      {activeServer.label || activeServer.host}
                    </Text>
                    <Text style={styles.rowSub} numberOfLines={1}>
                      Selected · {activeServer.username}@{activeServer.host}
                    </Text>
                  </View>
                  <Text style={styles.chevrons}>⌄</Text>
                </View>
              </View>
            </>
          )}

          {/* Devices list */}
          <Text style={styles.sectionLabel}>Devices</Text>
          <View style={styles.card}>
            {servers.length === 0 ? (
              <Text style={styles.emptyText}>No saved devices yet.</Text>
            ) : (
              servers.map((srv, idx) => {
                const isActive = srv.id === activeServer?.id;
                return (
                  <React.Fragment key={srv.id}>
                    {idx > 0 && <View style={styles.divider} />}
                    <Pressable
                      style={styles.row}
                      onPress={() => onSelectServer(srv.id)}
                    >
                      <View style={styles.iconCircle}>
                        <Text style={styles.monitorGlyph}>🖥</Text>
                      </View>
                      <View style={styles.rowBody}>
                        <View style={styles.titleRow}>
                          <Text style={styles.rowTitle} numberOfLines={1}>
                            {srv.label || srv.host}
                          </Text>
                          {isActive && (
                            <View style={styles.activeBadge}>
                              <Text style={styles.activeBadgeText}>Active</Text>
                            </View>
                          )}
                        </View>
                        <Text style={styles.rowSub} numberOfLines={1}>
                          {isActive ? 'Selected' : 'Saved'} · {srv.host}:{srv.port}
                        </Text>
                      </View>
                      {!isActive && (
                        <Switch
                          value={false}
                          onValueChange={() => onSelectServer(srv.id)}
                          trackColor={{ false: '#E5E7EB', true: '#34C759' }}
                        />
                      )}
                    </Pressable>
                  </React.Fragment>
                );
              })
            )}
          </View>

          {/* + Add connection */}
          <Pressable
            style={({ pressed }) => [styles.addCard, pressed && styles.pressed]}
            onPress={() => {
              onClose();
              setTimeout(onAddConnection, 260);
            }}
          >
            <Text style={styles.addPlus}>+</Text>
            <Text style={styles.addText}>Add connection</Text>
          </Pressable>
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#F3F4F8',
  },
  grabber: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(0,0,0,0.18)',
    marginBottom: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 14,
  },
  closePill: {
    paddingHorizontal: 18,
    minHeight: 44,
    minWidth: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: {
    fontSize: 15,
    fontWeight: '500',
    color: '#52525B',
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111111',
  },
  headerSpacer: {
    width: 76,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingBottom: 40,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '500',
    color: '#8E8E93',
    marginTop: 14,
    marginBottom: 8,
    marginLeft: 6,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingVertical: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    gap: 12,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  monitorGlyph: {
    fontSize: 16,
  },
  rowBody: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rowTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111111',
    flexShrink: 1,
  },
  rowSub: {
    fontSize: 13,
    color: '#8E8E93',
    marginTop: 2,
  },
  activeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: '#ECEEF2',
  },
  activeBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#52525B',
  },
  chevrons: {
    fontSize: 16,
    color: '#9CA3AF',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: '#E5E7EB',
    marginLeft: 52,
  },
  emptyText: {
    fontSize: 14,
    color: '#8E8E93',
    paddingVertical: 16,
    textAlign: 'center',
  },
  addCard: {
    marginTop: 18,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    gap: 12,
  },
  addPlus: {
    fontSize: 22,
    fontWeight: '400',
    color: '#111111',
  },
  addText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#111111',
  },
  pressed: {
    opacity: 0.72,
  },
});
