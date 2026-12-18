import AsyncStorage from '@react-native-async-storage/async-storage';
import { showActions } from '../components/action-sheet';
import React, { useCallback, useMemo, useState, useRef, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Platform,
  Share,
  Linking,
  Keyboard,
  NativeSyntheticEvent,
  NativeScrollEvent,
  TextInput,
} from 'react-native';
import {
  ARLEN_ICON_STROKE,
  ArlenArrowDownIcon,
  ArlenAttachIcon,
  ArlenCheckIcon,
  ArlenCopyIcon,
  ArlenDislikeIcon,
  ArlenFeedbackPairIcon,
  ArlenGhostChatIcon,
  ArlenLikeIcon,
  ArlenMoreIcon,
  ArlenPauseIcon,
  ArlenShareIcon,
  ArlenVolumeIcon,
  ArlenCameraIcon,
  ArlenSparkIcon,
  ArlenUserIcon,
  ArlenChatIcon,
  ArlenMicIcon,
  ArlenPhoneIcon,
  ArlenPlusIcon,
  ArlenSettingsIcon,
} from '../components/ArlenIcons';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { Image as ExpoImage } from 'expo-image';
import * as MediaLibrary from 'expo-media-library';
import { AttachGlassMenu, type AttachGlassMenuProps } from '../components/AttachGlassMenu';
import * as Clipboard from 'expo-clipboard';
import * as Speech from 'expo-speech';
import * as Haptics from 'expo-haptics';
import { SvgXml } from 'react-native-svg';
import { CONNECTOR_SVGS, type ConnectorId } from '../components/connectorLogos';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  Easing,
  FadeInUp,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { EvoTheme } from '../theme/tokens';
import { ChatSession } from '../components/LayeredSidebar';
import { EvolingoHeader } from '../components/EvolingoHeader';
import { EdgeBlurFade } from '../components/EdgeBlurFade';
import { ThinkingMark } from '../components/ThinkingMark';
import { Starburst } from '../components/Starburst';
import { useKeyboardHeight } from '../hooks/useKeyboardHeight';
import {
  LiquidGlassComposer,
  ComposerAttachment,
  ChatMode,
} from '../components/LiquidGlassComposer';
import { GlassSurface } from '../components/glass';
import {
  startDictation,
  type DictationController,
} from '../components/voiceDictation';

type MentionItem = {
  key: string;
  name: string;
  kind: 'connector' | 'skill' | 'person';
  typeLabel: string;
  connectorId?: ConnectorId;
};

const MENTION_CATALOG: MentionItem[] = [
  { key: 'github', name: 'GitHub', kind: 'connector', typeLabel: 'Plugin', connectorId: 'github' },
  { key: 'gmail', name: 'Gmail', kind: 'connector', typeLabel: 'Plugin', connectorId: 'gmail' },
  { key: 'google-calendar', name: 'Google Calendar', kind: 'connector', typeLabel: 'Plugin', connectorId: 'google-calendar' },
  { key: 'google-drive', name: 'Google Drive', kind: 'connector', typeLabel: 'Plugin', connectorId: 'google-drive' },
  { key: 'notion', name: 'Notion', kind: 'connector', typeLabel: 'Plugin', connectorId: 'notion' },
  { key: 'vercel', name: 'Vercel', kind: 'connector', typeLabel: 'Plugin', connectorId: 'vercel' },
  ...['better-ui', 'better-layout', 'better-typography', 'better-colors', 'better-motion', 'better-accessibility', 'better-writing', 'better-interface'].map(
    (name): MentionItem => ({ key: `skill-${name}`, name, kind: 'skill', typeLabel: 'Skill' })
  ),
];

interface ChatScreenProps {
  session: ChatSession;
  userName: string;
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  onOpenProfile: () => void;
  onSendMessage: (text: string, attachment?: ComposerAttachment | null) => void;
  onToggleAnonymous?: () => void;
  onNewChat: () => void;
  onClearChat: () => void;
  isStreaming: boolean;
  onStopStreaming: () => void;
  tabBarClearance: number;
  hapticsEnabled?: boolean;
  isActive?: boolean;
  onAttachOverlayChange?: (overlay: AttachGlassMenuProps | null) => void;
  onOpenCowork?: () => void;
  onSaveToLibrary?: (title: string, content: string) => void;
  resetToken?: number;
}

const TypingDots: React.FC = () => {
  const reducedMotion = useReducedMotion();
  const phase = useSharedValue(0);
  useEffect(() => {
    if (reducedMotion) return;
    phase.value = withRepeat(
      withTiming(1, { duration: 1200, easing: Easing.linear }),
      -1,
      false
    );
  }, [phase, reducedMotion]);
  const dot1 = useAnimatedStyle(() => {
    const x = phase.value;
    return { opacity: 0.3 + 0.7 * (x < 0.5 ? x * 2 : 2 - 2 * x) };
  });
  const dot2 = useAnimatedStyle(() => {
    const x = (phase.value + 0.33) % 1;
    return { opacity: 0.3 + 0.7 * (x < 0.5 ? x * 2 : 2 - 2 * x) };
  });
  const dot3 = useAnimatedStyle(() => {
    const x = (phase.value + 0.66) % 1;
    return { opacity: 0.3 + 0.7 * (x < 0.5 ? x * 2 : 2 - 2 * x) };
  });
  return (
    <View style={styles.typingDots}>
      <Animated.View style={[styles.typingDot, dot1]} />
      <Animated.View style={[styles.typingDot, dot2]} />
      <Animated.View style={[styles.typingDot, dot3]} />
    </View>
  );
};

function normalizeMessageText(raw: string): string {
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/([a-záéíóöőúüű])\.([A-ZÁÉÍÓÖŐÚÜŰ])/g, '$1. $2')
    .replace(/([!?])([A-ZÁÉÍÓÖŐÚÜŰa-záéíóöőúüű])/g, '$1 $2');
}

