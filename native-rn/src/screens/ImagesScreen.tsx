import * as Haptics from '../native/haptics';
import { Image as ExpoImage } from 'react-native';
import * as ImagePicker from '../native/imagePicker';
import { LinearGradient } from 'react-native-linear-gradient';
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
import { ARLEN_ICON_STROKE,
  ArlenCloseIcon,
  ArlenFilterIcon,
  ArlenSearchIcon,
  ArlenShareIcon,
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
import { ShaderzHeroBackground } from '../components/ShaderzBackground';
import { EvoTheme } from '../theme/tokens';

interface ImagesScreenProps {
  onOpenSidebar: () => void;
  isSidebarOpen?: boolean;
  onStartPrompt?: (prompt: string) => void;
  resetToken?: number;
}

type ImageCategory = 'All' | 'Illustrations' | 'Photography' | 'Created';

interface ImageEntry {
  id: string;
  title: string;
  artist?: string;
  category: Exclude<ImageCategory, 'All'>;
  prompt: string;
  source: number | { uri: string };
}

const BLOOM_ASSET = require('../../assets/images/bloom-card.png') as number;
const TULIPS_ASSET = require('../../assets/images/tulips-card.png') as number;

const HERO_IMAGES: ImageEntry[] = [
  {
    id: 'img-bloom',
    title: 'Bloom',
    artist: 'Shawna X',
    category: 'Illustrations',
    prompt: 'Silhouette profile with luminous coral rim light and iridescent radial rays over water',
    source: BLOOM_ASSET,
  },
  {
    id: 'img-tulips',
    title: 'Backlit subject',
    category: 'Photography',
    prompt: 'Moody studio close-up of crimson and golden tulips in clear glass vase with backlit bokeh',
    source: TULIPS_ASSET,
  },
];

export const ImagesScreen: React.FC<ImagesScreenProps> = ({
  onOpenSidebar,
  isSidebarOpen = false,
  onStartPrompt,
  resetToken = 0,
}) => {
  const insets = useSafeAreaInsets();
  const tabBarClearance = getTabBarClearance(insets.bottom);
  const keyboardHeight = useKeyboardHeight();
  const composerKeyboardStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -Math.max(0, keyboardHeight.value - tabBarClearance + 8) }],
  }));
  const [images, setImages] = useState<ImageEntry[]>(HERO_IMAGES);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<ImageCategory>('All');
  const [draft, setDraft] = useState('');
  const [attachedUri, setAttachedUri] = useState<string | null>(null);
  const [attachedName, setAttachedName] = useState<string | null>(null);
  const [previewItem, setPreviewItem] = useState<ImageEntry | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const galleryScrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  useEffect(() => {
    if (resetToken > 0) {
      setSearchOpen(false);
      setSearchQuery('');
      setFilter('All');
      setPreviewItem(null);
      galleryScrollRef.current?.scrollTo({ y: 0, animated: false });
    }
  }, [resetToken]);

  useEffect(() => {
    if (!statusNote) return;
    const t = setTimeout(() => setStatusNote(null), 2600);
    return () => clearTimeout(t);
  }, [statusNote]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return images.filter((item) => {
      if (filter !== 'All' && item.category !== filter) return false;
      if (
        q &&
        !item.title.toLowerCase().includes(q) &&
        !item.prompt.toLowerCase().includes(q) &&
        !(item.artist ?? '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [filter, images, searchQuery]);

  const isShowcase =
    images.length === HERO_IMAGES.length &&
    !searchOpen &&
    searchQuery.trim().length === 0 &&
    filter === 'All';

  const createImageFromPrompt = (text: string) => {
    const clean = text.trim();
    if (!clean && !attachedUri) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const promptText = clean || attachedName || 'Custom reference image';
    const title = promptText.length > 28 ? `${promptText.slice(0, 28).trim()}…` : promptText;
    const fallbackAsset =
      /flower|tulip|botanical|vase|photo|portrait/i.test(promptText)
        ? TULIPS_ASSET
        : BLOOM_ASSET;
    const next: ImageEntry = {
      id: `img-${Date.now()}`,
      title,
      category: 'Created',
      prompt: promptText,
      source: attachedUri ? { uri: attachedUri } : fallbackAsset,
    };
    setImages((prev) => [next, ...prev]);
    setDraft('');
    setAttachedUri(null);
    setAttachedName(null);
    setFilter('All');
    setStatusNote(`Generated “${title}”`);
  };

  const handlePickPhoto = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.9,
      });
      if (!result.canceled && result.assets[0]) {
        const asset = result.assets[0];
        setAttachedUri(asset.uri);
        setAttachedName(asset.fileName ?? 'Reference photo');
      }
    } catch {
      setStatusNote('Photo library unavailable here.');
    }
  };

  const openFilterMenu = () => {
    const options: ImageCategory[] = ['All', 'Illustrations', 'Photography', 'Created'];
    showActions('Filter images', 'Choose an image collection.', [
      ...options.map((opt) => ({
        text: filter === opt ? `✓ ${opt}` : opt,
        onPress: () => setFilter(opt),
      })),
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const openPlusMenu = () => {
    showActions('Create image', 'Start from a reference photo or style prompt.', [
      { text: 'Pick reference photo', onPress: () => void handlePickPhoto() },
      {
        text: 'Bloom silhouette style',
        onPress: () => setDraft('Iridescent silhouette portrait with coral rim light'),
      },
      {
        text: 'Backlit botanical photo',
        onPress: () => setDraft('Backlit botanical glass vase with warm emerald bokeh'),
      },
      {
        text: 'Minimal 3D render',
        onPress: () => setDraft('Sculptural frosted glass object on clean white studio backdrop'),
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const handleShare = async (item: ImageEntry) => {
    try {
      await Share.share({
        title: item.title,
        message: `${item.title} — ${item.prompt}`,
      });
    } catch {
      // Dismissed or unsupported.
    }
  };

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
            accessibilityLabel="Search images"
            accessibilityState={{ expanded: searchOpen }}
          >
            <ArlenSearchIcon size={18} color={EvoTheme.colors.ink} strokeWidth={ARLEN_ICON_STROKE} />
          </Pressable>
          <Pressable
            onPress={openFilterMenu}
            style={({ pressed }) => [styles.headerCapsuleBtn, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Filter images"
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
            placeholder="Search images…"
          />
        </View>
      )}

      {statusNote && (
        <Text style={styles.statusNote} accessibilityLiveRegion="polite">
          {statusNote}
        </Text>
      )}

      {isShowcase ? (
        <View style={[styles.heroCenter, { paddingBottom: tabBarClearance + 48 }]}>
          <ShaderzHeroBackground
            style={{ top: 0, left: 0, right: 0, bottom: 'auto', height: '74%' }}
          />
          <View style={styles.stackWrap}>
            {/* Back-left Bloom card */}
            <View style={styles.leftCardShell}>
              <Pressable
                onPress={() => setPreviewItem(HERO_IMAGES[0])}
                style={({ pressed }) => [styles.heroCardClip, pressed && styles.cardPressed]}
                accessibilityRole="button"
                accessibilityLabel="Open Bloom artwork"
              >
                <ExpoImage source={BLOOM_ASSET} contentFit="cover" style={StyleSheet.absoluteFill} />
                <LinearGradient
                  colors={['rgba(0,0,0,0.18)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0.48)']}
                  locations={[0, 0.45, 1]}
                  style={StyleSheet.absoluteFill}
                />
                <View style={styles.artistBadge}>
                  <View style={styles.artistDot} />
                  <Text style={styles.artistText} numberOfLines={1}>
                    Shawna X
                  </Text>
                </View>
                <Text style={styles.heroCardCaption} numberOfLines={1}>
                  Bloom
                </Text>
              </Pressable>
            </View>

            {/* Front-right Backlit subject card */}
            <View style={styles.rightCardShell}>
              <Pressable
                onPress={() => setPreviewItem(HERO_IMAGES[1])}
                style={({ pressed }) => [styles.heroCardClip, pressed && styles.cardPressed]}
                accessibilityRole="button"
                accessibilityLabel="Open Backlit subject artwork"
              >
                <ExpoImage source={TULIPS_ASSET} contentFit="cover" style={StyleSheet.absoluteFill} />
                <LinearGradient
                  colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.46)']}
                  locations={[0.55, 1]}
                  style={StyleSheet.absoluteFill}
                />
                <Text style={styles.heroCardCaption} numberOfLines={1}>
                  Backlit subject
                </Text>
              </Pressable>
            </View>
          </View>

          <Text style={styles.tagline}>
            New look, new tools, new model. Go bananas on your biggest ideas.
          </Text>
        </View>
      ) : (
        <ScrollView
          ref={galleryScrollRef}
          style={styles.galleryScroll}
          contentContainerStyle={[styles.galleryContent, { paddingBottom: tabBarClearance + 96 }]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {filter !== 'All' && (
            <View style={styles.filterBanner}>
              <Text style={styles.filterBannerText}>Filter: {filter}</Text>
              <Pressable
                onPress={() => setFilter('All')}
                accessibilityRole="button"
                accessibilityLabel="Clear image filter"
              >
                <Text style={styles.filterClearText}>Show showcase</Text>
              </Pressable>
            </View>
          )}
          {filtered.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyTitle}>No matching images</Text>
              <Text style={styles.emptyBody}>
                Clear your search or describe an image below to generate one.
              </Text>
              <Pressable
                onPress={() => {
                  setFilter('All');
                  setSearchQuery('');
                }}
                style={styles.emptyBtn}
                accessibilityRole="button"
                accessibilityLabel="Reset image filters"
              >
                <Text style={styles.emptyBtnText}>Show showcase</Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.grid}>
              {filtered.map((item) => (
                <View key={item.id} style={styles.gridCardShell}>
                  <Pressable
                    onPress={() => setPreviewItem(item)}
                    style={({ pressed }) => [styles.gridCardClip, pressed && styles.cardPressed]}
                    accessibilityRole="button"
                    accessibilityLabel={`Open ${item.title} image`}
                  >
                    <ExpoImage source={item.source} contentFit="cover" style={StyleSheet.absoluteFill} />
                    <LinearGradient
                      colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.55)']}
                      locations={[0.5, 1]}
                      style={StyleSheet.absoluteFill}
                    />
                    <Text style={styles.gridCaption} numberOfLines={2}>
                      {item.title}
                    </Text>
                  </Pressable>
                </View>
              ))}
            </View>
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
          onSend={() => createImageFromPrompt(draft)}
          placeholder="Ask anything"
          onPressPlus={openPlusMenu}
          onPressVoiceMode={openPlusMenu}
          attachment={
            attachedName
              ? { id: 'ref-photo', name: attachedName, kind: 'image' }
              : null
          }
          onRemoveAttachment={() => {
            setAttachedUri(null);
            setAttachedName(null);
          }}
        />
      </Animated.View>

      {/* Image Preview Modal */}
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
                style={styles.modalIconBtn}
                accessibilityRole="button"
                accessibilityLabel="Close image preview"
              >
                <ArlenCloseIcon size={20} color={EvoTheme.colors.ink} strokeWidth={ARLEN_ICON_STROKE} />
              </Pressable>
              <Text style={styles.modalTitle} numberOfLines={1}>
                {previewItem.title}
              </Text>
              <Pressable
                onPress={() => void handleShare(previewItem)}
                style={styles.modalIconBtn}
                accessibilityRole="button"
                accessibilityLabel={`Share ${previewItem.title}`}
              >
                <ArlenShareIcon size={20} color={EvoTheme.colors.ink} strokeWidth={ARLEN_ICON_STROKE} />
              </Pressable>
            </View>

            <ScrollView style={styles.modalBody} contentContainerStyle={styles.modalBodyInner}>
              <View style={styles.modalImageShell}>
                <ExpoImage source={previewItem.source} contentFit="cover" style={styles.modalImage} />
              </View>
              {previewItem.artist && (
                <Text style={styles.modalArtist}>By {previewItem.artist}</Text>
              )}
              <Text style={styles.modalPrompt}>{previewItem.prompt}</Text>
              <View style={styles.modalActions}>
                <Pressable
                  onPress={() => {
                    const p = previewItem.prompt;
                    setPreviewItem(null);
                    setDraft(p);
                  }}
                  style={styles.modalBtnSecondary}
                  accessibilityRole="button"
                  accessibilityLabel="Remix prompt"
                >
                  <Text style={styles.modalBtnSecondaryText}>Remix prompt</Text>
                </Pressable>
                {onStartPrompt && (
                  <Pressable
                    onPress={() => {
                      const p = previewItem.prompt;
                      setPreviewItem(null);
                      onStartPrompt(`Generate variations of: ${p}`);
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
  stackWrap: {
    width: 222,
    height: 241,
    position: 'relative',
  },
  leftCardShell: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: 142,
    height: 186,
    borderRadius: 20,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.14,
    shadowRadius: 18,
    elevation: 6,
  },
  rightCardShell: {
    position: 'absolute',
    left: 80,
    top: 53,
    width: 142,
    height: 188,
    borderRadius: 20,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.18,
    shadowRadius: 22,
    elevation: 9,
  },
  heroCardClip: {
    flex: 1,
    borderRadius: 20,
    borderCurve: 'continuous',
    borderWidth: 3.5,
    borderColor: '#3F2817',
    overflow: 'hidden',
    backgroundColor: '#1C1410',
  },
  artistBadge: {
    position: 'absolute',
    top: 10,
    left: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  artistDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#F3D2B3',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.75)',
  },
  artistText: {
    fontSize: 9.5,
    fontWeight: '600',
    color: '#FFFFFF',
    letterSpacing: -0.1,
  },
  heroCardCaption: {
    position: 'absolute',
    left: 11,
    bottom: 9,
    fontSize: 10,
    fontWeight: '500',
    color: 'rgba(255,255,255,0.92)',
  },
  tagline: {
    marginTop: 40,
    maxWidth: 290,
    textAlign: 'center',
    fontSize: 15.5,
    lineHeight: 22,
    fontWeight: '400',
    color: EvoTheme.colors.tertiary,
    letterSpacing: -0.15,
  },
  galleryScroll: { flex: 1 },
  galleryContent: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 104,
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
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  gridCardShell: {
    width: '48%',
    aspectRatio: 0.76,
    borderRadius: 18,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 4,
  },
  gridCardClip: {
    flex: 1,
    borderRadius: 18,
    borderCurve: 'continuous',
    borderWidth: 2.5,
    borderColor: '#3F2817',
    overflow: 'hidden',
    backgroundColor: '#1C1410',
  },
  gridCaption: {
    position: 'absolute',
    left: 11,
    right: 11,
    bottom: 10,
    fontSize: 12.5,
    fontWeight: '600',
    color: '#FFFFFF',
  },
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
  modalIconBtn: {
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
  modalImageShell: {
    width: '100%',
    aspectRatio: 0.75,
    borderRadius: 22,
    borderCurve: 'continuous',
    borderWidth: 3.5,
    borderColor: '#3F2817',
    overflow: 'hidden',
    backgroundColor: '#1C1410',
  },
  modalImage: {
    width: '100%',
    height: '100%',
  },
  modalArtist: {
    marginTop: 14,
    fontSize: 13.5,
    fontWeight: '600',
    color: EvoTheme.colors.ink,
  },
  modalPrompt: {
    marginTop: 8,
    fontSize: 15,
    lineHeight: 22,
    color: EvoTheme.colors.secondary,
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
});
