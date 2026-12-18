import React, { useEffect, useState } from 'react';
import {
  ActionSheetIOS,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type AlertButton,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EvoTheme } from '../theme/tokens';

interface SheetRequest {
  title: string;
  message?: string;
  actions: AlertButton[];
}

type SheetListener = (req: SheetRequest) => void;

let currentListener: SheetListener | null = null;

export function showActions(
  title: string,
  message: string | undefined,
  actions: AlertButton[]
) {
  if (Platform.OS === 'ios') {
    const cancelButtonIndex = actions.findIndex(
      (action) => action.style === 'cancel'
    );
    const destructiveButtonIndex = actions.findIndex(
      (action) => action.style === 'destructive'
    );
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title,
        message,
        options: actions.map((action) => action.text ?? ''),
        ...(cancelButtonIndex >= 0 && { cancelButtonIndex }),
        ...(destructiveButtonIndex >= 0 && { destructiveButtonIndex }),
      },
      (index) => actions[index]?.onPress?.()
    );
    return;
  }

  if (currentListener) {
    currentListener({ title, message, actions });
  }
}

export const ActionSheetHost: React.FC = () => {
  const insets = useSafeAreaInsets();
  const [req, setReq] = useState<SheetRequest | null>(null);

  useEffect(() => {
    const listener: SheetListener = (next) => setReq(next);
    currentListener = listener;
    return () => {
      if (currentListener === listener) {
        currentListener = null;
      }
    };
  }, []);

  if (!req) return null;

  const cancelAction = req.actions.find((a) => a.style === 'cancel');
  const mainActions = req.actions.filter((a) => a.style !== 'cancel');

  const closeAndRun = (action?: AlertButton) => {
    setReq(null);
    action?.onPress?.();
  };

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      onRequestClose={() => closeAndRun(cancelAction)}
    >
      <View style={styles.backdrop}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={() => closeAndRun(cancelAction)}
          accessibilityRole="button"
          accessibilityLabel="Dismiss action sheet"
        />
        <View
          style={[
            styles.sheetContainer,
            { paddingBottom: Math.max(insets.bottom, 12) + 8 },
          ]}
        >
          <View style={styles.card}>
            {(req.title || req.message) && (
              <View style={styles.header}>
                {req.title ? (
                  <Text style={styles.title}>{req.title}</Text>
                ) : null}
                {req.message ? (
                  <Text style={styles.message}>{req.message}</Text>
                ) : null}
              </View>
            )}
            <ScrollView style={styles.optionsScroll} bounces={false} keyboardShouldPersistTaps="handled">
              {mainActions.map((action, idx) => {
                const destructive = action.style === 'destructive';
                return (
                  <View key={`${action.text ?? 'opt'}-${idx}`}>
                    {(idx > 0 || req.title || req.message) && (
                      <View style={styles.divider} />
                    )}
                    <Pressable
                      onPress={() => closeAndRun(action)}
                      style={({ pressed }) => [
                        styles.row,
                        pressed && styles.rowPressed,
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel={action.text ?? 'Action'}
                    >
                      <Text
                        style={[
                          styles.rowText,
                          destructive && styles.destructiveText,
                        ]}
                      >
                        {action.text}
                      </Text>
                    </Pressable>
                  </View>
                );
              })}
            </ScrollView>
          </View>

          {cancelAction && (
            <Pressable
              onPress={() => closeAndRun(cancelAction)}
              style={({ pressed }) => [
                styles.cancelCard,
                pressed && styles.rowPressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel={cancelAction.text ?? 'Cancel'}
            >
              <Text style={styles.cancelText}>{cancelAction.text ?? 'Cancel'}</Text>
            </Pressable>
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(16, 16, 16, 0.32)',
    justifyContent: 'flex-end',
    paddingHorizontal: 12,
  },
  sheetContainer: {
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
    gap: 8,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: EvoTheme.colors.line,
    overflow: 'hidden',
  },
  header: {
    paddingHorizontal: 18,
    paddingVertical: 14,
    alignItems: 'center',
  },
  title: {
    fontSize: 15,
    fontWeight: '600',
    color: EvoTheme.colors.ink,
    textAlign: 'center',
  },
  message: {
    fontSize: 13,
    color: EvoTheme.colors.secondary,
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 18,
  },
  optionsScroll: {
    maxHeight: 340,
  },
  divider: {
    height: 1,
    backgroundColor: '#EFEFEF',
  },
  row: {
    minHeight: 48,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowPressed: {
    backgroundColor: '#F6F6F6',
  },
  rowText: {
    fontSize: 16,
    fontWeight: '500',
    color: EvoTheme.colors.ink,
  },
  destructiveText: {
    color: EvoTheme.colors.danger,
    fontWeight: '600',
  },
  cancelCard: {
    minHeight: 50,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: EvoTheme.colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: {
    fontSize: 16,
    fontWeight: '600',
    color: EvoTheme.colors.ink,
  },
});