function plainUserText(raw: string): string {
  return normalizeMessageText(raw)
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/\*(.+?)\*/g, '$1')
    .replace(/~~(.+?)~~/g, '$1')
    .replace(/__(.+?)__/g, '$1')
    .replace(/`([^`\n]+)`/g, '$1')
    .replace(/^#{1,6}\s+/gm, '');
}

function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const pattern =
    /(\*\*(.+?)\*\*|\*(.+?)\*|~~(.+?)~~|`([^`]+)`|\$([^$]+)\$|\[([^\]]+)\]\((https?:[^)\s]+)\))/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = pattern.exec(text)) !== null) {
    if (m.index > last) nodes.push(text.slice(last, m.index));
    if (m[2] !== undefined) {
      nodes.push(
        <Text key={`${keyPrefix}-b${i++}`} style={mdStyles.bold}>{m[2]}</Text>
      );
    } else if (m[3] !== undefined) {
      nodes.push(
        <Text key={`${keyPrefix}-i${i++}`} style={mdStyles.italic}>{m[3]}</Text>
      );
    } else if (m[4] !== undefined) {
      nodes.push(
        <Text key={`${keyPrefix}-s${i++}`} style={mdStyles.strike}>{m[4]}</Text>
      );
    } else if (m[5] !== undefined) {
      nodes.push(
        <Text key={`${keyPrefix}-c${i++}`} style={mdStyles.code}>{m[5]}</Text>
      );
    } else if (m[6] !== undefined) {
      nodes.push(
        <Text key={`${keyPrefix}-m${i++}`} style={mdStyles.math}>{m[6]}</Text>
      );
    } else if (m[7] !== undefined && m[8] !== undefined) {
      const url = m[8];
      nodes.push(
        <Text
          key={`${keyPrefix}-l${i++}`}
          style={mdStyles.link}
          onPress={() => {
            void Linking.openURL(url).catch(() => {});
          }}
        >
          {m[7]}
        </Text>
      );
    }
    last = m.index + m[0].length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

const MarkdownBody: React.FC<{
  content: string;
  onCopyCode: (text: string) => void;
  onOpenCowork?: () => void;
}> = ({ content, onCopyCode, onOpenCowork }) => {
  const [wrapCode, setWrapCode] = useState(false);
  const [openTable, setOpenTable] = useState<string[][] | null>(null);
  const lines = content.split('\n');
  const blocks: React.ReactNode[] = [];
  let i = 0;
  let orderedCounter = 0;
  let key = 0;
  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim() || 'code';
      const body: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        body.push(lines[i]);
        i++;
      }
      i++;
      const codeText = body.join('\n');
      blocks.push(
        <View key={`code-${key++}`} style={mdStyles.codeBlock}>
          <View style={mdStyles.codeHeader}>
            <Text style={mdStyles.codeLang}>{lang}</Text>
            <View style={mdStyles.codeActions}>
              <TouchableOpacity
                onPress={() => setWrapCode((v) => !v)}
                hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
                accessibilityRole="button"
                accessibilityLabel="Toggle code wrap"
              >
                <Text style={mdStyles.codeActionText}>{wrapCode ? 'Unwrap' : 'Wrap'}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => onCopyCode(codeText)}
                hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
                accessibilityRole="button"
                accessibilityLabel="Copy code"
              >
                <Text style={mdStyles.codeActionText}>Copy</Text>
              </TouchableOpacity>
              {onOpenCowork && (
                <TouchableOpacity
                  onPress={onOpenCowork}
                  hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
                  accessibilityRole="button"
                  accessibilityLabel="Open in Cowork"
                >
                  <Text style={mdStyles.codeActionText}>Cowork</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
          {wrapCode ? (
            <Text style={mdStyles.codeText} selectable>{codeText}</Text>
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              <Text style={[mdStyles.codeText, mdStyles.codeTextNoWrap]} selectable>
                {codeText}
              </Text>
            </ScrollView>
          )}
        </View>
      );
      continue;
    }
    if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        const cells = lines[i].trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
        if (!cells.every((c) => /^:?-{2,}:?$/.test(c))) rows.push(cells);
        i++;
      }
      blocks.push(
        <TouchableOpacity
          key={`tbl-${key++}`}
          style={mdStyles.tableBox}
          onPress={() => setOpenTable(rows)}
          accessibilityRole="button"
          accessibilityLabel="Open table full screen"
        >
          {rows.map((row, r) => (
            <View key={r} style={mdStyles.tableRow}>
              {row.map((cell, c) => (
                <Text key={c} style={[mdStyles.tableCell, r === 0 && mdStyles.tableCellHead]} numberOfLines={2}>
                  {renderInline(cell, `t${key}-${r}-${c}`)}
                </Text>
              ))}
            </View>
          ))}
        </TouchableOpacity>
      );
      continue;
    }
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push(<View key={`hr-${key++}`} style={mdStyles.divider} />);
      i++;
      continue;
    }
    const headingMatch = trimmed.match(/^(#{1,6})\s+(.*)$/);
    if (headingMatch) {
      const level = Math.min(headingMatch[1].length, 3);
      blocks.push(
        <Text
          key={`h-${key}`}
          style={[mdStyles.heading, level === 1 && mdStyles.heading1, level === 3 && mdStyles.heading3]}
          selectable
        >
          {renderInline(headingMatch[2], `h-${key}`)}
        </Text>
      );
      key++;
      i++;
      continue;
    }
    if (trimmed.startsWith('>')) {
      blocks.push(
        <View key={`q-${key++}`} style={mdStyles.quote}>
          <Text style={mdStyles.quoteText} selectable>{renderInline(trimmed.replace(/^>\s?/, ''), `q-${key}`)}</Text>
        </View>
      );
      i++;
      continue;
    }
    const check = trimmed.match(/^- \[( |x|X)\]\s+(.*)$/);
    if (check) {
      blocks.push(
        <View key={`li-${key++}`} style={mdStyles.listRow}>
          <Text style={mdStyles.listMark}>{check[1].trim() ? '✓' : '○'}</Text>
          <Text style={[mdStyles.listText, check[1].trim() ? mdStyles.doneText : undefined]} selectable>
            {renderInline(check[2], `li-${key}`)}
          </Text>
        </View>
      );
      i++;
      continue;
    }
    if (/^[-*]\s+/.test(trimmed) || /^\d+\.\s+/.test(trimmed)) {
      const ordered = /^\d+\.\s+/.test(trimmed);
      if (ordered) {
        orderedCounter += 1;
      } else {
        orderedCounter = 0;
      }
      blocks.push(
        <View key={`li-${key++}`} style={mdStyles.listRow}>
          <Text style={mdStyles.listMark}>{ordered ? String(orderedCounter) : '•'}</Text>
          <Text style={mdStyles.listText} selectable>
            {renderInline(trimmed.replace(/^[-*]\s+/, '').replace(/^\d+\.\s+/, ''), `li-${key}`)}
          </Text>
        </View>
      );
      i++;
      continue;
    }
    if (trimmed) {
      blocks.push(
        <Text key={`p-${key++}`} style={mdStyles.paragraph} selectable>
          {renderInline(trimmed, `p-${key}`)}
        </Text>
      );
    }
    i++;
  }
  return (
    <View>
      {blocks}
      <Modal visible={openTable !== null} presentationStyle={Platform.OS === 'ios' ? 'pageSheet' : 'fullScreen'} animationType="slide" onRequestClose={() => setOpenTable(null)}>
        <View style={mdStyles.tableSheet}>
          <Text style={mdStyles.tableSheetTitle}>Table</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View>
              {(openTable ?? []).map((row, r) => (
                <View key={r} style={mdStyles.tableRow}>
                  {row.map((cell, c) => (
                    <Text key={c} style={[mdStyles.tableCell, r === 0 && mdStyles.tableCellHead]}>{cell}</Text>
                  ))}
                </View>
              ))}
            </View>
          </ScrollView>
          <View style={mdStyles.tableSheetActions}>
            <TouchableOpacity
              onPress={() => {
                const csv = (openTable ?? []).map((r) => r.join(',')).join('\n');
                if (typeof navigator !== 'undefined' && navigator.clipboard) navigator.clipboard.writeText(csv).catch(() => {});
              }}
              style={mdStyles.tableSheetBtn}
              accessibilityRole="button"
              accessibilityLabel="Copy table as CSV"
            >
              <Text style={mdStyles.tableSheetBtnText}>Copy CSV</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setOpenTable(null)} style={mdStyles.tableSheetBtn} accessibilityRole="button" accessibilityLabel="Close table">
              <Text style={mdStyles.tableSheetBtnText}>Done</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const mdStyles = StyleSheet.create({
  bold: { fontWeight: '600' },
  italic: { fontStyle: 'italic' },
  strike: { textDecorationLine: 'line-through' },
  link: { color: EvoTheme.colors.info, textDecorationLine: 'underline' },
  code: { fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }), fontSize: 13.5, backgroundColor: '#F3F3F5' },
  math: { fontStyle: 'italic' },
  divider: {
    height: StyleSheet.hairlineWidth, backgroundColor: EvoTheme.colors.line,
    marginVertical: 12, marginHorizontal: 2,
  },
  paragraph: {
    fontSize: 17.5, lineHeight: 27, color: EvoTheme.colors.ink,
    letterSpacing: -0.1, marginBottom: 14,
  },
  heading: { fontSize: 20, fontWeight: '700', color: EvoTheme.colors.ink, marginTop: 8, marginBottom: 10, lineHeight: 26 },
  heading1: { fontSize: 22, lineHeight: 28, marginTop: 12 },
  heading3: { fontSize: 18, lineHeight: 24, marginTop: 10, marginBottom: 8 },
  quote: { borderLeftWidth: 3, borderLeftColor: '#D1D1D6', paddingLeft: 12, marginBottom: 12 },
  quoteText: { fontSize: 15.5, lineHeight: 22, color: EvoTheme.colors.secondary, fontStyle: 'italic' },
  listRow: { flexDirection: 'row', gap: 8, marginBottom: 6, paddingRight: 4 },
  listMark: { fontSize: 16, color: EvoTheme.colors.ink, width: 22, textAlign: 'center', lineHeight: 26 },
  listText: { flex: 1, fontSize: 17.5, lineHeight: 26, color: EvoTheme.colors.ink },
  doneText: { color: EvoTheme.colors.secondary, textDecorationLine: 'line-through' },
  codeBlock: { backgroundColor: '#F6F6F8', borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, borderColor: EvoTheme.colors.line, marginBottom: 12, overflow: 'hidden' },
  codeHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: EvoTheme.colors.line },
  codeLang: { fontSize: 12, fontWeight: '600', color: EvoTheme.colors.secondary },
  codeActions: { flexDirection: 'row', gap: 14 },
  codeActionText: { fontSize: 12.5, fontWeight: '600', color: EvoTheme.colors.ink },
  codeText: { fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }), fontSize: 12.5, lineHeight: 18, color: EvoTheme.colors.ink, padding: 12 },
  codeTextNoWrap: { flexShrink: 0 },
  tableBox: { borderWidth: StyleSheet.hairlineWidth, borderColor: EvoTheme.colors.line, borderRadius: 12, marginBottom: 12, overflow: 'hidden' },
  tableRow: { flexDirection: 'row', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: EvoTheme.colors.line },
  tableCell: { flex: 1, fontSize: 12.5, color: EvoTheme.colors.ink, paddingHorizontal: 9, paddingVertical: 7 },
  tableCellHead: { fontWeight: '600', backgroundColor: '#F6F6F8' },
  tableSheet: { flex: 1, backgroundColor: '#FFFFFF', padding: 20, paddingTop: 28 },
  tableSheetTitle: { fontSize: 18, fontWeight: '600', color: EvoTheme.colors.ink, marginBottom: 14 },
  tableSheetActions: { flexDirection: 'row', gap: 10, marginTop: 18 },
  tableSheetBtn: { flex: 1, height: 48, borderRadius: 24, borderWidth: StyleSheet.hairlineWidth, borderColor: EvoTheme.colors.line, alignItems: 'center', justifyContent: 'center' },
  tableSheetBtnText: { fontSize: 15, fontWeight: '600', color: EvoTheme.colors.ink },
});

