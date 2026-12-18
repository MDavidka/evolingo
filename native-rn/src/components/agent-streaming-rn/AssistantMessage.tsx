import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Platform,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { WorkingStatus } from './WorkingStatus';
import { getAgentTheme, ThemeMode } from './theme';

export interface AssistantMessageProps {
  markdown: string;
  status: 'streaming' | 'done';
  theme?: ThemeMode;
  showStreamingStatus?: boolean;
  onCopyCode?: (code: string) => void;
  onCopyMessage?: (markdown: string) => void;
  onRegenerate?: () => void;
  style?: StyleProp<ViewStyle>;
}

type Block =
  | { type: 'heading'; level: 1 | 2 | 3; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'list'; ordered: boolean; items: Array<{ bullet: string; text: string }> }
  | { type: 'code'; lang: string; code: string };

function parseMarkdownBlocks(input: string): Block[] {
  const blocks: Block[] = [];
  const segments = input.split(/```/);

  segments.forEach((seg, idx) => {
    if (idx % 2 === 1) {
      const nlIdx = seg.indexOf('\n');
      const lang = (nlIdx >= 0 ? seg.slice(0, nlIdx) : seg).trim() || 'text';
      const code = (nlIdx >= 0 ? seg.slice(nlIdx + 1) : '').replace(/\n$/, '');
      blocks.push({ type: 'code', lang, code });
      return;
    }

    const lines = seg.split('\n');
    let paraLines: string[] = [];
    let listItems: Array<{ bullet: string; text: string }> = [];
    let listOrdered = false;

    const flushPara = () => {
      const text = paraLines.join('\n').trim();
      if (text) blocks.push({ type: 'paragraph', text });
      paraLines = [];
    };

    const flushList = () => {
      if (listItems.length > 0) {
        blocks.push({ type: 'list', ordered: listOrdered, items: listItems });
        listItems = [];
      }
    };

    for (const rawLine of lines) {
      const trimmed = rawLine.trim();
      if (!trimmed) {
        flushPara();
        flushList();
        continue;
      }

      const headingMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
      if (headingMatch) {
        flushPara();
        flushList();
        const level = headingMatch[1].length as 1 | 2 | 3;
        blocks.push({ type: 'heading', level, text: headingMatch[2] });
        continue;
      }

      const orderedMatch = trimmed.match(/^(\d+\.)\s+(.+)$/);
      if (orderedMatch) {
        flushPara();
        if (listItems.length > 0 && !listOrdered) flushList();
        listOrdered = true;
        listItems.push({ bullet: orderedMatch[1], text: orderedMatch[2] });
        continue;
      }

      const bulletMatch = trimmed.match(/^[-*•]\s+(.+)$/);
      if (bulletMatch) {
        flushPara();
        if (listItems.length > 0 && listOrdered) flushList();
        listOrdered = false;
        listItems.push({ bullet: '•', text: bulletMatch[1] });
        continue;
      }

      flushList();
      paraLines.push(trimmed);
    }

    flushPara();
    flushList();
  });

  return blocks;
}

/** High-craft ChatGPT/Codex markdown message renderer (streaming + done, zero icons) */
export const AssistantMessage: React.FC<AssistantMessageProps> = React.memo(
  ({
    markdown,
    status,
    theme = 'light',
    showStreamingStatus,
    onCopyCode,
    onCopyMessage,
    onRegenerate,
    style,
  }) => {
    const t = getAgentTheme(theme);
    const reducedMotion = useReducedMotion();
    const isStreaming = status === 'streaming';
    const cursor = useRef(new Animated.Value(1)).current;
    const [copiedKey, setCopiedKey] = useState<string | null>(null);
    const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const useNative = Platform.OS !== 'web';

    useEffect(() => {
      if (!isStreaming || reducedMotion) {
        cursor.stopAnimation();
        cursor.setValue(1);
        return;
      }
      const loop = Animated.loop(
        Animated.sequence([
          Animated.timing(cursor, { toValue: 0.25, duration: 480, useNativeDriver: useNative }),
          Animated.timing(cursor, { toValue: 1, duration: 480, useNativeDriver: useNative }),
        ])
      );
      loop.start();
      return () => loop.stop();
    }, [isStreaming, cursor, reducedMotion, useNative]);

    useEffect(() => {
      return () => {
        if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      };
    }, []);

    const markCopied = (key: string) => {
      setCopiedKey(key);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopiedKey(null), 1600);
    };

    const blocks = useMemo(() => parseMarkdownBlocks(markdown), [markdown]);

    const renderInline = (text: string, showCursor: boolean) => {
      const parts = text.split(/(\[[^\]]+\]\([^)]+\)|\*\*[^*\n]+\*\*|\*[^*\n]+\*|`[^`\n]+`)/g);
      return (
        <>
          {parts.map((part, i) => {
            if (!part) return null;
            if (part.startsWith('[') && part.includes('](') && part.endsWith(')')) {
              const splitIdx = part.indexOf('](');
              const label = part.slice(1, splitIdx).replace(/`/g, '');
              return (
                <Text key={i} style={[styles.linkText, { color: t.text }]}>
                  {label}
                </Text>
              );
            }
            if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
              return (
                <Text key={i} style={{ fontWeight: '600', color: t.text }}>
                  {part.slice(2, -2)}
                </Text>
              );
            }
            if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
              return (
                <Text key={i} style={{ fontStyle: 'italic', color: t.text }}>
                  {part.slice(1, -1)}
                </Text>
              );
            }
            if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
              return (
                <Text
                  key={i}
                  style={[styles.inlineCode, { backgroundColor: t.surfaceElevated, color: t.text }]}
                >
                  {part.slice(1, -1)}
                </Text>
              );
            }
            return part;
          })}
          {showCursor ? (
            <Animated.Text
              style={[styles.cursorGlyph, { color: t.text, opacity: reducedMotion ? 1 : cursor }]}
            >
              {' ●'}
            </Animated.Text>
          ) : null}
        </>
      );
    };

    const shouldShowWorking = isStreaming && (showStreamingStatus ?? !markdown.trim());

    return (
      <View style={[styles.container, style]}>
        {shouldShowWorking ? (
          <WorkingStatus status="active" theme={theme} style={styles.statusGap} />
        ) : null}

        {blocks.map((block, index) => {
          const isLast = index === blocks.length - 1;
          if (block.type === 'heading') {
            const headingStyle =
              block.level === 1
                ? styles.heading1
                : block.level === 2
                  ? styles.heading2
                  : styles.heading3;
            return (
              <Text key={index} style={[headingStyle, { color: t.text }]} selectable>
                {renderInline(block.text, isStreaming && isLast)}
              </Text>
            );
          }

          if (block.type === 'list') {
            return (
              <View key={index} style={styles.list}>
                {block.items.map((item, idx) => (
                  <View key={idx} style={styles.listRow}>
                    <Text
                      style={[
                        block.ordered ? styles.orderedBullet : styles.bullet,
                        { color: block.ordered ? t.text : t.subtle },
                      ]}
                    >
                      {item.bullet}
                    </Text>
                    <Text style={[styles.body, styles.flex1, { color: t.text }]} selectable>
                      {renderInline(item.text, isStreaming && isLast && idx === block.items.length - 1)}
                    </Text>
                  </View>
                ))}
              </View>
            );
          }

          if (block.type === 'code') {
            const codeKey = `code-${index}`;
            const isCodeCopied = copiedKey === codeKey;
            return (
              <View
                key={index}
                style={[styles.codeCard, { backgroundColor: t.surface, borderColor: t.border }]}
              >
                <View style={[styles.codeHeader, { borderBottomColor: t.border }]}>
                  <Text style={[styles.codeLang, { color: t.subtle }]}>{block.lang}</Text>
                  {onCopyCode ? (
                    <Pressable
                      onPress={() => {
                        onCopyCode(block.code);
                        markCopied(codeKey);
                      }}
                      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                      accessibilityRole="button"
                      accessibilityLabel={`Copy ${block.lang} code`}
                      style={({ pressed }) => [styles.codeCopyBtn, pressed && styles.pressed]}
                    >
                      <Text
                        style={[
                          styles.actionText,
                          { color: isCodeCopied ? t.diffAddText : t.muted },
                        ]}
                      >
                        {isCodeCopied ? 'Copied' : 'Copy'}
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <Text style={[styles.codeBody, { color: t.text }]} selectable>
                    {block.code}
                  </Text>
                </ScrollView>
              </View>
            );
          }

          return (
            <Text key={index} style={[styles.body, styles.paraGap, { color: t.text }]} selectable>
              {renderInline(block.text, isStreaming && isLast)}
            </Text>
          );
        })}

        {!isStreaming && markdown.trim() && (onCopyMessage || onRegenerate) ? (
          <View style={styles.footer}>
            {onCopyMessage ? (
              <Pressable
                onPress={() => {
                  onCopyMessage(markdown);
                  markCopied('message');
                }}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                accessibilityRole="button"
                accessibilityLabel="Copy response"
                style={({ pressed }) => [styles.footerBtn, pressed && styles.pressed]}
              >
                <Text
                  style={[
                    styles.actionText,
                    { color: copiedKey === 'message' ? t.diffAddText : t.muted },
                  ]}
                >
                  {copiedKey === 'message' ? 'Copied' : 'Copy'}
                </Text>
              </Pressable>
            ) : null}
            {onRegenerate ? (
              <Pressable
                onPress={onRegenerate}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                accessibilityRole="button"
                accessibilityLabel="Regenerate response"
                style={({ pressed }) => [styles.footerBtn, pressed && styles.pressed]}
              >
                <Text style={[styles.actionText, { color: t.muted }]}>Regenerate</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </View>
    );
  }
);

AssistantMessage.displayName = 'AssistantMessage';

const mono = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' });

const styles = StyleSheet.create({
  container: { width: '100%' },
  statusGap: { marginBottom: 8 },
  heading1: {
    fontSize: 19,
    lineHeight: 25,
    fontWeight: '700',
    letterSpacing: -0.3,
    marginTop: 6,
    marginBottom: 6,
  },
  heading2: {
    fontSize: 17,
    lineHeight: 23,
    fontWeight: '600',
    letterSpacing: -0.25,
    marginTop: 4,
    marginBottom: 5,
  },
  heading3: {
    fontSize: 15.5,
    lineHeight: 22,
    fontWeight: '600',
    letterSpacing: -0.2,
    marginTop: 2,
    marginBottom: 4,
  },
  body: { fontSize: 15.5, lineHeight: 25, fontWeight: '400', letterSpacing: -0.15 },
  paraGap: { marginBottom: 10 },
  list: { gap: 6, marginBottom: 10 },
  listRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingLeft: 4 },
  bullet: { fontSize: 15.5, lineHeight: 25, minWidth: 12 },
  orderedBullet: { fontSize: 15.5, lineHeight: 25, fontWeight: '500', minWidth: 18 },
  flex1: { flex: 1, minWidth: 0 },
  linkText: { fontWeight: '500', textDecorationLine: 'underline' },
  inlineCode: { fontFamily: mono, fontSize: 13, paddingHorizontal: 5, borderRadius: 4 },
  codeCard: {
    borderRadius: 12,
    borderCurve: 'continuous',
    borderWidth: 1,
    overflow: 'hidden',
    marginVertical: 8,
  },
  codeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderBottomWidth: 1,
  },
  codeLang: { fontFamily: mono, fontSize: 11.5 },
  codeCopyBtn: { minHeight: 30, justifyContent: 'center', paddingHorizontal: 4 },
  codeBody: { fontFamily: mono, fontSize: 12.5, lineHeight: 20, padding: 12 },
  cursorGlyph: { fontSize: 10 },
  footer: { flexDirection: 'row', gap: 16, marginTop: 4 },
  footerBtn: { minHeight: 36, justifyContent: 'center' },
  pressed: { opacity: 0.6 },
  actionText: { fontSize: 12.5, fontWeight: '500' },
});
