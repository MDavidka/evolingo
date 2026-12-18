import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from '../native/haptics';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Rect } from 'react-native-svg';
import { ARLEN_ICON_STROKE,
  ArlenArtifactsIcon,
  ArlenCheckIcon,
  ArlenCloseIcon,
  ArlenCodeIcon,
  ArlenDownloadIcon,
  ArlenFilterIcon,
  ArlenHeartIcon,
  ArlenPlusIcon,
  ArlenSearchIcon,
  ArlenSparkIcon,
  ArlenTerminalIcon,
  ArlenTwoLineMenuIcon,
} from '../components/ArlenIcons';
import { showActions } from '../components/action-sheet';
import { EdgeBlurFade } from '../components/EdgeBlurFade';
import { GlassSurface, LIQUID_GLASS_AVAILABLE } from '../components/glass';
import { LiquidGlassComposer } from '../components/LiquidGlassComposer';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { useKeyboardHeight } from '../hooks/useKeyboardHeight';
import { getTabBarClearance } from '../components/GlassTabBar';
import { LiquidGlassSearchField } from '../components/LiquidGlassSearchField';
import { EvoTheme } from '../theme/tokens';

interface ArtifactsScreenProps {
  onOpenSidebar: () => void;
  isSidebarOpen?: boolean;
  onStartPrompt?: (prompt: string) => void;
  promotedChat?: { title: string; ts: number } | null;
  resetToken?: number;
}

type ArtifactCategory = 'All' | 'Sheets' | 'Apps' | 'Tools' | 'Docs';

interface TimetableRow {
  day: string;
  time: string;
  subject: string;
  room: string;
}

interface ArtifactEntry {
  id: string;
  title: string;
  sizeLabel: string;
  category: Exclude<ArtifactCategory, 'All'>;
  summary: string;
  rows?: TimetableRow[];
  codePreview?: string;
}

const ARTIFACTS_STORAGE_KEY = 'evolingo_artifacts_v1';

/** Rows generated into a timetable the user creates from the template or a prompt. */
const TIMETABLE_ROWS: TimetableRow[] = [
  { day: 'Mon', time: '08:30 – 10:00', subject: 'Algorithms & Data Structures', room: 'Lab 204' },
  { day: 'Tue', time: '10:15 – 11:45', subject: 'Cellular Biology', room: 'Hall B' },
  { day: 'Wed', time: '09:00 – 10:30', subject: 'Academic Writing (EN)', room: 'Room 112' },
  { day: 'Thu', time: '13:00 – 14:30', subject: 'Linear Algebra II', room: 'Room 305' },
  { day: 'Fri', time: '11:00 – 12:30', subject: 'Interactive Systems Lab', room: 'Studio 3' },
];

const CATEGORY_COLORS: Record<
  ArtifactEntry['category'],
  { from: string; to: string; soft: string }
> = {
  Sheets: { from: '#22B573', to: '#0E7A46', soft: '#E7F6EE' },
  Apps: { from: '#5B8CFF', to: '#6D4AFF', soft: '#ECEFFE' },
  Tools: { from: '#3A3F4B', to: '#14171F', soft: '#ECEEF2' },
  Docs: { from: '#B07CFF', to: '#7C3AED', soft: '#F3EFFF' },
};

function SpreadsheetDocIcon() {
  return (
    <Svg width={28} height={36} viewBox="0 0 28 36" fill="none">
      <Path
        d="M4.5 1H18.5L26 8.5V32.5A2.5 2.5 0 0 1 23.5 35H4.5A2.5 2.5 0 0 1 2 32.5V3.5A2.5 2.5 0 0 1 4.5 1Z"
        fill="#1E8449"
      />
      <Path d="M18.5 1V6.5A2 2 0 0 0 20.5 8.5H26Z" fill="#176A3A" />
      <Rect x="7" y="14" width="14" height="14" rx="2.5" fill="#FFFFFF" />
      <Path
        d="M11 18l6 6M17 18l-6 6"
        stroke="#1E8449"
        strokeWidth={2.1}
        strokeLinecap="round"
      />
    </Svg>
  );
}

