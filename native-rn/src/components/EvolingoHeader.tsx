import { Image } from 'react-native';
import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { ARLEN_ICON_STROKE, ArlenBackIcon, ArlenChevronDownIcon, ArlenGhostChatIcon, ArlenMoreIcon, ArlenPlusIcon, ArlenSettingsIcon, ArlenTwoLineMenuIcon } from './ArlenIcons';
import { EvoTheme } from '../theme/tokens';
import { GlassSurface } from './glass';

interface EvolingoHeaderProps {
  sidebarOpen?: boolean;
  isSidebarOpen?: boolean;
  onToggleSidebar?: () => void;
  onOpenSidebar?: () => void;
  showBackButton?: boolean;
  onBack?: () => void;
  onOpenMenu?: () => void;
  onMorePress?: () => void;
  /** Single quick action in the chat header: turn this chat anonymous. */
  onAnonymousPress?: () => void;
  isAnonymous?: boolean;
  onAdd?: () => void;
  onSettings?: () => void;
  onOpenProfile?: () => void;
  userName?: string;
  avatarUri?: string | null;
  title?: string;
  onTitlePress?: () => void;
}

function CircleButton({
  onPress,
  accessibilityLabel,
  active = false,
  children,
}: {
  onPress?: () => void;
  accessibilityLabel: string;
  active?: boolean;
  children: React.ReactNode;
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.82}
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      pressRetentionOffset={{ top: 18, bottom: 18, left: 18, right: 18 }}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected: active }}
      style={styles.hit44}
    >
      <GlassSurface
        glassStyle="regular"
        isInteractive
        style={[styles.circle44, active && styles.circleActive]}
      >
        {children}
      </GlassSurface>
    </TouchableOpacity>
  );
}

