import React from 'react';
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  ARLEN_ICON_STROKE,
  ArlenCloseIcon,
  ArlenFilesIcon,
  ArlenMicIcon,
  ArlenPlusIcon,
  ArlenSettingsIcon,
  ArlenStopIcon,
} from './ArlenIcons';
import { SvgXml } from 'react-native-svg';

const SEND_ARROW_SVG = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M12 19V5M12 5L6 11M12 5L18 11" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

export interface ArlenRichComposerProps {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  attachmentName?: string | null;
  attachmentUri?: string | null;
  onRemoveAttachment?: () => void;
  modeLabel?: string;
  onPressMode?: () => void;
  modelName?: string;
  modelTier?: string;
  onPressModel?: () => void;
  isStreaming?: boolean;
  onStopStreaming?: () => void;
  onPressAttach: () => void;
  onPressMic?: () => void;
  onSend: () => void;
}

/**
 * Redesigned multi-line composer card matching the reference:
 * - Optional file/image attachment chip with thumbnail and remove button
 * - Spacious multi-line text input
 * - Bottom toolbar: +, mode/permission selector, model + tier selector, mic, green circular send button
 */
export function ArlenRichComposer({
  value,
  onChangeText,
  placeholder = 'Ask anything',
  attachmentName,
  attachmentUri,
  onRemoveAttachment,
  modeLabel,
  onPressMode,
  modelName,
  modelTier,
  onPressModel,
  isStreaming = false,
  onStopStreaming,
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
            {attachmentUri ? (
              <Image source={{ uri: attachmentUri }} style={styles.fileThumb} />
            ) : (
              <View style={styles.fileIconBox}>
                <ArlenFilesIcon size={14} color="#FFFFFF" strokeWidth={ARLEN_ICON_STROKE} />
              </View>
            )}
            <Text style={styles.fileName} numberOfLines={1}>
              {attachmentName}
            </Text>
            {onRemoveAttachment ? (
              <Pressable
                onPress={onRemoveAttachment}
                hitSlop={8}
                style={({ pressed }) => [styles.removeBtn, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel="Remove attachment"
              >
                <ArlenCloseIcon size={10} color="#FFFFFF" strokeWidth={2.6} />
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
        accessibilityLabel={placeholder}
      />

      <View style={styles.toolbar}>
        <View style={styles.toolbarLeft}>
          <Pressable
            onPress={onPressAttach}
            hitSlop={6}
            style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Add attachment or action"
          >
            <ArlenPlusIcon size={20} color="#18181B" strokeWidth={ARLEN_ICON_STROKE} />
          </Pressable>

          {modeLabel ? (
            <Pressable
              onPress={onPressMode}
              hitSlop={6}
              style={({ pressed }) => [styles.metaBtn, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel={`Mode: ${modeLabel}`}
            >
              <ArlenSettingsIcon size={15} color="#3F3F46" strokeWidth={ARLEN_ICON_STROKE} />
              <Text style={styles.metaText} numberOfLines={1}>
                {modeLabel}
              </Text>
            </Pressable>
          ) : null}

          {modelName ? (
            <Pressable
              onPress={onPressModel}
              hitSlop={6}
              style={({ pressed }) => [styles.metaBtn, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel={modelTier ? `Model: ${modelName} ${modelTier}` : `Model: ${modelName}`}
            >
              <Text style={styles.modelBold} numberOfLines={1}>
                {modelName}
              </Text>
              {modelTier ? (
                <Text style={styles.metaText} numberOfLines={1}>
                  {modelTier}
                </Text>
              ) : null}
            </Pressable>
          ) : null}
        </View>

        <View style={styles.toolbarRight}>
          {onPressMic ? (
            <Pressable
              onPress={onPressMic}
              hitSlop={6}
              style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Voice input"
            >
              <ArlenMicIcon size={19} color="#52525B" strokeWidth={ARLEN_ICON_STROKE} />
            </Pressable>
          ) : null}

          {isStreaming ? (
            <Pressable
              onPress={onStopStreaming}
              style={({ pressed }) => [styles.stopBtn, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Stop response"
            >
              <ArlenStopIcon size={16} color="#FFFFFF" />
            </Pressable>
          ) : (
            <Pressable
              onPress={onSend}
              disabled={!canSend}
              style={({ pressed }) => [
                styles.sendBtn,
                !canSend && styles.sendBtnDisabled,
                pressed && styles.pressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Send message"
            >
              <SvgXml xml={SEND_ARROW_SVG} width={18} height={18} />
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: 14,
    marginBottom: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 28,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(0, 0, 0, 0.08)',
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 10,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 16,
    elevation: 4,
  },
  attachmentRow: {
    flexDirection: 'row',
    marginBottom: 8,
  },
  fileChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F2F3F5',
    borderRadius: 14,
    paddingVertical: 5,
    paddingHorizontal: 7,
    gap: 8,
    maxWidth: '92%',
  },
  fileThumb: {
    width: 28,
    height: 28,
    borderRadius: 8,
  },
  fileIconBox: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: '#6B7280',
    alignItems: 'center',
    justifyContent: 'center',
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
  input: {
    minHeight: 40,
    maxHeight: 160,
    fontSize: 16,
    lineHeight: 22,
    color: '#111111',
    paddingHorizontal: 4,
    paddingVertical: 4,
  },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
    gap: 6,
  },
  toolbarLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    flexShrink: 1,
  },
  toolbarRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 6,
    flexShrink: 1,
  },
  modelBold: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#18181B',
    flexShrink: 1,
  },
  metaText: {
    fontSize: 13.5,
    color: '#6B7280',
    flexShrink: 1,
  },
  sendBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#16A34A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: {
    opacity: 0.35,
  },
  stopBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#EF4444',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.65,
  },
});
