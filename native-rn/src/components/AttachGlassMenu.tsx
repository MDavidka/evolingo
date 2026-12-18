import React, { useCallback, useEffect } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type ViewStyle,
} from 'react-native';
import { BlurView } from '../native/glassEffect';
import * as Haptics from '../native/haptics';
import { Image } from 'react-native';
import { LinearGradient } from 'react-native-linear-gradient';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import {
  ARLEN_ICON_STROKE,
  ArlenBoltIcon,
  ArlenCameraIcon,
  ArlenChevronDownIcon,
  ArlenFolderIcon,
  ArlenImageIcon,
} from './ArlenIcons';
import { GlassGroup, GlassSurface, LIQUID_GLASS_AVAILABLE } from './glass';

export interface AttachPhotoRef {
  uri: string;
  name: string;
}

export interface AttachGlassMenuProps {
  /** Newest-first recent photos for the floating strip (empty on web or without permission). */
  photos: AttachPhotoRef[];
  /** Bottom clearance above the screen edge where the composer sits. */
  tabBarClearance: number;
  hapticsEnabled?: boolean;
  onPhoto: (photo: AttachPhotoRef) => void;
  onCamera: () => void;
  onAllPhotos: () => void;
  onFiles: () => void;
  onSkills: () => void;
  onDismiss: () => void;
}

/** Every action button (Files, Camera, Skills, Choose from Photos) is solid near-black. */
const DARK_BUTTON_COLOR = '#101010';
const DARK_BUTTON_LABEL_COLOR = '#FFFFFF';

interface JumpInItemProps {
  delay: number;
  fromX?: number;
  fromY?: number;
  fromScale?: number;
  reducedMotion: boolean;
  onPress: () => void;
  accessibilityLabel: string;
  children: React.ReactNode;
}

/**
 * Animates a photo tile jumping in sequentially from the left, with tactile
 * press feedback. Buttons do not use this: they are instantly there.
 */
function JumpInItem({
  delay,
  fromX = -52,
  fromY = 18,
  fromScale = 0.72,
  reducedMotion,
  onPress,
  accessibilityLabel,
  children,
}: JumpInItemProps) {
  const translateX = useSharedValue(reducedMotion ? 0 : fromX);
  const translateY = useSharedValue(reducedMotion ? 0 : fromY);
  const scale = useSharedValue(reducedMotion ? 1 : fromScale);
  const opacity = useSharedValue(0);
  const pressScale = useSharedValue(1);

  useEffect(() => {
    if (reducedMotion) {
      translateX.value = 0;
      translateY.value = 0;
      scale.value = 1;
      opacity.value = withTiming(1, { duration: 120 });
      return;
    }

    translateX.value = withDelay(
      delay,
      withSpring(0, { damping: 14, stiffness: 260, mass: 0.72 })
    );
    translateY.value = withDelay(
      delay,
      withSpring(0, { damping: 11, stiffness: 280, mass: 0.68 })
    );
    scale.value = withDelay(
      delay,
      withSpring(1, { damping: 12, stiffness: 300, mass: 0.68 })
    );
    opacity.value = withDelay(delay, withTiming(1, { duration: 150 }));
  }, [delay, opacity, reducedMotion, scale, translateX, translateY]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      { scale: scale.value * pressScale.value },
    ],
  }));

  return (
    <Animated.View style={animatedStyle}>
      <Pressable
        onPress={onPress}
        onPressIn={() => {
          pressScale.value = withTiming(0.94, { duration: 75 });
        }}
        onPressOut={() => {
          pressScale.value = withSpring(1, { damping: 16, stiffness: 360 });
        }}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
}

interface InstantItemProps {
  onPress: () => void;
  accessibilityLabel: string;
  children: React.ReactNode;
}

/**
 * Button wrapper with press feedback only. No entrance animation: the button
 * is instantly there when the menu opens. Only photo tiles jump in.
 */
function InstantItem({ onPress, accessibilityLabel, children }: InstantItemProps) {
  const pressScale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pressScale.value }],
  }));

  return (
    <Animated.View style={animatedStyle}>
      <Pressable
        onPress={onPress}
        onPressIn={() => {
          pressScale.value = withTiming(0.94, { duration: 75 });
        }}
        onPressOut={() => {
          pressScale.value = withSpring(1, { damping: 16, stiffness: 360 });
        }}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
}