export const EvolingoHeader: React.FC<EvolingoHeaderProps> = ({
  sidebarOpen = false,
  isSidebarOpen,
  onToggleSidebar,
  onOpenSidebar,
  showBackButton,
  onBack,
  onOpenMenu,
  onMorePress,
  onAnonymousPress,
  isAnonymous = false,
  onAdd,
  onSettings,
  onOpenProfile,
  userName = 'Evolingo',
  avatarUri,
  title,
  onTitlePress,
}) => {
  const effectiveSidebarOpen = isSidebarOpen ?? sidebarOpen;
  const effectiveToggleSidebar = onToggleSidebar ?? onOpenSidebar ?? (() => {});
  const effectiveOpenMenu = onOpenMenu ?? onMorePress;

  const handleLeftPress = () => {
    if (onBack && (showBackButton ?? !effectiveSidebarOpen)) {
      onBack();
    } else {
      effectiveToggleSidebar();
    }
  };

  const showChevron =
    effectiveSidebarOpen || (showBackButton ?? Boolean(onBack));

  const avatarContent = avatarUri ? (
    <Image
      source={{ uri: avatarUri }}
      style={styles.avatarImage}
      contentFit="cover"
      cachePolicy="memory-disk"
      transition={120}
    />
  ) : (
    <ArlenSettingsIcon size={20} color={EvoTheme.colors.ink} strokeWidth={ARLEN_ICON_STROKE} />
  );

  return (
    <View style={styles.container}>
      {/* Balanced side slots keep the title centered on the screen, not in leftover space. */}
      <View style={styles.sideSlotLeft}>
        <CircleButton
          onPress={handleLeftPress}
          accessibilityLabel={
            showChevron ? 'Vissza vagy oldalsáv bezárása' : 'Oldalsáv megnyitása'
          }
        >
          {showChevron ? (
            <ArlenBackIcon size={20} color={EvoTheme.colors.ink} strokeWidth={ARLEN_ICON_STROKE} />
          ) : (
            <ArlenTwoLineMenuIcon size={20} color={EvoTheme.colors.ink} strokeWidth={ARLEN_ICON_STROKE} />
          )}
        </CircleButton>
      </View>

      {title ? (
        onTitlePress ? (
          <TouchableOpacity
            onPress={onTitlePress}
            activeOpacity={0.7}
            style={styles.titlePress}
            accessibilityRole="button"
            accessibilityLabel={`${title}, chat actions`}
          >
            <Text style={styles.centerTitleInline} numberOfLines={1}>
              {title}
            </Text>
            <ArlenChevronDownIcon size={16} color={EvoTheme.colors.secondary} strokeWidth={ARLEN_ICON_STROKE} />
          </TouchableOpacity>
        ) : (
          <Text style={styles.centerTitle} numberOfLines={1}>
            {title}
          </Text>
        )
      ) : (
        <View style={styles.spacer} />
      )}

      <View style={styles.sideSlotRight}>
      {onAdd ? (
        <View style={styles.rightRow}>
          {onSettings && (
            <CircleButton onPress={onSettings} accessibilityLabel="Beállítások">
              <ArlenSettingsIcon size={20} color={EvoTheme.colors.ink} strokeWidth={ARLEN_ICON_STROKE} />
            </CircleButton>
          )}
          {!onSettings && onOpenProfile && (
            <CircleButton
              onPress={onOpenProfile}
              accessibilityLabel="Profil és beállítások megnyitása"
            >
              {avatarContent}
            </CircleButton>
          )}
          {effectiveOpenMenu && (
            <CircleButton
              onPress={effectiveOpenMenu}
              accessibilityLabel="Képernyő műveletek"
            >
              <ArlenMoreIcon size={20} color={EvoTheme.colors.ink} strokeWidth={ARLEN_ICON_STROKE} />
            </CircleButton>
          )}
          <CircleButton onPress={onAdd} accessibilityLabel="Hozzáadás">
            <ArlenPlusIcon size={20} color={EvoTheme.colors.ink} strokeWidth={ARLEN_ICON_STROKE} />
          </CircleButton>
        </View>
      ) : onAnonymousPress ? (
        <CircleButton
          onPress={onAnonymousPress}
          active={isAnonymous}
          accessibilityLabel={
            isAnonymous ? 'Anonymous chat on, tap to turn off' : 'Turn this chat anonymous'
          }
        >
          <ArlenGhostChatIcon
            size={20}
            color={isAnonymous ? '#FFFFFF' : EvoTheme.colors.ink}
            strokeWidth={ARLEN_ICON_STROKE}
            filled={isAnonymous}
            pillColor="#111111"
          />
        </CircleButton>
      ) : effectiveOpenMenu ? (
        <GlassSurface glassStyle="regular" isInteractive={false} style={styles.capsule44}>
          <TouchableOpacity
            style={styles.capsuleSlot}
            onPress={effectiveOpenMenu}
            activeOpacity={0.7}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 4 }}
            pressRetentionOffset={{ top: 18, bottom: 18, left: 18, right: 18 }}
            accessibilityRole="button"
            accessibilityLabel="Képernyő műveletek"
          >
            <ArlenMoreIcon size={20} color={EvoTheme.colors.ink} strokeWidth={ARLEN_ICON_STROKE} />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.capsuleSlot}
            onPress={onOpenProfile}
            activeOpacity={0.78}
            hitSlop={{ top: 8, bottom: 8, left: 4, right: 8 }}
            pressRetentionOffset={{ top: 18, bottom: 18, left: 18, right: 18 }}
            accessibilityRole="button"
            accessibilityLabel="Profil és beállítások megnyitása"
          >
            {avatarContent}
          </TouchableOpacity>
        </GlassSurface>
      ) : (
        <CircleButton
          onPress={onOpenProfile}
          accessibilityLabel="Profil és beállítások megnyitása"
        >
          {avatarContent}
        </CircleButton>
      )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    height: 44,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'transparent',
    zIndex: 20,
  },
  sideSlotLeft: {
    flex: 1,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  sideSlotRight: {
    flex: 1,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  hit44: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circle44: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.07,
    shadowRadius: 10,
    elevation: 2,
  },
  circleActive: {
    backgroundColor: '#111111',
  },
  capsule44: {
    height: 44,
    borderRadius: 22,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 3,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.07,
    shadowRadius: 10,
    elevation: 2,
  },
  capsuleSlot: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  spacer: {
    flex: 1,
  },
  centerTitle: {
    textAlign: 'center',
    fontSize: 17,
    fontWeight: '600',
    color: EvoTheme.colors.ink,
    flexShrink: 1,
    maxWidth: 170,
  },
  titlePress: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 4,
    // Offsets the chevron (16) plus gap (4) so the title text itself stays centered.
    marginLeft: 20,
    flexShrink: 1,
    maxWidth: 170,
  },
  centerTitleInline: {
    fontSize: 17,
    fontWeight: '600',
    color: EvoTheme.colors.ink,
    flexShrink: 1,
  },
  avatarImage: {
    width: 32,
    height: 32,
    borderRadius: 16,
  },
});
