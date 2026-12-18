import * as Haptics from '../native/haptics';
import { Platform } from 'react-native';

export type HapticsProfile = 'subtle' | 'balanced' | 'crisp';

export const HAPTICS_PROFILE_STORAGE_KEY = 'arlen_orb_haptics_profile_v1';

export type OrbHapticEvent =
  | 'tap'
  | 'primary'
  | 'select'
  | 'sheetOpen'
  | 'sheetDismiss'
  | 'sheetThreshold'
  | 'longPress'
  | 'success'
  | 'warning'
  | 'error';

const PROFILE_IMPACT_MAP: Record<
  'tap' | 'primary' | 'sheetOpen' | 'sheetDismiss' | 'longPress',
  Record<HapticsProfile, Haptics.ImpactFeedbackStyle>
> = {
  tap: {
    subtle: Haptics.ImpactFeedbackStyle.Light,
    balanced: Haptics.ImpactFeedbackStyle.Light,
    crisp: Haptics.ImpactFeedbackStyle.Medium,
  },
  primary: {
    subtle: Haptics.ImpactFeedbackStyle.Light,
    balanced: Haptics.ImpactFeedbackStyle.Medium,
    crisp: Haptics.ImpactFeedbackStyle.Heavy,
  },
  sheetOpen: {
    subtle: Haptics.ImpactFeedbackStyle.Soft,
    balanced: Haptics.ImpactFeedbackStyle.Light,
    crisp: Haptics.ImpactFeedbackStyle.Rigid,
  },
  sheetDismiss: {
    subtle: Haptics.ImpactFeedbackStyle.Soft,
    balanced: Haptics.ImpactFeedbackStyle.Soft,
    crisp: Haptics.ImpactFeedbackStyle.Light,
  },
  longPress: {
    subtle: Haptics.ImpactFeedbackStyle.Light,
    balanced: Haptics.ImpactFeedbackStyle.Medium,
    crisp: Haptics.ImpactFeedbackStyle.Heavy,
  },
};

const NOTIFICATION_EVENT_MAP: Record<
  'success' | 'warning' | 'error',
  Haptics.NotificationFeedbackType
> = {
  success: Haptics.NotificationFeedbackType.Success,
  warning: Haptics.NotificationFeedbackType.Warning,
  error: Haptics.NotificationFeedbackType.Error,
};

/**
 * Play a HIG-aligned haptic pattern for an Orb interaction, honoring the
 * user's global haptics toggle and Orb vibration intensity profile.
 */
export function playOrbHaptic(
  event: OrbHapticEvent,
  enabled: boolean,
  profile: HapticsProfile = 'balanced'
): void {
  if (!enabled || Platform.OS === 'web') return;

  try {
    if (event === 'sheetThreshold') {
      void Haptics.selectionAsync().catch(() => {});
      return;
    }

    if (event === 'select') {
      if (profile === 'crisp') {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      } else {
        void Haptics.selectionAsync().catch(() => {});
      }
      return;
    }

    if (event === 'success' || event === 'warning' || event === 'error') {
      void Haptics.notificationAsync(NOTIFICATION_EVENT_MAP[event]).catch(() => {});
      return;
    }

    const impactStyle = PROFILE_IMPACT_MAP[event][profile];
    void Haptics.impactAsync(impactStyle).catch(() => {});
  } catch {
    // Ignore hardware or platform haptic unavailability.
  }
}

/**
 * Play a two-beat tactile preview when switching vibration intensity profiles.
 */
export function playHapticsPreview(profile: HapticsProfile): void {
  if (Platform.OS === 'web') return;
  playOrbHaptic('select', true, profile);
  setTimeout(() => {
    playOrbHaptic('primary', true, profile);
  }, 110);
}