function ArtifactGlyph({ category }: { category: ArtifactEntry['category'] }) {
  if (category === 'Sheets') return <SpreadsheetDocIcon />;
  if (category === 'Apps') {
    return (
      <View style={[styles.glyphTile, styles.glyphTileApp]}>
        <ArlenSparkIcon size={20} color="#FFFFFF" strokeWidth={ARLEN_ICON_STROKE} />
      </View>
    );
  }
  if (category === 'Tools') {
    return (
      <View style={[styles.glyphTile, styles.glyphTileTool]}>
        <ArlenCodeIcon size={20} color="#FFFFFF" strokeWidth={ARLEN_ICON_STROKE} />
      </View>
    );
  }
  return (
    <View style={[styles.glyphTile, styles.glyphTileDoc]}>
      <ArlenArtifactsIcon size={20} color="#FFFFFF" strokeWidth={ARLEN_ICON_STROKE} />
    </View>
  );
}

function inferCategory(prompt: string): ArtifactEntry['category'] {
  const lower = prompt.toLowerCase();
  if (/sheet|table|csv|xlsx|budget|timetable|schedule|tracker/.test(lower)) return 'Sheets';
  if (/tool|calc|converter|timer|generator/.test(lower)) return 'Tools';
  if (/doc|note|spec|report|guide/.test(lower)) return 'Docs';
  return 'Apps';
}

