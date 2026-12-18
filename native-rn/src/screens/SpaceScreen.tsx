import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from '../native/haptics';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  StyleSheet,
  Linking,
} from 'react-native';
import {
  ARLEN_ICON_STROKE,
  ArlenCloseIcon,
  ArlenSearchIcon,
} from '../components/ArlenIcons';
import { EdgeBlurFade } from '../components/EdgeBlurFade';
import { SvgXml } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EvolingoHeader } from '../components/EvolingoHeader';
import { showActions } from '../components/action-sheet';
import { CONNECTOR_SVGS, type ConnectorId } from '../components/connectorLogos';
import { ConnectPopup, type PopupParagraphSegment } from '../components/ConnectPopup';
import { EvoTheme } from '../theme/tokens';

interface SpaceScreenProps {
  onOpenSidebar: () => void;
  onOpenProfile: () => void;
  isSidebarOpen?: boolean;
  userName?: string;
  onStartPrompt?: (prompt: string) => void;
}

interface Connector {
  id: ConnectorId;
  name: string;
  description: string;
  tileBg: string;
  connected: boolean;
  url: string;
}

const INITIAL_CONNECTORS: Connector[] = [
  { id: 'gmail', name: 'Gmail', description: 'Read and send mail', tileBg: '#FFFFFF', connected: true, url: 'https://mail.google.com' },
  { id: 'github', name: 'GitHub', description: 'Repositories, issues and pull requests', tileBg: '#FFFFFF', connected: true, url: 'https://github.com' },
  { id: 'google-calendar', name: 'Google Calendar', description: 'Events and availability', tileBg: '#FFFFFF', connected: false, url: 'https://calendar.google.com' },
  { id: 'google-drive', name: 'Google Drive', description: 'Files and folders', tileBg: '#FFFFFF', connected: false, url: 'https://drive.google.com' },
  { id: 'notion', name: 'Notion', description: 'Pages and databases', tileBg: '#FFFFFF', connected: false, url: 'https://www.notion.com' },
  { id: 'vercel', name: 'Vercel', description: 'Deployments and previews', tileBg: '#FFFFFF', connected: false, url: 'https://vercel.com' },
];

const connectorParagraphs = (c: Connector): PopupParagraphSegment[][] => [
  [
    {
      t: `Arlen may receive relevant context you choose to share with this app to support interactions with it. ${c.name}'s use of this data is subject to their terms and privacy policy.`,
    },
  ],
  [
    { t: 'You can disconnect ' },
    { t: c.name, link: true },
    { t: ' in Connectors settings to stop new access, or remove content it synced. ' },
    { t: 'Learn more', link: true },
  ],
];

