import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GlassSurface } from './glass';

export interface OrbFullTerminalModalProps {
  visible: boolean;
  serverName: string;
  serverHost: string;
  output: string;
  busy?: boolean;
  onClose: () => void;
  onSendCommand: (cmd: string) => void;
  onRefresh?: () => void;
  onClear?: () => void;
}

/**
 * Full-page light SSH terminal UI with floating Liquid Glass header,
 * monospace scrollable pane, and floating shortcut/D-pad accessory bar.
 */
export function OrbFullTerminalModal({
  visible,
  serverName,
  serverHost,
  output,
  busy = false,
  onClose,
  onSendCommand,
  onRefresh,
  onClear,
}: OrbFullTerminalModalProps) {
  const insets = useSafeAreaInsets();
  const [input, setInput] = useState('');
  const [ctrlActive, setCtrlActive] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const submit = () => {
    const cmd = input;
    setInput('');
    if (ctrlActive && cmd.length === 1) {
      const code = cmd.toUpperCase().charCodeAt(0) - 64;
      setCtrlActive(false);
      if (code >= 1 && code <= 26) {
        onSendCommand(String.fromCharCode(code));
        return;
      }
    }
    setCtrlActive(false);
    onSendCommand(cmd);
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={[styles.root, { paddingTop: insets.top }]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Top Floating Glass Header */}
        <View style={styles.header}>
          <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Back">
            <GlassSurface isInteractive style={styles.circleGlass}>
              <Text style={styles.chevron}>‹</Text>
            </GlassSurface>
          </Pressable>

          <View style={styles.titleWrap}>
            <Text style={styles.serverTitle} numberOfLines={1}>
              {serverName || serverHost}
            </Text>
            <Text style={styles.serverSub}>Terminal</Text>
          </View>

          <Pressable
            onPress={() => setMenuOpen((v) => !v)}
            hitSlop={10}
            accessibilityLabel="Terminal options"
          >
            <View>
              <GlassSurface isInteractive style={styles.circleGlass}>
                <Text style={styles.dots}>•••</Text>
              </GlassSurface>
              <View style={styles.liveDot} />
            </View>
          </Pressable>
        </View>

        {menuOpen && (
          <View style={styles.menuRow}>
            {onRefresh && (
              <Pressable
                style={styles.menuPill}
                onPress={() => {
                  setMenuOpen(false);
                  onRefresh();
                }}
              >
                <Text style={styles.menuPillText}>Refresh</Text>
              </Pressable>
            )}
            {onClear && (
              <Pressable
                style={styles.menuPill}
                onPress={() => {
                  setMenuOpen(false);
                  onClear();
                }}
              >
                <Text style={styles.menuPillText}>Clear</Text>
              </Pressable>
            )}
            <Pressable
              style={styles.menuPill}
              onPress={() => {
                setMenuOpen(false);
                onSendCommand('\x03');
              }}
            >
              <Text style={styles.menuPillText}>Ctrl+C</Text>
            </Pressable>
          </View>
        )}

        {/* Full-bleed Monospace Output */}
        <ScrollView
          ref={scrollRef}
          style={styles.outputScroll}
          contentContainerStyle={styles.outputContent}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: false })}
        >
          <Text style={styles.outputText} selectable>
            {output || `Connected to ${serverHost}\n❯ `}
          </Text>
          {busy && (
            <View style={styles.busyRow}>
              <ActivityIndicator size="small" color="#71717A" />
            </View>
          )}
        </ScrollView>

        {/* Hidden / Inline Prompt Bar */}
        <View style={styles.promptBar}>
          <Text style={styles.promptArrow}>❯</Text>
          <TextInput
            ref={inputRef}
            style={styles.promptInput}
            value={input}
            onChangeText={setInput}
            placeholder="Run command…"
            placeholderTextColor="#9CA3AF"
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="send"
            onSubmitEditing={submit}
          />
          {input.length > 0 && (
            <Pressable onPress={submit} style={styles.runBtn}>
              <Text style={styles.runBtnText}>↵</Text>
            </Pressable>
          )}
        </View>

        {/* Floating Liquid Glass Accessory Bar (matches screenshot) */}
        <View style={[styles.accessoryRow, { paddingBottom: Math.max(insets.bottom, 10) }]}>
          <GlassSurface isInteractive style={styles.pillGroup}>
            <Pressable style={styles.keyBtn} onPress={() => onSendCommand('\x1b')}>
              <Text style={styles.keyText}>esc</Text>
            </Pressable>
            <View style={styles.sep} />
            <Pressable
              style={[styles.keyBtn, ctrlActive && styles.keyActive]}
              onPress={() => setCtrlActive((v) => !v)}
            >
              <Text style={[styles.keyText, ctrlActive && styles.keyActiveText]}>ctrl ↕</Text>
            </Pressable>
            <View style={styles.sep} />
            <Pressable style={styles.keyBtn} onPress={() => setInput((p) => `${p}\t`)}>
              <Text style={styles.keyText}>tab</Text>
            </Pressable>
          </GlassSurface>

          <GlassSurface isInteractive style={styles.pillGroup}>
            {['~', '|', '/'].map((sym, idx) => (
              <React.Fragment key={sym}>
                {idx > 0 && <View style={styles.sep} />}
                <Pressable style={styles.keyBtn} onPress={() => setInput((p) => `${p}${sym}`)}>
                  <Text style={styles.keyText}>{sym}</Text>
                </Pressable>
              </React.Fragment>
            ))}
          </GlassSurface>

          <Pressable
            onPress={() => {
              if (inputRef.current?.isFocused()) Keyboard.dismiss();
              else inputRef.current?.focus();
            }}
          >
            <GlassSurface isInteractive style={styles.iconCircle}>
              <Text style={styles.keyText}>⌨</Text>
            </GlassSurface>
          </Pressable>

          {/* Circular D-Pad */}
          <GlassSurface isInteractive style={styles.dpad}>
            <Pressable style={styles.dpadUp} onPress={() => onSendCommand('\x1b[A')}>
              <Text style={styles.dpadGlyph}>⌃</Text>
            </Pressable>
            <View style={styles.dpadMid}>
              <Pressable style={styles.dpadSide} onPress={() => onSendCommand('\x1b[D')}>
                <Text style={styles.dpadGlyph}>‹</Text>
              </Pressable>
              <View style={styles.dpadCenter} />
              <Pressable style={styles.dpadSide} onPress={() => onSendCommand('\x1b[C')}>
                <Text style={styles.dpadGlyph}>›</Text>
              </Pressable>
            </View>
            <Pressable style={styles.dpadDown} onPress={() => onSendCommand('\x1b[B')}>
              <Text style={styles.dpadGlyph}>⌄</Text>
            </Pressable>
          </GlassSurface>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#F6F7FB',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  circleGlass: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
  },
  chevron: {
    fontSize: 28,
    lineHeight: 30,
    color: '#18181B',
    marginTop: -2,
  },
  dots: {
    fontSize: 13,
    letterSpacing: 1.5,
    color: '#18181B',
  },
  liveDot: {
    position: 'absolute',
    top: 3,
    right: 3,
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: '#22C55E',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  titleWrap: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  serverTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#18181B',
  },
  serverSub: {
    fontSize: 12.5,
    color: '#71717A',
    marginTop: 1,
  },
  menuRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    paddingHorizontal: 16,
    paddingBottom: 6,
  },
  menuPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#E5E7EB',
  },
  menuPillText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#18181B',
  },
  outputScroll: {
    flex: 1,
  },
  outputContent: {
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  outputText: {
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    fontSize: 13,
    lineHeight: 19,
    color: '#18181B',
  },
  busyRow: {
    alignItems: 'flex-start',
    paddingTop: 6,
  },
  promptBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 6,
    gap: 8,
  },
  promptArrow: {
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    fontSize: 15,
    fontWeight: '700',
    color: '#D97706',
  },
  promptInput: {
    flex: 1,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    fontSize: 14,
    color: '#18181B',
    paddingVertical: 4,
  },
  runBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#18181B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  runBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  accessoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingTop: 6,
    gap: 6,
  },
  pillGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 42,
    borderRadius: 21,
    paddingHorizontal: 4,
  },
  keyBtn: {
    paddingHorizontal: 9,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyActive: {
    backgroundColor: '#18181B',
  },
  keyText: {
    fontSize: 13.5,
    fontWeight: '500',
    color: '#18181B',
  },
  keyActiveText: {
    color: '#FFFFFF',
  },
  sep: {
    width: StyleSheet.hairlineWidth,
    height: 16,
    backgroundColor: 'rgba(0,0,0,0.12)',
  },
  iconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dpad: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dpadUp: {
    height: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dpadMid: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: 46,
    height: 20,
  },
  dpadSide: {
    width: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dpadCenter: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.16)',
  },
  dpadDown: {
    height: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dpadGlyph: {
    fontSize: 12,
    fontWeight: '600',
    color: '#52525B',
  },
});