export const ChatScreen: React.FC<ChatScreenProps> = ({
  session,
  userName,
  sidebarOpen,
  onToggleSidebar,
  onOpenProfile,
  onSendMessage,
  onToggleAnonymous,
  onNewChat,
  onClearChat,
  isStreaming,
  onStopStreaming,
  tabBarClearance,
  hapticsEnabled = true,
  isActive = true,
  onAttachOverlayChange,
  onOpenCowork,
  onSaveToLibrary,
  resetToken = 0,
}) => {
  const insets = useSafeAreaInsets();
  const [draft, setDraft] = useState('');
  const [attachment, setAttachment] = useState<ComposerAttachment | null>(null);
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [latestPhotos, setLatestPhotos] = useState<Array<{ uri: string; name: string }>>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [likedIds, setLikedIds] = useState<Record<string, 'up' | 'down' | null>>({});
  const [expandedFeedbackIds, setExpandedFeedbackIds] = useState<Record<string, boolean>>({});
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [dictationHint, setDictationHint] = useState<string | null>(null);
  const [voiceMode, setVoiceMode] = useState(false);
  const [speakerOn, setSpeakerOn] = useState(true);
  const [voiceHint, setVoiceHint] = useState<string | null>(null);
  const recRef = useRef<DictationController | null>(null);
  const baseDraftRef = useRef('');
  const prevStreamingRef = useRef(false);
  const reducedMotion = useReducedMotion();
  const [activeMode, setActiveMode] = useState<ChatMode>('Tutor');
  const [showJump, setShowJump] = useState(false);
  const [modelLabel, setModelLabel] = useState('Auto');
  const [telemetryOn, setTelemetryOn] = useState(false);
  const isAnonymous = Boolean(session.anonymous);

  useEffect(() => {
    AsyncStorage.getItem('evolingo_chat_model').then((v) => { if (v) setModelLabel(v); }).catch(() => {});
    AsyncStorage.getItem('evolingo_telemetry').then((v) => setTelemetryOn(v === '1')).catch(() => {});
    return () => {
      recRef.current?.abort();
      recRef.current = null;
      Speech.stop().catch(() => {});
    };
  }, []);

  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const keyboardHeight = useKeyboardHeight();
  const composerKeyboardStyle = useAnimatedStyle(() => {
    const lift = Math.max(0, keyboardHeight.value - tabBarClearance + 8);
    return {
      transform: [{ translateY: -lift }],
    };
  });
  const isNearBottomRef = useRef(true);
  const prevMsgCountRef = useRef(session.messages.length);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';

    const showSub = Keyboard.addListener(showEvent, () => {
      if (isNearBottomRef.current) scrollRef.current?.scrollToEnd({ animated: false });
    });

    return () => {
      showSub.remove();
    };
  }, []);

  useEffect(() => {
    const countChanged = session.messages.length !== prevMsgCountRef.current;
    const lastMsg = session.messages[session.messages.length - 1];
    prevMsgCountRef.current = session.messages.length;

    if (countChanged) {
      if (lastMsg?.role === 'user' || isNearBottomRef.current) {
        setTimeout(() => {
          scrollRef.current?.scrollToEnd({ animated: true });
        }, 60);
      }
    }
  }, [session.messages]);

  // Keep the thinking row in view while a reply is on its way.
  useEffect(() => {
    if (!isStreaming) return;
    const t = setTimeout(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    }, 60);
    return () => clearTimeout(t);
  }, [isStreaming]);

  // Tab switch / re-tap: jump back to the latest activity at the bottom.
  useEffect(() => {
    if (resetToken > 0) {
      isNearBottomRef.current = true;
      const t = setTimeout(() => {
        scrollRef.current?.scrollToEnd({ animated: false });
      }, 80);
      return () => clearTimeout(t);
    }
  }, [resetToken]);

  const handleScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { layoutMeasurement, contentOffset, contentSize } = e.nativeEvent;
    const distanceFromBottom =
      contentSize.height - (layoutMeasurement.height + contentOffset.y);
    isNearBottomRef.current = distanceFromBottom < 120;
    setShowJump(distanceFromBottom > 600);
  };

  const handleSend = () => {
    const trimmed = draft.trim();
    if ((!trimmed && !attachment) || isStreaming) return;
    if (hapticsEnabled) {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    setShowAttachMenu(false);
    Keyboard.dismiss();
    onSendMessage(trimmed || `[Csatolmány: ${attachment?.name}]`, attachment);
    setDraft('');
    setAttachment(null);
    isNearBottomRef.current = true;
    setTimeout(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    }, 60);
  };

  const handleHeaderMenu = () => {
    showActions(session.title || 'Conversation', 'Choose an action:', [
      { text: 'New Conversation', onPress: onNewChat },
      {
        text: 'Share Conversation',
        onPress: () => {
          const transcript = session.messages
            .map((m) => `${m.role === 'user' ? 'Me' : 'Arlen'}: ${m.content}`)
            .join('\n\n');
          Share.share({ message: transcript || session.title });
        },
      },
      {
        text: 'Export as Markdown',
        onPress: () => {
          const md = `# ${session.title || 'Conversation'}\n\n${session.messages
            .map((m) => `${m.role === 'user' ? '## Me' : '## Arlen'}\n\n${m.content}`)
            .join('\n\n')}`;
          Share.share({ message: md }).catch(() => {});
        },
      },
      {
        text: 'Clear Messages',
        style: 'destructive',
        onPress: onClearChat,
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  // Load the newest photos for the attach pop-up's photo grid.
  const fetchLatestPhotos = useCallback(async () => {
    if (Platform.OS === 'web') return;
    try {
      let status = (await MediaLibrary.getPermissionsAsync()).status;
      if (status === MediaLibrary.PermissionStatus.UNDETERMINED) {
        status = (await MediaLibrary.requestPermissionsAsync()).status;
      }
      if (status !== MediaLibrary.PermissionStatus.GRANTED) return;
      const assets = await new MediaLibrary.Query()
        .eq(MediaLibrary.AssetField.MEDIA_TYPE, MediaLibrary.MediaType.IMAGE)
        .orderBy({ key: MediaLibrary.AssetField.CREATION_TIME, ascending: false })
        .limit(12)
        .exe();
      const photos = await Promise.all(
        assets.map(async (asset) => {
          const [uri, name] = await Promise.all([asset.getUri(), asset.getFilename()]);
          return { uri, name };
        })
      );
      setLatestPhotos(photos);
    } catch {
      // The photo grid is decorative: the actions still work without it.
    }
  }, []);

  // Composer `+`: toggle the floating attach overlay above the composer and tab bar.
  const handlePlusPress = useCallback(() => {
    setShowAttachMenu((open) => {
      if (!open) {
        Keyboard.dismiss();
        void fetchLatestPhotos();
      }
      return !open;
    });
  }, [fetchLatestPhotos]);

  const dismissAttachMenu = useCallback(() => {
    setShowAttachMenu(false);
  }, []);

  const pickFile = useCallback(async () => {
    setShowAttachMenu(false);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: '*/*',
        copyToCacheDirectory: false,
        multiple: false,
      });
      if (result.canceled) return;
      const asset = result.assets?.[0];
      if (asset) {
        setAttachment({
          id: `att-${Date.now()}`,
          name: asset.name,
          kind: asset.mimeType?.startsWith('image/') ? 'image' : 'file',
          uri: asset.uri,
        });
      }
    } catch {
      // Picker unavailable on this platform: leave the draft unchanged.
    }
  }, []);

  const pickFromCamera = useCallback(async () => {
    setShowAttachMenu(false);
    try {
      // Camera needs an explicit grant on native before launchCameraAsync.
      if (Platform.OS !== 'web') {
        let permission = await ImagePicker.getCameraPermissionsAsync();
        if (!permission.granted) {
          permission = await ImagePicker.requestCameraPermissionsAsync();
        }
        if (!permission.granted) {
          if (!permission.canAskAgain) {
            await Linking.openSettings().catch(() => {});
          }
          return;
        }
      }
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        quality: 0.8,
      });
      if (result.canceled) return;
      const asset = result.assets?.[0];
      if (asset) {
        setAttachment({
          id: `att-${Date.now()}`,
          name: asset.fileName || 'Camera photo',
          kind: 'image',
          uri: asset.uri,
        });
      }
    } catch {
      // Camera unavailable on this platform: leave the draft unchanged.
    }
  }, []);

  const pickFromPhotos = useCallback(async () => {
    setShowAttachMenu(false);
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.8,
      });
      if (result.canceled) return;
      const asset = result.assets?.[0];
      if (asset) {
        setAttachment({
          id: `att-${Date.now()}`,
          name: asset.fileName || 'Photo',
          kind: 'image',
          uri: asset.uri,
        });
      }
    } catch {
      // Library unavailable on this platform: leave the draft unchanged.
    }
  }, []);

  const attachPhoto = useCallback((photo: { uri: string; name: string }) => {
    setShowAttachMenu(false);
    setAttachment({
      id: `att-${Date.now()}`,
      name: photo.name || 'Photo',
      kind: 'image',
      uri: photo.uri,
    });
  }, []);

  const insertSkillToken = useCallback(() => {
    setShowAttachMenu(false);
    setDraft((prev) => (prev ? `${prev} @Skill ` : '@Skill '));
  }, []);

  useEffect(() => {
    if (sidebarOpen || !isActive) {
      setShowAttachMenu(false);
    }
  }, [isActive, sidebarOpen]);

  useEffect(() => {
    if (resetToken > 0) {
      setShowAttachMenu(false);
    }
  }, [resetToken]);

  const mentionMatch = useMemo(() => {
    const match = draft.match(/(?:^|\s)@([\p{L}\p{N}_-]*)$/u);
    return match
      ? { query: match[1] ?? '', index: draft.length - (match[1] ?? '').length - 1 }
      : null;
  }, [draft]);

  const mentionItems = useMemo<MentionItem[]>(() => {
    if (!mentionMatch) return [];
    const query = mentionMatch.query.toLowerCase();
    const persons: MentionItem[] = [
      { key: 'person-you', name: userName, kind: 'person', typeLabel: 'Person' },
      { key: 'person-arlen', name: 'Arlen', kind: 'person', typeLabel: 'Assistant' },
    ];
    return [...MENTION_CATALOG, ...persons]
      .filter((item) => item.name.toLowerCase().includes(query))
      .sort(
        (a, b) =>
          Number(b.name.toLowerCase().startsWith(query)) -
          Number(a.name.toLowerCase().startsWith(query))
      )
      .slice(0, 6);
  }, [mentionMatch, userName]);

  const applyMention = (item: MentionItem) => {
    if (!mentionMatch) return;
    setDraft(`${draft.slice(0, mentionMatch.index)}@${item.name} `);
  };

  const attachOverlayProps = useMemo<AttachGlassMenuProps | null>(() => {
    if (!showAttachMenu) return null;
    return {
      photos: latestPhotos,
      tabBarClearance,
      hapticsEnabled,
      onPhoto: attachPhoto,
      onCamera: pickFromCamera,
      onAllPhotos: pickFromPhotos,
      onFiles: pickFile,
      onSkills: insertSkillToken,
      onDismiss: dismissAttachMenu,
    };
  }, [
    attachPhoto,
    dismissAttachMenu,
    hapticsEnabled,
    insertSkillToken,
    latestPhotos,
    pickFile,
    pickFromCamera,
    pickFromPhotos,
    showAttachMenu,
    tabBarClearance,
  ]);

  useEffect(() => {
    onAttachOverlayChange?.(attachOverlayProps);
  }, [attachOverlayProps, onAttachOverlayChange]);

  useEffect(() => {
    return () => {
      onAttachOverlayChange?.(null);
    };
  }, [onAttachOverlayChange]);

  const stopDictation = useCallback(() => {
    recRef.current?.stop();
    recRef.current = null;
    setIsRecording(false);
  }, []);

  const cancelDictation = useCallback(() => {
    recRef.current?.abort();
    recRef.current = null;
    setDraft(baseDraftRef.current);
    setIsRecording(false);
    setDictationHint(null);
  }, []);

  const handleDictationToggle = useCallback(async () => {
    if (isRecording) {
      stopDictation();
      return;
    }
    Speech.stop().catch(() => {});
    setSpeakingId(null);
    const base = draft;
    baseDraftRef.current = base;
    const joinDraft = (text: string) =>
      base && text ? `${base.replace(/\s+$/, '')} ${text}` : base || text;
    setDictationHint(null);
    setIsRecording(true);
    const controller = await startDictation({
      onText: (text) => setDraft(joinDraft(text)),
      onError: (error) => {
        setDictationHint(
          error === 'not-allowed' || error === 'service-not-allowed'
            ? 'Microphone access was denied for dictation.'
            : 'Dictation is not available here.'
        );
      },
    });
    if (!controller) {
      setDictationHint('Dictation needs speech recognition on this device.');
      return;
    }
    recRef.current = controller;
  }, [draft, isRecording, stopDictation]);

  const handleSendRecording = useCallback(() => {
    stopDictation();
    handleSend();
  }, [stopDictation]);

  const enterVoiceMode = useCallback(() => {
    setVoiceMode(true);
    setVoiceHint(null);
    if (!isRecording) handleDictationToggle();
  }, [handleDictationToggle, isRecording]);

  const exitVoiceMode = useCallback(() => {
    stopDictation();
    Speech.stop().catch(() => {});
    setSpeakingId(null);
    setVoiceMode(false);
    setVoiceHint(null);
  }, [stopDictation]);

  // In voice chat, speak each finished assistant reply aloud, then listen again.
  useEffect(() => {
    const wasStreaming = prevStreamingRef.current;
    prevStreamingRef.current = isStreaming;
    if (!wasStreaming || isStreaming || !voiceMode || !speakerOn) return;
    const lastAssistant = [...session.messages].reverse().find((m) => m.role === 'assistant');
    const text = lastAssistant ? plainUserText(lastAssistant.content) : '';
    if (!text) return;
    stopDictation();
    Speech.stop().catch(() => {});
    setSpeakingId('voice-reply');
    const clear = () => setSpeakingId((prev) => (prev === 'voice-reply' ? null : prev));
    Speech.speak(text, { onDone: clear, onStopped: clear, onError: clear });
  }, [isStreaming, session.messages, speakerOn, stopDictation, voiceMode]);

  const handleCopy = (id: string, text: string) => {
    setCopiedId(id);
    Clipboard.setStringAsync(text).catch(() => {
      if (
        typeof navigator !== 'undefined' &&
        navigator.clipboard &&
        navigator.clipboard.writeText
      ) {
        navigator.clipboard.writeText(text).catch(() => {});
      }
    });
    setTimeout(() => {
      setCopiedId((prev) => (prev === id ? null : prev));
    }, 1800);
  };

  const handleSpeak = (id: string, text: string) => {
    if (speakingId === id) {
      Speech.stop().catch(() => {});
      setSpeakingId(null);
      return;
    }
    Speech.stop().catch(() => {});
    setSpeakingId(id);
    const clear = () => setSpeakingId((prev) => (prev === id ? null : prev));
    Speech.speak(plainUserText(text), {
      onDone: clear,
      onStopped: clear,
      onError: clear,
    });
  };

  const handleShare = async (text: string) => {
    try {
      await Share.share({ message: text });
    } catch {
      // ignore cancelled share
    }
  };

  const openMessageMenu = (msg: ChatSession['messages'][number]) => {
    showActions('Message actions', '', [
      { text: 'Copy response', onPress: () => handleCopy(msg.id, msg.content) },
      { text: 'Share response', onPress: () => void handleShare(msg.content) },
      {
        text: speakingId === msg.id ? 'Stop reading' : 'Read aloud',
        onPress: () => handleSpeak(msg.id, msg.content),
      },
      ...(onSaveToLibrary
        ? [
            {
              text: 'Save to library',
              onPress: () => onSaveToLibrary(msg.content.slice(0, 48), msg.content),
            },
          ]
        : []),
      { text: 'Cancel', style: 'cancel' as const },
    ]);
  };

  const toggleFeedback = (id: string, dir: 'up' | 'down') => {
    setLikedIds((prev) => ({
      ...prev,
      [id]: prev[id] === dir ? null : dir,
    }));
  };

  const pickModel = () => {
    showActions('Model', `Current: ${modelLabel}`, [
      ...['Auto', 'Fast', 'Reasoning', 'Coding'].map((name) => ({
        text: name === modelLabel ? `${name} ✓` : name,
        onPress: () => {
          setModelLabel(name);
          AsyncStorage.setItem('evolingo_chat_model', name).catch(() => {});
        },
      })),
      { text: 'Cancel', style: 'cancel' as const },
    ]);
  };

  const headerTop = Math.max(insets.top, 12);
  const headerTotalHeight = headerTop + 44;

  const shouldCenterEmpty = session.messages.length === 0;

  return (
    <View style={styles.container}>
      <View style={styles.keyboardArea}>
        <ScrollView
          ref={scrollRef}
          style={styles.scrollArea}
          contentContainerStyle={[
            shouldCenterEmpty ? styles.scrollContentCenter : styles.scrollContent,
            { paddingTop: headerTotalHeight + 16, paddingBottom: tabBarClearance + 140 },
          ]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
          bounces
          alwaysBounceVertical
          directionalLockEnabled
          onScroll={handleScroll}
          scrollEventThrottle={32}
          showsVerticalScrollIndicator={false}
        >
          {(() => {
            const messages = session.messages;
            if (messages.length === 0) {
              const hour = new Date().getHours();
              const greeting =
                hour < 12
                  ? 'Good morning'
                  : hour < 18
                  ? 'Good afternoon'
                  : 'Evening thoughts';
              return (
                <View style={styles.emptyState}>
                  <Starburst size={38} color="#C77D63" />
                  <Text style={styles.emptyGreeting}>{greeting}</Text>
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={onOpenProfile}
                    accessibilityRole="button"
                    accessibilityLabel="Free plan, upgrade"
                  >
                    <View style={styles.planPill}>
                      <Text style={styles.planText}>Free plan · </Text>
                      <Text style={styles.planUpgrade}>Upgrade</Text>
                    </View>
                  </TouchableOpacity>
                  <View style={styles.quickChips}>
                    <TouchableOpacity
                      style={styles.quickChip}
                      onPress={() => (onOpenCowork ? onOpenCowork() : onSendMessage('Start a coding task in Cowork'))}
                      accessibilityRole="button"
                      accessibilityLabel="New Cowork session"
                    >
                      <Text style={styles.quickChipText}>New Cowork</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.quickChip}
                      onPress={() => void pickFile()}
                      accessibilityRole="button"
                      accessibilityLabel="Analyze a file"
                    >
                      <Text style={styles.quickChipText}>Analyze File</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.quickChip}
                      onPress={() => setDraft('Quiz me with active recall: ')}
                      accessibilityRole="button"
                      accessibilityLabel="Study quiz"
                    >
                      <Text style={styles.quickChipText}>Study Quiz</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.quickChip}
                      onPress={handleDictationToggle}
                      accessibilityRole="button"
                      accessibilityLabel="Quick ask by voice"
                    >
                      <Text style={styles.quickChipText}>Quick Ask</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            }
            const lastAssistantIdx = messages.reduce(
              (acc, m, i) => (m.role === 'assistant' ? i : acc),
              -1
            );
            const lastUserIdx = messages.reduce(
              (acc, m, i) => (m.role === 'user' ? i : acc),
              -1
            );

            return messages.map((msg, msgIdx) => {
            const isUser = msg.role === 'user';
            const feedback = likedIds[msg.id];
            const isCopied = copiedId === msg.id;
            const isSpeaking = speakingId === msg.id;
            const isLatestAssistant = msgIdx === lastAssistantIdx;
            const isLatestUser = msgIdx === lastUserIdx;
            const formatted = normalizeMessageText(msg.content);
            const userFormatted = plainUserText(msg.content);
            const isAttachmentPlaceholder =
              Boolean(msg.attachmentName) &&
              userFormatted.trim() === `[Csatolmány: ${msg.attachmentName}]`;

            return (
              <View
                key={msg.id}
                style={[
                  styles.turnContainer,
                  isUser ? styles.userTurn : styles.assistantTurn,
                ]}
              >
                {isUser ? (
                  <Animated.View
                    entering={
                      isLatestUser && !reducedMotion
                        ? FadeInUp.springify().damping(18).stiffness(190).mass(0.9)
                        : undefined
                    }
                    style={styles.userBubble}
                  >
                    {msg.attachmentUri && msg.attachmentKind === 'image' ? (
                      <ExpoImage
                        source={{ uri: msg.attachmentUri }}
                        style={styles.userAttachmentPreview}
                        contentFit="cover"
                        accessibilityLabel={msg.attachmentName ?? 'Attached photo'}
                      />
                    ) : msg.attachmentName ? (
                      <View style={styles.userAttachmentTag}>
                        <ArlenAttachIcon size={13} color={EvoTheme.colors.secondary} strokeWidth={ARLEN_ICON_STROKE} />
                        <Text style={styles.userAttachmentTagText} numberOfLines={1}>
                          {msg.attachmentName}
                        </Text>
                      </View>
                    ) : null}
                    {!isAttachmentPlaceholder && (
                      <Text style={styles.userText} selectable>
                        {userFormatted}
                      </Text>
                    )}
                  </Animated.View>
                ) : (
                  <View style={styles.assistantBlock}>
                    <MarkdownBody
                      content={formatted}
                      onCopyCode={(text) => handleCopy(msg.id, text)}
                      onOpenCowork={onOpenCowork}
                    />

                    {/* Actions under every agent message, including errors */}
                    <View
                        style={styles.actionToolbar}
                        accessibilityRole="toolbar"
                      >
                      <TouchableOpacity
                        style={styles.actionTapTarget}
                        onPress={() => handleCopy(msg.id, msg.content)}
                        hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                        pressRetentionOffset={{ top: 18, bottom: 18, left: 18, right: 18 }}
                        accessibilityRole="button"
                        accessibilityLabel="Copy response"
                      >
                        {isCopied ? (
                          <ArlenCheckIcon size={21} color={EvoTheme.colors.ink} strokeWidth={ARLEN_ICON_STROKE} />
                        ) : (
                          <ArlenCopyIcon
                            size={21}
                            color="#48484A"
                            strokeWidth={ARLEN_ICON_STROKE}
                          />
                        )}
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.actionTapTarget}
                        onPress={() => toggleFeedback(msg.id, 'up')}
                        hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                        pressRetentionOffset={{ top: 18, bottom: 18, left: 18, right: 18 }}
                        accessibilityRole="button"
                        accessibilityLabel="Mark response helpful"
                        accessibilityState={{ selected: feedback === 'up' }}
                      >
                        <ArlenLikeIcon
                          size={20}
                          color={feedback === 'up' ? EvoTheme.colors.ink : '#48484A'}
                          strokeWidth={1.9}
                          filled={feedback === 'up'}
                        />
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.actionTapTarget}
                        onPress={() => toggleFeedback(msg.id, 'down')}
                        hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                        pressRetentionOffset={{ top: 18, bottom: 18, left: 18, right: 18 }}
                        accessibilityRole="button"
                        accessibilityLabel="Mark response not helpful"
                        accessibilityState={{ selected: feedback === 'down' }}
                      >
                        <ArlenDislikeIcon
                          size={20}
                          color={feedback === 'down' ? EvoTheme.colors.ink : '#48484A'}
                          strokeWidth={1.9}
                          filled={feedback === 'down'}
                        />
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.actionTapTarget}
                        onPress={() => handleSpeak(msg.id, msg.content)}
                        hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                        pressRetentionOffset={{ top: 18, bottom: 18, left: 18, right: 18 }}
                        accessibilityRole="button"
                        accessibilityLabel={isSpeaking ? 'Stop reading response' : 'Read response aloud'}
                      >
                        {isSpeaking ? (
                          <ArlenPauseIcon size={21} color={EvoTheme.colors.ink} strokeWidth={ARLEN_ICON_STROKE} />
                        ) : (
                          <ArlenVolumeIcon
                            size={21}
                            color="#48484A"
                            strokeWidth={ARLEN_ICON_STROKE}
                          />
                        )}
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.actionTapTarget}
                        onPress={() => handleShare(msg.content)}
                        hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                        pressRetentionOffset={{ top: 18, bottom: 18, left: 18, right: 18 }}
                        accessibilityRole="button"
                        accessibilityLabel="Share response"
                      >
                        <ArlenShareIcon size={21} color="#48484A" strokeWidth={ARLEN_ICON_STROKE} />
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.actionTapTarget}
                        onPress={() => openMessageMenu(msg)}
                        hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                        pressRetentionOffset={{ top: 18, bottom: 18, left: 18, right: 18 }}
                        accessibilityRole="button"
                        accessibilityLabel="More message actions"
                      >
                        <ArlenMoreIcon size={21} color="#48484A" strokeWidth={ARLEN_ICON_STROKE} />
                      </TouchableOpacity>
                    </View>
                    {isLatestAssistant && telemetryOn && (
                      <Text style={styles.telemetryText}>
                        ≈{Math.max(1, Math.round(msg.content.length / 4))} tokens
                      </Text>
                    )}
                  </View>
                )}
              </View>
            );
          });
          })()}

          {isStreaming && (
            <View
              style={styles.streamingRow}
              accessibilityLabel="Arlen is thinking"
              accessibilityRole="text"
            >
              <ThinkingMark size={36} />
              <Text style={styles.streamingText}>Thinking</Text>
              <TypingDots />
            </View>
          )}
        </ScrollView>

        <EdgeBlurFade
          edge="top"
          height={headerTotalHeight + 28}
          tint="#FFFFFF"
          intensity={40}
          solidFraction={headerTotalHeight / (headerTotalHeight + 28)}
          style={styles.topFadeLayer}
        />

        <View
          style={[styles.floatingHeader, { paddingTop: headerTop }]}
          pointerEvents="box-none"
        >
          <EvolingoHeader
            sidebarOpen={sidebarOpen}
            onToggleSidebar={onToggleSidebar}
            onAnonymousPress={onToggleAnonymous ? () => onToggleAnonymous() : undefined}
            isAnonymous={isAnonymous}
            onOpenProfile={onOpenProfile}
            userName={userName}
            title={isAnonymous ? 'Anonymous chat' : session.title}
            onTitlePress={session.messages.length > 0 ? handleHeaderMenu : undefined}
          />
        </View>

        <EdgeBlurFade
          edge="bottom"
          height={tabBarClearance + 78}
          tint="#FFFFFF"
          intensity={34}
          solidFraction={(tabBarClearance + 56) / (tabBarClearance + 78)}
          style={styles.bottomFadeLayer}
        />

        {showJump && (
          <View
            style={[styles.jumpDividerWrap, { bottom: tabBarClearance + 66 }]}
            pointerEvents="box-none"
          >
            <View style={styles.jumpDividerLine} />
            <TouchableOpacity
              style={styles.jumpCircle}
              hitSlop={10}
              onPress={() => {
                isNearBottomRef.current = true;
                setShowJump(false);
                scrollRef.current?.scrollToEnd({ animated: true });
              }}
              accessibilityRole="button"
              accessibilityLabel="Jump to bottom"
            >
              <ArlenArrowDownIcon size={17} color={EvoTheme.colors.ink} strokeWidth={ARLEN_ICON_STROKE} />
            </TouchableOpacity>
          </View>
        )}

        {draft.trim().startsWith('/') && (
          <View style={[styles.commandRow, { bottom: tabBarClearance + 68 }]}>
            {[
              { label: '/summarize', action: () => { setDraft(''); onSendMessage('Summarize our conversation so far in 5 bullets.'); } },
              { label: '/flashcards', action: () => { setDraft(''); onSendMessage('Turn our conversation into flashcards.'); } },
              { label: '/translate', action: () => setDraft('Translate to Hungarian: ') },
              { label: '/diff', action: () => (onOpenCowork ? onOpenCowork() : setDraft('/diff ')) },
              { label: '/clear', action: () => { setDraft(''); onClearChat(); } },
            ].map((cmd) => (
              <TouchableOpacity key={cmd.label} style={styles.commandChip} onPress={cmd.action} accessibilityRole="button" accessibilityLabel={`Run ${cmd.label}`}>
                <Text style={styles.commandChipText}>{cmd.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
        {/(^|\s)@\w*$/.test(draft) && !draft.trim().startsWith('/') && (
          <View style={[styles.commandRow, { bottom: tabBarClearance + 68 }]}>
            {['@File', '@Project', '@Cowork', '@Skill'].map((token) => (
              <TouchableOpacity
                key={token}
                style={styles.commandChip}
                onPress={() => setDraft((prev) => `${prev.replace(/@\w*$/, '')}${token} `)}
                accessibilityRole="button"
                accessibilityLabel={`Mention ${token}`}
              >
                <Text style={styles.commandChipText}>{token}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Bottom Floating Liquid Glass Composer */}
        <Animated.View
          style={[styles.composerWrapper, { bottom: tabBarClearance }, composerKeyboardStyle]}
        >
          {isAnonymous && (
            <View style={styles.anonymousChipRow}>
              <View style={styles.anonymousChip}>
                <ArlenGhostChatIcon size={14} color="#FFFFFF" strokeWidth={ARLEN_ICON_STROKE} filled pillColor="#111111" />
                <Text style={styles.anonymousChipText}>Anonymous · Not saved</Text>
              </View>
            </View>
          )}
{mentionItems.length > 0 && (
            <GlassSurface glassStyle="regular" style={styles.mentionCard}>
              <View style={styles.mentionList}>
                {mentionItems.map((item, itemIndex) => (
                  <TouchableOpacity
                    key={item.key}
                    style={[styles.mentionRow, itemIndex === 0 && styles.mentionRowFirst]}
                    onPress={() => applyMention(item)}
                    activeOpacity={0.7}
                    accessibilityRole="button"
                    accessibilityLabel={`Mention ${item.name}`}
                  >
                    <View style={styles.mentionTile}>
                      {item.kind === 'connector' && item.connectorId ? (
                        <SvgXml xml={CONNECTOR_SVGS[item.connectorId]} width={24} height={24} />
                      ) : item.kind === 'skill' ? (
                        <ArlenSparkIcon size={19} color={EvoTheme.colors.ink} strokeWidth={ARLEN_ICON_STROKE} />
                      ) : (
                        <ArlenUserIcon size={19} color={EvoTheme.colors.ink} strokeWidth={ARLEN_ICON_STROKE} />
                      )}
                    </View>
                    <Text style={styles.mentionName} numberOfLines={1}>
                      {item.name}
                    </Text>
                    <Text style={styles.mentionType}>{item.typeLabel}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </GlassSurface>
          )}

          {voiceMode ? (
            <View style={styles.voiceModeWrap}>
              <View style={styles.voicePillsRow}>
                <GlassSurface glassStyle="regular" isInteractive style={styles.voicePill}>
                  <TouchableOpacity
                    style={styles.voicePillInner}
                    onPress={() => setVoiceHint('Camera is not part of voice chat yet.')}
                    activeOpacity={0.7}
                    accessibilityRole="button"
                    accessibilityLabel="Camera"
                  >
                    <ArlenCameraIcon size={20} color={EvoTheme.colors.ink} strokeWidth={ARLEN_ICON_STROKE} />
                  </TouchableOpacity>
                </GlassSurface>
                <GlassSurface glassStyle="regular" isInteractive style={styles.voicePill}>
                  <TouchableOpacity
                    style={styles.voicePillInner}
                    onPress={() => {
                      const next = !speakerOn;
                      setSpeakerOn(next);
                      if (!next) {
                        Speech.stop().catch(() => {});
                        setSpeakingId(null);
                      }
                    }}
                    activeOpacity={0.7}
                    accessibilityRole="button"
                    accessibilityLabel={speakerOn ? 'Mute spoken replies' : 'Unmute spoken replies'}
                    accessibilityState={{ selected: speakerOn }}
                  >
                    <ArlenVolumeIcon
                      size={20}
                      color={speakerOn ? EvoTheme.colors.ink : EvoTheme.colors.secondary}
                      strokeWidth={ARLEN_ICON_STROKE}
                    />
                  </TouchableOpacity>
                </GlassSurface>
                <GlassSurface glassStyle="regular" isInteractive style={styles.voicePill}>
                  <TouchableOpacity
                    style={styles.voicePillInner}
                    onPress={handleDictationToggle}
                    activeOpacity={0.7}
                    accessibilityRole="button"
                    accessibilityLabel={isRecording ? 'Stop listening' : 'Start listening'}
                    accessibilityState={{ selected: isRecording }}
                  >
                    <ArlenMicIcon
                      size={20}
                      color={isRecording ? EvoTheme.colors.danger : EvoTheme.colors.ink}
                      strokeWidth={ARLEN_ICON_STROKE}
                    />
                    {isRecording && (
                      <View style={styles.voiceMicDots}>
                        <View style={styles.voiceMicDot} />
                        <View style={styles.voiceMicDot} />
                        <View style={styles.voiceMicDot} />
                      </View>
                    )}
                  </TouchableOpacity>
                </GlassSurface>
                <GlassSurface glassStyle="regular" isInteractive style={styles.voicePill}>
                  <TouchableOpacity
                    style={styles.voicePillInner}
                    onPress={() => {
                      const modes: ChatMode[] = ['Tutor', 'Fast', 'Plan', 'Auto'];
                      const next = modes[(modes.indexOf(activeMode) + 1) % modes.length];
                      setActiveMode(next);
                      setVoiceHint(`Mode: ${next}`);
                    }}
                    activeOpacity={0.7}
                    accessibilityRole="button"
                    accessibilityLabel={`Voice settings, mode ${activeMode}`}
                  >
                    <ArlenSettingsIcon size={20} color={EvoTheme.colors.ink} strokeWidth={ARLEN_ICON_STROKE} />
                    <View style={styles.voiceBadge}>
                      <ArlenChatIcon size={11} color={EvoTheme.colors.ink} strokeWidth={2.2} filled pillColor="#FFFFFF" />
                    </View>
                  </TouchableOpacity>
                </GlassSurface>
              </View>
              {(voiceHint || dictationHint) && (
                <Text style={styles.voiceHintText}>{voiceHint || dictationHint}</Text>
              )}
              <View style={styles.voiceBottomRow}>
                <GlassSurface glassStyle="regular" style={styles.voiceComposerPill}>
                  <View style={styles.voiceComposerRow}>
                    <TouchableOpacity
                      style={styles.voicePlusBtn}
                      onPress={handlePlusPress}
                      activeOpacity={0.7}
                      accessibilityRole="button"
                      accessibilityLabel="Add attachment or action"
                    >
                      <ArlenPlusIcon size={20} color={EvoTheme.colors.ink} strokeWidth={ARLEN_ICON_STROKE} />
                    </TouchableOpacity>
                    <TextInput
                      value={draft}
                      onChangeText={setDraft}
                      placeholder="Ask anything (AI Agent)"
                      placeholderTextColor="#8E8E93"
                      style={styles.voiceInput}
                      returnKeyType="send"
                      onSubmitEditing={handleSend}
                      accessibilityLabel="Ask anything (AI Agent)"
                    />
                  </View>
                </GlassSurface>
                <TouchableOpacity
                  style={styles.voiceEndBtn}
                  onPress={exitVoiceMode}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityLabel="End voice chat"
                >
                  <View style={styles.voiceEndIcon}>
                    <ArlenPhoneIcon size={20} color="#FFFFFF" strokeWidth={2} />
                  </View>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <>
          <LiquidGlassComposer
            value={draft}
            onChangeText={setDraft}
            onSend={handleSend}
            placeholder="Ask anything"
            isStreaming={isStreaming}
            onStopStreaming={onStopStreaming}
            onPressPlus={handlePlusPress}
            onPressMic={handleDictationToggle}
            onPressVoiceMode={enterVoiceMode}
            onCancelRecording={cancelDictation}
            onSendRecording={handleSendRecording}
            recordingHint={dictationHint}
            attachment={attachment}
            onRemoveAttachment={() => setAttachment(null)}
            isRecording={isRecording}
            activeMode={activeMode}
            onChangeMode={setActiveMode}
          />
            </>
          )}
        </Animated.View>

        {!onAttachOverlayChange && attachOverlayProps && (
          <AttachGlassMenu {...attachOverlayProps} />
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: EvoTheme.colors.canvas,
  },
  keyboardArea: {
    flex: 1,
    position: 'relative',
  },
  floatingHeader: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 20,
  },
  topFadeLayer: {
    zIndex: 10,
  },
  bottomFadeLayer: {
    zIndex: 10,
  },
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
  },
  scrollContentCenter: {
    flexGrow: 1,
    paddingHorizontal: 14,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 28,
    paddingBottom: 24,
  },
  emptyGreeting: {
    fontSize: 23,
    lineHeight: 28,
    fontWeight: '400',
    color: '#262626',
    letterSpacing: -0.35,
    marginTop: 18,
    marginBottom: 38,
  },
  planPill: {
    height: 34,
    paddingHorizontal: 16,
    borderRadius: 999,
    backgroundColor: '#F6F6F6',
    flexDirection: 'row',
    alignItems: 'center',
  },
  planText: {
    fontSize: 13.5,
    fontWeight: '400',
    color: '#6E6E73',
  },
  planUpgrade: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#141414',
  },
  turnContainer: {
    marginBottom: EvoTheme.spacing.turn,
  },
  userTurn: {
    alignItems: 'flex-end',
  },
  assistantTurn: {
    alignItems: 'flex-start',
  },
  userBubble: {
    maxWidth: '92%',
    backgroundColor: '#F3F3F5',
    borderRadius: 20,
    paddingVertical: 9,
    paddingHorizontal: 14,
  },
  userAttachmentPreview: {
    width: 200,
    height: 150,
    borderRadius: 14,
    borderCurve: 'continuous',
    marginBottom: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(0, 0, 0, 0.10)',
    backgroundColor: '#E9E9EE',
  },
  userAttachmentTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 4,
  },
  userAttachmentTagText: {
    fontSize: 12.5,
    fontWeight: '500',
    color: EvoTheme.colors.secondary,
    flexShrink: 1,
  },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: EvoTheme.colors.line,
    marginTop: 12,
  },
  retryButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: EvoTheme.colors.ink,
  },
  userText: {
    fontSize: 16,
    fontWeight: '400',
    lineHeight: 23,
    color: EvoTheme.colors.ink,
  },
  assistantBlock: {
    width: '100%',
    paddingRight: 2,
  },
  assistantText: {
    fontSize: EvoTheme.typography.assistantText,
    fontWeight: '400',
    lineHeight: EvoTheme.typography.lineHeight,
    color: EvoTheme.colors.ink,
    letterSpacing: -0.1,
  },
  paragraphSpacing: {
    marginBottom: 12,
  },
  actionToolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
    marginLeft: -8,
    gap: 4,
    flexWrap: 'wrap',
  },
  actionTapTarget: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  streamingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
  },
  streamingDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#6E6E73',
  },
  typingDots: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  typingDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#6E6E73' },
  streamingText: {
    fontSize: 14,
    fontWeight: '400',
    color: '#6E6E73',
  },
  composerWrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 16,
    paddingTop: 4,
    backgroundColor: 'transparent',
    zIndex: 20,
  },
  anonymousChipRow: {
    alignItems: 'center',
    marginBottom: 8,
  },
  anonymousChip: {
    height: 28,
    paddingHorizontal: 12,
    borderRadius: 14,
    backgroundColor: '#111111',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  anonymousChipText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  modelRow: {
    flexDirection: 'row', alignItems: 'center', gap: 9,
    paddingHorizontal: 16, paddingTop: 8, paddingBottom: 2,
  },
  modelPill: {
    flexDirection: 'row', alignItems: 'center', gap: 5, height: 32, paddingHorizontal: 12,
    borderRadius: 16, backgroundColor: '#F6F6F8', borderWidth: StyleSheet.hairlineWidth,
    borderColor: EvoTheme.colors.line,
  },
  modelPillText: { fontSize: 13, fontWeight: '600', color: EvoTheme.colors.ink },
  modelPillChevron: { fontSize: 13, color: EvoTheme.colors.secondary },
  privatePillOn: { backgroundColor: EvoTheme.colors.ink, borderColor: EvoTheme.colors.ink },
  privatePillTextOn: { color: '#FFFFFF' },
  privateNote: { fontSize: 12, color: EvoTheme.colors.secondary },
  quickChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 9, marginTop: 22, justifyContent: 'center', paddingHorizontal: 20 },
  quickChip: {
    minHeight: 40, paddingHorizontal: 16, borderRadius: 16, backgroundColor: '#FFFFFF',
    borderWidth: 1, borderColor: EvoTheme.colors.line, justifyContent: 'center',
  },
  quickChipText: { fontSize: 13.5, fontWeight: '600', color: EvoTheme.colors.ink },
  followUpRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  followUpChip: {
    minHeight: 38, paddingHorizontal: 14, borderRadius: 16, backgroundColor: '#F6F6F6',
    borderWidth: 1, borderColor: EvoTheme.colors.line, justifyContent: 'center',
  },
  followUpText: { fontSize: 13, fontWeight: '500', color: EvoTheme.colors.ink },
  telemetryText: { fontSize: 11.5, color: EvoTheme.colors.tertiary, marginTop: 6 },
  jumpDividerWrap: {
    position: 'absolute', left: 0, right: 0, height: 44, zIndex: 18,
    alignItems: 'center', justifyContent: 'center',
  },
  jumpDividerLine: {
    position: 'absolute', left: 16, right: 16, top: 22,
    height: StyleSheet.hairlineWidth, backgroundColor: EvoTheme.colors.line,
  },
  jumpCircle: {
    width: 36, height: 36, borderRadius: 18, backgroundColor: '#FFFFFF',
    borderWidth: StyleSheet.hairlineWidth, borderColor: EvoTheme.colors.line,
    alignItems: 'center', justifyContent: 'center',
    shadowColor: '#000000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08, shadowRadius: 8, elevation: 3,
  },
  commandRow: {
    position: 'absolute', left: 0, right: 0, bottom: 78, zIndex: 18,
    flexDirection: 'row', flexWrap: 'wrap', gap: 8,
    paddingHorizontal: 16, paddingBottom: 8, backgroundColor: 'transparent',
  },
  commandChip: {
    height: 34, paddingHorizontal: 12, borderRadius: 17, backgroundColor: '#FFFFFF',
    borderWidth: StyleSheet.hairlineWidth, borderColor: EvoTheme.colors.line, justifyContent: 'center',
  },
  commandChipText: { fontSize: 13, fontWeight: '600', color: EvoTheme.colors.ink },

  voiceModeWrap: { gap: 10 },
  voicePillsRow: { flexDirection: 'row', gap: 10 },
  voicePill: { flex: 1, height: 52, borderRadius: 999, overflow: 'hidden' },
  voicePillInner: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  voiceMicDots: { flexDirection: 'row', gap: 3, marginTop: 2 },
  voiceMicDot: { width: 4, height: 4, borderRadius: 2, backgroundColor: '#111111' },
  voiceBadge: {
    position: 'absolute',
    top: 7,
    right: 12,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  voiceHintText: { fontSize: 13, color: EvoTheme.colors.secondary, textAlign: 'center' },
  voiceBottomRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  voiceComposerPill: { flex: 1, height: 54, borderRadius: 999, overflow: 'hidden' },
  voiceComposerRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 8,
    height: '100%',
  },
  voicePlusBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(240, 240, 243, 0.9)',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  voiceInput: { flex: 1, minWidth: 0, fontSize: 16, color: EvoTheme.colors.ink, height: '100%' },
  voiceEndBtn: {
    width: 96,
    height: 52,
    borderRadius: 999,
    backgroundColor: '#E85D5D',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  voiceEndIcon: { transform: [{ rotate: '135deg' }] },
  mentionCard: { borderRadius: 24, overflow: 'hidden', marginBottom: 10 },
  mentionList: { padding: 6, gap: 2 },
  mentionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 52,
    paddingHorizontal: 12,
    borderRadius: 18,
  },
  mentionRowFirst: { backgroundColor: EvoTheme.colors.surface },
  mentionTile: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  mentionName: { flex: 1, minWidth: 0, fontSize: 16, fontWeight: '600', color: EvoTheme.colors.ink },
  mentionType: { fontSize: 14, color: EvoTheme.colors.secondary, flexShrink: 0 },
});