/**
 * Floating attach overlay: blurs the bottom composer and tab bar under a single
 * feathered frost layer and plays one soft vibration on native. The action
 * buttons (Files, Camera, Skills) are solid #101010 and instantly there over
 * the blurred tab bar; only the recent photo tiles jump in from the left.
 */
export function AttachGlassMenu({
  photos,
  tabBarClearance,
  hapticsEnabled = true,
  onPhoto,
  onCamera,
  onAllPhotos,
  onFiles,
  onSkills,
  onDismiss,
}: AttachGlassMenuProps) {
  const { width: screenWidth } = useWindowDimensions();
  const reducedMotion = useReducedMotion() ?? false;
  const blurOpacity = useSharedValue(0);

  const blurHeight = tabBarClearance + 96;
  // Pushed down 48px from the composer line so the pills sit over the tab bar.
  const pillsBottom = Math.max(12, tabBarClearance - 46);
  const photoStripBottom = pillsBottom + 56;
  const tileSize = Math.min(92, Math.max(70, Math.floor((screenWidth - 32 - 30) / 4)));

  useEffect(() => {
    blurOpacity.value = withTiming(1, { duration: reducedMotion ? 80 : 200 });
  }, [blurOpacity, reducedMotion]);

  // One soft vibration on open. Buttons appear instantly, so no stagger to sync with.
  useEffect(() => {
    if (!hapticsEnabled || Platform.OS === 'web') return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft).catch(() => {});
  }, [hapticsEnabled]);

  const triggerSoftHaptic = useCallback(() => {
    if (hapticsEnabled && Platform.OS !== 'web') {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft).catch(() => {});
    }
  }, [hapticsEnabled]);

  const handleFiles = useCallback(() => {
    triggerSoftHaptic();
    onFiles();
  }, [onFiles, triggerSoftHaptic]);

  const handleCamera = useCallback(() => {
    triggerSoftHaptic();
    onCamera();
  }, [onCamera, triggerSoftHaptic]);

  const handleSkills = useCallback(() => {
    triggerSoftHaptic();
    onSkills();
  }, [onSkills, triggerSoftHaptic]);

  const handleAllPhotos = useCallback(() => {
    triggerSoftHaptic();
    onAllPhotos();
  }, [onAllPhotos, triggerSoftHaptic]);

  const handlePhoto = useCallback(
    (photo: AttachPhotoRef) => {
      triggerSoftHaptic();
      onPhoto(photo);
    },
    [onPhoto, triggerSoftHaptic]
  );

  const blurFadeStyle = useAnimatedStyle(() => ({
    opacity: blurOpacity.value,
  }));

  const webMaskStyle =
    Platform.OS === 'web'
      ? ({
          maskImage: 'linear-gradient(to top, #000 0%, #000 76%, transparent 100%)',
          WebkitMaskImage: 'linear-gradient(to top, #000 0%, #000 76%, transparent 100%)',
        } as unknown as ViewStyle)
      : undefined;

  return (
    <View style={styles.overlayRoot} pointerEvents="box-none">
      {/* 1. Tap-outside dismiss backdrop */}
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={onDismiss}
        accessibilityRole="button"
        accessibilityLabel="Close attach menu"
      />

      {/* 2. Unified feathered bottom blur covering composer + tab bar */}
      <Animated.View
        pointerEvents="none"
        style={[styles.blurLayer, { height: blurHeight }, blurFadeStyle]}
      >
        {Platform.OS === 'web' ? (
          <>
            <BlurView
              intensity={40}
              tint="default"
              style={[StyleSheet.absoluteFill, webMaskStyle]}
            />
            <LinearGradient
              colors={[
                'rgba(255,255,255,0)',
                'rgba(255,255,255,0.30)',
                'rgba(255,255,255,0.48)',
              ]}
              locations={[0, 0.32, 1]}
              style={StyleSheet.absoluteFill}
            />
          </>
        ) : (
          <>
            <BlurView
              intensity={10}
              tint="light"
              blurMethod="dimezisBlurViewSdk31Plus"
              style={[styles.nativeBlurStrip, { height: blurHeight }]}
            />
            <BlurView
              intensity={24}
              tint="light"
              blurMethod="dimezisBlurViewSdk31Plus"
              style={[styles.nativeBlurStrip, { height: Math.round(blurHeight * 0.84) }]}
            />
            <BlurView
              intensity={42}
              tint="light"
              blurMethod="dimezisBlurViewSdk31Plus"
              style={[styles.nativeBlurStrip, { height: tabBarClearance + 64 }]}
            />
            <LinearGradient
              colors={[
                'rgba(255,255,255,0)',
                'rgba(255,255,255,0.20)',
                'rgba(255,255,255,0.36)',
              ]}
              locations={[0, 0.30, 1]}
              style={StyleSheet.absoluteFill}
            />
          </>
        )}
      </Animated.View>

      {/* 3. Floating recent-photos strip (no enclosing card box) */}
      <View
        pointerEvents="box-none"
        style={[styles.photoStripWrap, { bottom: photoStripBottom }]}
      >
        {photos.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.photoStripContent}
          >
            {photos.map((photo, index) => (
              <JumpInItem
                key={`${photo.uri}-${index}`}
                delay={35 + Math.min(index, 5) * 55}
                fromX={-38}
                fromY={14}
                fromScale={0.80}
                reducedMotion={reducedMotion}
                onPress={() => handlePhoto(photo)}
                accessibilityLabel={`Attach photo ${index + 1}`}
              >
                <View style={[styles.photoTileShadow, { width: tileSize, height: tileSize }]}>
                  <View style={styles.photoTileClip}>
                    <Image
                      source={{ uri: photo.uri }}
                      style={StyleSheet.absoluteFill}
                      contentFit="cover"
                    />
                  </View>
                </View>
              </JumpInItem>
            ))}

            <JumpInItem
              delay={35 + Math.min(photos.length, 5) * 55}
              fromX={-38}
              fromY={14}
              fromScale={0.80}
              reducedMotion={reducedMotion}
              onPress={handleAllPhotos}
              accessibilityLabel="Choose photo from library"
            >
              <View style={[styles.photoTileShadow, { width: tileSize, height: tileSize }]}>
                <GlassSurface
                  glassStyle="regular"
                  isInteractive
                  colorScheme="dark"
                  tintColor={DARK_BUTTON_COLOR}
                  intensity={32}
                  style={styles.allTileSurface}
                >
                  <View style={styles.onDarkIconWrap}>
                    <ArlenImageIcon
                      size={22}
                      color={DARK_BUTTON_LABEL_COLOR}
                      pillColor={DARK_BUTTON_COLOR}
                      strokeWidth={ARLEN_ICON_STROKE}
                    />
                  </View>
                  <Text style={styles.allTileText} numberOfLines={1}>
                    All
                  </Text>
                </GlassSurface>
              </View>
            </JumpInItem>
          </ScrollView>
        ) : (
          <View style={styles.emptyPhotosWrap} pointerEvents="box-none">
            <InstantItem
              onPress={handleAllPhotos}
              accessibilityLabel="Choose photo from library"
            >
              <View style={styles.pillShadow}>
                <GlassSurface
                  glassStyle="regular"
                  isInteractive
                  colorScheme="dark"
                  tintColor={DARK_BUTTON_COLOR}
                  intensity={32}
                  style={styles.emptyPhotosPill}
                >
                  <View style={styles.onDarkIconWrap}>
                    <ArlenImageIcon
                      size={18}
                      color={DARK_BUTTON_LABEL_COLOR}
                      pillColor={DARK_BUTTON_COLOR}
                      strokeWidth={ARLEN_ICON_STROKE}
                    />
                  </View>
                  <Text style={styles.emptyPhotosLabel} numberOfLines={1}>
                    Choose from Photos
                  </Text>
                </GlassSurface>
              </View>
            </InstantItem>
          </View>
        )}
      </View>

      {/* 4. Three dark pills pushed down over the blurred tab bar, instantly there (no jump-in) */}
      <View
        pointerEvents="box-none"
        style={[styles.pillsWrap, { bottom: pillsBottom }]}
      >
        <GlassGroup spacing={10} style={styles.pillsRow}>
          <InstantItem
            onPress={handleFiles}
            accessibilityLabel="Attach a file"
          >
            <View style={styles.pillShadow}>
              <GlassSurface
                glassStyle="regular"
                isInteractive
                colorScheme="dark"
                tintColor={DARK_BUTTON_COLOR}
                intensity={32}
                style={styles.pillSurface}
              >
                <View style={styles.onDarkIconWrap}>
                  <ArlenFolderIcon
                    size={18}
                    color={DARK_BUTTON_LABEL_COLOR}
                    strokeWidth={ARLEN_ICON_STROKE}
                  />
                </View>
                <Text style={styles.pillLabel} numberOfLines={1}>
                  Files
                </Text>
                <View style={styles.onDarkIconWrap}>
                  <ArlenChevronDownIcon
                    size={14}
                    color={DARK_BUTTON_LABEL_COLOR}
                    strokeWidth={ARLEN_ICON_STROKE}
                  />
                </View>
              </GlassSurface>
            </View>
          </InstantItem>

          <InstantItem
            onPress={handleCamera}
            accessibilityLabel="Take photo with camera"
          >
            <View style={styles.pillShadow}>
              <GlassSurface
                glassStyle="regular"
                isInteractive
                colorScheme="dark"
                tintColor={DARK_BUTTON_COLOR}
                intensity={32}
                style={[styles.pillSurface, styles.cameraPillSurface]}
              >
                <View style={styles.onDarkIconWrap}>
                  <ArlenCameraIcon
                    size={18}
                    color={DARK_BUTTON_LABEL_COLOR}
                    strokeWidth={ARLEN_ICON_STROKE}
                  />
                </View>
                <Text style={styles.pillLabel} numberOfLines={1}>
                  Camera
                </Text>
              </GlassSurface>
            </View>
          </InstantItem>

          <InstantItem
            onPress={handleSkills}
            accessibilityLabel="Insert a skill"
          >
            <View style={styles.pillShadow}>
              <GlassSurface
                glassStyle="regular"
                isInteractive
                colorScheme="dark"
                tintColor={DARK_BUTTON_COLOR}
                intensity={32}
                style={styles.pillSurface}
              >
                <View style={styles.onDarkIconWrap}>
                  <ArlenBoltIcon
                    size={18}
                    color={DARK_BUTTON_LABEL_COLOR}
                    strokeWidth={ARLEN_ICON_STROKE}
                  />
                </View>
                <Text style={styles.pillLabel} numberOfLines={1}>
                  Skills
                </Text>
              </GlassSurface>
            </View>
          </InstantItem>
        </GlassGroup>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlayRoot: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 35,
  },
  blurLayer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
  nativeBlurStrip: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
  photoStripWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
  },
  photoStripContent: {
    paddingHorizontal: 16,
    gap: 10,
    paddingTop: 14,
    paddingBottom: 20,
  },
  photoTileShadow: {
    borderRadius: 18,
    borderCurve: 'continuous',
    backgroundColor: '#FFFFFF',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.13,
    shadowRadius: 14,
    elevation: 6,
  },
  photoTileClip: {
    flex: 1,
    borderRadius: 18,
    borderCurve: 'continuous',
    overflow: 'hidden',
    backgroundColor: '#E9E9EE',
  },
  allTileSurface: {
    flex: 1,
    borderRadius: 18,
    borderCurve: 'continuous',
    backgroundColor: DARK_BUTTON_COLOR,
    borderWidth: LIQUID_GLASS_AVAILABLE ? 0 : 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  allTileText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: DARK_BUTTON_LABEL_COLOR,
    letterSpacing: -0.1,
  },
  emptyPhotosWrap: {
    alignItems: 'center',
    paddingBottom: 20,
  },
  emptyPhotosPill: {
    height: 44,
    paddingHorizontal: 18,
    borderRadius: 999,
    borderCurve: 'continuous',
    backgroundColor: DARK_BUTTON_COLOR,
    borderWidth: LIQUID_GLASS_AVAILABLE ? 0 : 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  emptyPhotosLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: DARK_BUTTON_LABEL_COLOR,
    letterSpacing: -0.2,
  },
  pillsWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  pillsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  pillShadow: {
    borderRadius: 999,
    borderCurve: 'continuous',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.28,
    shadowRadius: 16,
    elevation: 6,
  },
  pillSurface: {
    height: 48,
    paddingHorizontal: 16,
    borderRadius: 999,
    borderCurve: 'continuous',
    backgroundColor: DARK_BUTTON_COLOR,
    borderWidth: LIQUID_GLASS_AVAILABLE ? 0 : 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cameraPillSurface: {
    paddingHorizontal: 18,
  },
  pillLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: DARK_BUTTON_LABEL_COLOR,
    letterSpacing: -0.2,
  },
  onDarkIconWrap: {
    position: 'relative',
    zIndex: 1,
  },
});