export const ArtifactsScreen: React.FC<ArtifactsScreenProps> = ({
  onOpenSidebar,
  isSidebarOpen = false,
  onStartPrompt,
  promotedChat,
  resetToken = 0,
}) => {
  const insets = useSafeAreaInsets();
  const tabBarClearance = getTabBarClearance(insets.bottom);
  const keyboardHeight = useKeyboardHeight();
  const composerKeyboardStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -Math.max(0, keyboardHeight.value - tabBarClearance + 8) }],
  }));
  const [artifacts, setArtifacts] = useState<ArtifactEntry[]>([]);
  const [artifactsLoaded, setArtifactsLoaded] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<ArtifactCategory>('All');
  const [draft, setDraft] = useState('');
  const [previewItem, setPreviewItem] = useState<ArtifactEntry | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [favorites, setFavorites] = useState<Record<string, boolean>>({});
  const listScrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  // Projects are real only: load what the user actually created and persist
  // every change. A fresh install starts with no projects at all.
  useEffect(() => {
    AsyncStorage.getItem(ARTIFACTS_STORAGE_KEY)
      .then((raw) => {
        if (!raw) return;
        try {
          const parsed = JSON.parse(raw) as ArtifactEntry[];
          if (Array.isArray(parsed)) setArtifacts(parsed);
        } catch {}
      })
      .catch(() => {})
      .finally(() => setArtifactsLoaded(true));
  }, []);

  useEffect(() => {
    if (!artifactsLoaded) return;
    AsyncStorage.setItem(ARTIFACTS_STORAGE_KEY, JSON.stringify(artifacts)).catch(() => {});
  }, [artifacts, artifactsLoaded]);

  const toggleFavorite = (id: string) => {
    setFavorites((prev) => ({ ...prev, [id]: !prev[id] }));
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  };

  useEffect(() => {
    if (resetToken > 0) {
      setSearchOpen(false);
      setSearchQuery('');
      setFilter('All');
      setPreviewItem(null);
      listScrollRef.current?.scrollTo({ y: 0, animated: false });
    }
  }, [resetToken]);

  useEffect(() => {
    if (!promotedChat) return;
    setArtifacts((prev) => {
      if (prev.some((a) => a.id === `promo-${promotedChat.ts}`)) return prev;
      const next: ArtifactEntry = {
        id: `promo-${promotedChat.ts}`,
        title: promotedChat.title,
        sizeLabel: '420kb',
        category: 'Docs',
        summary: `Artifact created from conversation “${promotedChat.title}”.`,
      };
      return [next, ...prev];
    });
  }, [promotedChat]);

  useEffect(() => {
    if (!statusNote) return;
    const t = setTimeout(() => setStatusNote(null), 2600);
    return () => clearTimeout(t);
  }, [statusNote]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return artifacts.filter((item) => {
      if (filter !== 'All' && item.category !== filter) return false;
      if (q && !item.title.toLowerCase().includes(q) && !item.summary.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [artifacts, filter, searchQuery]);

  const showFirstProjectEmpty =
    artifactsLoaded &&
    artifacts.length === 0 &&
    !searchOpen &&
    searchQuery.trim().length === 0 &&
    filter === 'All';

  const handleDownload = async (item: ArtifactEntry) => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    const detail = item.rows
      ? item.rows.map((r) => `${r.day} ${r.time}: ${r.subject} (${r.room})`).join('\n')
      : item.codePreview ?? item.summary;
    try {
      await Share.share({
        title: item.title,
        message: `${item.title} (${item.sizeLabel})\n\n${detail}`,
      });
    } catch {
      // User dismissed or platform lacks Share sheet.
    }
    setStatusNote(`Exported ${item.title}`);
  };

  const createArtifactFromPrompt = (text: string) => {
    const clean = text.trim();
    if (!clean) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const cat = inferCategory(clean);
    const title = clean.length > 34 ? `${clean.slice(0, 34).trim()}…` : clean;
    const next: ArtifactEntry = {
      id: `art-${Date.now()}`,
      title,
      sizeLabel: cat === 'Sheets' ? '1.24mb' : cat === 'Apps' ? '840kb' : '512kb',
      category: cat,
      summary: `Interactive ${cat.slice(0, -1).toLowerCase()} generated for “${clean}”.`,
      rows: /timetable|schedule/i.test(clean) ? TIMETABLE_ROWS : undefined,
      codePreview: `// Generated ${cat} artifact\nexport const title = ${JSON.stringify(clean)};`,
    };
    setArtifacts((prev) => [next, ...prev]);
    setDraft('');
    setFilter('All');
    setStatusNote(`Created ${title}`);
  };

  const openFilterMenu = () => {
    const options: ArtifactCategory[] = ['All', 'Sheets', 'Apps', 'Tools', 'Docs'];
    showActions('Filter artifacts', 'Choose an artifact type.', [
      ...options.map((opt) => ({
        text: filter === opt ? `✓ ${opt}` : opt,
        onPress: () => setFilter(opt),
      })),
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const openTemplatesMenu = () => {
    showActions('Create artifact', 'Choose a template or prompt.', [
      { text: 'Class timetable (.xlsx)', onPress: () => createArtifactFromPrompt('Weekly class timetable') },
      { text: 'Interactive quiz app', onPress: () => createArtifactFromPrompt('Interactive biology flashcard app') },
      { text: 'Study tracker tool', onPress: () => createArtifactFromPrompt('Pomodoro study tracker tool') },
      { text: 'Budget sheet', onPress: () => createArtifactFromPrompt('Monthly student budget sheet') },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const renderCard = (item: ArtifactEntry) => (
    <View key={item.id} style={styles.cardAssembly}>
      <View
        style={[
          styles.cardSurface,
          { borderLeftColor: CATEGORY_COLORS[item.category].from, borderLeftWidth: 4 },
        ]}
      >
        <Pressable
          onPress={() => setPreviewItem(item)}
          style={({ pressed }) => [styles.cardMainHit, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel={`Open ${item.title} artifact`}
        >
          <ArtifactGlyph category={item.category} />
          <View style={styles.cardMeta}>
            <Text style={styles.cardTitle} numberOfLines={1}>
              {item.title}
            </Text>
            <Text style={styles.cardSize} numberOfLines={1}>
              {item.sizeLabel}
            </Text>
          </View>
        </Pressable>
        <Pressable
          onPress={() => toggleFavorite(item.id)}
          style={({ pressed }) => [styles.downloadBtn, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel={
            favorites[item.id] ? `Remove ${item.title} from favorites` : `Save ${item.title} to favorites`
          }
          accessibilityState={{ selected: Boolean(favorites[item.id]) }}
        >
          <ArlenHeartIcon
            size={20}
            color={favorites[item.id] ? '#E0245E' : '#8E8E93'}
            strokeWidth={ARLEN_ICON_STROKE}
            filled={Boolean(favorites[item.id])}
          />
        </Pressable>
        <Pressable
          onPress={() => void handleDownload(item)}
          style={({ pressed }) => [styles.downloadBtn, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel={`Download ${item.title}`}
        >
          <ArlenDownloadIcon size={20} color="#8E8E93" strokeWidth={ARLEN_ICON_STROKE} />
        </Pressable>
      </View>
    </View>
  );

  return (
    <KeyboardAvoidingView
      style={[styles.container, { paddingTop: Math.max(insets.top, 12) }]}
    >
      {/* Floating Liquid Glass Header */}
      <View style={styles.header}>
        <GlassSurface
          glassStyle="regular"
          isInteractive
          style={[styles.headerCircle, !LIQUID_GLASS_AVAILABLE && styles.glassShadow]}
        >
          <Pressable
            onPress={onOpenSidebar}
            style={({ pressed }) => [styles.headerCircleInner, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel={isSidebarOpen ? 'Oldalsáv bezárása' : 'Oldalsáv megnyitása'}
          >
            <ArlenTwoLineMenuIcon size={20} color={EvoTheme.colors.ink} strokeWidth={ARLEN_ICON_STROKE} />
          </Pressable>
        </GlassSurface>

        <GlassSurface
          glassStyle="regular"
          isInteractive
          style={[styles.headerCapsule, !LIQUID_GLASS_AVAILABLE && styles.glassShadow]}
        >
          <Pressable
            onPress={() => setSearchOpen((v) => !v)}
            style={({ pressed }) => [styles.headerCapsuleBtn, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Search artifacts"
            accessibilityState={{ expanded: searchOpen }}
          >
            <ArlenSearchIcon size={18} color={EvoTheme.colors.ink} strokeWidth={ARLEN_ICON_STROKE} />
          </Pressable>
          <Pressable
            onPress={openFilterMenu}
            style={({ pressed }) => [styles.headerCapsuleBtn, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Filter artifacts"
          >
            <ArlenFilterIcon size={18} color={EvoTheme.colors.ink} strokeWidth={ARLEN_ICON_STROKE} />
          </Pressable>
        </GlassSurface>
      </View>

      {searchOpen && (
        <View style={styles.searchWrap}>
          <LiquidGlassSearchField
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search artifacts…"
          />
        </View>
      )}

      {statusNote && (
        <Text style={styles.statusNote} accessibilityLiveRegion="polite">
          {statusNote}
        </Text>
      )}

      {showFirstProjectEmpty ? (
        <View style={[styles.emptyScreen, { paddingBottom: tabBarClearance + 96 }]}>
          <View style={styles.emptyIconCircle}>
            <ArlenTerminalIcon size={22} color={EvoTheme.colors.secondary} strokeWidth={ARLEN_ICON_STROKE} />
          </View>
          <Text style={styles.emptyScreenTitle}>Start your first project</Text>
          <Text style={styles.emptyScreenBody}>Projects you create show up here.</Text>
          <Pressable
            onPress={openTemplatesMenu}
            style={({ pressed }) => [styles.newProjectBtn, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="New project"
          >
            <ArlenPlusIcon size={16} color="#FFFFFF" strokeWidth={ARLEN_ICON_STROKE} />
            <Text style={styles.newProjectBtnText}>New project</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView
          ref={listScrollRef}
          style={styles.listScroll}
          contentContainerStyle={[styles.listContent, { paddingBottom: tabBarClearance + 96 }]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {filter !== 'All' && (
            <View style={styles.filterBanner}>
              <Text style={styles.filterBannerText}>Filter: {filter}</Text>
              <Pressable
                onPress={() => setFilter('All')}
                accessibilityRole="button"
                accessibilityLabel="Clear artifact filter"
              >
                <Text style={styles.filterClearText}>Show all</Text>
              </Pressable>
            </View>
          )}
          {filtered.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyTitle}>No matching artifacts</Text>
              <Text style={styles.emptyBody}>
                Clear your filter or ask Arlen below to create a new interactive artifact.
              </Text>
              <Pressable
                onPress={() => {
                  setFilter('All');
                  setSearchQuery('');
                }}
                style={styles.emptyBtn}
                accessibilityRole="button"
                accessibilityLabel="Reset artifact filters"
              >
                <Text style={styles.emptyBtnText}>Show all</Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.cardsList}>{filtered.map((item) => renderCard(item))}</View>
          )}
        </ScrollView>
      )}

      <EdgeBlurFade
        edge="bottom"
        height={tabBarClearance + 74}
        tint="#FFFFFF"
        intensity={20}
      />

      {/* Bottom Floating Liquid Glass Composer */}
      <Animated.View style={[styles.composerWrap, { bottom: tabBarClearance }, composerKeyboardStyle]}>
        <LiquidGlassComposer
          value={draft}
          onChangeText={setDraft}
          onSend={() => createArtifactFromPrompt(draft)}
          placeholder="Ask anything"
          onPressPlus={openTemplatesMenu}
          onPressVoiceMode={() => openTemplatesMenu()}
        />
      </Animated.View>

      {/* Artifact Preview Modal */}
      <Modal
        visible={previewItem !== null}
        presentationStyle={Platform.OS === 'ios' ? 'pageSheet' : 'fullScreen'}
        animationType="slide"
        onRequestClose={() => setPreviewItem(null)}
      >
        {previewItem && (
          <View style={[styles.modalRoot, { paddingTop: Math.max(insets.top, 20) }]}>
            <View style={styles.modalHeader}>
              <Pressable
                onPress={() => setPreviewItem(null)}
                style={styles.modalCloseBtn}
                accessibilityRole="button"
                accessibilityLabel="Close artifact preview"
              >
                <ArlenCloseIcon size={20} color={EvoTheme.colors.ink} strokeWidth={ARLEN_ICON_STROKE} />
              </Pressable>
              <Text style={styles.modalTitle} numberOfLines={1}>
                {previewItem.title}
              </Text>
              <Pressable
                onPress={() => void handleDownload(previewItem)}
                style={styles.modalCloseBtn}
                accessibilityRole="button"
                accessibilityLabel={`Export ${previewItem.title}`}
              >
                <ArlenDownloadIcon size={20} color={EvoTheme.colors.ink} strokeWidth={ARLEN_ICON_STROKE} />
              </Pressable>
            </View>

            <ScrollView style={styles.modalBody} contentContainerStyle={styles.modalBodyInner}>
              <View style={styles.modalSummaryCard}>
                <ArtifactGlyph category={previewItem.category} />
                <View style={styles.cardMeta}>
                  <Text style={styles.modalMetaTitle}>{previewItem.title}</Text>
                  <Text style={styles.modalMetaSub}>
                    {previewItem.category} · {previewItem.sizeLabel}
                  </Text>
                </View>
                <ArlenCheckIcon size={18} color={EvoTheme.colors.success} strokeWidth={ARLEN_ICON_STROKE} />
              </View>

              <Text style={styles.modalSummaryText}>{previewItem.summary}</Text>

              {previewItem.rows ? (
                <View style={styles.tableCard}>
                  <View style={[styles.tableRow, styles.tableHeaderRow]}>
                    <Text style={[styles.tableCellDay, styles.tableHeadText]}>Day</Text>
                    <Text style={[styles.tableCellSubject, styles.tableHeadText]}>Course</Text>
                    <Text style={[styles.tableCellRoom, styles.tableHeadText]}>Room</Text>
                  </View>
                  {previewItem.rows.map((row) => (
                    <View key={`${row.day}-${row.time}`} style={styles.tableRow}>
                      <Text style={styles.tableCellDay}>{row.day}</Text>
                      <View style={styles.tableCellSubject}>
                        <Text style={styles.tableSubjectText}>{row.subject}</Text>
                        <Text style={styles.tableTimeText}>{row.time}</Text>
                      </View>
                      <Text style={styles.tableCellRoom}>{row.room}</Text>
                    </View>
                  ))}
                </View>
              ) : (
                <View style={styles.codeBox}>
                  <Text style={styles.codeText}>
                    {previewItem.codePreview ?? `Artifact: ${previewItem.title}`}
                  </Text>
                </View>
              )}

              <View style={styles.modalActions}>
                <Pressable
                  onPress={() => {
                    const title = previewItem.title;
                    setPreviewItem(null);
                    setDraft(`Update ${title}: `);
                  }}
                  style={styles.modalBtnSecondary}
                  accessibilityRole="button"
                  accessibilityLabel="Edit with Arlen"
                >
                  <Text style={styles.modalBtnSecondaryText}>Edit with Arlen</Text>
                </Pressable>
                {onStartPrompt && (
                  <Pressable
                    onPress={() => {
                      const title = previewItem.title;
                      setPreviewItem(null);
                      onStartPrompt(`Open and refine my ${title} artifact`);
                    }}
                    style={styles.modalBtnPrimary}
                    accessibilityRole="button"
                    accessibilityLabel="Continue in chat"
                  >
                    <Text style={styles.modalBtnPrimaryText}>Open in Chat</Text>
                  </Pressable>
                )}
              </View>
            </ScrollView>
          </View>
        )}
      </Modal>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: EvoTheme.colors.canvas,
  },
  pressed: { opacity: 0.65 },
  cardPressed: { opacity: 0.9 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 6,
  },
  glassShadow: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
  },
  headerCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  headerCircleInner: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCapsule: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 44,
    borderRadius: 22,
    paddingHorizontal: 3,
    gap: 2,
  },
  headerCapsuleBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchWrap: {
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  statusNote: {
    fontSize: 13,
    color: EvoTheme.colors.secondary,
    textAlign: 'center',
    marginTop: 6,
  },
  heroCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingBottom: 16,
  },
  cardAssembly: {
    width: '100%',
    maxWidth: 400,
    position: 'relative',
  },
  heroCardAssembly: {
    maxWidth: 312,
  },
  heroCardBackLayer: {
    position: 'absolute',
    left: -6,
    right: 6,
    top: 6,
    bottom: -6,
    borderRadius: 22,
    borderCurve: 'continuous',
    backgroundColor: '#FAFBFD',
    opacity: 0.85,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.04,
    shadowRadius: 18,
    elevation: 2,
  },
  cardSurface: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 22,
    paddingHorizontal: 22,
    borderRadius: 22,
    borderCurve: 'continuous',
    backgroundColor: '#FFFFFF',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(28, 28, 31, 0.05)',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.075,
    shadowRadius: 24,
    elevation: 5,
  },
  cardMainHit: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
  },
  cardMeta: {
    flex: 1,
    minWidth: 0,
    marginLeft: 18,
    marginRight: 12,
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: EvoTheme.colors.ink,
    letterSpacing: -0.3,
  },
  cardSize: {
    fontSize: 11.5,
    fontWeight: '400',
    color: EvoTheme.colors.tertiary,
    marginTop: 2,
  },
  downloadBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  tagline: {
    marginTop: 24,
    maxWidth: 300,
    textAlign: 'center',
    fontSize: 15.5,
    lineHeight: 22,
    fontWeight: '400',
    color: EvoTheme.colors.tertiary,
    letterSpacing: -0.15,
  },
  listScroll: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 104,
  },
  cardsList: {
    gap: 14,
    alignItems: 'center',
  },
  filterBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    paddingHorizontal: 4,
  },
  filterBannerText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: EvoTheme.colors.secondary,
  },
  filterClearText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: EvoTheme.colors.ink,
  },
  emptyBox: {
    alignItems: 'center',
    paddingTop: 48,
    paddingHorizontal: 24,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: EvoTheme.colors.ink,
  },
  emptyBody: {
    marginTop: 6,
    fontSize: 14,
    lineHeight: 20,
    color: EvoTheme.colors.secondary,
    textAlign: 'center',
  },
  emptyBtn: {
    marginTop: 16,
    height: 40,
    paddingHorizontal: 18,
    borderRadius: 20,
    backgroundColor: EvoTheme.colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: EvoTheme.colors.ink,
  },
  emptyScreen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    paddingBottom: 104,
  },
  emptyIconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: EvoTheme.colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyScreenTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: EvoTheme.colors.ink,
    textAlign: 'center',
    letterSpacing: -0.2,
  },
  emptyScreenBody: {
    marginTop: 6,
    fontSize: 13.5,
    lineHeight: 19,
    color: EvoTheme.colors.secondary,
    textAlign: 'center',
    maxWidth: 260,
  },
  newProjectBtn: {
    marginTop: 18,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 20,
    borderRadius: 22,
    backgroundColor: EvoTheme.colors.ink,
  },
  newProjectBtnText: { fontSize: 14.5, fontWeight: '600', color: '#FFFFFF' },
  glyphTile: {
    width: 34,
    height: 36,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glyphTileApp: { backgroundColor: '#2563EB' },
  glyphTileTool: { backgroundColor: '#1F2937' },
  glyphTileDoc: { backgroundColor: '#7C3AED' },
  composerWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 16,
    paddingTop: 4,
    zIndex: 20,
  },
  modalRoot: {
    flex: 1,
    backgroundColor: EvoTheme.colors.canvas,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: EvoTheme.colors.line,
  },
  modalCloseBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 16.5,
    fontWeight: '600',
    color: EvoTheme.colors.ink,
    marginHorizontal: 8,
  },
  modalBody: { flex: 1 },
  modalBodyInner: { padding: 20, paddingBottom: 40 },
  modalSummaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 16,
    backgroundColor: EvoTheme.colors.surface,
  },
  modalMetaTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: EvoTheme.colors.ink,
  },
  modalMetaSub: {
    fontSize: 13,
    color: EvoTheme.colors.secondary,
    marginTop: 2,
  },
  modalSummaryText: {
    marginTop: 16,
    fontSize: 15,
    lineHeight: 22,
    color: EvoTheme.colors.secondary,
  },
  tableCard: {
    marginTop: 18,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: EvoTheme.colors.line,
    overflow: 'hidden',
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: EvoTheme.colors.line,
  },
  tableHeaderRow: {
    borderTopWidth: 0,
    backgroundColor: EvoTheme.colors.surface,
  },
  tableHeadText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: EvoTheme.colors.secondary,
  },
  tableCellDay: {
    width: 48,
    fontSize: 13.5,
    fontWeight: '600',
    color: EvoTheme.colors.ink,
  },
  tableCellSubject: {
    flex: 1,
    minWidth: 0,
    paddingRight: 8,
  },
  tableSubjectText: {
    fontSize: 14,
    fontWeight: '500',
    color: EvoTheme.colors.ink,
  },
  tableTimeText: {
    fontSize: 12,
    color: EvoTheme.colors.secondary,
    marginTop: 2,
  },
  tableCellRoom: {
    width: 72,
    textAlign: 'right',
    fontSize: 13,
    color: EvoTheme.colors.secondary,
  },
  codeBox: {
    marginTop: 18,
    padding: 16,
    borderRadius: 14,
    backgroundColor: EvoTheme.colors.surface,
  },
  codeText: {
    fontSize: 13,
    lineHeight: 20,
    color: EvoTheme.colors.ink,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 22,
  },
  modalBtnSecondary: {
    flex: 1,
    height: 46,
    borderRadius: 23,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: EvoTheme.colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBtnSecondaryText: {
    fontSize: 15,
    fontWeight: '600',
    color: EvoTheme.colors.ink,
  },
  modalBtnPrimary: {
    flex: 1,
    height: 46,
    borderRadius: 23,
    backgroundColor: EvoTheme.colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBtnPrimaryText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  heroStack: { width: 300, height: 324, position: 'relative' },
  heroBackShell: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: 196,
    height: 196,
    borderRadius: 22,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.16,
    shadowRadius: 18,
    elevation: 6,
  },
  heroFrontShell: {
    position: 'absolute',
    left: 72,
    top: 88,
    width: 224,
    height: 236,
    borderRadius: 22,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.2,
    shadowRadius: 22,
    elevation: 9,
    zIndex: 2,
  },
  heroCardClipArt: {
    flex: 1,
    borderRadius: 22,
    borderCurve: 'continuous',
    overflow: 'hidden',
    backgroundColor: '#0E7A46',
  },
  heroFillHit: { flex: 1, padding: 16 },
  heroFrontHit: { flex: 1, padding: 16, paddingBottom: 4 },
  heroPlayBadge: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroBackTitle: { color: '#FFFFFF', fontSize: 16, fontWeight: '700', letterSpacing: -0.2, marginTop: 10 },
  mockBarWide: { height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.4)', width: '62%', marginTop: 10 },
  mockBarNarrow: { height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.28)', width: '40%', marginTop: 7 },
  heroBackSub: { color: 'rgba(255,255,255,0.78)', fontSize: 11.5, marginTop: 12 },
  heroTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  heroKicker: { color: 'rgba(255,255,255,0.78)', fontSize: 10.5, fontWeight: '700', letterSpacing: 1.4 },
  sizeBadge: { backgroundColor: 'rgba(255,255,255,0.92)', borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3 },
  sizeBadgeText: { fontSize: 11, fontWeight: '700', color: '#0A5C36' },
  heroTitle: { color: '#FFFFFF', fontSize: 19, fontWeight: '700', letterSpacing: -0.3, marginTop: 7 },
  miniRows: { marginTop: 10, gap: 6 },
  miniRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  miniDay: { color: '#FFFFFF', fontSize: 11, fontWeight: '700', width: 30 },
  miniSubject: { flex: 1, minWidth: 0, color: '#FFFFFF', fontSize: 11.5, fontWeight: '500' },
  miniTime: { color: 'rgba(255,255,255,0.78)', fontSize: 10.5 },
  heroBtnRow: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, paddingHorizontal: 14, paddingBottom: 12 },
  heroCircleBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.18,
    shadowRadius: 8,
    elevation: 4,
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center', marginTop: 22, maxWidth: 330 },
  catChip: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 14,
    borderRadius: 22,
  },
  catDot: { width: 8, height: 8, borderRadius: 4 },
  catChipText: { fontSize: 13.5, fontWeight: '600', color: EvoTheme.colors.ink },
});
