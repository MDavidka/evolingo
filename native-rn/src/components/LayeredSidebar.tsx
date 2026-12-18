import { showActions } from './action-sheet';
import { FlashList } from '@shopify/flash-list';
import React, { useMemo, useState } from 'react';
import {
  Modal,
  Platform,
  View,
  Text,
  Pressable,
  StyleSheet,
  TextInput,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient as SvgLinearGradient, Stop } from 'react-native-svg';
import * as Haptics from '../native/haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ARLEN_ICON_STROKE,
  ArlenCalendarIcon,
  ArlenChatDoubleIcon,
  ArlenCloseIcon,
  ArlenCoworkPlayIcon,
  ArlenLibraryFolderIcon,
  ArlenMoreIcon,
  ArlenPuzzleIcon,
  ArlenSearchIcon,
  ArlenSettingsIcon,
  ArlenSortLinesIcon,
} from './ArlenIcons';
import { GlassGroup, GlassSurface, LIQUID_GLASS_AVAILABLE } from './glass';
import { EvoTheme } from '../theme/tokens';

export type EvolingoRoute =
  | 'chat'
  | 'library'
  | 'projects'
  | 'plugins'
  | 'schedule'
  | 'codex'
  | 'profile';

export interface ChatSession {
  id: string;
  title: string;
  updatedAt: number;
  pinned?: boolean;
  isDraft?: boolean;
  /** Anonymous chats stay out of the sidebar list and out of storage. */
  anonymous?: boolean;
  workspace?: 'Dev' | 'Study' | 'Personal';
  projectTag?: string;
  messages: Array<{
    id: string;
    role: 'user' | 'assistant';
    content: string;
    attachmentName?: string;
    attachmentUri?: string;
    attachmentKind?: 'file' | 'image' | 'note';
    isError?: boolean;
  }>;
}

interface LayeredSidebarProps {
  sessions: ChatSession[];
  currentSessionId: string;
  activeRoute: EvolingoRoute;
  userName: string;
  onSelectSession: (id: string) => void;
  onTogglePinSession?: (id: string) => void;
  onDeleteSession?: (id: string) => void;
  onRenameSession?: (id: string, title: string) => void;
  onTagSessionProject?: (id: string, projectTag: string) => void;
  onPromoteToProject?: (session: ChatSession) => void;
  onNavigate: (route: EvolingoRoute) => void;
  onNewChat: () => void;
  onClose: () => void;
}

const PALETTE_PROJECTS = ['Arlen iOS 2.0 Redesign', 'Erasmus+ Grant Materials', 'Advanced Biology Exam Review'];

type SortMode = 'recent' | 'oldest' | 'name';

const NAV_ITEMS: Array<{
  route: EvolingoRoute;
  label: string;
  icon: React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
}> = [
  { route: 'chat', label: 'Chat', icon: ArlenChatDoubleIcon },
  { route: 'codex', label: 'Cowork', icon: ArlenCoworkPlayIcon },
  { route: 'schedule', label: 'Schedule', icon: ArlenCalendarIcon },
  { route: 'library', label: 'Library', icon: ArlenLibraryFolderIcon },
  { route: 'plugins', label: 'Plugins', icon: ArlenPuzzleIcon },
];

const AVATAR_DOTS: Array<{ x: number; y: number; light: boolean }> = (() => {
  const dots: Array<{ x: number; y: number; light: boolean }> = [];
  const step = 2.6;
  let row = 0;
  for (let y = 2.5; y <= 29.5; y += step) {
    const offset = (row % 2) * (step / 2);
    let col = 0;
    for (let x = 2.5 + offset; x <= 29.5; x += step) {
      const dx = x - 16;
      const dy = y - 16;
      if (dx * dx + dy * dy <= 14.2 * 14.2) {
        dots.push({
          x: Number(x.toFixed(2)),
          y: Number(y.toFixed(2)),
          light: (row + col) % 2 === 1,
        });
      }
      col += 1;
    }
    row += 1;
  }
  return dots;
})();