export const SpaceScreen: React.FC<SpaceScreenProps> = ({
  onOpenSidebar,
  onOpenProfile,
  isSidebarOpen,
  userName = 'Dávid Márton',
  onStartPrompt,
}) => {
  const insets = useSafeAreaInsets();
  const searchRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [query, setQuery] = useState('');
  const [connectors, setConnectors] = useState<Connector[]>(INITIAL_CONNECTORS);
  const [pendingConnector, setPendingConnector] = useState<Connector | null>(null);

  useEffect(() => {
    AsyncStorage.getItem('evolingo_connectors_v1')
      .then((raw) => {
        if (!raw) return;
        try {
          const map = JSON.parse(raw) as Record<string, boolean>;
          setConnectors((prev) =>
            prev.map((c) => (typeof map[c.id] === 'boolean' ? { ...c, connected: map[c.id] } : c))
          );
        } catch {}
      })
      .catch(() => {});
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return connectors;
    return connectors.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q)
    );
  }, [connectors, query]);

  const connectedList = filtered.filter((c) => c.connected);
  const availableList = filtered.filter((c) => !c.connected);

  const tapHaptic = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  };

  const setConnected = (id: ConnectorId, connected: boolean) => {
    setConnectors((prev) => {
      const next = prev.map((c) => (c.id === id ? { ...c, connected } : c));
      AsyncStorage.setItem(
        'evolingo_connectors_v1',
        JSON.stringify(Object.fromEntries(next.map((c) => [c.id, c.connected])))
      ).catch(() => {});
      return next;
    });
  };

  const handleToggle = (connector: Connector) => {
    tapHaptic();
    if (!connector.connected) {
      setPendingConnector(connector);
      return;
    }
    showActions(
      `Disconnect ${connector.name}?`,
      'Arlen will stop syncing new content from this service. Existing files stay in your workspace.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Disconnect',
          style: 'destructive',
          onPress: () => setConnected(connector.id, false),
        },
      ]
    );
  };

  const renderRow = (connector: Connector, isLast: boolean) => (
    <View key={connector.id}>
      <Pressable
        onPress={() => handleToggle(connector)}
        style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
        accessibilityRole="button"
        accessibilityLabel={`${connector.name}, ${connector.description}. ${
          connector.connected ? 'Connected. Activate to disconnect.' : 'Not connected. Activate to connect.'
        }`}
        accessibilityState={{ selected: connector.connected }}
      >
        <View style={[styles.logoTile, { backgroundColor: connector.tileBg }]}>
          <SvgXml xml={CONNECTOR_SVGS[connector.id]} width={30} height={30} />
        </View>
        <View style={styles.rowText}>
          <Text style={styles.rowName} numberOfLines={1}>
            {connector.name}
          </Text>
          <Text style={styles.rowDescription} numberOfLines={1}>
            {connector.description}
          </Text>
        </View>
        <View
          style={[
            styles.statusPill,
            connector.connected ? styles.statusPillConnected : styles.statusPillAvailable,
          ]}
        >
          <Text
            style={[
              styles.statusPillText,
              connector.connected
                ? styles.statusPillTextConnected
                : styles.statusPillTextAvailable,
            ]}
          >
            {connector.connected ? 'Connected' : 'Connect'}
          </Text>
        </View>
      </Pressable>
      {!isLast && <View style={styles.separator} />}
    </View>
  );

  const renderGroup = (title: string, items: Connector[]) =>
    items.length > 0 ? (
      <View key={title} style={styles.group}>
        <Text style={styles.groupTitle}>{title}</Text>
        <View style={styles.card}>
          {items.map((c, i) => renderRow(c, i === items.length - 1))}
        </View>
      </View>
    ) : null;

  const moreMenu = () => {
    showActions('Connectors', 'Workspace integrations', [
      ...(query ? [{ text: 'Reset search', onPress: () => setQuery('') }] : []),
      {
        text: 'Disconnect all',
        style: 'destructive' as const,
        onPress: () =>
          setConnectors((prev) => prev.map((c) => ({ ...c, connected: false }))),
      },
      { text: 'Cancel', style: 'cancel' as const },
    ]);
  };

  return (
    <View style={[styles.container, { paddingTop: Math.max(insets.top, 12) }]}>
      <EvolingoHeader
        title="Connectors"
        onOpenSidebar={onOpenSidebar}
        onToggleSidebar={onOpenSidebar}
        isSidebarOpen={isSidebarOpen}
        sidebarOpen={isSidebarOpen}
        onOpenProfile={onOpenProfile}
        userName={userName}
        onAdd={() => searchRef.current?.focus()}
        onMorePress={moreMenu}
      />

      <View style={styles.scrollWrap}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: 84 + Math.max(insets.bottom, 12) },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          {filtered.length === 0 ? (
            <View style={styles.empty}>
              <ArlenSearchIcon size={30} color={EvoTheme.colors.secondary} strokeWidth={ARLEN_ICON_STROKE} />
              <Text style={styles.emptyTitle}>No connectors found</Text>
              <Text style={styles.emptySubtitle}>
                {query.trim()
                  ? `Nothing matches “${query.trim()}”.`
                  : 'Connect a service to get started.'}
              </Text>
              {query.trim() ? (
                <Pressable
                  onPress={() => setQuery('')}
                  style={({ pressed }) => [
                    styles.clearButton,
                    pressed && styles.clearButtonPressed,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel="Clear search"
                >
                  <Text style={styles.clearButtonText}>Clear search</Text>
                </Pressable>
              ) : null}
            </View>
          ) : (
            <>
              {renderGroup('Connected', connectedList)}
              {renderGroup('Available', availableList)}
              <Text style={styles.caption}>
                Brand logos via svgl.app. Connecting adds the service to your workspace tools.
              </Text>
            </>
          )}
        </ScrollView>
        <EdgeBlurFade edge="bottom" height={32} tint="#FFFFFF" intensity={20} />
      </View>

      <View style={[styles.searchBarWrap, { bottom: Math.max(insets.bottom, 12) }]}>
        <View style={styles.searchBar}>
          <ArlenSearchIcon size={19} color={EvoTheme.colors.secondary} strokeWidth={ARLEN_ICON_STROKE} />
          <TextInput
            ref={searchRef}
            value={query}
            onChangeText={setQuery}
            placeholder="Search connectors"
            placeholderTextColor={EvoTheme.colors.secondary}
            style={styles.searchInput}
            returnKeyType="search"
            autoCorrect={false}
            accessibilityLabel="Search connectors"
          />
          {query.length > 0 && (
            <Pressable
              onPress={() => setQuery('')}
              hitSlop={10}
              style={styles.clearIcon}
              accessibilityRole="button"
              accessibilityLabel="Clear search"
            >
              <ArlenCloseIcon size={16} color={EvoTheme.colors.secondary} strokeWidth={ARLEN_ICON_STROKE} />
            </Pressable>
          )}
        </View>
      </View>
      <ConnectPopup
        visible={pendingConnector !== null}
        icon={
          pendingConnector ? (
            <SvgXml xml={CONNECTOR_SVGS[pendingConnector.id]} width={40} height={40} />
          ) : undefined
        }
        title={pendingConnector?.name ?? ''}
        subtitle={pendingConnector?.description ?? ''}
        byline="By Arlen"
        onLearnMore={
          pendingConnector
            ? () => {
                void Linking.openURL(pendingConnector.url).catch(() => {});
              }
            : undefined
        }
        paragraphs={pendingConnector ? connectorParagraphs(pendingConnector) : []}
        primaryLabel={pendingConnector ? `Connect ${pendingConnector.name}` : 'Connect'}
        onConnect={() => {
          if (pendingConnector) setConnected(pendingConnector.id, true);
          setPendingConnector(null);
        }}
        onDismiss={() => setPendingConnector(null)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: EvoTheme.colors.canvas,
  },
  scrollWrap: {
    flex: 1,
    position: 'relative',
    overflow: 'hidden',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  group: {
    marginBottom: 22,
  },
  groupTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: EvoTheme.colors.secondary,
    marginBottom: 8,
    marginLeft: 4,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: EvoTheme.colors.line,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 64,
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 12,
  },
  rowPressed: {
    opacity: 0.65,
  },
  logoTile: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: EvoTheme.colors.line,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  rowText: {
    flex: 1,
    minWidth: 0,
  },
  rowName: {
    fontSize: 16,
    fontWeight: '500',
    color: EvoTheme.colors.ink,
  },
  rowDescription: {
    fontSize: 13,
    color: EvoTheme.colors.secondary,
    marginTop: 2,
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: EvoTheme.colors.line,
    marginLeft: 72,
  },
  statusPill: {
    height: 32,
    paddingHorizontal: 14,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  statusPillConnected: {
    backgroundColor: EvoTheme.colors.ink,
  },
  statusPillAvailable: {
    backgroundColor: '#FFFFFF',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: EvoTheme.colors.line,
  },
  statusPillText: {
    fontSize: 13,
    fontWeight: '600',
  },
  statusPillTextConnected: {
    color: '#FFFFFF',
  },
  statusPillTextAvailable: {
    color: EvoTheme.colors.ink,
  },
  caption: {
    fontSize: 12,
    color: EvoTheme.colors.secondary,
    textAlign: 'center',
    paddingHorizontal: 12,
  },
  empty: {
    alignItems: 'center',
    paddingTop: 72,
    paddingHorizontal: 32,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: EvoTheme.colors.ink,
    marginTop: 14,
  },
  emptySubtitle: {
    fontSize: 14,
    color: EvoTheme.colors.secondary,
    textAlign: 'center',
    marginTop: 6,
  },
  clearButton: {
    marginTop: 18,
    height: 40,
    paddingHorizontal: 18,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: EvoTheme.colors.line,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearButtonPressed: {
    opacity: 0.7,
  },
  clearButtonText: {
    fontSize: 15,
    fontWeight: '500',
    color: EvoTheme.colors.ink,
  },
  searchBarWrap: {
    position: 'absolute',
    left: 16,
    right: 16,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 52,
    paddingHorizontal: 16,
    borderRadius: 26,
    backgroundColor: EvoTheme.colors.surfaceAlt,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: EvoTheme.colors.line,
    gap: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: EvoTheme.colors.ink,
    paddingVertical: 0,
  },
  clearIcon: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
