import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

export interface ArlenRichComposerProps {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  attachmentName?: string | null;
  onRemoveAttachment?: () => void;
  modeLabel?: string;
  onPressMode?: () => void;
  modelName?: string;
  modelTier?: string;
  onPressModel?: () => void;
  onPressAttach: () => void;
  onPressMic?: () => void;
  onSend: () => void;
}

/**
 * Redesigned multi-line composer card matching the reference:
 * - Optional file attachment chip with remove button
 * - Spacious multi-line text input
 * - Bottom toolbar: +, mode selector, model + tier selector, mic, green circular send button
 */
export function ArlenRichComposer({
  value,
  onChangeText,
  placeholder = 'Ask anything',
  attachmentName,
  onRemoveAttachment,
  modeLabel = 'Custom',
  onPressMode,
  modelName = '5.5',
  modelTier = 'Medium',
  onPressModel,
  onPressAttach,
  onPressMic,
  onSend,
}: ArlenRichComposerProps) {
  const canSend = value.trim().length > 0 || Boolean(attachmentName);

  return (
    <View style={styles.card}>
      {attachmentName ? (
        <View style={styles.attachmentRow}>
          <View style={styles.fileChip}>
            <View style={styles.fileIconBox}>
              <Text style={styles.fileIconText}>📄</Text>
            </View>
            <Text style={styles.fileName} numberOfLines={1}>
              {attachmentName}
            </Text>
            {onRemoveAttachment ? (
              <Pressable
                onPress={onRemoveAttachment}
                hitSlop={8}
                style={styles.removeBtn}
                accessibilityRole="button"
                accessibilityLabel="Remove attachment"
              >
                <Text style={styles.removeGlyph}>×</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      ) : null}

      <TextInput
        style={styles.input}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#9CA3AF"
        multiline
        textAlignVertical="top"
      />

      <View style={styles.toolbar}>
        <View style={styles.toolbarLeft}>
          <Pressable
            onPress={onPressAttach}
            style={styles.iconBtn}
            accessibilityRole="button"
            accessibilityLabel="Add attachment"
          >
            <Text style={styles.plusGlyph}>+</Text>
          </Pressable>

          <Pressable
            onPress={onPressMode}
            style={styles.metaBtn}
            accessibilityRole="button"
            accessibilityLabel={`Mode: ${modeLabel}`}
          >
            <Text style={styles.gearGlyph}>⚙</Text>
            <Text style={styles.metaText}>{modeLabel}</Text>
          </Pressable>

          <Pressable
            onPress={onPressModel}
            style={styles.metaBtn}
            accessibilityRole="button"
            accessibilityLabel={`Model: ${modelName} ${modelTier}`}
          >
            <Text style={styles.modelBold}>{modelName}</Text>
            <Text style={styles.metaText}>{modelTier}</Text>
          </Pressable>
        </View>

        <View style={styles.toolbarRight}>
          {onPressMic ? (
            <Pressable
              onPress={onPressMic}
              style={styles.iconBtn}
              accessibilityRole="button"
              accessibilityLabel="Voice input"
            >
              <Text style={styles.micGlyph}>🎤</Text>
            </Pressable>
          ) : null}

          <Pressable
            onPress={onSend}
            disabled={!canSend}
            style={[styles.sendBtn, !canSend && styles.sendBtnDisabled]}
            accessibilityRole="button"
            accessibilityLabel="Send message"
          >
            <Text style={styles.sendGlyph}>↑</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: 14,
    marginBottom: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 28,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(0, 0, 0, 0.08)',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 12,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 16,
    elevation: 4,
  },
  attachmentRow: {
    flexDirection: 'row',
    marginBottom: 10,
  },
  fileChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F2F3F5',
    borderRadius: 14,
    paddingVertical: 6,
    paddingHorizontal: 8,
    gap: 8,
    maxWidth: '90%',
  },
  fileIconBox: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: '#6B7280',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fileIconText: {
    fontSize: 13,
  },
  fileName: {
    flexShrink: 1,
    fontSize: 13.5,
    fontWeight: '500',
    color: '#1F2937',
  },
  removeBtn: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#3F3F46',
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeGlyph: {
    color: '#FFFFFF',
    fontSize: 14,
    lineHeight: 16,
    fontWeight: '600',
  },
  input: {
    minHeight: 54,
    maxHeight: 180,
    fontSize: 16,
    lineHeight: 22,
    color: '#111111',
    paddingVertical: 4,
  },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  toolbarLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexShrink: 1,
  },
  toolbarRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  plusGlyph: {
    fontSize: 22,
    color: '#18181B',
    marginTop: -2,
  },
  metaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 6,
  },
  gearGlyph: {
    fontSize: 15,
    color: '#3F3F46',
  },
  modelBold: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#18181B',
  },
  metaText: {
    fontSize: 13.5,
    color: '#6B7280',
  },
  micGlyph: {
    fontSize: 16,
    opacity: 0.75,
  },
  sendBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#16A34A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: {
    opacity: 0.45,
  },
  sendGlyph: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
    marginTop: -1,
  },
});