function ProjectAvatar() {
  return (
    <Svg width={32} height={32} viewBox="0 0 32 32">
      <Defs>
        <SvgLinearGradient id="projectAvatarGrad" x1="0%" y1="35%" x2="100%" y2="65%">
          <Stop offset="0%" stopColor="#2C7219" />
          <Stop offset="50%" stopColor="#519E2B" />
          <Stop offset="100%" stopColor="#76C24B" />
        </SvgLinearGradient>
      </Defs>
      <Circle cx="16" cy="16" r="16" fill="url(#projectAvatarGrad)" />
      {AVATAR_DOTS.map((d, i) => (
        <Circle
          key={i}
          cx={d.x}
          cy={d.y}
          r={0.62}
          fill={d.light ? 'rgba(220, 255, 185, 0.24)' : 'rgba(16, 56, 8, 0.20)'}
        />
      ))}
    </Svg>
  );
}

export const LayeredSidebar: React.FC<LayeredSidebarProps> = ({
  sessions,
  currentSessionId,
  activeRoute,
  userName,
  onSelectSession,
  onTogglePinSession,
  onDeleteSession,
  onRenameSession,
  onTagSessionProject,
  onPromoteToProject,
  onNavigate,
  onNewChat,
  onClose,
}) => {
  const insets = useSafeAreaInsets();
  const [renameTarget, setRenameTarget] = useState<ChatSession | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('recent');
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');

  // One merged Recents list: pinned conversations always come first,
  // then the rest in the chosen sort order.
  const visibleSessions = useMemo<ChatSession[]>(() => {
    const q = query.trim().toLowerCase();
    const byMode = (a: ChatSession, b: ChatSession) => {
      if (sortMode === 'oldest') return a.updatedAt - b.updatedAt;
      if (sortMode === 'name') return a.title.localeCompare(b.title, 'en', { sensitivity: 'base' });
      return b.updatedAt - a.updatedAt;
    };
    return sessions
      .filter((s) => !(s.isDraft && s.messages.length === 0))
      .filter((s) => !q || s.title.toLowerCase().includes(q))
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return byMode(a, b);
      });
  }, [sessions, query, sortMode]);

  const closeGesture = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetX([-24, 24])
        .failOffsetY([-18, 18])
        .onEnd((e) => {
          if (e.translationX < -70) runOnJS(onClose)();
        }),
    [onClose]
  );

  const openSortMenu = React.useCallback(() => {
    showActions('Sort recents', 'Pinned chats stay at the top.', [
      { text: sortMode === 'recent' ? '✓ Most recent first' : 'Most recent first', onPress: () => setSortMode('recent') },
      { text: sortMode === 'oldest' ? '✓ Oldest first' : 'Oldest first', onPress: () => setSortMode('oldest') },
      { text: sortMode === 'name' ? '✓ Name (A–Z)' : 'Name (A–Z)', onPress: () => setSortMode('name') },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }, [sortMode]);

  const listHeader = useMemo(
    () => (
      <View>
        {/* Main navigation */}
        <View style={styles.navList}>
          {NAV_ITEMS.map((item) => {
            const IconComponent = item.icon;
            const isSelected = activeRoute === item.route;
            return (
              <Pressable
                key={item.route}
                style={({ pressed }) => [
                  styles.navRow,
                  isSelected && styles.navRowSelected,
                  pressed && styles.navRowPressed,
                ]}
                onPress={() => onNavigate(item.route)}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                accessibilityLabel={item.label}
              >
                <View style={styles.navIconWrap}>
                  <IconComponent size={22} color={EvoTheme.colors.ink} strokeWidth={ARLEN_ICON_STROKE} />
                </View>
                <Text
                  style={[styles.navLabel, isSelected && styles.navLabelSelected]}
                  numberOfLines={1}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Recents */}
        <View style={styles.recentsHeader}>
          <Text style={styles.recentsTitle}>Recents</Text>
          <Pressable
            onPress={openSortMenu}
            style={styles.recentsMenuBtn}
            accessibilityRole="button"
            accessibilityLabel="Recents options"
          >
            <ArlenMoreIcon size={18} color="#48484A" />
          </Pressable>
        </View>
      </View>
    ),
    [activeRoute, onNavigate, openSortMenu]
  );

  const handleLongPressThread = React.useCallback((session: ChatSession) => {
    showActions(session.title, 'Choose an action for this conversation:', [
      {
        text: session.pinned ? 'Unpin' : 'Pin to top',
        onPress: () => onTogglePinSession?.(session.id),
      },
      {
        text: 'Rename',
        onPress: () => { setRenameDraft(session.title); setRenameTarget(session); },
      },
      {
        text: 'Move to Project',
        onPress: () => {
          showActions('Move to Project', session.title, [
            ...PALETTE_PROJECTS.map((name) => ({
              text: name,
              onPress: () => onTagSessionProject?.(session.id, name),
            })),
            { text: 'Cancel', style: 'cancel' as const },
          ]);
        },
      },
      {
        text: 'Promote to Project',
        onPress: () => onPromoteToProject?.(session),
      },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => onDeleteSession?.(session.id),
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onDeleteSession, onTogglePinSession, onPromoteToProject, onTagSessionProject]);

  const capsuleLabel = `${userName.trim() || 'Dávid Márton'}'s projects`;
  const searching = query.trim().length > 0;
  const topInset = Math.max(insets.top + 8, 16);
  const bottomBarInset = Math.max(insets.bottom + 8, 22);

  return (
    <GestureDetector gesture={closeGesture}>
      <View style={styles.container}>
        {/* Full-bleed scroll list passing underneath floating Liquid Glass top/bottom bars */}
        <View style={styles.listWrap}>
          <FlashList
            data={visibleSessions}
            keyExtractor={(item) => item.id}
            ListHeaderComponent={listHeader}
            contentContainerStyle={[
              styles.scrollContent,
              {
                paddingTop: topInset + 44 + 24,
                paddingBottom: bottomBarInset + 46 + 24,
              },
            ]}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            ListEmptyComponent={
              searching ? (
                <Text style={styles.noResults}>No conversations match “{query.trim()}”.</Text>
              ) : (
                <View style={styles.emptyState}>
                  <Text style={styles.emptyTitle}>No conversations yet</Text>
                  <Text style={styles.emptyBody}>Start a new chat to see it here.</Text>
                  <Pressable
                    onPress={onNewChat}
                    accessibilityRole="button"
                    accessibilityLabel="New chat"
                    style={({ pressed }) => [
                      styles.emptyAction,
                      pressed && styles.emptyActionPressed,
                    ]}
                  >
                    <Text style={styles.emptyActionText}>New chat</Text>
                  </Pressable>
                </View>
              )
            }
            renderItem={({ item }) => (
              <ThreadRow
                session={item}
                selected={activeRoute === 'chat' && item.id === currentSessionId}
                onSelect={onSelectSession}
                onOpenMenu={handleLongPressThread}
                onSwipePin={(s) => onTogglePinSession?.(s.id)}
                onSwipeDelete={(s) => onDeleteSession?.(s.id)}
              />
            )}
          />
        </View>

        {/* Floating top Liquid Glass header */}
        <GlassGroup spacing={14} pointerEvents="box-none" style={[styles.headerRow, { top: topInset }]}>
          <GlassSurface
            glassStyle="regular"
            isInteractive
            style={[styles.capsule, !LIQUID_GLASS_AVAILABLE && styles.glassElevation]}
          >
            <Pressable
              onPress={() => onNavigate('projects')}
              style={({ pressed }) => [
                styles.capsuleInner,
                !LIQUID_GLASS_AVAILABLE && pressed && styles.pressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel={capsuleLabel}
              accessibilityHint="Open projects"
            >
              <ProjectAvatar />
              <Text style={styles.capsuleText} numberOfLines={1}>{capsuleLabel}</Text>
            </Pressable>
          </GlassSurface>
          <View style={styles.headerSpacer} pointerEvents="none" />
          <GlassSurface
            glassStyle="regular"
            isInteractive
            style={[styles.roundBtn, styles.roundBtnGap, !LIQUID_GLASS_AVAILABLE && styles.glassElevationRound]}
          >
            <Pressable
              onPress={openSortMenu}
              style={({ pressed }) => [
                styles.roundBtnInner,
                !LIQUID_GLASS_AVAILABLE && pressed && styles.pressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Sort recents"
            >
              <ArlenSortLinesIcon size={22} color={EvoTheme.colors.ink} strokeWidth={ARLEN_ICON_STROKE} />
            </Pressable>
          </GlassSurface>
          <GlassSurface
            glassStyle="regular"
            isInteractive
            style={[styles.roundBtn, !LIQUID_GLASS_AVAILABLE && styles.glassElevationRound]}
          >
            <Pressable
              onPress={() => onNavigate('profile')}
              style={({ pressed }) => [
                styles.roundBtnInner,
                !LIQUID_GLASS_AVAILABLE && pressed && styles.pressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Open settings and profile"
            >
              <ArlenSettingsIcon size={22} color={EvoTheme.colors.ink} strokeWidth={ARLEN_ICON_STROKE} />
            </Pressable>
          </GlassSurface>
        </GlassGroup>

        {/* Floating bottom Liquid Glass bar: Search capsule + dark-tinted New Draft glass pill */}
        <GlassGroup
          spacing={14}
          pointerEvents="box-none"
          style={[styles.bottomBar, { bottom: bottomBarInset }]}
        >
          <GlassSurface
            glassStyle="regular"
            isInteractive
            style={[styles.searchCapsule, !LIQUID_GLASS_AVAILABLE && styles.glassElevationSearch]}
          >
            <ArlenSearchIcon size={18} color={EvoTheme.colors.ink} strokeWidth={ARLEN_ICON_STROKE} />
            {searchOpen ? (
              <>
                <TextInput
                  style={styles.searchInput}
                  value={query}
                  onChangeText={setQuery}
                  placeholder="Search"
                  placeholderTextColor="#98989D"
                  autoFocus
                  returnKeyType="search"
                  accessibilityLabel="Search conversations"
                />
                <Pressable
                  onPress={() => {
                    if (query) setQuery('');
                    else setSearchOpen(false);
                  }}
                  style={styles.searchClear}
                  accessibilityRole="button"
                  accessibilityLabel="Clear search"
                >
                  <ArlenCloseIcon size={16} color="#98989D" strokeWidth={ARLEN_ICON_STROKE} />
                </Pressable>
              </>
            ) : (
              <Pressable
                onPress={() => setSearchOpen(true)}
                style={styles.searchPlaceholderHit}
                accessibilityRole="button"
                accessibilityLabel="Search conversations"
              >
                <Text style={styles.searchPlaceholder}>Search</Text>
              </Pressable>
            )}
          </GlassSurface>
          <GlassSurface
            glassStyle="regular"
            isInteractive
            colorScheme="dark"
            tintColor="rgba(17, 17, 17, 0.92)"
            style={[styles.newDraftGlass, !LIQUID_GLASS_AVAILABLE && styles.newDraftElevation]}
          >
            <Pressable
              style={({ pressed }) => [
                styles.newDraftPress,
                !LIQUID_GLASS_AVAILABLE && pressed && styles.newDraftPressed,
              ]}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                onNewChat();
              }}
              accessibilityRole="button"
              accessibilityLabel="New chat"
            >
              <Text style={styles.newDraftText}>New Draft</Text>
            </Pressable>
          </GlassSurface>
        </GlassGroup>

        <Modal
          visible={renameTarget !== null}
          presentationStyle={Platform.OS === 'ios' ? 'pageSheet' : 'fullScreen'}
          animationType="slide"
          onRequestClose={() => setRenameTarget(null)}
        >
          <View style={styles.renameSheet}>
            <Text style={styles.renameTitle}>Rename chat</Text>
            <TextInput
              style={styles.renameInput}
              value={renameDraft}
              onChangeText={setRenameDraft}
              autoFocus
              returnKeyType="done"
              onSubmitEditing={() => {
                if (renameTarget && renameDraft.trim()) onRenameSession?.(renameTarget.id, renameDraft.trim());
                setRenameTarget(null);
              }}
              accessibilityLabel="Chat name"
            />
            <View style={styles.renameActions}>
              <Pressable onPress={() => setRenameTarget(null)} style={styles.renameBtn} accessibilityRole="button" accessibilityLabel="Cancel rename">
                <Text style={styles.renameBtnText}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  if (renameTarget && renameDraft.trim()) onRenameSession?.(renameTarget.id, renameDraft.trim());
                  setRenameTarget(null);
                }}
                style={[styles.renameBtn, styles.renameBtnPrimary]}
                accessibilityRole="button"
                accessibilityLabel="Save chat name"
              >
                <Text style={[styles.renameBtnText, styles.renameBtnPrimaryText]}>Save</Text>
              </Pressable>
            </View>
          </View>
        </Modal>
      </View>
    </GestureDetector>
  );
};

const ThreadRow = React.memo(function ThreadRow({
  session, selected, onSelect, onOpenMenu, onSwipePin, onSwipeDelete,
}: {
  session: ChatSession;
  selected: boolean;
  onSelect: (id: string) => void;
  onOpenMenu: (session: ChatSession) => void;
  onSwipePin?: (session: ChatSession) => void;
  onSwipeDelete?: (session: ChatSession) => void;
}) {
  const x = useSharedValue(0);
  const gesture = React.useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetX([-24, 24])
        .failOffsetY([-18, 18])
        .onUpdate((e) => { x.value = e.translationX; })
        .onEnd((e) => {
          if (e.translationX > 80 && onSwipePin) runOnJS(onSwipePin)(session);
          else if (e.translationX < -80 && onSwipeDelete) runOnJS(onSwipeDelete)(session);
          x.value = withSpring(0, { duration: 220, dampingRatio: 0.9, overshootClamping: true });
        }),
    [session, x, onSwipePin, onSwipeDelete]
  );
  const animStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return (
    <GestureDetector gesture={gesture}>
      <Animated.View style={animStyle}>
        <View style={[styles.threadRow, selected && styles.threadRowSelected]}>
          <Pressable
            style={styles.threadMain}
            onPress={() => onSelect(session.id)}
            onLongPress={() => onOpenMenu(session)}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            accessibilityLabel={session.title}
            accessibilityHint="Long press for more actions. Swipe right to pin, left to delete."
          >
            <Text style={[styles.threadTitle, selected && styles.threadTitleSelected]} numberOfLines={1}>
              {session.title}
            </Text>
          </Pressable>
          {selected && (
            <Pressable
              onPress={() => onOpenMenu(session)}
              style={styles.threadMenuBtn}
              accessibilityRole="button"
              accessibilityLabel={`More actions for ${session.title}`}
            >
              <ArlenMoreIcon size={18} color="#48484A" />
            </Pressable>
          )}
        </View>
      </Animated.View>
    </GestureDetector>
  );
});

const SELECTED_BG = '#F1F1F3';

const styles = StyleSheet.create({
  container: {
    flex: 1,
    overflow: 'hidden',
    backgroundColor: EvoTheme.colors.canvas,
  },
  pressed: { opacity: 0.6 },
  glassElevation: {
    borderRadius: 22,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.055,
    shadowRadius: 8,
    elevation: 2,
  },
  glassElevationRound: {
    borderRadius: 22,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.055,
    shadowRadius: 8,
    elevation: 2,
  },
  glassElevationSearch: {
    borderRadius: 23,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.055,
    shadowRadius: 8,
    elevation: 2,
  },
  headerRow: {
    position: 'absolute',
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    zIndex: 10,
  },
  headerSpacer: {
    flex: 1,
  },
  capsule: {
    flexShrink: 1,
    minWidth: 0,
    height: 44,
    borderRadius: 22,
    marginRight: 10,
  },
  capsuleInner: {
    flexDirection: 'row',
    alignItems: 'center',
    height: '100%',
    paddingLeft: 6,
    paddingRight: 14,
    gap: 8,
    flexShrink: 1,
    minWidth: 0,
  },
  capsuleText: {
    flexShrink: 1,
    minWidth: 0,
    fontSize: 15.5,
    fontWeight: '400',
    letterSpacing: -0.2,
    color: EvoTheme.colors.ink,
  },
  roundBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    flexShrink: 0,
  },
  roundBtnGap: {
    marginRight: 10,
  },
  roundBtnInner: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  navList: {
    gap: 3,
  },
  navRow: {
    height: 47,
    marginHorizontal: 0,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 15,
    borderRadius: 14,
    borderCurve: 'continuous',
  },
  navRowSelected: { backgroundColor: SELECTED_BG },
  navRowPressed: { opacity: 0.55 },
  navIconWrap: {
    width: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 15,
    flexShrink: 0,
  },
  navLabel: {
    flex: 1,
    minWidth: 0,
    fontSize: 17,
    fontWeight: '400',
    letterSpacing: -0.2,
    color: EvoTheme.colors.ink,
  },
  navLabelSelected: { fontWeight: '600' },
  recentsHeader: {
    marginTop: 26,
    marginBottom: 10,
    marginHorizontal: 0,
    height: 32,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 15,
  },
  recentsTitle: {
    fontSize: 14.5,
    fontWeight: '600',
    letterSpacing: -0.1,
    color: EvoTheme.colors.ink,
  },
  recentsMenuBtn: {
    width: 34,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -7,
  },
  listWrap: {
    flex: 1,
  },
  scrollContent: { paddingHorizontal: 16 },
  threadRow: {
    height: 47,
    marginBottom: 4,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 15,
    paddingRight: 8,
    borderRadius: 14,
    borderCurve: 'continuous',
  },
  threadRowSelected: { backgroundColor: SELECTED_BG },
  threadMain: {
    flex: 1,
    minWidth: 0,
    height: '100%',
    justifyContent: 'center',
  },
  threadTitle: {
    fontSize: 16,
    fontWeight: '400',
    letterSpacing: -0.15,
    color: '#1C1C1E',
  },
  threadTitleSelected: {
    fontWeight: '500',
    color: EvoTheme.colors.ink,
  },
  threadMenuBtn: {
    width: 34,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  bottomBar: {
    position: 'absolute',
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    zIndex: 10,
  },
  searchCapsule: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    height: 46,
    borderRadius: 23,
    paddingHorizontal: 15,
    gap: 9,
  },
  searchPlaceholderHit: {
    flex: 1,
    minWidth: 0,
    height: '100%',
    justifyContent: 'center',
  },
  searchPlaceholder: {
    fontSize: 15.5,
    fontWeight: '400',
    color: '#98989D',
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    fontSize: 15.5,
    color: EvoTheme.colors.ink,
    paddingVertical: 0,
  },
  searchClear: {
    width: 32,
    height: 32,
    marginRight: -8,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  newDraftGlass: {
    height: 46,
    borderRadius: 23,
    flexShrink: 0,
  },
  newDraftElevation: {
    borderRadius: 23,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.10,
    shadowRadius: 8,
    elevation: 3,
  },
  newDraftPress: {
    height: '100%',
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  newDraftPressed: { opacity: 0.75 },
  newDraftText: {
    fontSize: 15.5,
    fontWeight: '500',
    letterSpacing: -0.15,
    color: '#FFFFFF',
  },
  noResults: {
    fontSize: 15,
    color: EvoTheme.colors.secondary,
    paddingHorizontal: 16,
    paddingTop: 18,
  },
  emptyState: {
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 48,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: EvoTheme.colors.ink,
    textAlign: 'center',
  },
  emptyBody: {
    fontSize: 14,
    fontWeight: '400',
    lineHeight: 20,
    color: EvoTheme.colors.secondary,
    textAlign: 'center',
    marginTop: 6,
  },
  emptyAction: {
    marginTop: 16,
    height: 44,
    paddingHorizontal: 20,
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: EvoTheme.colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyActionPressed: {
    backgroundColor: EvoTheme.colors.surfacePressed,
  },
  emptyActionText: {
    fontSize: 14,
    fontWeight: '600',
    color: EvoTheme.colors.ink,
  },
  renameSheet: { flex: 1, backgroundColor: '#FFFFFF', padding: 20, paddingTop: 28 },
  renameTitle: { fontSize: 18, fontWeight: '600', color: EvoTheme.colors.ink, marginBottom: 16 },
  renameInput: {
    height: 52, borderRadius: 14, backgroundColor: EvoTheme.colors.surfaceAlt,
    paddingHorizontal: 14, fontSize: 16, color: EvoTheme.colors.ink,
  },
  renameActions: { flexDirection: 'row', gap: 10, marginTop: 18 },
  renameBtn: {
    flex: 1, height: 48, borderRadius: 24, borderWidth: StyleSheet.hairlineWidth,
    borderColor: EvoTheme.colors.line, alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  renameBtnText: { fontSize: 15.5, fontWeight: '500', color: EvoTheme.colors.ink },
  renameBtnPrimary: { backgroundColor: EvoTheme.colors.ink, borderColor: EvoTheme.colors.ink },
  renameBtnPrimaryText: { color: '#FFFFFF', fontWeight: '600' },
});
