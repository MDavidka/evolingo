import ReactNativeHapticFeedback from 'react-native-haptic-feedback';

export enum ImpactFeedbackStyle {
  Light = 'impactLight',
  Medium = 'impactMedium',
  Heavy = 'impactHeavy',
  Soft = 'soft',
  Rigid = 'rigid',
}

export enum NotificationFeedbackType {
  Success = 'notificationSuccess',
  Warning = 'notificationWarning',
  Error = 'notificationError',
}

const options = {
  enableVibrateFallback: true,
  ignoreAndroidSystemSettings: false,
};

export async function impactAsync(
  style: ImpactFeedbackStyle = ImpactFeedbackStyle.Light
): Promise<void> {
  try {
    ReactNativeHapticFeedback.trigger(style as never, options);
  } catch {}
}

export async function selectionAsync(): Promise<void> {
  try {
    ReactNativeHapticFeedback.trigger('selection', options);
  } catch {}
}

export async function notificationAsync(
  type: NotificationFeedbackType = NotificationFeedbackType.Success
): Promise<void> {
  try {
    ReactNativeHapticFeedback.trigger(type as never, options);
  } catch {}
}
