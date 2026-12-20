import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Clipboard from '../native/clipboard';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { launchImageLibraryAsync } from '../native/imagePicker';
import { OrbConnectionsSheet } from '../components/OrbConnectionsSheet';
import { OrbFullTerminalModal } from '../components/OrbFullTerminalModal';
import Animated, {
  FadeIn,
  FadeInDown,
  SlideInDown,
  useAnimatedStyle,
  useReducedMotion,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';
import {
  activateServer,
  clearOrbSessions,
  deleteOrbSession,
  deleteServer,
  fetchCoderAccounts,
  fetchCoderSettings,
  fetchHealth,
  fetchOrbState,
  pollCoderInstall,
  runTerminal,
  saveCoderSettings,
  selectActiveCoder,
  startCoderInstall,
  streamOrbCoderRun,
  verifyAndAddServer,
  type CoderAccount,
  type CoderInstallJob,
  type CoderSettings,
  type HealthResponse,
  type OrbBackendState,
  type OrbCoderRecord,
  type OrbRunSnapshot,
  type OrbServerRecord,
  type OrbSessionRecord,
  type OrbTraceStep,
} from '../api/arlenClient';
import {
  ARLEN_ICON_STROKE,
  ArlenArchiveIcon,
  ArlenArrowDownIcon,
  ArlenBackIcon,
  ArlenCheckCircleIcon,
  ArlenCheckIcon,
  ArlenChevronRightIcon,
  ArlenClockIcon,
  ArlenCloseIcon,
  ArlenCloudIcon,
  ArlenDatabaseIcon,
  ArlenEyeIcon,
  ArlenEyeOffIcon,
  ArlenFilesIcon,
  ArlenGlobeIcon,
  ArlenHandIcon,
  ArlenLockIcon,
  ArlenMonitorIcon,
  ArlenMoreIcon,
  ArlenPlusIcon,
  ArlenRefreshIcon,
  ArlenServerIcon,
  ArlenSettingsIcon,
  ArlenSlidersIcon,
  ArlenTerminalIcon,
  ArlenTrashIcon,
  ArlenTwoLineMenuIcon,
  ArlenUserIcon,
  ArlenVibrateIcon,
  ArlenWorkingIcon,
} from '../components/ArlenIcons';
import { ArlenSwitch } from '../components/ArlenSwitch';
import { EdgeBlurFade } from '../components/EdgeBlurFade';
import { getTabBarClearance } from '../components/GlassTabBar';
import { LiquidGlassComposer } from '../components/LiquidGlassComposer';
import { OrbSheet, TactilePressable } from '../components/OrbPrimitives';
import { showActions } from '../components/action-sheet';
import { GlassGroup, GlassSurface, LIQUID_GLASS_AVAILABLE } from '../components/glass';
import { AgentStream, type AgentEvent } from '../components/agent-streaming-rn';
import { ORB_PROVIDERS, PROVIDER_SVGS, type ProviderId } from '../components/providerLogos';
import {
  SERVER_PROVIDERS,
  SERVER_PROVIDER_SVGS,
  type ServerProviderId,
} from '../components/serverProviderLogos';
import { useKeyboardHeight } from '../hooks/useKeyboardHeight';
import { EvoTheme } from '../theme/tokens';
import {
  HAPTICS_PROFILE_STORAGE_KEY,
  playHapticsPreview,
  playOrbHaptic,
  type HapticsProfile,
  type OrbHapticEvent,
} from '../utils/orbHaptics';

interface CoworkScreenProps {
  onOpenSidebar: () => void;
  onOpenProfile?: () => void;
  isSidebarOpen?: boolean;
  onStartPrompt?: (prompt: string) => void;
  incomingPrompt?: { text: string; ts: number } | null;
  onStatusChange?: (hasNeedsInput: boolean) => void;
  /** Session view takes over the bottom chrome: the tab bar hides and the composer sits in its place. */
  onInSessionChange?: (inSession: boolean) => void;
  hapticsEnabled?: boolean;
  onChangeHaptics?: (enabled: boolean) => void;
  resetToken?: number;
}

const EMPTY_STATE: OrbBackendState = {
  servers: [],
  activeServer: null,
  coders: [],
  activeCoder: null,
  sessions: [],
};

const CODER_SHORT_SUBTITLES: Record<ProviderId, string> = {
  antigravity: 'Google',
  'claude-code': 'Anthropic',
  codex: 'OpenAI',
  cursor: 'Cursor AI',
  commandcode: 'CommandCode',
};

const CODER_SLASH_COMMANDS: Record<ProviderId, Array<{ cmd: string; desc: string }>> = {
  antigravity: [
    { cmd: '/plan', desc: 'Step-by-step plan before execution' },
    { cmd: '/goal', desc: 'Autonomous long-running mode' },
    { cmd: '/compact', desc: 'Summarize and free context' },
    { cmd: '/boost', desc: 'Deep thinking and verification' },
    { cmd: '/grill-me', desc: 'Resolve design decisions' },
    { cmd: '/learn', desc: 'Save setup instructions' },
  ],
  'claude-code': [
    { cmd: '/compact', desc: 'Compact conversation context' },
    { cmd: '/clear', desc: 'Clear current session' },
    { cmd: '/review', desc: 'Review code changes' },
    { cmd: '/cost', desc: 'Show token usage and cost' },
    { cmd: '/init', desc: 'Initialize CLAUDE.md' },
    { cmd: '/doctor', desc: 'Check installation health' },
  ],
  codex: [
    { cmd: '/model', desc: 'Switch active model' },
    { cmd: '/approval', desc: 'Change approval policy' },
    { cmd: '/diff', desc: 'Show workspace git diff' },
    { cmd: '/compact', desc: 'Compact thread context' },
    { cmd: '/status', desc: 'Show session status' },
  ],
  cursor: [
    { cmd: '/plan', desc: 'Create implementation plan' },
    { cmd: '/edit', desc: 'Apply focused code edits' },
    { cmd: '/review', desc: 'Review diffs and issues' },
    { cmd: '/fix', desc: 'Diagnose and fix errors' },
  ],
  commandcode: [
    { cmd: '/help', desc: 'List CommandCode commands' },
    { cmd: '/model', desc: 'Switch active model' },
    { cmd: '/clear', desc: 'Clear conversation history' },
    { cmd: '/compact', desc: 'Compact context window' },
    { cmd: '/status', desc: 'Check CLI and auth status' },
  ],
};

const HAPTICS_PROFILE_OPTIONS: Array<{ value: HapticsProfile; label: string }> = [
  { value: 'subtle', label: 'Subtle' },
  { value: 'balanced', label: 'Balanced' },
  { value: 'crisp', label: 'Crisp' },
];

type OrbSessionStatus =
  | 'needs_input'
  | 'ready_for_review'
  | 'working'
  | 'completed'
  | 'archived';

type OrbSessionFilter = 'all' | OrbSessionStatus;

const SESSION_STATUS_STORAGE_KEY = 'arlen_orb_session_status_v1';

const ORB_FILTER_OPTIONS: Array<{ id: OrbSessionFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'needs_input', label: 'Needs input' },
  { id: 'ready_for_review', label: 'Ready for review' },
  { id: 'working', label: 'Working' },
  { id: 'completed', label: 'Completed' },
  { id: 'archived', label: 'Archived' },
];

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function resolveSessionStatus(
  session: OrbSessionRecord,
  statusMap: Record<string, OrbSessionStatus>,
  sendingMessage: boolean,
  sendingSessionId: string | null
): OrbSessionStatus {
  if (sendingMessage && sendingSessionId === session.id) return 'working';
  const stored = statusMap[session.id];
  if (stored) return stored;
  const raw = session.status?.toLowerCase();
  if (
    raw === 'needs_input' ||
    raw === 'ready_for_review' ||
    raw === 'working' ||
    raw === 'completed' ||
    raw === 'archived'
  ) {
    return raw;
  }
  const lastMsg = session.messages[session.messages.length - 1];
  return lastMsg?.role === 'assistant' ? 'ready_for_review' : 'needs_input';
}

function formatShortSessionDate(iso?: string): string {
  const d = iso ? new Date(iso) : new Date();
  const safe = Number.isNaN(d.getTime()) ? new Date() : d;
  return `${safe.getDate()} ${SHORT_MONTHS[safe.getMonth()]}`;
}

function formatFullSessionTimestamp(iso?: string): string {
  const d = iso ? new Date(iso) : new Date();
  const safe = Number.isNaN(d.getTime()) ? new Date() : d;
  const hours24 = safe.getHours();
  const period = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  const minutes = String(safe.getMinutes()).padStart(2, '0');
  return `${safe.getDate()} ${SHORT_MONTHS[safe.getMonth()]} ${safe.getFullYear()} at ${hours12}:${minutes} ${period}`;
}

function copyTextSafely(text: string): void {
  Clipboard.setStringAsync(text).catch(() => {
    if (
      Platform.OS === 'web' &&
      typeof navigator !== 'undefined' &&
      navigator.clipboard &&
      typeof navigator.clipboard.writeText === 'function'
    ) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
  });
}

function renderFilterOptionIcon(id: OrbSessionFilter, color: string, size = 17) {
  switch (id) {
    case 'all':
      return <ArlenSlidersIcon size={size} color={color} strokeWidth={ARLEN_ICON_STROKE} />;
    case 'needs_input':
      return <ArlenHandIcon size={size} color={color} strokeWidth={ARLEN_ICON_STROKE} />;
    case 'ready_for_review':
      return <ArlenEyeIcon size={size} color={color} strokeWidth={ARLEN_ICON_STROKE} />;
    case 'working':
      return <ArlenWorkingIcon size={size} color={color} strokeWidth={ARLEN_ICON_STROKE} />;
    case 'completed':
      return <ArlenCheckCircleIcon size={size} color={color} strokeWidth={ARLEN_ICON_STROKE} />;
    case 'archived':
      return <ArlenArchiveIcon size={size} color={color} strokeWidth={ARLEN_ICON_STROKE} />;
  }
}

const SSH_VALUE_FLAGS = new Set([
  '-i',
  '-o',
  '-l',
  '-F',
  '-J',
  '-b',
  '-c',
  '-m',
  '-S',
  '-W',
  '-w',
  '-D',
  '-L',
  '-R',
  '-E',
  '-I',
  '-X',
]);

const MONO_FONT = Platform.select({
  ios: 'Menlo',
  android: 'monospace',
  default: 'ui-monospace, SFMono-Regular, Menlo, monospace',
});

const isValidHostInput = (value: string) => {
  const h = value.trim();
  if (!h || h.startsWith('-')) return false;
  if (h.toLowerCase() === 'localhost') return true;
  if (/^m_[a-z0-9]+$/i.test(h)) return true;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(h)) {
    return h.split('.').every((octet) => Number(octet) >= 0 && Number(octet) <= 255);
  }
  return /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/i.test(h);
};

/**
 * Parse what the user pastes into the Mosh address field. Accepts a mosh
 * command (`mosh [-p UDP] user@host`), a plain SSH command copied from a
 * provider dashboard (`ssh -p 2222 user@host`), a bare `user@host`, or a
 * bare host/alias. For ssh commands, `-p` is the SSH port; for mosh
 * commands it is the UDP port.
 */
const parseMoshAddressInput = (
  raw: string
): { host: string; username: string | null; sshPort: number | null; moshPort: number | null } | null => {
  const tokens =
    raw.trim().match(/"([^"]*)"|'([^']*)'|\S+/g)?.map((t) => t.replace(/^["']|["']$/g, '')) ??
    [];
  if (!tokens.length) return null;
  let command: 'ssh' | 'mosh' | null = null;
  let rest = tokens;
  if (tokens[0] === 'ssh' || tokens[0] === 'mosh') {
    command = tokens[0];
    rest = tokens.slice(1);
  }
  let sshPort: number | null = null;
  let moshPort: number | null = null;
  const positionals: string[] = [];
  for (let i = 0; i < rest.length; i += 1) {
    const token = rest[i];
    if (token === '-p' || token === '--port') {
      const value = Number(rest[i + 1]);
      if (Number.isInteger(value)) {
        if (command === 'mosh') moshPort = value;
        else sshPort = value;
      }
      i += 1;
    } else if (token.startsWith('--port=')) {
      const value = Number(token.slice('--port='.length));
      if (Number.isInteger(value)) {
        if (command === 'mosh') moshPort = value;
        else sshPort = value;
      }
    } else if (token.startsWith('--ssh=')) {
      const inner = token.slice('--ssh='.length);
      const innerPort = inner.match(/-p\s*"?(\d{1,5})/)?.[1];
      if (innerPort) sshPort = Number(innerPort);
    } else if (token === '--ssh') {
      const inner = rest[i + 1] ?? '';
      const innerPort = inner.match(/-p\s*"?(\d{1,5})/)?.[1];
      if (innerPort) sshPort = Number(innerPort);
      i += 1;
    } else if (token.startsWith('-') && token.length > 1) {
      if (SSH_VALUE_FLAGS.has(token)) i += 1;
      continue;
    } else {
      positionals.push(token);
    }
  }
  const target = positionals[0];
  if (!target) return null;
  const at = target.lastIndexOf('@');
  const username = at > 0 ? target.slice(0, at) : null;
  const host = at > 0 ? target.slice(at + 1) : target;
  if (!host || host.startsWith('-')) return null;
  const hostOk = isValidHostInput(host) || /^[a-z0-9_][a-z0-9_-]*$/i.test(host);
  if (!hostOk) return null;
  if (username && !/^[a-zA-Z0-9._-]{1,64}$/.test(username)) return null;
  return { host, username, sshPort, moshPort };
};

export const CoworkScreen: React.FC<CoworkScreenProps> = ({
  onOpenSidebar,
  onOpenProfile,
  isSidebarOpen,
  incomingPrompt,
  onStatusChange,
  onInSessionChange,
  hapticsEnabled = true,
  onChangeHaptics,
  resetToken,
}) => {
  const insets = useSafeAreaInsets();
  const tabBarClearance = getTabBarClearance(insets.bottom);
  const keyboardHeight = useKeyboardHeight();
  const [inSessionView, setInSessionView] = useState(false);
  // In a session the tab bar is hidden, so the composer drops to the safe-area bottom in its place.
  const composerBottom = inSessionView
    ? Math.max(insets.bottom, 12)
    : tabBarClearance;
  const composerKeyboardStyle = useAnimatedStyle(
    () => ({
      transform: [{ translateY: -Math.max(0, keyboardHeight.value - composerBottom + 8) }],
    }),
    [composerBottom]
  );

  const [orbState, setOrbState] = useState<OrbBackendState>(EMPTY_STATE);
  const [loadingState, setLoadingState] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [coderModel, setCoderModel] = useState<string | null>(null);
  const [sessionFilter, setSessionFilter] = useState<OrbSessionFilter>('all');
  const [filterMenuOpen, setFilterMenuOpen] = useState(false);
  const [sessionMenuOpen, setSessionMenuOpen] = useState(false);
  const [sessionStatusMap, setSessionStatusMap] = useState<Record<string, OrbSessionStatus>>({});
  const [showScrollToBottom, setShowScrollToBottom] = useState(false);

  const [composerText, setComposerText] = useState('');
  const [sendingMessage, setSendingMessage] = useState(false);
  const [sendingSessionId, setSendingSessionId] = useState<string | null>(null);
  const [liveRun, setLiveRun] = useState<OrbRunSnapshot | null>(null);
  const [pendingPrompt, setPendingPrompt] = useState<string | null>(null);

  const [addServerOpen, setAddServerOpen] = useState(false);
  const [installCoderOpen, setInstallCoderOpen] = useState(false);
  const [orbSettingsOpen, setOrbSettingsOpen] = useState(false);
  const [quickSheetOpen, setQuickSheetOpen] = useState(false);
  const [terminalOpen, setTerminalOpen] = useState(false);
  const [fullTerminalOpen, setFullTerminalOpen] = useState(false);
  const [fullTerminalOutput, setFullTerminalOutput] = useState('');
  const [fullTerminalBusy, setFullTerminalBusy] = useState(false);
  const [connectionsOpen, setConnectionsOpen] = useState(false);
  const [orbPermissionMode, setOrbPermissionMode] = useState<'ask' | 'auto' | 'full'>('ask');
  const [orbImage, setOrbImage] = useState<{ uri: string; name: string } | null>(null);
  const [terminalReturnToSettings, setTerminalReturnToSettings] = useState(false);

  const [compactAccounts, setCompactAccounts] = useState<CoderAccount[]>([]);
  const [compactAccountsLoading, setCompactAccountsLoading] = useState(false);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [hapticsProfile, setHapticsProfile] = useState<HapticsProfile>('balanced');

  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const sessionScrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  // Set when a session opens so the first content layout lands at the bottom.
  const sessionScrollPendingRef = useRef(false);
  const isNearBottomRef = useRef(true);
  const scrollThrottleRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeRunStopRef = useRef<(() => Promise<void>) | null>(null);

  const fireHaptic = useCallback(
    (event: OrbHapticEvent) => {
      playOrbHaptic(event, hapticsEnabled, hapticsProfile);
    },
    [hapticsEnabled, hapticsProfile]
  );

  const scheduleScrollToEnd = useCallback((animated = false) => {
    if (!isNearBottomRef.current) return;
    if (scrollThrottleRef.current) return;
    scrollThrottleRef.current = setTimeout(() => {
      scrollThrottleRef.current = null;
      if (isNearBottomRef.current) {
        sessionScrollRef.current?.scrollToEnd({ animated });
      }
    }, 48);
  }, []);

  useEffect(() => {
    return () => {
      if (scrollThrottleRef.current) {
        clearTimeout(scrollThrottleRef.current);
        scrollThrottleRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    AsyncStorage.getItem(HAPTICS_PROFILE_STORAGE_KEY)
      .then((stored) => {
        if (stored === 'subtle' || stored === 'balanced' || stored === 'crisp') {
          setHapticsProfile(stored);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    AsyncStorage.getItem(SESSION_STATUS_STORAGE_KEY)
      .then((raw) => {
        if (!raw) return;
        const parsed = JSON.parse(raw) as Record<string, OrbSessionStatus>;
        if (parsed && typeof parsed === 'object') {
          setSessionStatusMap(parsed);
        }
      })
      .catch(() => {});
  }, []);

  const handleChangeHapticsProfile = useCallback((next: HapticsProfile) => {
    setHapticsProfile(next);
    void AsyncStorage.setItem(HAPTICS_PROFILE_STORAGE_KEY, next).catch(() => {});
    playHapticsPreview(next);
  }, []);

  const loadOrbState = useCallback(async () => {
    try {
      const next = await fetchOrbState();
      setOrbState(next);
    } catch {
      // Keep current view; health status in Orb Settings surfaces connectivity details.
    } finally {
      setLoadingState(false);
    }
  }, []);

  useEffect(() => {
    void loadOrbState();
  }, [loadOrbState]);

  useEffect(() => {
    if (resetToken) {
      setSelectedSessionId(null);
      setInSessionView(false);
      scrollRef.current?.scrollTo({ y: 0, animated: false });
    }
  }, [resetToken]);

  useEffect(() => {
    if (!statusNote) return;
    const timer = setTimeout(() => setStatusNote(null), 4200);
    return () => clearTimeout(timer);
  }, [statusNote]);

  useEffect(() => {
    if (orbSettingsOpen) {
      fetchHealth()
        .then(setHealth)
        .catch(() =>
          setHealth({
            ok: false,
            mongo: false,
            mongoError: 'Backend unreachable',
            nvidia: false,
            model: '',
          })
        );
    }
  }, [orbSettingsOpen]);

  const note = useCallback(
    (msg: string, haptic: OrbHapticEvent | null = 'tap') => {
      setStatusNote(msg);
      if (haptic) fireHaptic(haptic);
    },
    [fireHaptic]
  );

  const activeServer = orbState.activeServer;
  const activeCoder = orbState.activeCoder;
  const selectedSession =
    orbState.sessions.find((s) => s.id === selectedSessionId) ?? null;

  // Tell the shell when a session takes over the bottom chrome so it can
  // hide the tab bar; the composer then sits where the tab bar was.
  useEffect(() => {
    onInSessionChange?.(inSessionView);
  }, [inSessionView, onInSessionChange]);

  // Keep the composer model pill in sync with the active coder's saved model.
  // Refetching when Orb Settings closes also picks up edits made there.
  const loadCoderModel = useCallback(async () => {
    if (!activeServer?.id || !activeCoder?.coderId) {
      setCoderModel(null);
      return;
    }
    try {
      const settings = await fetchCoderSettings(activeServer.id, activeCoder.coderId);
      setCoderModel(settings.model);
    } catch {
      // Keep the last known model; the pill still shows Default.
    }
  }, [activeServer?.id, activeCoder?.coderId]);

  useEffect(() => {
    void loadCoderModel();
  }, [loadCoderModel, orbSettingsOpen]);

  // Entering a session opens at the latest message, not the first one.
  useEffect(() => {
    if (!inSessionView) return;
    sessionScrollPendingRef.current = true;
    const timer = setTimeout(() => {
      sessionScrollRef.current?.scrollToEnd({ animated: false });
      sessionScrollPendingRef.current = false;
    }, 90);
    return () => clearTimeout(timer);
  }, [inSessionView, selectedSessionId]);

  useEffect(() => {
    const hasNeedsInput = orbState.sessions.some(
      (s) =>
        resolveSessionStatus(s, sessionStatusMap, sendingMessage, sendingSessionId) ===
        'needs_input'
    );
    onStatusChange?.(hasNeedsInput);
  }, [onStatusChange, orbState.sessions, sendingMessage, sendingSessionId, sessionStatusMap]);

  const statusCounts = useMemo(() => {
    const counts: Record<OrbSessionFilter, number> = {
      all: orbState.sessions.length,
      needs_input: 0,
      ready_for_review: 0,
      working: 0,
      completed: 0,
      archived: 0,
    };
    for (const s of orbState.sessions) {
      const st = resolveSessionStatus(s, sessionStatusMap, sendingMessage, sendingSessionId);
      counts[st] += 1;
    }
    return counts;
  }, [orbState.sessions, sendingMessage, sendingSessionId, sessionStatusMap]);

  const filteredSessions = useMemo(() => {
    return orbState.sessions.filter((s) => {
      const st = resolveSessionStatus(s, sessionStatusMap, sendingMessage, sendingSessionId);
      if (sessionFilter === 'all') {
        if (st === 'archived') return false;
      } else if (st !== sessionFilter) {
        return false;
      }
      return true;
    });
  }, [orbState.sessions, sendingMessage, sendingSessionId, sessionFilter, sessionStatusMap]);

  const orderedServers = useMemo(() => {
    const list = [...orbState.servers];
    list.sort((a, b) => (a.active === b.active ? 0 : a.active ? -1 : 1));
    return list;
  }, [orbState.servers]);

  const compactAccount =
    compactAccounts.find((a) => a.coderId === activeCoder?.coderId) ||
    compactAccounts[0] ||
    null;

  const refreshCompactAccounts = useCallback(async () => {
    if (!activeServer?.id) {
      setCompactAccounts([]);
      return;
    }
    setCompactAccountsLoading(true);
    try {
      const list = await fetchCoderAccounts(activeServer.id);
      setCompactAccounts(list);
    } catch {
      // Keep last known account telemetry on transient refresh error.
    } finally {
      setCompactAccountsLoading(false);
    }
  }, [activeServer?.id]);

  useEffect(() => {
    if (!activeServer?.id || !activeCoder?.coderId) {
      setCompactAccounts([]);
      return;
    }
    let cancelled = false;
    setCompactAccountsLoading(true);
    fetchCoderAccounts(activeServer.id)
      .then((list) => {
        if (!cancelled) setCompactAccounts(list);
      })
      .catch(() => {
        if (!cancelled) setCompactAccounts([]);
      })
      .finally(() => {
        if (!cancelled) setCompactAccountsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeServer?.id, activeCoder?.coderId, orbSettingsOpen, quickSheetOpen]);

  const updateSessionStatus = useCallback(
    (sessionId: string, nextStatus: OrbSessionStatus) => {
      fireHaptic('select');
      setSessionStatusMap((prev) => {
        const next = { ...prev, [sessionId]: nextStatus };
        void AsyncStorage.setItem(SESSION_STATUS_STORAGE_KEY, JSON.stringify(next)).catch(
          () => {}
        );
        return next;
      });
    },
    [fireHaptic]
  );

  const openTerminalFromHome = () => {
    setTerminalReturnToSettings(false);
    setTerminalOpen(true);
  };

  const openTerminalFromQuickSheet = () => {
    setQuickSheetOpen(false);
    setTerminalReturnToSettings(false);
    setTimeout(() => setTerminalOpen(true), 320);
  };

  const openSettingsFromQuickSheet = () => {
    setQuickSheetOpen(false);
    setTimeout(() => setOrbSettingsOpen(true), 320);
  };

  const openInstallFromQuickSheet = () => {
    setQuickSheetOpen(false);
    setTimeout(() => setInstallCoderOpen(true), 320);
  };

  // iOS cannot present a second modal over Orb Settings, so close
  // settings first and open the terminal right after it dismisses.
  const openTerminalFromSettings = () => {
    setOrbSettingsOpen(false);
    setTerminalReturnToSettings(true);
    setTimeout(() => setTerminalOpen(true), 320);
  };

  const closeTerminal = () => {
    setTerminalOpen(false);
    if (terminalReturnToSettings) {
      setTerminalReturnToSettings(false);
      setTimeout(() => setOrbSettingsOpen(true), 320);
    }
  };

  const openExistingSession = useCallback(
    (sessionId: string) => {
      fireHaptic('tap');
      isNearBottomRef.current = true;
      setSelectedSessionId(sessionId);
      setInSessionView(true);
      setShowScrollToBottom(false);
    },
    [fireHaptic]
  );

  const exitSessionView = useCallback(() => {
    fireHaptic('tap');
    setInSessionView(false);
    setSelectedSessionId(null);
    setSessionMenuOpen(false);
    setShowScrollToBottom(false);
  }, [fireHaptic]);

  const handleStopStreaming = useCallback(() => {
    fireHaptic('warning');
    const stopFn = activeRunStopRef.current;
    if (stopFn) {
      void stopFn();
    }
  }, [fireHaptic]);

  const sendToActiveCoder = useCallback(
    async (rawText: string, sessionIdOverride?: string) => {
      const text = rawText.trim();
      if (!text || sendingMessage) return;

      if (!activeServer) {
        note('Add a device before sending prompts.', 'warning');
        setAddServerOpen(true);
        return;
      }
      if (!activeCoder) {
        note('Install a coder on this device to start.', 'warning');
        setInstallCoderOpen(true);
        return;
      }

      const targetSessionId = sessionIdOverride ?? selectedSession?.id ?? null;
      fireHaptic('primary');
      isNearBottomRef.current = true;
      setShowScrollToBottom(false);
      setInSessionView(true);
      setSendingMessage(true);
      setSendingSessionId(targetSessionId);
      setLiveRun(null);
      setPendingPrompt(text);
      setComposerText('');
      setStatusNote(null);
      setTimeout(() => {
        sessionScrollRef.current?.scrollToEnd({ animated: true });
      }, 60);

      const handle = streamOrbCoderRun(
        {
          serverId: activeServer.id,
          coderId: activeCoder.coderId,
          sessionId: targetSessionId ?? undefined,
          message: text,
        },
        {
          onStarted: (startedSession, initialRun) => {
            setSelectedSessionId(startedSession.id);
            setSendingSessionId(startedSession.id);
            setLiveRun(initialRun);
            setOrbState((prev) => {
              const without = prev.sessions.filter((s) => s.id !== startedSession.id);
              return { ...prev, sessions: [startedSession, ...without] };
            });
            scheduleScrollToEnd(true);
          },
          onUpdate: (runSnap) => {
            setLiveRun(runSnap);
            scheduleScrollToEnd(false);
          },
          onDone: (_runSnap, finalSession, finalState) => {
            activeRunStopRef.current = null;
            if (finalState) {
              setOrbState(finalState);
            } else if (finalSession) {
              setOrbState((prev) => {
                const without = prev.sessions.filter((s) => s.id !== finalSession.id);
                return { ...prev, sessions: [finalSession, ...without] };
              });
            }
            if (finalSession) {
              setSelectedSessionId(finalSession.id);
            }
            setLiveRun(null);
            setPendingPrompt(null);
            setSendingMessage(false);
            setSendingSessionId(null);
            fireHaptic('success');
            if (isNearBottomRef.current) {
              setTimeout(() => {
                sessionScrollRef.current?.scrollToEnd({ animated: true });
              }, 80);
            }
          },
          onError: (errMsg, _runSnap, finalSession, finalState) => {
            activeRunStopRef.current = null;
            if (finalState) {
              setOrbState(finalState);
            } else if (finalSession) {
              setOrbState((prev) => {
                const without = prev.sessions.filter((s) => s.id !== finalSession.id);
                return { ...prev, sessions: [finalSession, ...without] };
              });
            }
            if (finalSession) {
              setSelectedSessionId(finalSession.id);
            }
            setLiveRun(null);
            setPendingPrompt(null);
            setSendingMessage(false);
            setSendingSessionId(null);
            note(errMsg || 'Unable to reach active coder.', 'error');
          },
        }
      );
      activeRunStopRef.current = handle.stop;
    },
    [activeCoder, activeServer, fireHaptic, note, scheduleScrollToEnd, selectedSession?.id, sendingMessage]
  );

  useEffect(() => {
    if (incomingPrompt?.text) {
      void sendToActiveCoder(incomingPrompt.text);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [incomingPrompt]);

  const handleRefresh = async () => {
    fireHaptic('tap');
    setRefreshing(true);
    await Promise.all([loadOrbState(), refreshCompactAccounts()]);
    setRefreshing(false);
  };

  const handleQuickSwitchCoder = (coderId: ProviderId) => {
    if (!activeServer || coderId === activeCoder?.coderId) return;
    fireHaptic('select');
    void selectActiveCoder(activeServer.id, coderId)
      .then((next) => {
        setOrbState(next);
        note(`Active coder switched to ${next.activeCoder?.name ?? coderId}.`, 'success');
      })
      .catch((err) =>
        note(err instanceof Error ? err.message : 'Failed to switch coder.', 'error')
      );
  };

  const handleDeleteSession = useCallback(
    (sessionId: string) => {
      fireHaptic('warning');
      void deleteOrbSession(sessionId)
        .then((nextState) => {
          setOrbState(nextState);
          if (selectedSessionId === sessionId) {
            setSelectedSessionId(null);
            setInSessionView(false);
          }
          note('Session deleted.', 'success');
        })
        .catch((err) =>
          note(err instanceof Error ? err.message : 'Failed to delete session.', 'error')
        );
    },
    [fireHaptic, note, selectedSessionId]
  );

  const handleSessionLongPress = (session: OrbSessionRecord) => {
    showActions(session.title, `${session.coderName} · ${session.messages.length} messages`, [
      { text: 'Open session', onPress: () => openExistingSession(session.id) },
      { text: 'Mark completed', onPress: () => updateSessionStatus(session.id, 'completed') },
      { text: 'Archive session', onPress: () => updateSessionStatus(session.id, 'archived') },
      {
        text: 'Delete session',
        style: 'destructive',
        onPress: () => handleDeleteSession(session.id),
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const handlePressModel = () => {
    fireHaptic('tap');
    if (!activeServer || !activeCoder) {
      note('Add a device and install a coder first.', 'warning');
      return;
    }
    const presets: Partial<Record<ProviderId, string[]>> = {
      antigravity: ['gemini-2.5-pro', 'gemini-2.5-flash', 'claude-sonnet'],
      'claude-code': ['sonnet', 'opus', 'haiku'],
      codex: ['gpt-5', 'o3'],
      cursor: ['gpt-5', 'claude-sonnet'],
      commandcode: ['sonnet', 'opus', 'gpt-5', 'gemini-2.5-pro'],
    };
    const options = ['Default'];
    for (const preset of presets[activeCoder.coderId] ?? []) {
      if (preset !== coderModel) options.push(preset);
    }
    if (coderModel && !options.includes(coderModel)) {
      options.push(coderModel);
    }
    showActions(
      `${activeCoder.name} model`,
      'Saved on the server and used from the next prompt.',
      [
        ...options.map((option) => ({
          text: option === coderModel || (option === 'Default' && !coderModel) ? `✓ ${option}` : option,
          onPress: () => {
            const nextModel = option === 'Default' ? '' : option;
            if (nextModel === (coderModel ?? '')) return;
            fireHaptic('select');
            void saveCoderSettings(activeServer.id, activeCoder.coderId, {
              model: nextModel || undefined,
            })
              .then((saved) => {
                setCoderModel(saved.model);
                note(`Model set to ${saved.model ?? 'Default'}.`, 'success');
              })
              .catch((err) =>
                note(err instanceof Error ? err.message : 'Failed to save model.', 'error')
              );
          },
        })),
        { text: 'Cancel', style: 'cancel' as const },
      ]
    );
  };

  const handleComposerPlus = () => {
    fireHaptic('tap');
    if (!activeServer) {
      setAddServerOpen(true);
    } else if (!activeCoder) {
      setInstallCoderOpen(true);
    } else {
      setQuickSheetOpen(true);
    }
  };

  const handleCopyValue = useCallback(
    (value: string) => {
      fireHaptic('success');
      copyTextSafely(value);
    },
    [fireHaptic]
  );

  const activeFilterOption =
    ORB_FILTER_OPTIONS.find((opt) => opt.id === sessionFilter) ?? ORB_FILTER_OPTIONS[0];
  const sessionFilterActive = sessionFilter !== 'all';
  const headerTopPad = Math.max(insets.top, 12);

  return (
    <View style={styles.container}>
      {/* Screen 1 / Screen 3 Floating Liquid Glass Top Chrome */}
      {inSessionView ? (
        <View style={[styles.orbHeaderWrap, { paddingTop: headerTopPad }]}>
          <GlassGroup spacing={8} style={styles.orbHeader}>
            <GlassSurface
              glassStyle="regular"
              isInteractive
              style={[styles.orbIconBtn, !LIQUID_GLASS_AVAILABLE && styles.glassShadow]}
            >
              <Pressable
                onPress={exitSessionView}
                hitSlop={8}
                pressRetentionOffset={{ top: 18, bottom: 18, left: 18, right: 18 }}
                style={({ pressed }) => [styles.orbIconBtnInner, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel="Back to Orb sessions"
              >
                <ArlenBackIcon size={20} color={EvoTheme.colors.ink} strokeWidth={ARLEN_ICON_STROKE} />
              </Pressable>
            </GlassSurface>

            <Pressable
              onPress={() => {
                if (activeServer) {
                  fireHaptic('tap');
                  setQuickSheetOpen(true);
                }
              }}
              style={({ pressed }) => [
                styles.sessionHeaderCenter,
                pressed && activeServer && styles.pressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Open coder and limits"
            >
              <Text style={styles.sessionHeaderTitle} numberOfLines={1}>
                {selectedSession ? selectedSession.title : 'New session'}
              </Text>
              <Text style={styles.sessionHeaderSub} numberOfLines={1}>
                {selectedSession?.coderName ?? activeCoder?.name ?? 'Default'}
                {activeServer ? ` · ${activeServer.host}` : ''}
              </Text>
            </Pressable>

            <View style={styles.headerActionsRow}>
              <GlassSurface
                glassStyle="regular"
                isInteractive
                style={[styles.orbIconBtn, !LIQUID_GLASS_AVAILABLE && styles.glassShadow]}
              >
                <Pressable
                  onPress={() => {
                    if (!activeServer) {
                      note('Add a device first.', 'warning');
                      setAddServerOpen(true);
                      return;
                    }
                    fireHaptic('tap');
                    openTerminalFromHome();
                  }}
                  hitSlop={8}
                  pressRetentionOffset={{ top: 18, bottom: 18, left: 18, right: 18 }}
                  style={({ pressed }) => [styles.orbIconBtnInner, pressed && styles.pressed]}
                  accessibilityRole="button"
                  accessibilityLabel="Open terminal"
                >
                  {sendingMessage ? (
                    <ActivityIndicator size="small" color={EvoTheme.colors.ink} />
                  ) : (
                    <ArlenWorkingIcon size={19} color={EvoTheme.colors.ink} strokeWidth={ARLEN_ICON_STROKE} />
                  )}
                </Pressable>
              </GlassSurface>
              <GlassSurface
                glassStyle="regular"
                isInteractive
                style={[styles.orbIconBtn, !LIQUID_GLASS_AVAILABLE && styles.glassShadow]}
              >
                <Pressable
                  onPress={() => {
                    fireHaptic('tap');
                    setSessionMenuOpen(true);
                  }}
                  hitSlop={8}
                  pressRetentionOffset={{ top: 18, bottom: 18, left: 18, right: 18 }}
                  style={({ pressed }) => [styles.orbIconBtnInner, pressed && styles.pressed]}
                  accessibilityRole="button"
                  accessibilityLabel="Session actions"
                >
                  <ArlenMoreIcon size={19} color={EvoTheme.colors.ink} />
                </Pressable>
              </GlassSurface>
            </View>
          </GlassGroup>
        </View>
      ) : (
        <View style={[styles.orbHeaderWrap, { paddingTop: headerTopPad }]}>
          <View
            style={[styles.orbHomeCenterWrap, { top: headerTopPad }]}
            pointerEvents="none"
          >
            <Text style={styles.orbHomeHeaderTitle} numberOfLines={1}>
              Orb
            </Text>
          </View>
          <View style={styles.orbHeader}>
            <GlassSurface
              glassStyle="regular"
              isInteractive
              style={[styles.orbIconBtn, !LIQUID_GLASS_AVAILABLE && styles.glassShadow]}
            >
              <Pressable
                onPress={() => {
                  fireHaptic('tap');
                  onOpenSidebar();
                }}
                hitSlop={8}
                pressRetentionOffset={{ top: 18, bottom: 18, left: 18, right: 18 }}
                style={({ pressed }) => [styles.orbIconBtnInner, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel={isSidebarOpen ? 'Oldalsáv bezárása' : 'Oldalsáv megnyitása'}
              >
                <ArlenTwoLineMenuIcon size={20} color={EvoTheme.colors.ink} strokeWidth={ARLEN_ICON_STROKE} />
              </Pressable>
            </GlassSurface>

            <View style={styles.headerSpacer} />

            <View style={styles.headerActionsRow}>
              <GlassSurface
                glassStyle="regular"
                isInteractive
                style={[styles.orbIconBtn, !LIQUID_GLASS_AVAILABLE && styles.glassShadow]}
              >
                <Pressable
                  onPress={() => {
                    fireHaptic('tap');
                    setOrbSettingsOpen(true);
                  }}
                  hitSlop={8}
                  pressRetentionOffset={{ top: 18, bottom: 18, left: 18, right: 18 }}
                  style={({ pressed }) => [styles.orbIconBtnInner, pressed && styles.pressed]}
                  accessibilityRole="button"
                  accessibilityLabel="Orb settings"
                >
                  <ArlenClockIcon size={19} color={EvoTheme.colors.ink} strokeWidth={ARLEN_ICON_STROKE} />
                </Pressable>
              </GlassSurface>
              <GlassSurface
                glassStyle="regular"
                isInteractive
                style={[styles.orbIconBtn, !LIQUID_GLASS_AVAILABLE && styles.glassShadow]}
              >
                <Pressable
                  onPress={() => {
                    fireHaptic('tap');
                    setFilterMenuOpen(true);
                  }}
                  hitSlop={8}
                  pressRetentionOffset={{ top: 18, bottom: 18, left: 18, right: 18 }}
                  style={({ pressed }) => [styles.orbIconBtnInner, pressed && styles.pressed]}
                  accessibilityRole="button"
                  accessibilityLabel="Filter sessions"
                >
                  <ArlenSlidersIcon size={19} color={EvoTheme.colors.ink} strokeWidth={ARLEN_ICON_STROKE} />
                  {sessionFilter !== 'all' && <View style={styles.filterActiveDot} />}
                </Pressable>
              </GlassSurface>
            </View>
          </View>
        </View>
      )}

      {statusNote && (
        <View style={styles.statusToastWrap}>
          <Pressable
            onPress={() => setStatusNote(null)}
            style={styles.statusNotePill}
            accessibilityRole="button"
            accessibilityLabel={statusNote}
          >
            <Text style={styles.statusNoteText} accessibilityLiveRegion="polite" numberOfLines={2}>
              {statusNote}
            </Text>
          </Pressable>
        </View>
      )}

      {inSessionView ? (
        <ScrollView
          ref={sessionScrollRef}
          style={styles.scroll}
          contentContainerStyle={[
            styles.sessionScrollContent,
            { paddingBottom: composerBottom + 136 },
          ]}
          onContentSizeChange={() => {
            if (sessionScrollPendingRef.current) {
              sessionScrollRef.current?.scrollToEnd({ animated: false });
              sessionScrollPendingRef.current = false;
            }
          }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          scrollEventThrottle={32}
          onScroll={(e) => {
            const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
            const distanceFromBottom =
              contentSize.height - layoutMeasurement.height - contentOffset.y;
            const nearBottom = distanceFromBottom <= 120;
            isNearBottomRef.current = nearBottom;
            setShowScrollToBottom(!nearBottom);
          }}
        >
          {!selectedSession ? (
            <View style={styles.sessionDraftWrap}>
              <Text style={styles.sessionTimestamp}>
                {formatFullSessionTimestamp()}
              </Text>
              {pendingPrompt ? (
                <View style={styles.msgWrap}>
                  <View style={[styles.msgUserWrap, { marginBottom: 14 }]}>
                    <View style={styles.userBubble}>
                      <Text style={styles.userText}>{pendingPrompt}</Text>
                    </View>
                  </View>
                  <AgentStream
                    events={[{ id: 'draft-working', kind: 'working', status: 'active' }]}
                    isLive
                    theme="light"
                  />
                </View>
              ) : (
                <View style={styles.sessionDraftCenter}>
                  <View style={styles.sessionDraftBadge}>
                    {activeCoder && PROVIDER_SVGS[activeCoder.coderId] ? (
                      <SvgXml xml={PROVIDER_SVGS[activeCoder.coderId]} width={26} height={26} />
                    ) : (
                      <ArlenTerminalIcon size={22} color="#101010" strokeWidth={ARLEN_ICON_STROKE} />
                    )}
                  </View>
                  <Text style={styles.sessionDraftTitle}>
                    {activeServer
                      ? activeCoder
                        ? `Code with ${activeCoder.name}`
                        : `Install a coder on ${activeServer.host}`
                      : 'Connect a remote device'}
                  </Text>
                  <Text style={styles.sessionDraftSub}>
                    {activeServer
                      ? activeCoder
                        ? `Connected to ${activeServer.host} · ${activeServer.connection === 'mosh' ? 'Mosh' : 'SSH'}`
                        : 'Install Antigravity, Claude Code, Codex, or Cursor to start prompts.'
                      : 'Add an SSH or Mosh device to run coding sessions from your phone.'}
                  </Text>
                  {!activeServer ? (
                    <TactilePressable
                      onPress={() => setAddServerOpen(true)}
                      haptic="primary"
                      hapticsEnabled={hapticsEnabled}
                      hapticsProfile={hapticsProfile}
                      style={styles.emptyCta}
                      accessibilityRole="button"
                      accessibilityLabel="Add device"
                    >
                      <ArlenPlusIcon size={16} color="#FFFFFF" strokeWidth={ARLEN_ICON_STROKE} />
                      <Text style={styles.emptyCtaText}>Add device</Text>
                    </TactilePressable>
                  ) : !activeCoder ? (
                    <TactilePressable
                      onPress={() => setInstallCoderOpen(true)}
                      haptic="primary"
                      hapticsEnabled={hapticsEnabled}
                      hapticsProfile={hapticsProfile}
                      style={styles.emptyCta}
                      accessibilityRole="button"
                      accessibilityLabel="Install coder"
                    >
                      <Text style={styles.emptyCtaText}>Install coder</Text>
                    </TactilePressable>
                  ) : (
                    <View style={styles.starterChipsWrap}>
                      {[
                        'Check git status and recent commits',
                        'Run the test suite and report failures',
                        'Summarize this project architecture',
                      ].map((prompt) => (
                        <TactilePressable
                          key={prompt}
                          onPress={() => void sendToActiveCoder(prompt)}
                          haptic="tap"
                          hapticsEnabled={hapticsEnabled}
                          hapticsProfile={hapticsProfile}
                          style={styles.starterChip}
                          accessibilityRole="button"
                          accessibilityLabel={prompt}
                        >
                          <Text style={styles.starterChipText}>{prompt}</Text>
                        </TactilePressable>
                      ))}
                    </View>
                  )}
                </View>
              )}
            </View>
          ) : (
            <View>
              <Text style={styles.sessionTimestamp}>
                {formatFullSessionTimestamp(
                  selectedSession.createdAt || selectedSession.updatedAt
                )}
              </Text>
              {selectedSession.messages.map((msg) => {
                if (msg.role === 'user') {
                  return (
                    <View key={msg.id} style={[styles.msgWrap, styles.msgUserWrap]}>
                      <View style={styles.userBubble}>
                        <Text style={styles.userText}>{msg.content}</Text>
                      </View>
                    </View>
                  );
                }
                const meta = msg.meta;
                const turnSteps = meta?.steps ?? [];
                const turnDur = formatCompactDuration(
                  sanitizeTurnDuration(meta?.durationSeconds, turnSteps)
                );
                const events = buildOrbAgentEvents({
                  prefixKey: msg.id,
                  steps: turnSteps,
                  content: msg.content,
                  error: meta?.error ?? null,
                  isLive: false,
                });

                return (
                  <View key={msg.id} style={[styles.msgWrap, styles.msgAssistantWrap]}>
                    <AgentStream
                      events={events}
                      isLive={false}
                      compactCompleted
                      summaryDurationLabel={turnDur}
                      theme="light"
                      onCopyCode={handleCopyValue}
                      onCopyMessage={handleCopyValue}
                    />
                  </View>
                );
              })}
              {sendingMessage && (
                <View style={styles.msgWrap}>
                  {(() => {
                    const lastMsg =
                      selectedSession.messages[selectedSession.messages.length - 1];
                    const alreadyHasPrompt =
                      lastMsg?.role === 'user' && lastMsg.content === pendingPrompt;
                    if (!pendingPrompt || alreadyHasPrompt) return null;
                    return (
                      <View style={[styles.msgUserWrap, { marginBottom: 14 }]}>
                        <View style={styles.userBubble}>
                          <Text style={styles.userText}>{pendingPrompt}</Text>
                        </View>
                      </View>
                    );
                  })()}
                  <View style={styles.msgAssistantWrap}>
                    <AgentStream
                      events={buildOrbAgentEvents({
                        prefixKey: liveRun?.runId ?? 'live-pending',
                        steps: liveRun?.steps ?? [],
                        content: liveRun?.content ?? '',
                        error: liveRun?.error ?? null,
                        isLive: true,
                      })}
                      isLive
                      compactCompleted
                      theme="light"
                      onCopyCode={handleCopyValue}
                    />
                  </View>
                </View>
              )}
            </View>
          )}
        </ScrollView>
      ) : (
        <ScrollView
          ref={scrollRef}
          style={styles.scroll}
          contentContainerStyle={[
            styles.orbHomeScrollContent,
            { paddingBottom: tabBarClearance + 140 },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void handleRefresh()}
              tintColor="#55555B"
            />
          }
        >
          {/* Devices section (Screen 1 reference) */}
          <View style={styles.devicesSection}>
            <Text style={styles.minimalSectionLabel}>Devices</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              style={styles.devicePillsScroll}
              contentContainerStyle={styles.devicePillsRow}
            >
              {orderedServers.map((srv) => {
                const isActive = srv.id === activeServer?.id;
                return (
                  <TactilePressable
                    key={srv.id}
                    onPress={() => {
                      if (isActive) {
                        fireHaptic('tap');
                        setQuickSheetOpen(true);
                      } else {
                        fireHaptic('select');
                        void activateServer(srv.id)
                          .then((next) => setOrbState(next))
                          .catch((err) =>
                            note(
                              err instanceof Error ? err.message : 'Failed to switch device.',
                              'error'
                            )
                          );
                      }
                    }}
                    haptic={null}
                    hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                    style={[styles.devicePill, isActive && styles.devicePillActive]}
                    accessibilityRole="button"
                    accessibilityLabel={
                      isActive
                        ? `${srv.host}${activeCoder ? ` · ${activeCoder.name}` : ''}`
                        : `Switch to ${srv.host}`
                    }
                    accessibilityState={{ selected: isActive }}
                  >
                    <ArlenMonitorIcon
                      size={16}
                      color={isActive ? '#101010' : '#8E8E93'}
                      strokeWidth={ARLEN_ICON_STROKE}
                    />
                    <Text style={styles.devicePillText} numberOfLines={1}>
                      {srv.host}
                      {isActive && activeCoder ? ` · ${activeCoder.name}` : ''}
                    </Text>
                  </TactilePressable>
                );
              })}

              {activeServer && !activeCoder && (
                <TactilePressable
                  onPress={() => setInstallCoderOpen(true)}
                  haptic="tap"
                  hapticsEnabled={hapticsEnabled}
                  hapticsProfile={hapticsProfile}
                  hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                  style={styles.addDevicePill}
                  accessibilityRole="button"
                  accessibilityLabel="Install coder"
                >
                  <ArlenTerminalIcon size={14} color="#101010" strokeWidth={ARLEN_ICON_STROKE} />
                  <Text style={styles.addDevicePillText}>Install coder</Text>
                </TactilePressable>
              )}

              <TactilePressable
                onPress={() => setAddServerOpen(true)}
                haptic="tap"
                hapticsEnabled={hapticsEnabled}
                hapticsProfile={hapticsProfile}
                hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                style={styles.addDevicePill}
                accessibilityRole="button"
                accessibilityLabel="Add device"
              >
                <ArlenPlusIcon size={15} color="#101010" strokeWidth={1.85} />
                <Text style={styles.addDevicePillText}>Add device</Text>
              </TactilePressable>
            </ScrollView>
          </View>

          {/* Sessions section (Screen 1 reference, borderless light mode) */}
          <View style={styles.sessionsSection}>
            <View style={styles.sessionsSectionHeader}>
              <Text style={styles.minimalSectionLabel}>Sessions</Text>
              {sessionFilterActive && (
                <TactilePressable
                  onPress={() => {
                    fireHaptic('select');
                    setSessionFilter('all');
                  }}
                  haptic={null}
                  style={styles.activeFilterChip}
                  accessibilityRole="button"
                  accessibilityLabel="Clear session filter"
                >
                  <Text style={styles.activeFilterChipText}>
                    {activeFilterOption.label} ×
                  </Text>
                </TactilePressable>
              )}
            </View>

            {loadingState ? (
              <View style={styles.minimalLoadingWrap}>
                <ActivityIndicator size="small" color="#66666D" />
              </View>
            ) : orbState.sessions.length === 0 ? (
              <View style={styles.minimalEmptyWrap}>
                <Text style={styles.emptyTitle}>Start your first session</Text>
                <Text style={styles.emptyBody}>
                  {!activeServer
                    ? 'Add a device above to connect over SSH or Mosh and code from your phone.'
                    : !activeCoder
                      ? `Connected to ${activeServer.host}. Install a coder to send your first prompt.`
                      : `Send a message below to code with ${activeCoder.name} on ${activeServer.host}.`}
                </Text>
                {!activeServer ? (
                  <TactilePressable
                    onPress={() => setAddServerOpen(true)}
                    haptic="primary"
                    hapticsEnabled={hapticsEnabled}
                    hapticsProfile={hapticsProfile}
                    style={styles.emptyCta}
                    accessibilityRole="button"
                    accessibilityLabel="Add server"
                  >
                    <ArlenPlusIcon size={16} color="#FFFFFF" strokeWidth={ARLEN_ICON_STROKE} />
                    <Text style={styles.emptyCtaText}>Add server</Text>
                  </TactilePressable>
                ) : !activeCoder ? (
                  <TactilePressable
                    onPress={() => setInstallCoderOpen(true)}
                    haptic="primary"
                    hapticsEnabled={hapticsEnabled}
                    hapticsProfile={hapticsProfile}
                    style={styles.emptyCta}
                    accessibilityRole="button"
                    accessibilityLabel="Install coder"
                  >
                    <Text style={styles.emptyCtaText}>Install coder</Text>
                  </TactilePressable>
                ) : null}
              </View>
            ) : filteredSessions.length === 0 ? (
              <View style={styles.minimalEmptyWrap}>
                <Text style={styles.filteredEmptyTitle}>
                  No {sessionFilter !== 'all' ? `${activeFilterOption.label.toLowerCase()} ` : ''}sessions
                </Text>
                <TactilePressable
                  onPress={() => {
                    fireHaptic('select');
                    setSessionFilter('all');
                  }}
                  haptic={null}
                  style={styles.showAllBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Show all sessions"
                >
                  <Text style={styles.showAllBtnText}>Show all sessions</Text>
                </TactilePressable>
              </View>
            ) : (
              <View style={styles.minimalSessionList}>
                {filteredSessions.map((session) => {
                  const status = resolveSessionStatus(
                    session,
                    sessionStatusMap,
                    sendingMessage,
                    sendingSessionId
                  );
                  const hasManualStatus = Boolean(sessionStatusMap[session.id]);
                  const showIconStatus = status === 'working' || hasManualStatus;
                  return (
                    <TactilePressable
                      key={session.id}
                      onPress={() => openExistingSession(session.id)}
                      onLongPress={() => handleSessionLongPress(session)}
                      delayLongPress={350}
                      haptic="tap"
                      hapticsEnabled={hapticsEnabled}
                      hapticsProfile={hapticsProfile}
                      style={styles.minimalSessionRow}
                      accessibilityRole="button"
                      accessibilityLabel={`${session.title}, ${session.coderName}`}
                      accessibilityHint="Long press for actions"
                    >
                      <View style={styles.sessionStatusIconSlot}>
                        {showIconStatus ? (
                          renderFilterOptionIcon(
                            status,
                            status === 'completed'
                              ? '#15803D'
                              : status === 'needs_input'
                                ? '#B45309'
                                : status === 'ready_for_review'
                                  ? '#2563EB'
                                  : status === 'working'
                                    ? '#101010'
                                    : '#8E8E93',
                            15
                          )
                        ) : (
                          <View style={styles.sessionHollowCircle} />
                        )}
                      </View>
                      <View style={styles.sessionRowTexts}>
                        <Text style={styles.minimalSessionTitle} numberOfLines={1}>
                          {session.title}
                        </Text>
                        <View style={styles.minimalSessionMetaRow}>
                          <Text style={styles.minimalSessionMetaText}>
                            {formatShortSessionDate(session.updatedAt || session.createdAt)}
                          </Text>
                          <ArlenCloudIcon size={13} color="#8E8E93" strokeWidth={1.65} />
                          <Text style={styles.minimalSessionMetaText} numberOfLines={1}>
                            {session.coderName}
                          </Text>
                        </View>
                      </View>
                    </TactilePressable>
                  );
                })}
              </View>
            )}
          </View>
        </ScrollView>
      )}

      <EdgeBlurFade
        edge="bottom"
        height={composerBottom + 118}
        tint="#FFFFFF"
        intensity={22}
      />

      {inSessionView && showScrollToBottom && (
        <View style={[styles.scrollToBottomWrap, { bottom: composerBottom + 128 }]}>
          <TactilePressable
            onPress={() => {
              fireHaptic('tap');
              isNearBottomRef.current = true;
              setShowScrollToBottom(false);
              sessionScrollRef.current?.scrollToEnd({ animated: true });
            }}
            haptic={null}
            hitSlop={10}
            style={styles.scrollToBottomBtn}
            accessibilityRole="button"
            accessibilityLabel="Scroll to bottom"
          >
            <ArlenArrowDownIcon size={17} color="#101010" strokeWidth={1.9} />
          </TactilePressable>
        </View>
      )}

      <Animated.View
        style={[styles.orbComposerWrap, { bottom: composerBottom }, composerKeyboardStyle]}
      >
        {activeCoder && composerText.startsWith('/') && (
          <View style={styles.orbSlashBox}>
            {(CODER_SLASH_COMMANDS[activeCoder.coderId] ?? [])
              .filter((item) =>
                item.cmd.toLowerCase().includes(composerText.trim().toLowerCase())
              )
              .slice(0, 5)
              .map((item) => (
                <Pressable
                  key={item.cmd}
                  onPress={() => {
                    fireHaptic('select');
                    setComposerText(`${item.cmd} `);
                  }}
                  style={({ pressed }) => [styles.orbSlashRow, pressed && styles.pressed]}
                >
                  <Text style={styles.orbSlashCmd}>{item.cmd}</Text>
                  <Text style={styles.orbSlashDesc} numberOfLines={1}>
                    {item.desc}
                  </Text>
                </Pressable>
              ))}
          </View>
        )}
        {orbImage && (
          <View style={styles.orbImagePreviewRow}>
            <Image source={{ uri: orbImage.uri }} style={styles.orbImageThumb} />
            <Text style={styles.orbImageName} numberOfLines={1}>
              {orbImage.name}
            </Text>
            <Pressable
              onPress={() => setOrbImage(null)}
              hitSlop={8}
              style={styles.orbImageRemove}
            >
              <Text style={styles.orbImageRemoveText}>✕</Text>
            </Pressable>
          </View>
        )}
        <View style={styles.orbControlStrip}>
          <Pressable
            onPress={() => {
              fireHaptic('tap');
              setOrbPermissionMode((m) => (m === 'ask' ? 'auto' : m === 'auto' ? 'full' : 'ask'));
            }}
            style={styles.orbControlChip}
            accessibilityLabel="Toggle permission mode"
          >
            <Text style={styles.orbShieldText}>
              {orbPermissionMode === 'ask' ? '🛡 Ask' : orbPermissionMode === 'auto' ? '🛡 Auto' : '🛡 Full'}
            </Text>
          </Pressable>
          <Pressable
            onPress={handlePressModel}
            style={styles.orbControlChip}
            accessibilityLabel="Select model"
          >
            <Text style={styles.orbModelText} numberOfLines={1}>
              ⚡ {coderModel || 'Default'}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => {
              fireHaptic('tap');
              setConnectionsOpen(true);
            }}
            style={styles.orbControlChip}
            accessibilityLabel="Manage connections"
          >
            <Text style={styles.orbControlLinkText} numberOfLines={1}>
              🖥 {activeServer ? activeServer.label || activeServer.host : 'Devices'}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => {
              fireHaptic('tap');
              if (!activeServer) {
                setAddServerOpen(true);
                return;
              }
              setFullTerminalOpen(true);
            }}
            style={styles.orbControlChip}
            accessibilityLabel="Open full terminal"
          >
            <Text style={styles.orbControlLinkText}>&gt;_</Text>
          </Pressable>
        </View>
        <LiquidGlassComposer
          variant="orb"
          modelLabel={activeCoder ? coderModel ?? 'Default' : undefined}
          onPressModel={handlePressModel}
          value={composerText}
          onChangeText={setComposerText}
          onSend={() => {
            const imgNote = orbImage ? `\n[Image attached: ${orbImage.name} (${orbImage.uri})]` : '';
            const payloadText = `${composerText.trim()}${imgNote}`.trim();
            setOrbImage(null);
            void sendToActiveCoder(payloadText);
          }}
          placeholder={
            inSessionView && activeCoder ? `Reply to ${activeCoder.name}…` : 'Ask anything'
          }
          isStreaming={sendingMessage}
          onStopStreaming={handleStopStreaming}
          onPressPlus={() => {
            fireHaptic('tap');
            if (!activeServer) {
              setAddServerOpen(true);
              return;
            }
            showActions('Orb actions', undefined, [
              {
                text: 'Attach image',
                onPress: async () => {
                  const res = await launchImageLibraryAsync();
                  const asset = !res.canceled && res.assets?.[0];
                  if (asset?.uri) {
                    setOrbImage({ uri: asset.uri, name: asset.fileName || 'image.jpg' });
                  }
                },
              },
              {
                text: 'Open terminal',
                onPress: () => setFullTerminalOpen(true),
              },
              {
                text: 'Connections / Servers',
                onPress: () => setConnectionsOpen(true),
              },
              {
                text: 'Quick settings',
                onPress: () => handleComposerPlus(),
              },
              { text: 'Cancel', style: 'cancel' },
            ]);
          }}
        />
      </Animated.View>

      <OrbFilterPopover
        visible={filterMenuOpen}
        selected={sessionFilter}
        counts={statusCounts}
        onSelect={(nextFilter) => {
          fireHaptic('select');
          setSessionFilter(nextFilter);
          setFilterMenuOpen(false);
        }}
        onClose={() => setFilterMenuOpen(false)}
        insetsTop={insets.top}
        hapticsEnabled={hapticsEnabled}
        hapticsProfile={hapticsProfile}
      />

      <OrbSessionActionsPopover
        visible={sessionMenuOpen}
        hasSession={Boolean(selectedSession)}
        currentStatus={
          selectedSession
            ? resolveSessionStatus(
                selectedSession,
                sessionStatusMap,
                sendingMessage,
                sendingSessionId
              )
            : null
        }
        onOpenTerminal={() => {
          setSessionMenuOpen(false);
          if (!activeServer) {
            note('Add a device first.', 'warning');
            setTimeout(() => setAddServerOpen(true), 240);
            return;
          }
          setTimeout(() => openTerminalFromHome(), 240);
        }}
        onOpenCoderLimits={() => {
          setSessionMenuOpen(false);
          if (!activeServer) {
            note('Add a device first.', 'warning');
            setTimeout(() => setAddServerOpen(true), 240);
            return;
          }
          setTimeout(() => setQuickSheetOpen(true), 240);
        }}
        onSelectStatus={(nextStatus) => {
          if (!selectedSession) return;
          updateSessionStatus(selectedSession.id, nextStatus);
          setSessionMenuOpen(false);
        }}
        onDelete={() => {
          if (!selectedSession) return;
          setSessionMenuOpen(false);
          handleDeleteSession(selectedSession.id);
        }}
        onClose={() => setSessionMenuOpen(false)}
        insetsTop={insets.top}
        hapticsEnabled={hapticsEnabled}
        hapticsProfile={hapticsProfile}
      />

      <OrbConnectionsSheet
        visible={connectionsOpen}
        servers={orbState.servers}
        activeServerId={activeServer?.id ?? null}
        onClose={() => setConnectionsOpen(false)}
        onSelectServer={(serverId) => {
          void activateServer(serverId)
            .then((next) => setOrbState(next))
            .catch(() => {});
          setConnectionsOpen(false);
        }}
        onAddConnection={() => setAddServerOpen(true)}
      />

      <OrbFullTerminalModal
        visible={fullTerminalOpen && Boolean(activeServer)}
        serverName={activeServer?.label || activeServer?.host || 'Server'}
        serverHost={activeServer?.host || ''}
        output={fullTerminalOutput}
        busy={fullTerminalBusy}
        onClose={() => setFullTerminalOpen(false)}
        onClear={() => setFullTerminalOutput('')}
        onSendCommand={(cmd) => {
          if (!activeServer) return;
          setFullTerminalBusy(true);
          setFullTerminalOutput((prev) => `${prev}${prev ? '\n' : ''}❯ ${cmd}\n`);
          void runTerminal(activeServer.id, cmd)
            .then((res) => {
              if (res.output) {
                setFullTerminalOutput((prev) => `${prev}${res.output}\n`);
              }
            })
            .catch((err) => {
              setFullTerminalOutput((prev) => `${prev}Error: ${err instanceof Error ? err.message : String(err)}\n`);
            })
            .finally(() => setFullTerminalBusy(false));
        }}
      />

      <AddServerModal
        visible={addServerOpen}
        onClose={() => setAddServerOpen(false)}
        onVerified={(nextState, server) => {
          setOrbState(nextState);
          setAddServerOpen(false);
          setSelectedSessionId(null);
          setInSessionView(false);
          note(
            server.connection === 'mosh'
              ? `Connected over Mosh to ${server.host}. Choose a coder to install.`
              : `Connected to ${server.host} over SSH. Choose a coder to install.`,
            'success'
          );
          setTimeout(() => setInstallCoderOpen(true), 300);
        }}
        hapticsEnabled={hapticsEnabled}
        hapticsProfile={hapticsProfile}
        insetsTop={insets.top}
        insetsBottom={insets.bottom}
      />

      <InstallCoderModal
        visible={installCoderOpen}
        server={activeServer}
        coders={orbState.coders}
        activeCoderId={activeCoder?.coderId ?? null}
        onClose={() => setInstallCoderOpen(false)}
        onInstalled={(nextState, coderName) => {
          setOrbState(nextState);
          setInstallCoderOpen(false);
          note(`${coderName} is ready on ${activeServer?.host ?? 'server'}.`, 'success');
        }}
        hapticsEnabled={hapticsEnabled}
        hapticsProfile={hapticsProfile}
        insetsTop={insets.top}
        insetsBottom={insets.bottom}
      />

      <OrbQuickSheetModal
        visible={quickSheetOpen && Boolean(activeServer)}
        server={activeServer}
        coders={orbState.coders}
        activeCoder={activeCoder}
        accounts={compactAccounts}
        loadingAccounts={compactAccountsLoading}
        onRefreshAccounts={() => void refreshCompactAccounts()}
        onSelectCoder={handleQuickSwitchCoder}
        onOpenTerminal={openTerminalFromQuickSheet}
        onOpenSettings={openSettingsFromQuickSheet}
        onOpenInstallCoder={openInstallFromQuickSheet}
        onClose={() => setQuickSheetOpen(false)}
        hapticsEnabled={hapticsEnabled}
        hapticsProfile={hapticsProfile}
        insetsTop={insets.top}
        insetsBottom={insets.bottom}
      />

      <OrbSettingsModal
        visible={orbSettingsOpen}
        state={orbState}
        health={health}
        hapticsEnabled={hapticsEnabled}
        hapticsProfile={hapticsProfile}
        onChangeHaptics={(next) => {
          onChangeHaptics?.(next);
          if (next) playOrbHaptic('select', true, hapticsProfile);
        }}
        onChangeHapticsProfile={handleChangeHapticsProfile}
        onClose={() => setOrbSettingsOpen(false)}
        onOpenAddServer={() => {
          setOrbSettingsOpen(false);
          setTimeout(() => setAddServerOpen(true), 300);
        }}
        onOpenInstallCoder={() => {
          setOrbSettingsOpen(false);
          setTimeout(() => setInstallCoderOpen(true), 300);
        }}
        onActivateServer={(serverId) => {
          fireHaptic('select');
          void activateServer(serverId)
            .then((next) => {
              setOrbState(next);
              setSelectedSessionId(null);
              setInSessionView(false);
            })
            .catch((err) =>
              note(err instanceof Error ? err.message : 'Failed to switch server.', 'error')
            );
        }}
        onDeleteServer={(serverId) => {
          void deleteServer(serverId)
            .then((next) => {
              setOrbState(next);
              setSelectedSessionId(null);
              setInSessionView(false);
              fireHaptic('success');
            })
            .catch((err) =>
              note(err instanceof Error ? err.message : 'Failed to delete server.', 'error')
            );
        }}
        onClearSessions={() => {
          void clearOrbSessions(activeServer?.id)
            .then((next) => {
              setOrbState(next);
              setSelectedSessionId(null);
              setInSessionView(false);
              fireHaptic('success');
            })
            .catch((err) =>
              note(err instanceof Error ? err.message : 'Failed to clear sessions.', 'error')
            );
        }}
        onOpenAppSettings={() => {
          setOrbSettingsOpen(false);
          setTimeout(() => onOpenProfile?.(), 260);
        }}
        onOpenTerminal={openTerminalFromSettings}
        insetsTop={insets.top}
        insetsBottom={insets.bottom}
      />

      <OrbTerminalModal
        visible={terminalOpen && Boolean(activeServer)}
        serverId={activeServer?.id}
        serverHost={activeServer?.host || ''}
        serverUsername={activeServer?.username || ''}
        onClose={closeTerminal}
        hapticsEnabled={hapticsEnabled}
        hapticsProfile={hapticsProfile}
        insetsTop={insets.top}
        insetsBottom={insets.bottom}
      />
    </View>
  );
};

const ProviderLimitCard: React.FC<{
  coder: { coderId: ProviderId; name: string };
  account: CoderAccount | null;
  loading?: boolean;
  hapticsEnabled?: boolean;
  hapticsProfile?: HapticsProfile;
  onRefresh?: () => void;
}> = ({
  coder,
  account,
  loading = false,
  hapticsEnabled = true,
  hapticsProfile = 'balanced',
  onRefresh,
}) => {
  const isSignedIn = Boolean(account?.signedIn);
  const statusLabel = account
    ? isSignedIn
      ? 'Connected'
      : 'Signed out'
    : loading
      ? 'Checking…'
      : '—';

  const statusPill = (
    <View style={[styles.semanticPill, isSignedIn ? styles.semanticPillPos : styles.semanticPillNeutral]}>
      <View
        style={[
          styles.semanticPillDot,
          { backgroundColor: isSignedIn ? '#1B7A43' : '#71717A' },
        ]}
      />
      <Text
        style={[
          styles.semanticPillText,
          isSignedIn ? styles.semanticPillTextPos : styles.semanticPillTextNeutral,
        ]}
      >
        {statusLabel}
      </Text>
      {onRefresh ? (
        <ArlenRefreshIcon
          size={11}
          color={isSignedIn ? '#0F5132' : '#55555B'}
          strokeWidth={ARLEN_ICON_STROKE}
        />
      ) : null}
    </View>
  );

  return (
    <View style={styles.providerLimitCard}>
      <View style={styles.providerCardHead}>
        {PROVIDER_SVGS[coder.coderId] ? (
          <SvgXml xml={PROVIDER_SVGS[coder.coderId]} width={20} height={20} />
        ) : (
          <ArlenTerminalIcon size={18} color="#101010" strokeWidth={ARLEN_ICON_STROKE} />
        )}
        <Text style={styles.providerCardName}>{coder.name}</Text>
        <View style={styles.providerCardSpacer} />
        {onRefresh ? (
          <TactilePressable
            onPress={onRefresh}
            haptic="tap"
            hapticsEnabled={hapticsEnabled}
            hapticsProfile={hapticsProfile}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={`Refresh ${coder.name} limits`}
          >
            {statusPill}
          </TactilePressable>
        ) : (
          statusPill
        )}
      </View>

      {(['5h', '7d'] as const).map((windowKey, idx) => {
        const w = account?.windows.find((x) => x.key === windowKey);
        const used = w?.usedPercent ?? null;
        const pct = used === null ? null : Math.min(100, Math.max(0, Math.round(used)));
        const timeLeft = w?.resetsAt ? formatTimeLeft(w.resetsAt) : null;
        const fillColor =
          pct === null
            ? '#EBEBF0'
            : pct >= 90
              ? '#C4242A'
              : pct >= 75
                ? '#B45309'
                : '#18181B';

        return (
          <View
            key={windowKey}
            style={[styles.compactLimitRow, idx === 1 && styles.compactLimitRowLast]}
          >
            <View style={styles.limitHeadRow}>
              <Text style={styles.compactLimitLabel}>
                {windowKey === '5h' ? '5-hour limit' : '7-day limit'}
              </Text>
              <Text style={styles.compactLimitValue}>
                {pct === null
                  ? 'Not reported'
                  : timeLeft
                    ? `${pct}% · ${timeLeft}`
                    : `${pct}% used`}
              </Text>
            </View>
            <View style={styles.compactLimitBarTrack}>
              <View
                style={[
                  styles.compactLimitBarFill,
                  {
                    width: `${pct ?? 0}%`,
                    backgroundColor: fillColor,
                  },
                ]}
              />
            </View>
          </View>
        );
      })}
    </View>
  );
};

const OrbQuickSheetModal: React.FC<{
  visible: boolean;
  server: OrbServerRecord | null;
  coders: OrbCoderRecord[];
  activeCoder: OrbCoderRecord | null;
  accounts: CoderAccount[];
  loadingAccounts: boolean;
  onRefreshAccounts: () => void;
  onSelectCoder: (coderId: ProviderId) => void;
  onOpenTerminal: () => void;
  onOpenSettings: () => void;
  onOpenInstallCoder: () => void;
  onClose: () => void;
  hapticsEnabled: boolean;
  hapticsProfile: HapticsProfile;
  insetsTop: number;
  insetsBottom: number;
}> = ({
  visible,
  server,
  coders,
  activeCoder,
  accounts,
  loadingAccounts,
  onRefreshAccounts,
  onSelectCoder,
  onOpenTerminal,
  onOpenSettings,
  onOpenInstallCoder,
  onClose,
  hapticsEnabled,
  hapticsProfile,
  insetsTop,
  insetsBottom,
}) => {
  const installedCoders = coders.filter((c) => c.status === 'installed');
  const activeAccount =
    accounts.find((a) => a.coderId === activeCoder?.coderId) || accounts[0] || null;

  const header = (
    <View style={styles.quickSheetHeader}>
      <View style={styles.quickSheetHostPill}>
        <View style={styles.greenDot} />
        <Text style={styles.hostPillText} numberOfLines={1}>
          {server?.host ?? 'Server'}
        </Text>
        {server?.connection && (
          <Text style={styles.quickSheetConnTag}>
            {server.connection === 'mosh' ? 'Mosh' : 'SSH'}
          </Text>
        )}
      </View>
      <TactilePressable
        onPress={onClose}
        haptic="sheetDismiss"
        hapticsEnabled={hapticsEnabled}
        hapticsProfile={hapticsProfile}
        style={styles.circleHit}
        accessibilityRole="button"
        accessibilityLabel="Close quick menu"
      >
        <View style={styles.circleBtn}>
          <ArlenCloseIcon size={16} color="#101010" strokeWidth={ARLEN_ICON_STROKE} />
        </View>
      </TactilePressable>
    </View>
  );

  return (
    <OrbSheet
      visible={visible}
      onClose={onClose}
      backdropLabel="Dismiss quick menu"
      insetsTop={insetsTop}
      hapticsEnabled={hapticsEnabled}
      hapticsProfile={hapticsProfile}
      cardStyle={[styles.sheetCard, styles.quickSheetCard]}
      header={header}
    >
      <View style={{ paddingBottom: Math.max(insetsBottom, 16) }}>
        {installedCoders.length > 1 && (
          <View style={styles.quickCoderChipsRow}>
            {installedCoders.map((c) => {
              const selected = c.coderId === activeCoder?.coderId;
              return (
                <TactilePressable
                  key={c.coderId}
                  onPress={() => onSelectCoder(c.coderId)}
                  haptic={null}
                  style={[
                    styles.coderChip,
                    styles.coderChipWithIcon,
                    selected && styles.coderChipSelected,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={`Switch coder to ${c.name}`}
                  accessibilityState={{ selected }}
                >
                  {PROVIDER_SVGS[c.coderId] ? (
                    <SvgXml xml={PROVIDER_SVGS[c.coderId]} width={15} height={15} />
                  ) : null}
                  <Text
                    style={[styles.coderChipText, selected && styles.coderChipTextSelected]}
                    numberOfLines={1}
                  >
                    {c.name}
                  </Text>
                </TactilePressable>
              );
            })}
          </View>
        )}

        <View style={styles.quickSheetStack}>
          {activeCoder ? (
            <ProviderLimitCard
              coder={activeCoder}
              account={activeAccount}
              loading={loadingAccounts}
              hapticsEnabled={hapticsEnabled}
              hapticsProfile={hapticsProfile}
              onRefresh={onRefreshAccounts}
            />
          ) : (
            <TactilePressable
              onPress={onOpenInstallCoder}
              haptic="tap"
              hapticsEnabled={hapticsEnabled}
              hapticsProfile={hapticsProfile}
              style={styles.quickInstallBanner}
              accessibilityRole="button"
              accessibilityLabel="Install a coder on this server"
            >
              <ArlenPlusIcon size={18} color="#101010" strokeWidth={ARLEN_ICON_STROKE} />
              <View style={styles.wizardOptionTexts}>
                <Text style={styles.wizardOptionTitle}>Install coder</Text>
                <Text style={styles.wizardOptionSub}>
                  Add Antigravity, Claude Code, Codex, or Cursor
                </Text>
              </View>
              <ArlenChevronRightIcon size={17} color="#66666D" strokeWidth={ARLEN_ICON_STROKE} />
            </TactilePressable>
          )}

          <View style={styles.orbActionSheetCard}>
            <TactilePressable
              onPress={onOpenTerminal}
              haptic="primary"
              hapticsEnabled={hapticsEnabled}
              hapticsProfile={hapticsProfile}
              style={styles.orbTerminalPill}
              accessibilityRole="button"
              accessibilityLabel="Open terminal"
            >
              <ArlenTerminalIcon size={18} color="#FFFFFF" strokeWidth={ARLEN_ICON_STROKE} />
              <Text style={styles.orbTerminalPillText}>Open terminal</Text>
            </TactilePressable>
            <TactilePressable
              onPress={onOpenSettings}
              haptic="tap"
              hapticsEnabled={hapticsEnabled}
              hapticsProfile={hapticsProfile}
              style={styles.orbSettingsPillBtn}
              accessibilityRole="button"
              accessibilityLabel="Open settings"
            >
              <ArlenSlidersIcon size={18} color="#101010" strokeWidth={ARLEN_ICON_STROKE} />
              <Text style={styles.orbSettingsPillText}>Settings</Text>
            </TactilePressable>
          </View>
        </View>
      </View>
    </OrbSheet>
  );
};

const AddServerModal: React.FC<{
  visible: boolean;
  onClose: () => void;
  onVerified: (state: OrbBackendState, server: OrbServerRecord) => void;
  hapticsEnabled: boolean;
  hapticsProfile: HapticsProfile;
  insetsTop: number;
  insetsBottom: number;
}> = ({
  visible,
  onClose,
  onVerified,
  hapticsEnabled,
  hapticsProfile,
  insetsTop,
  insetsBottom,
}) => {
  const [providerId, setProviderId] = useState<ServerProviderId>('instabox');
  const [host, setHost] = useState('');
  const [username, setUsername] = useState('user');
  const [port, setPort] = useState('22');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [apiKey, setApiKey] = useState('');
  const [connection, setConnection] = useState<'ssh' | 'mosh'>('ssh');
  const [moshCommand, setMoshCommand] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Wizard: 1 = provider, 2 = connection type, 3 = details for that type.
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [providerChoice, setProviderChoice] = useState<ServerProviderId | 'other'>('instabox');
  const reducedMotion = useReducedMotion();
  const userInputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const passInputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const portInputRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  useEffect(() => {
    if (visible) {
      setError(null);
      setVerifying(false);
      setShowPassword(false);
      setStep(1);
    }
  }, [visible]);

  const provider = SERVER_PROVIDERS.find((p) => p.id === providerId) ?? SERVER_PROVIDERS[0];
  const providerName = providerChoice === 'other' ? 'Other server' : provider.name;
  const effectiveProviderId = providerChoice;
  const liveParsedMosh = connection === 'mosh' ? parseMoshAddressInput(moshCommand) : null;

  const handleConnect = async () => {
    const trimmedHost = host.trim();
    const trimmedUser = username.trim();
    const parsedPort = Number(port.trim() || '22');

    const trimmedMoshCommand = moshCommand.trim();
    const parsedMoshAddress =
      connection === 'mosh' ? parseMoshAddressInput(trimmedMoshCommand) : null;
    if (connection === 'mosh') {
      if (!parsedMoshAddress) {
        playOrbHaptic('error', hapticsEnabled, hapticsProfile);
        setError('Enter a mosh address or SSH command, e.g. ssh -p 2222 user@host.');
        return;
      }
    } else {
      if (!isValidHostInput(trimmedHost)) {
        playOrbHaptic('error', hapticsEnabled, hapticsProfile);
        setError('Enter a valid IP address or hostname.');
        return;
      }
      if (!trimmedUser) {
        playOrbHaptic('error', hapticsEnabled, hapticsProfile);
        setError('Enter the SSH username.');
        return;
      }
      if (!password) {
        playOrbHaptic('error', hapticsEnabled, hapticsProfile);
        setError('Enter the SSH password.');
        return;
      }
      if (!Number.isInteger(parsedPort) || parsedPort < 1 || parsedPort > 65535) {
        playOrbHaptic('error', hapticsEnabled, hapticsProfile);
        setError('Enter a valid SSH port between 1 and 65535.');
        return;
      }
    }

    setError(null);
    setVerifying(true);
    try {
      const res = await verifyAndAddServer({
        providerId: effectiveProviderId,
        host: connection === 'mosh' ? '' : trimmedHost,
        port:
          connection === 'mosh'
            ? parsedMoshAddress?.sshPort ?? parsedPort
            : parsedPort,
        username:
          connection === 'mosh'
            ? parsedMoshAddress?.username ?? ''
            : trimmedUser,
        password: connection === 'mosh' ? '' : password,
        apiKey: connection === 'ssh' ? apiKey.trim() || undefined : undefined,
        connection,
        moshCommand: connection === 'mosh' ? trimmedMoshCommand : undefined,
        moshPort: parsedMoshAddress?.moshPort ?? 60000,
      });
      setPassword('');
      onVerified(res.state, res.server);
    } catch (err) {
      playOrbHaptic('error', hapticsEnabled, hapticsProfile);
      setError(err instanceof Error ? err.message : 'Server connection failed.');
    } finally {
      setVerifying(false);
    }
  };

  const header = (
    <View>
      <View style={[styles.layerHeader, styles.wizardHeader]}>
        <TactilePressable
          onPress={() => {
            setError(null);
            if (step === 1) onClose();
            else if (step === 2) setStep(1);
            else setStep(2);
          }}
          haptic={step === 1 ? 'sheetDismiss' : 'tap'}
          hapticsEnabled={hapticsEnabled}
          hapticsProfile={hapticsProfile}
          style={styles.circleHit}
          accessibilityRole="button"
          accessibilityLabel={
            step === 1
              ? 'Dismiss add server'
              : step === 2
                ? 'Back to provider selection'
                : 'Back to connection type'
          }
          hitSlop={6}
        >
          <View style={styles.circleBtn}>
            {step === 1 ? (
              <ArlenCloseIcon size={16} color="#101010" strokeWidth={ARLEN_ICON_STROKE} />
            ) : (
              <ArlenBackIcon size={18} color="#101010" strokeWidth={ARLEN_ICON_STROKE} />
            )}
          </View>
        </TactilePressable>
        <Text style={styles.layerTitle}>Add server</Text>
        <View style={styles.wizardStepPill}>
          <Text style={styles.wizardStepText}>{step}/3</Text>
        </View>
      </View>
      <View style={styles.wizardProgressTrack}>
        <View style={[styles.wizardProgressFill, { width: `${(step / 3) * 100}%` }]} />
      </View>
    </View>
  );

  const footer =
    step === 3 ? (
      <View
        style={[
          styles.wizardFooter,
          { paddingBottom: Math.max(insetsBottom, 14) },
        ]}
      >
        {error && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText} accessibilityLiveRegion="polite">
              {error}
            </Text>
          </View>
        )}
        <TactilePressable
          onPress={() => void handleConnect()}
          disabled={verifying}
          haptic="primary"
          hapticsEnabled={hapticsEnabled}
          hapticsProfile={hapticsProfile}
          style={[styles.primaryCta, verifying && styles.primaryCtaDisabled]}
          accessibilityRole="button"
          accessibilityLabel={connection === 'mosh' ? 'Connect with Mosh' : 'Connect server'}
          accessibilityState={{ disabled: verifying }}
        >
          {verifying ? (
            <View style={styles.ctaLoadingRow}>
              <ActivityIndicator size="small" color="#FFFFFF" />
              <Text style={styles.primaryCtaText}>Verifying connection…</Text>
            </View>
          ) : (
            <Text style={styles.primaryCtaText}>
              {connection === 'mosh' ? 'Connect with Mosh  →' : 'Connect server  →'}
            </Text>
          )}
        </TactilePressable>
      </View>
    ) : undefined;

  return (
    <OrbSheet
      visible={visible}
      onClose={onClose}
      backdropLabel="Close add server"
      insetsTop={insetsTop}
      keyboardAvoiding
      hapticsEnabled={hapticsEnabled}
      hapticsProfile={hapticsProfile}
      cardStyle={styles.sheetCard}
      header={header}
      footer={footer}
    >
      <View
        style={[
          styles.wizardScroll,
          styles.layerCardBody,
          { paddingBottom: step === 3 ? 16 : Math.max(insetsBottom, 18) },
        ]}
      >
        <Animated.View
          key={step}
          entering={reducedMotion ? undefined : FadeIn.duration(160)}
        >
          {step === 1 && (
            <>
              <Text style={styles.wizardQuestion}>Where is the server?</Text>
              <Text style={styles.wizardSub}>
                Choose a provider, or add any other host over SSH or Mosh.
              </Text>
              <View style={styles.serverTileRow}>
                {SERVER_PROVIDERS.map((p) => {
                  const isSelected = providerChoice === p.id;
                  return (
                    <TactilePressable
                      key={p.id}
                      onPress={() => {
                        setProviderId(p.id);
                        setProviderChoice(p.id);
                        setError(null);
                        setStep(2);
                      }}
                      haptic="select"
                      hapticsEnabled={hapticsEnabled}
                      hapticsProfile={hapticsProfile}
                      containerStyle={styles.flexOne}
                      style={[
                        styles.serverTile,
                        styles.providerTile,
                        isSelected && styles.serverTileSelected,
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel={`${p.name}, ${p.credential}`}
                      accessibilityState={{ selected: isSelected }}
                    >
                      <View style={styles.serverLogoWrap}>
                        <SvgXml xml={SERVER_PROVIDER_SVGS[p.id]} width={40} height={40} />
                      </View>
                      <Text style={styles.providerTileName}>{p.name}</Text>
                      <Text style={styles.providerTileSub}>{p.credential}</Text>
                    </TactilePressable>
                  );
                })}
              </View>
              <TactilePressable
                onPress={() => {
                  setProviderChoice('other');
                  setError(null);
                  setStep(2);
                }}
                haptic="select"
                hapticsEnabled={hapticsEnabled}
                hapticsProfile={hapticsProfile}
                style={[
                  styles.otherServerCard,
                  providerChoice === 'other' && styles.serverTileSelected,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Other server, any host over SSH or Mosh"
                accessibilityState={{ selected: providerChoice === 'other' }}
              >
                <View style={styles.fieldIconBadge}>
                  <ArlenServerIcon size={19} color="#101010" strokeWidth={ARLEN_ICON_STROKE} />
                </View>
                <View style={styles.wizardOptionTexts}>
                  <Text style={styles.wizardOptionTitle}>Other server</Text>
                  <Text style={styles.wizardOptionSub}>Any host over SSH or Mosh</Text>
                </View>
                <ArlenChevronRightIcon size={17} color="#66666D" strokeWidth={ARLEN_ICON_STROKE} />
              </TactilePressable>
            </>
          )}

          {step === 2 && (
            <>
              <Text style={styles.wizardQuestion}>How should Arlen connect?</Text>
              <Text style={styles.wizardSub}>
                {providerName} · SSH uses login credentials, Mosh needs the address only.
              </Text>
              <TactilePressable
                onPress={() => {
                  setConnection('ssh');
                  setError(null);
                  setStep(3);
                }}
                haptic="select"
                hapticsEnabled={hapticsEnabled}
                hapticsProfile={hapticsProfile}
                style={[
                  styles.wizardOptionCard,
                  connection === 'ssh' && styles.serverTileSelected,
                ]}
                accessibilityRole="button"
                accessibilityLabel="SSH connection, TCP"
                accessibilityState={{ selected: connection === 'ssh' }}
              >
                <View style={styles.fieldIconBadge}>
                  <ArlenTerminalIcon size={19} color="#101010" strokeWidth={ARLEN_ICON_STROKE} />
                </View>
                <View style={styles.wizardOptionTexts}>
                  <Text style={styles.wizardOptionTitle}>SSH</Text>
                  <Text style={styles.wizardOptionSub}>IP address, username and password</Text>
                </View>
                <ArlenChevronRightIcon size={17} color="#66666D" strokeWidth={ARLEN_ICON_STROKE} />
              </TactilePressable>
              <TactilePressable
                onPress={() => {
                  setConnection('mosh');
                  setError(null);
                  setStep(3);
                }}
                haptic="select"
                hapticsEnabled={hapticsEnabled}
                hapticsProfile={hapticsProfile}
                style={[
                  styles.wizardOptionCard,
                  connection === 'mosh' && styles.serverTileSelected,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Mosh connection, UDP 60000–61999"
                accessibilityState={{ selected: connection === 'mosh' }}
              >
                <View style={styles.fieldIconBadge}>
                  <ArlenGlobeIcon size={19} color="#101010" strokeWidth={ARLEN_ICON_STROKE} />
                </View>
                <View style={styles.wizardOptionTexts}>
                  <View style={styles.wizardOptionTitleRow}>
                    <Text style={styles.wizardOptionTitle}>Mosh</Text>
                    {providerChoice === 'instabox' && (
                      <View style={styles.recommendedPill}>
                        <Text style={styles.recommendedPillText}>Recommended</Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.wizardOptionSub}>Address only · UDP 60000–61999</Text>
                </View>
                <ArlenChevronRightIcon size={17} color="#66666D" strokeWidth={ARLEN_ICON_STROKE} />
              </TactilePressable>
            </>
          )}

          {step === 3 && connection === 'mosh' && (
            <>
              <Text style={styles.wizardQuestion}>Mosh address</Text>
              <Text style={styles.wizardSub}>{providerName} · paste an address or SSH command</Text>
              <View style={styles.fieldGroupBox}>
                <View style={styles.fieldHeaderRow}>
                  <Text style={styles.fieldLabel}>MOSH ADDRESS</Text>
                  <Text style={styles.fieldHelper}>Only this field</Text>
                </View>
                <View style={styles.fieldWhiteRow}>
                  <View style={styles.fieldIconBadge}>
                    <ArlenTerminalIcon size={18} color="#101010" strokeWidth={ARLEN_ICON_STROKE} />
                  </View>
                  <TextInput
                    style={styles.fieldTextInput}
                    value={moshCommand}
                    onChangeText={(v) => {
                      setMoshCommand(v);
                      if (error) setError(null);
                    }}
                    placeholder="mosh user@host"
                    placeholderTextColor="#6B6B72"
                    autoCapitalize="none"
                    autoCorrect={false}
                    returnKeyType="done"
                    onSubmitEditing={() => void handleConnect()}
                    accessibilityLabel="Mosh address"
                  />
                </View>
              </View>
              {liveParsedMosh && (
                <View style={styles.moshDetectedPill}>
                  <View style={styles.greenDot} />
                  <Text style={styles.moshDetectedText} numberOfLines={1}>
                    Detected: {liveParsedMosh.username ? `${liveParsedMosh.username}@` : ''}
                    {liveParsedMosh.host}
                    {liveParsedMosh.sshPort ? ` · SSH ${liveParsedMosh.sshPort}` : ''}
                    {liveParsedMosh.moshPort ? ` · Mosh ${liveParsedMosh.moshPort}` : ''}
                  </Text>
                </View>
              )}
              <View style={styles.moshNoteBox}>
                <Text style={styles.moshNote}>
                  {providerChoice === 'instabox'
                    ? 'Paste the SSH command from InstaBox (ssh -p 2222 …) or a mosh address. Arlen reuses its host and SSH port for Mosh on UDP 60000–61999.'
                    : 'Arlen connects over Mosh on UDP 60000–61999 using your workspace SSH key or config and verifies the host before saving.'}
                </Text>
              </View>
            </>
          )}

          {step === 3 && connection === 'ssh' && (
            <>
              <Text style={styles.wizardQuestion}>SSH details</Text>
              <Text style={styles.wizardSub}>{providerName} · host, credentials and port</Text>
              <View style={styles.fieldGroupBox}>
                <View style={styles.fieldHeaderRow}>
                  <Text style={styles.fieldLabel}>IP ADDRESS</Text>
                  <Text style={styles.fieldHelper}>IP address or hostname</Text>
                </View>
                <View style={styles.fieldWhiteRow}>
                  <View style={styles.fieldIconBadge}>
                    <ArlenGlobeIcon size={18} color="#101010" strokeWidth={ARLEN_ICON_STROKE} />
                  </View>
                  <TextInput
                    style={styles.fieldTextInput}
                    value={host}
                    onChangeText={(v) => {
                      setHost(v);
                      if (error) setError(null);
                    }}
                    placeholder="192.168.1.100"
                    placeholderTextColor="#6B6B72"
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="url"
                    returnKeyType="next"
                    onSubmitEditing={() => userInputRef.current?.focus()}
                    accessibilityLabel="Server IP address or hostname"
                  />
                </View>
              </View>

              <View style={[styles.fieldGroupBox, { marginTop: 12 }]}>
                <View style={styles.fieldHeaderRow}>
                  <Text style={styles.fieldLabel}>SSH CREDENTIALS</Text>
                  <Text style={styles.fieldHelper}>Verified live</Text>
                </View>
                <View style={styles.fieldWhiteRow}>
                  <View style={styles.fieldIconBadge}>
                    <ArlenUserIcon size={18} color="#101010" strokeWidth={ARLEN_ICON_STROKE} />
                  </View>
                  <TextInput
                    ref={userInputRef}
                    style={styles.fieldTextInput}
                    value={username}
                    onChangeText={(v) => {
                      setUsername(v);
                      if (error) setError(null);
                    }}
                    placeholder="user"
                    placeholderTextColor="#6B6B72"
                    autoCapitalize="none"
                    autoCorrect={false}
                    returnKeyType="next"
                    onSubmitEditing={() => passInputRef.current?.focus()}
                    accessibilityLabel="SSH username"
                  />
                </View>
                <View style={[styles.fieldWhiteRow, { marginTop: 8 }]}>
                  <View style={styles.fieldIconBadge}>
                    <ArlenLockIcon size={17} color="#101010" strokeWidth={ARLEN_ICON_STROKE} />
                  </View>
                  <TextInput
                    ref={passInputRef}
                    style={styles.fieldTextInput}
                    value={password}
                    onChangeText={(v) => {
                      setPassword(v);
                      if (error) setError(null);
                    }}
                    placeholder="Password"
                    placeholderTextColor="#6B6B72"
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    autoCorrect={false}
                    returnKeyType="next"
                    onSubmitEditing={() => portInputRef.current?.focus()}
                    accessibilityLabel="SSH password"
                  />
                  <Pressable
                    onPress={() => {
                      playOrbHaptic('tap', hapticsEnabled, hapticsProfile);
                      setShowPassword((p) => !p);
                    }}
                    hitSlop={8}
                    style={({ pressed }) => [styles.fieldEyeBtn, pressed && styles.pressed]}
                    accessibilityRole="button"
                    accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? (
                      <ArlenEyeOffIcon size={18} color="#55555B" strokeWidth={ARLEN_ICON_STROKE} />
                    ) : (
                      <ArlenEyeIcon size={18} color="#55555B" strokeWidth={ARLEN_ICON_STROKE} />
                    )}
                  </Pressable>
                </View>
                <View style={[styles.fieldWhiteRow, { marginTop: 8 }]}>
                  <View style={styles.fieldIconBadge}>
                    <ArlenTerminalIcon size={17} color="#101010" strokeWidth={ARLEN_ICON_STROKE} />
                  </View>
                  <TextInput
                    ref={portInputRef}
                    style={styles.fieldTextInput}
                    value={port}
                    onChangeText={(v) => {
                      setPort(v.replace(/[^0-9]/g, ''));
                      if (error) setError(null);
                    }}
                    placeholder="22"
                    placeholderTextColor="#6B6B72"
                    keyboardType="number-pad"
                    returnKeyType="done"
                    onSubmitEditing={() => void handleConnect()}
                    accessibilityLabel="SSH port"
                  />
                  <Text style={styles.fieldHelper}>Default 22</Text>
                </View>
              </View>

              {(providerChoice === 'hetzner' || providerChoice === 'vultr') && (
                <View style={[styles.fieldGroupBox, { marginTop: 12 }]}>
                  <View style={styles.fieldHeaderRow}>
                    <Text style={styles.fieldLabel}>{provider.credential.toUpperCase()}</Text>
                    <Text style={styles.fieldHelper}>Optional</Text>
                  </View>
                  <View style={styles.fieldWhiteRow}>
                    <TextInput
                      style={styles.fieldTextInput}
                      value={apiKey}
                      onChangeText={(v) => {
                        setApiKey(v);
                        if (error) setError(null);
                      }}
                      placeholder={`${provider.name} ${provider.credential.toLowerCase()}`}
                      placeholderTextColor="#6B6B72"
                      secureTextEntry
                      autoCapitalize="none"
                      autoCorrect={false}
                      accessibilityLabel={`${provider.name} ${provider.credential}`}
                    />
                  </View>
                </View>
              )}
            </>
          )}
        </Animated.View>
      </View>
    </OrbSheet>
  );
};

const InstallCoderModal: React.FC<{
  visible: boolean;
  server: OrbServerRecord | null;
  coders: OrbBackendState['coders'];
  activeCoderId?: ProviderId | null;
  onClose: () => void;
  onInstalled: (state: OrbBackendState, coderName: string) => void;
  hapticsEnabled: boolean;
  hapticsProfile: HapticsProfile;
  insetsTop: number;
  insetsBottom: number;
}> = ({
  visible,
  server,
  coders,
  activeCoderId,
  onClose,
  onInstalled,
  hapticsEnabled,
  hapticsProfile,
  insetsTop,
  insetsBottom,
}) => {
  const [selectedCoderId, setSelectedCoderId] = useState<ProviderId>('claude-code');
  const [job, setJob] = useState<CoderInstallJob | null>(null);
  const [error, setError] = useState<string | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (visible) {
      const firstInstalled = coders.find((c) => c.status === 'installed')?.coderId;
      setSelectedCoderId(activeCoderId ?? firstInstalled ?? 'claude-code');
      setError(null);
    } else {
      if (pollRef.current) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
      setJob(null);
      setError(null);
    }
  }, [visible, activeCoderId, coders]);

  useEffect(() => {
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, []);

  const selectedCoderDef =
    ORB_PROVIDERS.find((p) => p.id === selectedCoderId) ?? ORB_PROVIDERS[1];
  const existingInstalled = coders.find(
    (c) => c.coderId === selectedCoderId && c.status === 'installed'
  );
  const isInstalling = job?.status === 'installing';

  const handleAction = async () => {
    if (!server || isInstalling) return;
    setError(null);

    if (existingInstalled) {
      try {
        const nextState = await selectActiveCoder(server.id, selectedCoderId);
        onInstalled(nextState, selectedCoderDef.name);
      } catch (err) {
        playOrbHaptic('error', hapticsEnabled, hapticsProfile);
        setError(err instanceof Error ? err.message : 'Failed to switch coder.');
      }
      return;
    }

    try {
      const started = await startCoderInstall(server.id, selectedCoderId);
      setJob({
        jobId: started.jobId,
        serverId: server.id,
        coderId: selectedCoderId,
        coderName: selectedCoderDef.name,
        status: 'installing',
        progress: started.progress,
        step: started.step,
        logs: [],
        error: null,
        state: null,
      });

      if (pollRef.current) clearInterval(pollRef.current);
      pollRef.current = setInterval(() => {
        void pollCoderInstall(started.jobId)
          .then((latest) => {
            setJob(latest);
            if (latest.status === 'installed' && latest.state) {
              if (pollRef.current) {
                clearInterval(pollRef.current);
                pollRef.current = null;
              }
              onInstalled(latest.state, selectedCoderDef.name);
            } else if (latest.status === 'failed') {
              if (pollRef.current) {
                clearInterval(pollRef.current);
                pollRef.current = null;
              }
              playOrbHaptic('error', hapticsEnabled, hapticsProfile);
              setError(latest.error || 'Installation failed on remote server.');
            }
          })
          .catch((err) => {
            if (pollRef.current) {
              clearInterval(pollRef.current);
              pollRef.current = null;
            }
            playOrbHaptic('error', hapticsEnabled, hapticsProfile);
            setError(err instanceof Error ? err.message : 'Lost connection while installing.');
          });
      }, 600);
    } catch (err) {
      playOrbHaptic('error', hapticsEnabled, hapticsProfile);
      setError(err instanceof Error ? err.message : 'Could not start coder installation.');
    }
  };

  const header = (
    <View style={[styles.layerHeader, styles.installHeader]}>
      <TactilePressable
        onPress={onClose}
        haptic="sheetDismiss"
        hapticsEnabled={hapticsEnabled}
        hapticsProfile={hapticsProfile}
        style={styles.circleHit}
        accessibilityRole="button"
        accessibilityLabel="Dismiss install coder"
      >
        <View style={styles.circleBtn}>
          <ArlenCloseIcon size={16} color="#101010" strokeWidth={ARLEN_ICON_STROKE} />
        </View>
      </TactilePressable>
      <Text style={styles.layerTitle}>Install coder</Text>
      {server ? (
        <View style={styles.hostPill}>
          <View style={styles.greenDot} />
          <Text style={styles.hostPillText} numberOfLines={1}>
            {server.host}
          </Text>
        </View>
      ) : (
        <View style={styles.circleHit} />
      )}
    </View>
  );

  return (
    <OrbSheet
      visible={visible}
      onClose={onClose}
      backdropLabel="Close install coder"
      insetsTop={insetsTop}
      hapticsEnabled={hapticsEnabled}
      hapticsProfile={hapticsProfile}
      cardStyle={styles.sheetCard}
      header={header}
    >
      <View
        style={[
          styles.layerCardBody,
          { paddingTop: 2, paddingBottom: Math.max(insetsBottom, 16) },
        ]}
      >
        {server && (
          <Text style={styles.installCoderSub}>
            Choose an AI coder for {server.host}
          </Text>
        )}

        <View style={styles.coderGrid}>
          {ORB_PROVIDERS.map((coder) => {
            const isSelected = coder.id === selectedCoderId;
            const installedRecord = coders.find(
              (c) => c.coderId === coder.id && c.status === 'installed'
            );
            const isActive = coder.id === activeCoderId;
            return (
              <TactilePressable
                key={coder.id}
                onPress={() => {
                  if (!isInstalling) {
                    setSelectedCoderId(coder.id);
                    setError(null);
                  }
                }}
                haptic="select"
                hapticsEnabled={hapticsEnabled}
                hapticsProfile={hapticsProfile}
                containerStyle={styles.coderTileContainer}
                style={[styles.coderTile, isSelected && styles.coderTileSelected]}
                accessibilityRole="button"
                accessibilityLabel={coder.name}
                accessibilityState={{ selected: isSelected }}
              >
                <View style={styles.coderTileTop}>
                  <SvgXml xml={PROVIDER_SVGS[coder.id]} width={26} height={26} />
                  {installedRecord ? (
                    <View style={[styles.semanticPill, styles.semanticPillPos]}>
                      <Text style={[styles.semanticPillText, styles.semanticPillTextPos]}>
                        {isActive ? 'Active' : 'Installed'}
                      </Text>
                    </View>
                  ) : isSelected ? (
                    <ArlenCheckCircleIcon size={18} color="#101010" strokeWidth={ARLEN_ICON_STROKE} />
                  ) : null}
                </View>
                <Text style={styles.coderTileName} numberOfLines={1}>
                  {coder.name}
                </Text>
                <Text style={styles.coderTileSub} numberOfLines={1}>
                  {CODER_SHORT_SUBTITLES[coder.id]}
                </Text>
              </TactilePressable>
            );
          })}
        </View>

        {job && (
          <View style={styles.installProgressBox}>
            <View style={styles.installTrack}>
              <View style={[styles.installFill, { width: `${job.progress}%` }]} />
            </View>
            <Text style={styles.installStepText}>{job.step}</Text>
            {job.logs.length > 0 && (
              <View style={styles.installLogBox}>
                {job.logs.slice(-3).map((line, i) => (
                  <Text key={i} style={styles.installLogLine} numberOfLines={2}>
                    {line}
                  </Text>
                ))}
              </View>
            )}
          </View>
        )}

        {error && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText} accessibilityLiveRegion="polite">
              {error}
            </Text>
          </View>
        )}

        <TactilePressable
          onPress={() => void handleAction()}
          disabled={!server || isInstalling}
          haptic="primary"
          hapticsEnabled={hapticsEnabled}
          hapticsProfile={hapticsProfile}
          containerStyle={{ marginTop: 18 }}
          style={[
            styles.primaryCta,
            (!server || isInstalling) && styles.primaryCtaDisabled,
          ]}
          accessibilityRole="button"
          accessibilityLabel="Install coder"
          accessibilityState={{ disabled: !server || isInstalling }}
        >
          <Text style={styles.primaryCtaText}>
            {isInstalling
              ? 'Installing…'
              : existingInstalled
                ? `Use ${selectedCoderDef.name}  →`
                : 'Install coder  →'}
          </Text>
        </TactilePressable>
      </View>
    </OrbSheet>
  );
};

const CODER_PERMISSION_OPTIONS: Partial<
  Record<ProviderId, Array<{ value: string; label: string }>>
> = {
  'claude-code': [
    { value: 'default', label: 'Ask' },
    { value: 'acceptEdits', label: 'Auto-edit' },
    { value: 'plan', label: 'Plan' },
    { value: 'bypassPermissions', label: 'Full' },
  ],
  codex: [
    { value: 'untrusted', label: 'Ask' },
    { value: 'on-request', label: 'When needed' },
    { value: 'never', label: 'Never' },
  ],
  antigravity: [
    { value: 'ask', label: 'Ask' },
    { value: 'always-proceed', label: 'Always proceed' },
  ],
  commandcode: [
    { value: 'ask', label: 'Ask' },
    { value: 'auto', label: 'Auto' },
  ],
};

const CODEX_SANDBOX_OPTIONS = [
  { value: 'read-only', label: 'Read-only' },
  { value: 'workspace-write', label: 'Workspace' },
  { value: 'danger-full-access', label: 'Full' },
];

const ANTIGRAVITY_ARTIFACT_OPTIONS = [
  { value: 'ask', label: 'Ask' },
  { value: 'always-proceed', label: 'Always proceed' },
];

function formatTimeLeft(iso: string): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return '';
  const diffMs = then - Date.now();
  if (diffMs <= 0) return 'resetting…';
  const totalMinutes = Math.round(diffMs / 60000);
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;
  if (days >= 1) return `${days}d ${hours}h left`;
  if (hours >= 1) return `${hours}h ${minutes}m left`;
  return `${minutes}m left`;
}

function formatLimitReset(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${months[d.getMonth()]} ${d.getDate()}, ${hh}:${mm}`;
}

function CoderSegmentedOptions({
  label,
  options,
  value,
  onChange,
  hapticsEnabled = true,
  hapticsProfile = 'balanced',
  skipSelectHaptic = false,
}: {
  label: string;
  options: Array<{ value: string; label: string }>;
  value: string | null;
  onChange: (value: string) => void;
  hapticsEnabled?: boolean;
  hapticsProfile?: HapticsProfile;
  skipSelectHaptic?: boolean;
}) {
  return (
    <View style={styles.segmentBlock}>
      <Text style={styles.segmentLabel}>{label}</Text>
      <View style={styles.segmentedRow}>
        {options.map((option) => {
          const selected = value === option.value;
          return (
            <Pressable
              key={option.value}
              onPress={() => {
                if (!skipSelectHaptic) {
                  playOrbHaptic('select', hapticsEnabled, hapticsProfile);
                }
                onChange(option.value);
              }}
              style={[styles.segmentOption, selected && styles.segmentOptionSelected]}
              accessibilityRole="button"
              accessibilityLabel={`${label}: ${option.label}`}
              accessibilityState={{ selected }}
            >
              <Text
                style={[styles.segmentText, selected && styles.segmentTextSelected]}
                numberOfLines={1}
              >
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const OrbSettingsModal: React.FC<{
  visible: boolean;
  state: OrbBackendState;
  health: HealthResponse | null;
  hapticsEnabled: boolean;
  hapticsProfile: HapticsProfile;
  onChangeHaptics: (enabled: boolean) => void;
  onChangeHapticsProfile: (profile: HapticsProfile) => void;
  onClose: () => void;
  onOpenAddServer: () => void;
  onOpenInstallCoder: () => void;
  onActivateServer: (serverId: string) => void;
  onDeleteServer: (serverId: string) => void;
  onClearSessions: () => void;
  onOpenAppSettings: () => void;
  onOpenTerminal?: () => void;
  insetsTop: number;
  insetsBottom: number;
}> = ({
  visible,
  state,
  health,
  hapticsEnabled,
  hapticsProfile,
  onChangeHaptics,
  onChangeHapticsProfile,
  onClose,
  onOpenAddServer,
  onOpenInstallCoder,
  onActivateServer,
  onDeleteServer,
  onClearSessions,
  onOpenAppSettings,
  onOpenTerminal,
  insetsTop,
  insetsBottom,
}) => {
  const activeServerId = state.activeServer?.id;
  const activeCoderId = state.activeCoder?.coderId;
  const installedCoders = state.coders.filter((c) => c.status === 'installed');
  const [accounts, setAccounts] = useState<CoderAccount[] | null>(null);
  const [accountsLoading, setAccountsLoading] = useState(false);
  const [accountsError, setAccountsError] = useState<string | null>(null);
  const [selectedCoderId, setSelectedCoderId] = useState<ProviderId | null>(null);
  const [coderSettings, setCoderSettings] = useState<CoderSettings | null>(null);
  const [settingsLoading, setSettingsLoading] = useState(false);
  const [modelDraft, setModelDraft] = useState('');
  const [permissionDraft, setPermissionDraft] = useState<string | null>(null);
  const [sandboxDraft, setSandboxDraft] = useState<string | null>(null);
  const [artifactDraft, setArtifactDraft] = useState<string | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsNote, setSettingsNote] = useState<string | null>(null);
  // One static stop per page: every Orb Settings page fits a single screen
  // with no scrolling inside the window.
  const [settingsPage, setSettingsPage] = useState<'overview' | 'coder' | 'more'>(
    'overview'
  );

  useEffect(() => {
    if (visible) setSettingsPage('overview');
  }, [visible]);

  const loadAccounts = useCallback(async () => {
    if (!activeServerId) return;
    setAccountsLoading(true);
    setAccountsError(null);
    try {
      const list = await fetchCoderAccounts(activeServerId);
      setAccounts(list);
      setSelectedCoderId((prev) =>
        prev && list.some((a) => a.coderId === prev)
          ? prev
          : activeCoderId && list.some((a) => a.coderId === activeCoderId)
            ? activeCoderId
            : list[0]?.coderId || null
      );
    } catch (e) {
      setAccountsError(e instanceof Error ? e.message : 'Could not load coder account.');
    } finally {
      setAccountsLoading(false);
    }
  }, [activeCoderId, activeServerId]);

  useEffect(() => {
    if (visible && activeServerId) {
      void loadAccounts();
    }
  }, [visible, activeServerId, loadAccounts]);

  useEffect(() => {
    if (!visible || !activeServerId || !selectedCoderId) return;
    let cancelled = false;
    setSettingsLoading(true);
    setSettingsNote(null);
    fetchCoderSettings(activeServerId, selectedCoderId)
      .then((s) => {
        if (cancelled) return;
        setCoderSettings(s);
        setModelDraft(s.model || '');
        setPermissionDraft(s.permissionMode);
        setSandboxDraft(s.sandboxMode);
        setArtifactDraft(s.artifactReviewPolicy);
      })
      .catch(() => {
        if (!cancelled) setCoderSettings(null);
      })
      .finally(() => {
        if (!cancelled) setSettingsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [visible, activeServerId, selectedCoderId]);

  const selectedAccount =
    accounts?.find((a) => a.coderId === selectedCoderId) || accounts?.[0] || null;
  const chipCoders =
    accounts && accounts.length > 0
      ? accounts.map((a) => ({ coderId: a.coderId, name: a.name }))
      : installedCoders.map((c) => ({ coderId: c.coderId, name: c.name }));

  const handleSaveCoderSettings = async () => {
    if (!activeServerId || !selectedCoderId || savingSettings) return;
    setSavingSettings(true);
    setSettingsNote(null);
    try {
      const saved = await saveCoderSettings(activeServerId, selectedCoderId, {
        model: modelDraft.trim() || undefined,
        permissionMode: permissionDraft || undefined,
        sandboxMode: sandboxDraft || undefined,
        artifactReviewPolicy: artifactDraft || undefined,
      });
      setCoderSettings(saved);
      playOrbHaptic('success', hapticsEnabled, hapticsProfile);
      setSettingsNote('Saved on the server.');
    } catch (e) {
      playOrbHaptic('error', hapticsEnabled, hapticsProfile);
      setSettingsNote(e instanceof Error ? e.message : 'Could not save coder settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  const confirmDeleteServer = (srv: OrbServerRecord) => {
    playOrbHaptic('warning', hapticsEnabled, hapticsProfile);
    showActions(
      `Remove ${srv.host}?`,
      'Saved connection details for this server will be removed.',
      [
        {
          text: 'Remove server',
          style: 'destructive',
          onPress: () => onDeleteServer(srv.id),
        },
        { text: 'Cancel', style: 'cancel' },
      ]
    );
  };

  const confirmClearSessions = () => {
    if (state.sessions.length === 0) return;
    playOrbHaptic('warning', hapticsEnabled, hapticsProfile);
    showActions(
      'Clear Orb sessions?',
      `Remove ${state.sessions.length} saved session${state.sessions.length === 1 ? '' : 's'} from this workspace.`,
      [
        { text: 'Clear sessions', style: 'destructive', onPress: onClearSessions },
        { text: 'Cancel', style: 'cancel' },
      ]
    );
  };

  const header = (
    <View style={styles.orbSettingsHeader}>
      <TactilePressable
        onPress={onClose}
        haptic="sheetDismiss"
        hapticsEnabled={hapticsEnabled}
        hapticsProfile={hapticsProfile}
        style={styles.circleHit}
        accessibilityRole="button"
        accessibilityLabel="Dismiss Orb settings"
      >
        <View style={styles.circleBtn}>
          <ArlenCloseIcon size={16} color="#101010" strokeWidth={ARLEN_ICON_STROKE} />
        </View>
      </TactilePressable>
      <Text style={styles.orbSettingsTitle}>Orb Settings</Text>
      <View style={styles.circleHit} />
    </View>
  );

  const footer = (
    <View
      style={[
        styles.orbSettingsFooter,
        { paddingBottom: Math.max(insetsBottom, 16) },
      ]}
    >
      <TactilePressable
        onPress={onOpenAppSettings}
        haptic="tap"
        hapticsEnabled={hapticsEnabled}
        hapticsProfile={hapticsProfile}
        style={styles.appSettingsPill}
        accessibilityRole="button"
        accessibilityLabel="Open App Settings"
      >
        <Text style={styles.appSettingsPillText}>App Settings</Text>
      </TactilePressable>
    </View>
  );

  // Preserve SlideInDown reference cleanly for sheet enter consistency.
  void SlideInDown;

  return (
    <OrbSheet
      visible={visible}
      onClose={onClose}
      backdropLabel="Close Orb settings"
      insetsTop={insetsTop}
      fullHeight
      keyboardAvoiding
      hapticsEnabled={hapticsEnabled}
      hapticsProfile={hapticsProfile}
      cardStyle={styles.sheetCard}
      header={header}
      footer={footer}
    >
      <View style={styles.orbSettingsBody}>
        <View style={styles.settingsPageTabs}>
          {(
            [
              ['overview', 'Overview'],
              ['coder', 'Coder settings'],
              ['more', 'Haptics'],
            ] as const
          ).map(([page, label]) => {
            const selected = settingsPage === page;
            return (
              <TactilePressable
                key={page}
                onPress={() => setSettingsPage(page)}
                haptic="select"
                hapticsEnabled={hapticsEnabled}
                hapticsProfile={hapticsProfile}
                containerStyle={styles.settingsPageTabContainer}
                style={[
                  styles.settingsPageTab,
                  selected && styles.settingsPageTabSelected,
                ]}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                accessibilityLabel={label}
              >
                <Text
                  style={[
                    styles.settingsPageTabText,
                    selected && styles.settingsPageTabTextSelected,
                  ]}
                >
                  {label}
                </Text>
              </TactilePressable>
            );
          })}
        </View>

        {settingsPage === 'overview' && (
          <>
        {/* Top 3-Cell Summary Strip */}
        <View style={[styles.telemetryStrip, { marginTop: 4 }]}>
          <View style={styles.telemetryCell}>
            <Text style={styles.telemetryLabel}>Servers</Text>
            <Text style={styles.telemetryValue}>{state.servers.length}</Text>
          </View>
          <View style={styles.telemetryHairline} />
          <View style={[styles.telemetryCell, styles.telemetryCellWide]}>
            <Text style={styles.telemetryLabel}>Coder</Text>
            <Text style={styles.telemetryValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>
              {state.activeCoder?.name ?? 'None'}
            </Text>
          </View>
          <View style={styles.telemetryHairline} />
          <View style={[styles.telemetryCell, styles.telemetryCellCompact]}>
            <Text style={styles.telemetryLabel}>Sessions</Text>
            <Text style={styles.telemetryValue}>{state.sessions.length}</Text>
          </View>
        </View>

        <Text style={styles.groupHeading}>SERVERS</Text>
        <View style={styles.settingsGroup}>
          {state.servers.map((srv, idx) => {
            const srvSvg =
              srv.providerId !== 'other' ? SERVER_PROVIDER_SVGS[srv.providerId] : null;
            return (
              <View key={srv.id}>
                <View style={styles.settingsRow}>
                  <Pressable
                    onPress={() => onActivateServer(srv.id)}
                    style={({ pressed }) => [styles.settingsRowMain, pressed && styles.pressed]}
                    accessibilityRole="button"
                    accessibilityLabel={`Select server ${srv.host}`}
                  >
                    <View style={styles.serverRowBadge}>
                      {srvSvg ? (
                        <SvgXml xml={srvSvg} width={20} height={20} />
                      ) : (
                        <ArlenServerIcon size={18} color="#101010" strokeWidth={ARLEN_ICON_STROKE} />
                      )}
                    </View>
                    <View style={styles.settingsRowTexts}>
                      <Text style={styles.settingsRowTitle} numberOfLines={1}>
                        {srv.providerName} · {srv.host}
                      </Text>
                      <Text style={styles.settingsRowSub} numberOfLines={1}>
                        {srv.connection === 'mosh' ? 'Mosh' : 'SSH'} · port {srv.port}
                      </Text>
                    </View>
                    {srv.active && (
                      <View style={[styles.semanticPill, styles.semanticPillPos]}>
                        <Text style={[styles.semanticPillText, styles.semanticPillTextPos]}>
                          Active
                        </Text>
                      </View>
                    )}
                  </Pressable>
                  <Pressable
                    onPress={() => confirmDeleteServer(srv)}
                    hitSlop={8}
                    style={({ pressed }) => [styles.trashHitBtn, pressed && styles.pressed]}
                    accessibilityRole="button"
                    accessibilityLabel={`Delete server ${srv.host}`}
                  >
                    <ArlenTrashIcon size={17} color="#C4242A" strokeWidth={ARLEN_ICON_STROKE} />
                  </Pressable>
                </View>
                {idx < state.servers.length && <View style={styles.settingsDivider} />}
              </View>
            );
          })}
          <Pressable
            onPress={() => {
              playOrbHaptic('tap', hapticsEnabled, hapticsProfile);
              onOpenAddServer();
            }}
            style={({ pressed }) => [styles.settingsRow, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Add server"
          >
            <View style={styles.serverRowBadge}>
              <ArlenPlusIcon size={17} color="#101010" strokeWidth={ARLEN_ICON_STROKE} />
            </View>
            <Text style={styles.settingsRowTitle}>Add server</Text>
            <ArlenChevronRightIcon size={17} color="#66666D" strokeWidth={ARLEN_ICON_STROKE} />
          </Pressable>
        </View>

        {state.activeServer && (
          <>
            <Text style={styles.groupHeading}>CODER</Text>
            <View style={styles.settingsGroup}>
              <Pressable
                onPress={() => {
                  playOrbHaptic('tap', hapticsEnabled, hapticsProfile);
                  onOpenInstallCoder();
                }}
                style={({ pressed }) => [styles.settingsRow, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel="Install or switch coder"
              >
                <View style={styles.serverRowBadge}>
                  {state.activeCoder && PROVIDER_SVGS[state.activeCoder.coderId] ? (
                    <SvgXml
                      xml={PROVIDER_SVGS[state.activeCoder.coderId]}
                      width={20}
                      height={20}
                    />
                  ) : (
                    <ArlenTerminalIcon size={18} color="#101010" strokeWidth={ARLEN_ICON_STROKE} />
                  )}
                </View>
                <View style={styles.settingsRowTexts}>
                  <Text style={styles.settingsRowTitle}>
                    {state.activeCoder ? state.activeCoder.name : 'No coder installed'}
                  </Text>
                  <Text style={styles.settingsRowSub}>
                    {installedCoders.length} installed on {state.activeServer.host}
                  </Text>
                </View>
                <ArlenChevronRightIcon size={17} color="#66666D" strokeWidth={ARLEN_ICON_STROKE} />
              </Pressable>
            </View>

            <Text style={styles.groupHeading}>CODER ACCOUNT</Text>
            <View style={[styles.settingsGroup, styles.coderSectionBody]}>
              {chipCoders.length > 1 && (
                <View style={styles.coderChipRow}>
                  {chipCoders.map((c) => {
                    const selected = c.coderId === selectedCoderId;
                    return (
                      <TactilePressable
                        key={c.coderId}
                        onPress={() => setSelectedCoderId(c.coderId)}
                        haptic="select"
                        hapticsEnabled={hapticsEnabled}
                        hapticsProfile={hapticsProfile}
                        style={[
                          styles.coderChip,
                          styles.coderChipWithIcon,
                          selected && styles.coderChipSelected,
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel={`Coder account ${c.name}`}
                        accessibilityState={{ selected }}
                      >
                        {PROVIDER_SVGS[c.coderId] ? (
                          <SvgXml xml={PROVIDER_SVGS[c.coderId]} width={15} height={15} />
                        ) : null}
                        <Text
                          style={[styles.coderChipText, selected && styles.coderChipTextSelected]}
                          numberOfLines={1}
                        >
                          {c.name}
                        </Text>
                      </TactilePressable>
                    );
                  })}
                </View>
              )}
              {accountsLoading && !selectedAccount && (
                <Text style={styles.settingsRowSub}>Checking coder account…</Text>
              )}
              {accountsError && (
                <Text style={styles.settingsErrorText}>{accountsError}</Text>
              )}
              {!accountsLoading && !accountsError && chipCoders.length === 0 && (
                <Text style={styles.settingsRowSub}>No coder installed on this server yet.</Text>
              )}
              {selectedAccount && (
                <View style={styles.accountSummaryRow}>
                  <View style={styles.accountIconTile}>
                    {PROVIDER_SVGS[selectedAccount.coderId] ? (
                      <SvgXml
                        xml={PROVIDER_SVGS[selectedAccount.coderId]}
                        width={22}
                        height={22}
                      />
                    ) : (
                      <ArlenUserIcon size={18} color="#101010" strokeWidth={ARLEN_ICON_STROKE} />
                    )}
                  </View>
                  <View style={styles.settingsRowTexts}>
                    <Text style={styles.settingsRowTitle} numberOfLines={1}>
                      {selectedAccount.user ||
                        (selectedAccount.signedIn ? 'Signed in' : 'Signed out')}
                    </Text>
                    <Text style={styles.settingsRowSub} numberOfLines={1}>
                      {[
                        selectedAccount.name,
                        selectedAccount.plan,
                        state.activeServer?.host,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.semanticPill,
                      selectedAccount.signedIn
                        ? styles.semanticPillPos
                        : styles.semanticPillNeutral,
                    ]}
                  >
                    <View
                      style={[
                        styles.semanticPillDot,
                        {
                          backgroundColor: selectedAccount.signedIn ? '#1B7A43' : '#71717A',
                        },
                      ]}
                    />
                    <Text
                      style={[
                        styles.semanticPillText,
                        selectedAccount.signedIn
                          ? styles.semanticPillTextPos
                          : styles.semanticPillTextNeutral,
                      ]}
                    >
                      {selectedAccount.signedIn ? 'Signed in' : 'Signed out'}
                    </Text>
                  </View>
                </View>
              )}
              {(['5h', '7d'] as const).map((windowKey) => {
                const w = selectedAccount?.windows.find((x) => x.key === windowKey);
                const label = windowKey === '5h' ? '5 hour limit' : '7 day limit';
                const used = w?.usedPercent ?? null;
                const pct = used === null ? null : Math.min(100, Math.max(0, Math.round(used)));
                const resetText = w?.resetsAt ? `Resets ${formatLimitReset(w.resetsAt)}` : null;
                return (
                  <View key={windowKey} style={styles.limitRow}>
                    <View style={styles.limitHeadRow}>
                      <Text style={styles.settingsRowTitle}>{label}</Text>
                      <Text style={styles.limitValueText}>
                        {pct === null ? 'Not reported' : `${pct}% used`}
                      </Text>
                    </View>
                    <View style={styles.limitBarTrack}>
                      <View
                        style={[
                          styles.limitBarFill,
                          {
                            width: `${pct ?? 0}%`,
                            backgroundColor:
                              pct === null
                                ? '#EBEBF0'
                                : pct >= 90
                                  ? '#C4242A'
                                  : pct >= 75
                                    ? '#B45309'
                                    : '#18181B',
                          },
                        ]}
                      />
                    </View>
                    {resetText && <Text style={styles.settingsRowSub}>{resetText}</Text>}
                  </View>
                );
              })}
              {selectedAccount?.note && (
                <Text style={styles.settingsRowSub}>{selectedAccount.note}</Text>
              )}
              <View style={styles.quickButtonsRow}>
                <TactilePressable
                  onPress={() => onOpenTerminal?.()}
                  haptic="primary"
                  hapticsEnabled={hapticsEnabled}
                  hapticsProfile={hapticsProfile}
                  containerStyle={styles.flexOne}
                  style={styles.quickButtonDark}
                  accessibilityRole="button"
                  accessibilityLabel="Open terminal"
                >
                  <ArlenTerminalIcon size={17} color="#FFFFFF" strokeWidth={ARLEN_ICON_STROKE} />
                  <Text style={styles.quickButtonDarkText}>Terminal</Text>
                </TactilePressable>
                <TactilePressable
                  onPress={() => void loadAccounts()}
                  haptic="tap"
                  hapticsEnabled={hapticsEnabled}
                  hapticsProfile={hapticsProfile}
                  containerStyle={styles.flexOne}
                  style={styles.quickButtonLight}
                  accessibilityRole="button"
                  accessibilityLabel="Refresh coder status"
                >
                  <ArlenRefreshIcon size={17} color="#101010" strokeWidth={ARLEN_ICON_STROKE} />
                  <Text style={styles.quickButtonLightText}>Refresh</Text>
                </TactilePressable>
              </View>
            </View>
          </>
        )}
          </>
        )}

        {settingsPage === 'coder' && (
          <>
            {!selectedCoderId && (
              <View style={styles.settingsGroup}>
                <Text style={styles.settingsRowSub}>
                  Install a coder on this server to edit its settings.
                </Text>
              </View>
            )}
            {selectedCoderId && selectedCoderId !== 'cursor' && (
              <>
                <Text style={styles.groupHeading}>CODER SETTINGS</Text>
                <View style={[styles.settingsGroup, styles.coderSectionBody]}>
                  {settingsLoading ? (
                    <Text style={styles.settingsRowSub}>Loading settings…</Text>
                  ) : (
                    <>
                      {selectedCoderId !== 'antigravity' && (
                        <View style={styles.segmentBlock}>
                          <Text style={styles.segmentLabel}>Default model</Text>
                          <View style={styles.fieldWhiteRow}>
                            <View style={styles.fieldIconBadge}>
                              <ArlenTerminalIcon size={17} color="#101010" strokeWidth={ARLEN_ICON_STROKE} />
                            </View>
                            <TextInput
                              style={styles.fieldTextInput}
                              value={modelDraft}
                              onChangeText={setModelDraft}
                              placeholder={
                                selectedCoderId === 'claude-code' ? 'sonnet' : 'gpt-5'
                              }
                              placeholderTextColor="#6B6B72"
                              autoCapitalize="none"
                              autoCorrect={false}
                              accessibilityLabel="Coder model"
                            />
                          </View>
                        </View>
                      )}
                      {CODER_PERMISSION_OPTIONS[selectedCoderId] && (
                        <CoderSegmentedOptions
                          label="Permissions"
                          options={CODER_PERMISSION_OPTIONS[selectedCoderId]!}
                          value={permissionDraft}
                          onChange={setPermissionDraft}
                          hapticsEnabled={hapticsEnabled}
                          hapticsProfile={hapticsProfile}
                        />
                      )}
                      {selectedCoderId === 'codex' && (
                        <CoderSegmentedOptions
                          label="Sandbox"
                          options={CODEX_SANDBOX_OPTIONS}
                          value={sandboxDraft}
                          onChange={setSandboxDraft}
                          hapticsEnabled={hapticsEnabled}
                          hapticsProfile={hapticsProfile}
                        />
                      )}
                      {selectedCoderId === 'antigravity' && (
                        <CoderSegmentedOptions
                          label="Artifact reviews"
                          options={ANTIGRAVITY_ARTIFACT_OPTIONS}
                          value={artifactDraft}
                          onChange={setArtifactDraft}
                          hapticsEnabled={hapticsEnabled}
                          hapticsProfile={hapticsProfile}
                        />
                      )}
                      {coderSettings && (
                        <Text style={styles.settingsRowSub}>
                          {coderSettings.exists
                            ? `Writes to ${coderSettings.file} on the server.`
                            : `No settings file yet — saving creates ${coderSettings.file}.`}
                        </Text>
                      )}
                      <TactilePressable
                        onPress={() => void handleSaveCoderSettings()}
                        disabled={savingSettings}
                        haptic="primary"
                        hapticsEnabled={hapticsEnabled}
                        hapticsProfile={hapticsProfile}
                        style={[
                          styles.saveSettingsBtn,
                          savingSettings && styles.primaryCtaDisabled,
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel="Save coder settings"
                        accessibilityState={{ disabled: savingSettings }}
                      >
                        <Text style={styles.quickButtonDarkText}>
                          {savingSettings ? 'Saving…' : 'Save coder settings'}
                        </Text>
                      </TactilePressable>
                      {settingsNote && (
                        <Text
                          style={
                            settingsNote.startsWith('Saved')
                              ? styles.settingsSavedText
                              : styles.settingsErrorText
                          }
                          accessibilityLiveRegion="polite"
                        >
                          {settingsNote}
                        </Text>
                      )}
                    </>
                  )}
                </View>
              </>
            )}
            {selectedCoderId === 'cursor' && (
              <>
                <Text style={styles.groupHeading}>CODER SETTINGS</Text>
                <View style={[styles.settingsGroup, styles.coderSectionBody]}>
                  <Text style={styles.settingsRowSub}>
                    Cursor settings are managed by the Cursor CLI on this server.
                  </Text>
                </View>
              </>
            )}
          </>
        )}

        {settingsPage === 'more' && (
          <>
        <Text style={styles.groupHeading}>HAPTICS & VIBRATION</Text>
        <View style={[styles.settingsGroup, styles.coderSectionBody]}>
          <View style={styles.hapticsToggleRow}>
            <View style={styles.serverRowBadge}>
              <ArlenVibrateIcon size={18} color="#101010" strokeWidth={ARLEN_ICON_STROKE} />
            </View>
            <View style={styles.settingsRowTexts}>
              <Text style={styles.settingsRowTitle}>Tactile feedback</Text>
              <Text style={styles.settingsRowSub}>
                Subtle taps on sheets, controls and alerts
              </Text>
            </View>
            <ArlenSwitch
              value={hapticsEnabled}
              onValueChange={onChangeHaptics}
              accessibilityLabel="Orb tactile feedback"
            />
          </View>
          {hapticsEnabled && (
            <View style={styles.hapticsProfileWrap}>
              <CoderSegmentedOptions
                label="Vibration feel"
                options={HAPTICS_PROFILE_OPTIONS}
                value={hapticsProfile}
                onChange={(v) => onChangeHapticsProfile(v as HapticsProfile)}
                hapticsEnabled={hapticsEnabled}
                hapticsProfile={hapticsProfile}
                skipSelectHaptic
              />
            </View>
          )}
        </View>

        <Text style={styles.groupHeading}>LIVE BACKEND</Text>
        <View style={styles.settingsGroup}>
          <View style={styles.settingsRow}>
            <View style={styles.serverRowBadge}>
              <ArlenDatabaseIcon size={17} color="#101010" strokeWidth={ARLEN_ICON_STROKE} />
            </View>
            <Text style={styles.settingsRowTitle}>MongoDB Atlas</Text>
            <View
              style={[
                styles.semanticPill,
                health?.mongo ? styles.semanticPillPos : health === null ? styles.semanticPillNeutral : styles.semanticPillNeg,
              ]}
            >
              <View
                style={[
                  styles.semanticPillDot,
                  {
                    backgroundColor: health === null ? '#71717A' : health.mongo ? '#1B7A43' : '#C4242A',
                  },
                ]}
              />
              <Text
                style={[
                  styles.semanticPillText,
                  health?.mongo ? styles.semanticPillTextPos : health === null ? styles.semanticPillTextNeutral : styles.semanticPillTextNeg,
                ]}
              >
                {health === null ? 'Checking…' : health.mongo ? 'Connected' : 'Offline'}
              </Text>
            </View>
          </View>
          <View style={styles.settingsDivider} />
          <View style={styles.settingsRow}>
            <View style={styles.serverRowBadge}>
              <ArlenRefreshIcon size={17} color="#101010" strokeWidth={ARLEN_ICON_STROKE} />
            </View>
            <Text style={styles.settingsRowTitle}>NVIDIA NIM</Text>
            <View
              style={[
                styles.semanticPill,
                health?.nvidia ? styles.semanticPillPos : health === null ? styles.semanticPillNeutral : styles.semanticPillNeg,
              ]}
            >
              <View
                style={[
                  styles.semanticPillDot,
                  {
                    backgroundColor: health === null ? '#71717A' : health.nvidia ? '#1B7A43' : '#C4242A',
                  },
                ]}
              />
              <Text
                style={[
                  styles.semanticPillText,
                  health?.nvidia ? styles.semanticPillTextPos : health === null ? styles.semanticPillTextNeutral : styles.semanticPillTextNeg,
                ]}
              >
                {health === null ? 'Checking…' : health.nvidia ? 'Ready' : 'Offline'}
              </Text>
            </View>
          </View>
        </View>

        <Text style={styles.groupHeading}>SESSIONS</Text>
        <View style={styles.settingsGroup}>
          <View style={styles.settingsRow}>
            <Text style={styles.settingsRowTitle}>Saved sessions</Text>
            <Text style={styles.tabularMetaText}>{state.sessions.length} in MongoDB</Text>
          </View>
          <View style={styles.settingsDivider} />
          <Pressable
            onPress={confirmClearSessions}
            disabled={state.sessions.length === 0}
            style={({ pressed }) => [
              styles.settingsRow,
              state.sessions.length === 0 && styles.disabledRow,
              pressed && styles.pressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Clear Orb sessions"
            accessibilityState={{ disabled: state.sessions.length === 0 }}
          >
            <ArlenTrashIcon size={18} color="#C4242A" strokeWidth={ARLEN_ICON_STROKE} />
            <Text style={[styles.settingsRowTitle, { color: '#C4242A' }]}>
              Clear Orb sessions
            </Text>
          </Pressable>
        </View>
          </>
        )}
      </View>
    </OrbSheet>
  );
};

const TERMINAL_QUICK_COMMANDS = ['pwd', 'ls -la', 'git status', 'whoami', 'df -h', 'uname -a'];

interface TerminalExecEntry {
  id: string;
  cmd: string;
  output: string | null;
}

const OrbTerminalModal: React.FC<{
  visible: boolean;
  serverId?: string;
  serverHost: string;
  serverUsername?: string;
  onClose: () => void;
  hapticsEnabled: boolean;
  hapticsProfile: HapticsProfile;
  insetsTop: number;
  insetsBottom: number;
}> = ({
  visible,
  serverId,
  serverHost,
  serverUsername,
  onClose,
  hapticsEnabled,
  hapticsProfile,
  insetsTop,
  insetsBottom,
}) => {
  const [transcript, setTranscript] = useState<TerminalExecEntry[]>([]);
  const [pane, setPane] = useState('');
  const [mode, setMode] = useState<'tmux' | 'exec' | null>(null);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const capture = useCallback(async () => {
    if (!serverId) return;
    try {
      const res = await runTerminal(serverId);
      setMode(res.mode);
      if (res.mode === 'tmux') setPane(res.output);
    } catch {
      // Capture is best-effort; command execution works in exec mode.
    }
  }, [serverId]);

  useEffect(() => {
    if (visible) {
      setTranscript([]);
      setPane('');
      setMode(null);
      setError(null);
      setInput('');
      void capture();
    }
  }, [visible, capture]);

  useEffect(() => {
    if (!visible || mode !== 'tmux') return;
    const timer = setInterval(() => {
      void capture();
    }, 2500);
    return () => clearInterval(timer);
  }, [visible, mode, capture]);

  useEffect(() => {
    const timer = setTimeout(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    }, 60);
    return () => clearTimeout(timer);
  }, [transcript, pane, visible]);

  const sendCommand = async (override?: string) => {
    const command = (override ?? input).trim();
    if (!command || !serverId || busy) return;
    setBusy(true);
    setError(null);
    if (!override) setInput('');
    const entryId = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    try {
      const res = await runTerminal(serverId, command);
      setMode(res.mode);
      if (res.mode === 'tmux') {
        setPane(res.output);
      } else {
        setTranscript((prev) => [
          ...prev,
          { id: entryId, cmd: command, output: res.output || '(no output)' },
        ]);
      }
      playOrbHaptic('success', hapticsEnabled, hapticsProfile);
    } catch (e) {
      playOrbHaptic('error', hapticsEnabled, hapticsProfile);
      setError(e instanceof Error ? e.message : 'Terminal command failed.');
      setTranscript((prev) => [...prev, { id: entryId, cmd: command, output: null }]);
    } finally {
      setBusy(false);
    }
  };

  const statusHostLabel = serverUsername ? `${serverUsername}@${serverHost}` : serverHost;

  const header = (
    <View style={styles.orbSettingsHeader}>
      <TactilePressable
        onPress={onClose}
        haptic="sheetDismiss"
        hapticsEnabled={hapticsEnabled}
        hapticsProfile={hapticsProfile}
        style={styles.circleHit}
        accessibilityRole="button"
        accessibilityLabel="Close terminal"
      >
        <View style={styles.circleBtn}>
          <ArlenCloseIcon size={16} color="#101010" strokeWidth={ARLEN_ICON_STROKE} />
        </View>
      </TactilePressable>
      <View style={styles.terminalHeaderCenter}>
        <Text style={styles.orbSettingsTitle}>Terminal</Text>
        <View style={styles.terminalHeaderSub}>
          <View style={styles.greenDot} />
          <Text style={styles.settingsRowSub} numberOfLines={1}>
            {serverHost}
          </Text>
        </View>
      </View>
      <View style={styles.terminalModePill}>
        <Text style={styles.terminalModeText}>{mode === 'tmux' ? 'tmux' : 'SSH exec'}</Text>
      </View>
    </View>
  );

  return (
    <OrbSheet
      visible={visible}
      onClose={onClose}
      backdropLabel="Close terminal backdrop"
      insetsTop={insetsTop}
      fullHeight
      keyboardAvoiding
      hapticsEnabled={hapticsEnabled}
      hapticsProfile={hapticsProfile}
      cardStyle={styles.sheetCard}
      header={header}
    >
      <View style={styles.terminalOutputBox}>
        <View style={styles.terminalStatusBar}>
          <View style={styles.terminalStatusLeft}>
            <View style={styles.greenDot} />
            <Text style={styles.terminalStatusText} numberOfLines={1}>
              {mode === 'tmux' ? `tmux live · ${serverHost}` : statusHostLabel}
            </Text>
          </View>
          {busy ? (
            <ActivityIndicator size="small" color="#93C5FD" />
          ) : mode === 'tmux' ? (
            <Pressable
              onPress={() => {
                playOrbHaptic('tap', hapticsEnabled, hapticsProfile);
                void capture();
              }}
              hitSlop={8}
              style={({ pressed }) => [styles.terminalStatusAction, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Refresh terminal output"
            >
              <Text style={styles.terminalStatusActionText}>Refresh</Text>
            </Pressable>
          ) : transcript.length > 0 ? (
            <Pressable
              onPress={() => {
                playOrbHaptic('tap', hapticsEnabled, hapticsProfile);
                setTranscript([]);
              }}
              hitSlop={8}
              style={({ pressed }) => [styles.terminalStatusAction, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Clear terminal output"
            >
              <Text style={styles.terminalStatusActionText}>Clear</Text>
            </Pressable>
          ) : null}
        </View>
        <ScrollView
          ref={scrollRef}
          style={styles.terminalOutputScroll}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {mode === 'tmux' ? (
            <Text style={styles.terminalOutputText} selectable>
              {pane || 'Starting terminal…'}
            </Text>
          ) : transcript.length > 0 ? (
            transcript.map((entry) => (
              <View key={entry.id} style={styles.terminalEntryBlock}>
                <Text style={styles.terminalCmdText} selectable>
                  {`$ ${entry.cmd}`}
                </Text>
                {entry.output !== null && (
                  <Text style={styles.terminalOutputText} selectable>
                    {entry.output}
                  </Text>
                )}
              </View>
            ))
          ) : (
            <Text style={styles.terminalOutputEmpty}>
              No output yet. Run a command below.
            </Text>
          )}
        </ScrollView>
      </View>

      <View style={styles.terminalAccessoryBar}>
        <View style={styles.terminalAccessoryPill}>
          {(['esc', 'ctrl-c', 'tab'] as const).map((k) => (
            <Pressable
              key={k}
              onPress={() => {
                playOrbHaptic('tap', hapticsEnabled, hapticsProfile);
                if (k === 'ctrl-c') void sendCommand('\x03');
                else if (k === 'esc') void sendCommand('\x1b');
                else setInput((prev) => `${prev}\t`);
              }}
              style={({ pressed }) => [styles.terminalAccessoryKey, pressed && styles.pressed]}
            >
              <Text style={styles.terminalAccessoryText}>{k === 'ctrl-c' ? 'ctrl' : k}</Text>
            </Pressable>
          ))}
        </View>
        <View style={styles.terminalAccessoryPill}>
          {['~', '|', '/'].map((sym) => (
            <Pressable
              key={sym}
              onPress={() => {
                playOrbHaptic('tap', hapticsEnabled, hapticsProfile);
                setInput((prev) => `${prev}${sym}`);
              }}
              style={({ pressed }) => [styles.terminalAccessoryKey, pressed && styles.pressed]}
            >
              <Text style={styles.terminalAccessoryText}>{sym}</Text>
            </Pressable>
          ))}
        </View>
        <View style={styles.terminalAccessoryPill}>
          {['↑', '↓'].map((arrow) => (
            <Pressable
              key={arrow}
              onPress={() => {
                playOrbHaptic('tap', hapticsEnabled, hapticsProfile);
                void sendCommand(arrow === '↑' ? '\x1b[A' : '\x1b[B');
              }}
              style={({ pressed }) => [styles.terminalAccessoryKey, pressed && styles.pressed]}
            >
              <Text style={styles.terminalAccessoryText}>{arrow}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={[styles.terminalQuickScroll, styles.terminalQuickRow]}>
        {TERMINAL_QUICK_COMMANDS.map((cmd) => (
          <TactilePressable
            key={cmd}
            onPress={() => void sendCommand(cmd)}
            disabled={busy}
            haptic="tap"
            hapticsEnabled={hapticsEnabled}
            hapticsProfile={hapticsProfile}
            style={styles.terminalChip}
            accessibilityRole="button"
            accessibilityLabel={`Run ${cmd}`}
          >
            <Text style={styles.terminalChipText}>{cmd}</Text>
          </TactilePressable>
        ))}
      </View>

      {error && (
        <Text style={[styles.settingsErrorText, { paddingHorizontal: 18 }]}>{error}</Text>
      )}

      <View
        style={[
          styles.terminalInputRow,
          { paddingBottom: Math.max(insetsBottom, 14) },
        ]}
      >
        <View style={styles.terminalInputPill}>
          <Text style={styles.terminalInputPrefix}>$</Text>
          <TextInput
            style={styles.terminalInputField}
            value={input}
            onChangeText={setInput}
            placeholder="Type a command…"
            placeholderTextColor="#6B6B72"
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="send"
            onSubmitEditing={() => void sendCommand()}
            accessibilityLabel="Terminal command"
          />
          {input.length > 0 && (
            <Pressable
              onPress={() => {
                playOrbHaptic('tap', hapticsEnabled, hapticsProfile);
                setInput('');
              }}
              hitSlop={8}
              style={({ pressed }) => [styles.terminalInputClear, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Clear command"
            >
              <ArlenCloseIcon size={12} color="#55555B" strokeWidth={ARLEN_ICON_STROKE} />
            </Pressable>
          )}
        </View>
        <TactilePressable
          onPress={() => void sendCommand()}
          disabled={busy || !input.trim()}
          haptic="primary"
          hapticsEnabled={hapticsEnabled}
          hapticsProfile={hapticsProfile}
          style={[
            styles.terminalSendBtn,
            (!input.trim() || busy) && styles.terminalSendBtnDisabled,
          ]}
          accessibilityRole="button"
          accessibilityLabel="Send terminal command"
          accessibilityState={{ disabled: busy || !input.trim() }}
        >
          <Text style={styles.terminalSendText}>{busy ? '…' : 'Run'}</Text>
        </TactilePressable>
      </View>
    </OrbSheet>
  );
};

const OrbFilterPopover: React.FC<{
  visible: boolean;
  selected: OrbSessionFilter;
  counts: Record<OrbSessionFilter, number>;
  onSelect: (filter: OrbSessionFilter) => void;
  onClose: () => void;
  insetsTop: number;
  hapticsEnabled: boolean;
  hapticsProfile: HapticsProfile;
}> = ({
  visible,
  selected,
  counts,
  onSelect,
  onClose,
  insetsTop,
  hapticsEnabled,
  hapticsProfile,
}) => {
  const reducedMotion = useReducedMotion();
  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      animationType="none"
      onRequestClose={onClose}
    >
      <View style={styles.popoverRoot}>
        <Pressable
          onPress={onClose}
          style={styles.popoverBackdrop}
          accessibilityRole="button"
          accessibilityLabel="Close filter menu"
        />
        <Animated.View
          entering={
            reducedMotion
              ? undefined
              : FadeInDown.duration(160).springify().damping(28).stiffness(420)
          }
          style={[styles.popoverCard, { top: Math.max(insetsTop, 12) + 58 }]}
        >
          {ORB_FILTER_OPTIONS.map((opt) => {
            const isSelected = selected === opt.id;
            const count = counts[opt.id];
            return (
              <TactilePressable
                key={opt.id}
                onPress={() => onSelect(opt.id)}
                haptic="select"
                hapticsEnabled={hapticsEnabled}
                hapticsProfile={hapticsProfile}
                style={[styles.popoverRow, isSelected && styles.popoverRowSelected]}
                accessibilityRole="button"
                accessibilityLabel={opt.label}
                accessibilityState={{ selected: isSelected }}
              >
                <View style={styles.popoverCheckSlot}>
                  {isSelected ? (
                    <ArlenCheckIcon size={15} color="#101010" strokeWidth={2.2} />
                  ) : null}
                </View>
                {renderFilterOptionIcon(opt.id, isSelected ? '#101010' : '#3A3A40', 17)}
                <Text
                  style={[styles.popoverLabel, isSelected && styles.popoverLabelSelected]}
                  numberOfLines={1}
                >
                  {opt.label}
                </Text>
                {count > 0 ? <Text style={styles.popoverCount}>{count}</Text> : null}
              </TactilePressable>
            );
          })}
        </Animated.View>
      </View>
    </Modal>
  );
};

const OrbSessionActionsPopover: React.FC<{
  visible: boolean;
  hasSession: boolean;
  currentStatus: OrbSessionStatus | null;
  onOpenTerminal: () => void;
  onOpenCoderLimits: () => void;
  onSelectStatus: (status: OrbSessionStatus) => void;
  onDelete: () => void;
  onClose: () => void;
  insetsTop: number;
  hapticsEnabled: boolean;
  hapticsProfile: HapticsProfile;
}> = ({
  visible,
  hasSession,
  currentStatus,
  onOpenTerminal,
  onOpenCoderLimits,
  onSelectStatus,
  onDelete,
  onClose,
  insetsTop,
  hapticsEnabled,
  hapticsProfile,
}) => {
  const reducedMotion = useReducedMotion();
  if (!visible) return null;

  const statusChoices = ORB_FILTER_OPTIONS.filter(
    (o): o is { id: OrbSessionStatus; label: string } =>
      o.id !== 'all' && o.id !== 'working'
  );

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      animationType="none"
      onRequestClose={onClose}
    >
      <View style={styles.popoverRoot}>
        <Pressable
          onPress={onClose}
          style={styles.popoverBackdrop}
          accessibilityRole="button"
          accessibilityLabel="Close session actions"
        />
        <Animated.View
          entering={reducedMotion ? undefined : FadeIn.duration(140)}
          style={[styles.popoverCard, { top: Math.max(insetsTop, 12) + 52 }]}
        >
          <TactilePressable
            onPress={onOpenTerminal}
            haptic="tap"
            hapticsEnabled={hapticsEnabled}
            hapticsProfile={hapticsProfile}
            style={styles.popoverRow}
            accessibilityRole="button"
            accessibilityLabel="Open terminal"
          >
            <View style={styles.popoverCheckSlot} />
            <ArlenTerminalIcon size={17} color="#101010" strokeWidth={ARLEN_ICON_STROKE} />
            <Text style={styles.popoverLabel}>Open terminal</Text>
          </TactilePressable>
          <TactilePressable
            onPress={onOpenCoderLimits}
            haptic="tap"
            hapticsEnabled={hapticsEnabled}
            hapticsProfile={hapticsProfile}
            style={styles.popoverRow}
            accessibilityRole="button"
            accessibilityLabel="Coder and limits"
          >
            <View style={styles.popoverCheckSlot} />
            <ArlenSlidersIcon size={17} color="#101010" strokeWidth={ARLEN_ICON_STROKE} />
            <Text style={styles.popoverLabel}>Coder & limits</Text>
          </TactilePressable>

          {hasSession && (
            <>
              <View style={styles.popoverDivider} />
              <Text style={styles.popoverGroupTitle}>STATUS</Text>
              {statusChoices.map((opt) => {
                const isSelected = currentStatus === opt.id;
                return (
                  <TactilePressable
                    key={opt.id}
                    onPress={() => onSelectStatus(opt.id)}
                    haptic={null}
                    style={[styles.popoverRow, isSelected && styles.popoverRowSelected]}
                    accessibilityRole="button"
                    accessibilityLabel={opt.label}
                    accessibilityState={{ selected: isSelected }}
                  >
                    <View style={styles.popoverCheckSlot}>
                      {isSelected ? (
                        <ArlenCheckIcon size={15} color="#101010" strokeWidth={2.2} />
                      ) : null}
                    </View>
                    {renderFilterOptionIcon(opt.id, isSelected ? '#101010' : '#3A3A40', 16)}
                    <Text
                      style={[styles.popoverLabel, isSelected && styles.popoverLabelSelected]}
                      numberOfLines={1}
                    >
                      {opt.label}
                    </Text>
                  </TactilePressable>
                );
              })}
              <View style={styles.popoverDivider} />
              <TactilePressable
                onPress={onDelete}
                haptic="warning"
                hapticsEnabled={hapticsEnabled}
                hapticsProfile={hapticsProfile}
                style={styles.popoverRow}
                accessibilityRole="button"
                accessibilityLabel="Delete session"
              >
                <View style={styles.popoverCheckSlot} />
                <ArlenTrashIcon size={16} color="#C4242A" strokeWidth={ARLEN_ICON_STROKE} />
                <Text style={[styles.popoverLabel, styles.popoverDangerLabel]}>
                  Delete session
                </Text>
              </TactilePressable>
            </>
          )}
        </Animated.View>
      </View>
    </Modal>
  );
};

function formatCompactDuration(sec?: number | null): string | undefined {
  if (typeof sec !== 'number' || !Number.isFinite(sec) || sec <= 0) return undefined;
  if (sec < 1) return '<1s';
  if (sec < 59.5) return `${Math.round(sec)}s`;
  const totalSec = Math.round(sec);
  const mins = Math.floor(totalSec / 60);
  const rem = totalSec % 60;
  return rem > 0 ? `${mins}m ${rem}s` : `${mins}m`;
}

function sanitizeTurnDuration(
  reported?: number | null,
  steps: OrbTraceStep[] = []
): number | null {
  const stepSum = steps.reduce(
    (sum, s) =>
      typeof s.durationSeconds === 'number' &&
      Number.isFinite(s.durationSeconds) &&
      s.durationSeconds > 0 &&
      s.durationSeconds < 600
        ? sum + s.durationSeconds
        : sum,
    0
  );
  if (typeof reported === 'number' && Number.isFinite(reported) && reported > 0) {
    if (reported <= 3600) return reported;
    return stepSum > 0 && stepSum < 600 ? stepSum : null;
  }
  return stepSum > 0 && stepSum < 600 ? stepSum : null;
}

function formatTraceStepTitle(step: OrbTraceStep): string {
  const params = step.parameters || {};
  const name = step.toolName || step.kind;
  const active = step.state === 'ACTIVE';
  const suffix = active ? '...' : '';
  if (step.kind === 'subagent') {
    const first = step.subagents?.[0];
    const label = step.subagentName || first?.role || first?.type_name || 'subagent';
    return `${active ? 'Running agent' : 'Agent'}: ${label}${suffix}`;
  }
  if (name === 'run_command') {
    const cmd =
      typeof params.CommandLine === 'string'
        ? params.CommandLine
        : typeof params.command === 'string'
          ? params.command
          : '';
    const shortCmd = cmd.trim().replace(/\s+/g, ' ').slice(0, 44);
    return `${active ? 'Running' : 'Ran'} ${shortCmd || 'command'}${suffix}`;
  }
  if (name === 'view_file' || name === 'read_file' || name === 'Read') {
    const raw = String(params.Path || params.file_path || params.path || '');
    const base = raw.split('/').filter(Boolean).pop() || 'file';
    return `${active ? 'Reading' : 'Read'} ${base}${suffix}`;
  }
  if (
    name === 'write_to_file' ||
    name === 'replace_file_content' ||
    name === 'multi_replace_file_content' ||
    name === 'edit_file' ||
    name === 'write_file' ||
    name === 'Edit' ||
    name === 'Write'
  ) {
    const raw = String(params.TargetFile || params.Path || params.file_path || params.path || '');
    const base = raw.split('/').filter(Boolean).pop() || 'file';
    return `${active ? 'Editing' : 'Edited'} ${base}${suffix}`;
  }
  if (name === 'grep_search' || name === 'Grep') {
    const q = String(params.Query || params.pattern || '').slice(0, 28);
    return q
      ? `${active ? 'Searching' : 'Searched'} “${q}”${suffix}`
      : `${active ? 'Searching' : 'Searched'} workspace${suffix}`;
  }
  if (name === 'search_web' || name === 'websearch' || name === 'web_search') {
    const q = String(params.Query || params.query || '').slice(0, 28);
    return q
      ? `${active ? 'Searching' : 'Searched'} “${q}”${suffix}`
      : `${active ? 'Searching' : 'Searched'} web${suffix}`;
  }
  if (name === 'list_dir' || name === 'find_by_name' || name === 'Glob') {
    const raw = String(
      params.DirectoryPath || params.SearchDirectory || params.pattern || 'files'
    );
    const base = raw.split('/').filter(Boolean).pop() || raw;
    return `${active ? 'Listing' : 'Listed'} ${base}${suffix}`;
  }
  return `${active ? 'Running' : 'Ran'} ${name}${suffix}`;
}

function formatTraceParams(params: Record<string, unknown> | null | undefined): string | null {
  if (!params || typeof params !== 'object') return null;
  if (typeof params.CommandLine === 'string') return `$ ${params.CommandLine}`;
  if (typeof params.command === 'string') return `$ ${params.command}`;
  try {
    const s = JSON.stringify(params, null, 2);
    return s && s !== '{}' ? s.slice(0, 600) : null;
  } catch {
    return null;
  }
}

function buildOrbAgentEvents({
  prefixKey,
  steps,
  content,
  error,
  isLive,
}: {
  prefixKey: string;
  steps: OrbTraceStep[];
  content: string;
  error?: string | null;
  isLive: boolean;
}): AgentEvent[] {
  const events: AgentEvent[] = [];

  for (const step of steps) {
    const eventId = `${prefixKey}-${step.id}`;
    const active = step.state === 'ACTIVE';

    if (step.kind === 'thinking') {
      events.push({
        id: eventId,
        kind: 'thinking',
        status: active ? 'active' : 'done',
        content: step.content ?? '',
        durationLabel: formatCompactDuration(step.durationSeconds),
      });
      continue;
    }

    if (step.kind === 'compacting' || step.kind === 'checkpoint') {
      events.push({
        id: eventId,
        kind: 'working',
        status: active ? 'compacting' : 'done',
        label: active ? 'Compacting context...' : 'Compacted context',
        durationLabel: formatCompactDuration(step.durationSeconds),
      });
      continue;
    }

    if (step.kind === 'subagent') {
      const first = step.subagents?.[0];
      const name = step.subagentName || first?.role || first?.type_name || 'Subagent';
      const detail =
        step.subagentDetail || (active ? 'Running task...' : 'Completed');
      events.push({
        id: eventId,
        kind: 'subagent',
        status: active ? 'active' : 'done',
        name,
        detail,
        color: step.subagentColor || '#6366F1',
      });
      continue;
    }

    if (step.kind === 'skill') {
      events.push({
        id: eventId,
        kind: 'skill',
        status: active ? 'active' : 'done',
        name: step.skillName || step.label || 'skill',
      });
      continue;
    }

    if (step.kind === 'edit') {
      const params = step.parameters || {};
      const rawPath = String(
        params.TargetFile || params.Path || params.file_path || params.path || ''
      );
      const fallbackName = rawPath.split('/').filter(Boolean).pop() || 'file';
      events.push({
        id: eventId,
        kind: 'edit',
        status: active ? 'active' : 'done',
        fileName: step.fileName || fallbackName,
        additions: step.additions ?? 0,
        deletions: step.deletions ?? 0,
        diff: step.diff ?? [],
      });
      continue;
    }

    events.push({
      id: eventId,
      kind: 'step',
      status: active ? 'active' : step.state === 'ERROR' ? 'error' : 'done',
      label: formatTraceStepTitle({ ...step, state: 'ACTIVE' }),
      doneLabel: formatTraceStepTitle({ ...step, state: 'DONE' }),
      detail: formatTraceParams(step.parameters) ?? undefined,
      output: (step.error || step.output)?.trim() || undefined,
      durationLabel: formatCompactDuration(step.durationSeconds),
    });
  }

  if (isLive && !steps.some((s) => s.state === 'ACTIVE') && !content.trim()) {
    events.push({
      id: `${prefixKey}-working`,
      kind: 'working',
      status: 'active',
    });
  }

  if (error) {
    events.push({
      id: `${prefixKey}-problem`,
      kind: 'problem',
      message: error,
    });
  }

  if (content) {
    events.push({
      id: `${prefixKey}-msg`,
      kind: 'message',
      status: isLive ? 'streaming' : 'done',
      markdown: content,
    });
  }

  return events;
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: 'transparent' },
  flexOne: { flex: 1 },
  sheetCard: {
    borderRadius: 38,
    marginHorizontal: 10,
  },
  glassShadow: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
  },
  orbHeaderWrap: {
    position: 'relative',
    zIndex: 20,
  },
  orbHomeCenterWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  orbHomeHeaderTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: '#101010',
    letterSpacing: -0.3,
  },
  orbHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 6,
    zIndex: 10,
    gap: 10,
  },
  orbIconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    flexShrink: 0,
  },
  orbIconBtnInner: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  filterActiveDot: {
    position: 'absolute',
    top: 9,
    right: 9,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#111113',
  },
  sessionHeaderCenter: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  sessionHeaderTitle: {
    fontSize: 15.5,
    fontWeight: '600',
    color: '#101010',
    letterSpacing: -0.25,
    textAlign: 'center',
  },
  sessionHeaderSub: {
    fontSize: 12,
    fontWeight: '500',
    color: '#66666D',
    marginTop: 1,
    textAlign: 'center',
  },
  headerSpacer: { flex: 1 },
  greenDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#1B7A43',
    flexShrink: 0,
  },
  statusToastWrap: {
    paddingHorizontal: 16,
    paddingTop: 4,
    alignItems: 'center',
  },
  statusNotePill: {
    backgroundColor: '#F4F4F6',
    borderWidth: 1,
    borderColor: '#E4E4EA',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  statusNoteText: {
    fontSize: 12.5,
    fontWeight: '500',
    color: '#101010',
    textAlign: 'center',
  },
  scroll: { flex: 1 },
  orbHomeScrollContent: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 14,
  },
  devicesSection: {
    width: '100%',
  },
  minimalSectionLabel: {
    fontSize: 13.5,
    fontWeight: '500',
    color: '#66666D',
    letterSpacing: -0.1,
  },
  devicePillsScroll: {
    marginHorizontal: -20,
    marginTop: 12,
  },
  devicePillsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
  },
  devicePill: {
    height: 40,
    borderRadius: 20,
    paddingHorizontal: 13,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E2E8',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  devicePillActive: {
    backgroundColor: '#FFFFFF',
    borderColor: '#D6D6DF',
  },
  devicePillText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#101010',
    letterSpacing: -0.15,
  },
  addDevicePill: {
    height: 40,
    borderRadius: 20,
    paddingHorizontal: 13,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E2E8',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  addDevicePillText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#101010',
    letterSpacing: -0.15,
  },
  sessionsSection: {
    width: '100%',
    marginTop: 28,
  },
  sessionsSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  activeFilterChip: {
    backgroundColor: '#F2F2F5',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  activeFilterChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#101010',
  },
  minimalLoadingWrap: {
    paddingVertical: 32,
    alignItems: 'center',
  },
  minimalEmptyWrap: {
    paddingVertical: 36,
    paddingHorizontal: 8,
    alignItems: 'center',
  },
  filteredEmptyTitle: {
    fontSize: 15,
    fontWeight: '500',
    color: '#55555B',
    marginBottom: 12,
  },
  showAllBtn: {
    minHeight: 36,
    paddingHorizontal: 16,
    borderRadius: 18,
    backgroundColor: '#F2F2F5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  showAllBtnText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#101010',
  },
  minimalSessionList: {
    gap: 2,
  },
  minimalSessionRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    minHeight: 56,
    paddingVertical: 12,
    gap: 12,
  },
  sessionStatusIconSlot: {
    width: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 3,
    flexShrink: 0,
  },
  sessionHollowCircle: {
    width: 13,
    height: 13,
    borderRadius: 6.5,
    borderWidth: 1.5,
    borderColor: '#9898A0',
  },
  sessionRowTexts: { flex: 1, minWidth: 0 },
  minimalSessionTitle: {
    fontSize: 15.5,
    fontWeight: '500',
    color: '#101010',
    letterSpacing: -0.2,
  },
  minimalSessionMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 3,
  },
  minimalSessionMetaText: {
    fontSize: 13,
    color: '#66666D',
    fontVariant: ['tabular-nums'],
  },
  orbHomeBottomWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 16,
    paddingTop: 4,
    zIndex: 20,
  },
  homeBottomActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  homeBottomLeftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  newSessionPill: {
    height: 44,
    borderRadius: 22,
    paddingHorizontal: 18,
    backgroundColor: '#111113',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.14,
    shadowRadius: 12,
    elevation: 4,
  },
  newSessionPillText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  searchCapsule: {
    height: 46,
    borderRadius: 23,
    paddingHorizontal: 14,
    justifyContent: 'center',
  },
  searchCapsuleInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    fontSize: 16,
    color: '#101010',
    paddingVertical: 0,
  },
  searchCloseBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#ECECF0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  popoverRoot: {
    flex: 1,
  },
  popoverBackdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(16, 16, 20, 0.1)',
  },
  popoverCard: {
    position: 'absolute',
    right: 16,
    width: 252,
    backgroundColor: '#FFFFFF',
    borderRadius: 26,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: 'rgba(16, 16, 20, 0.08)',
    padding: 8,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.16,
    shadowRadius: 32,
    elevation: 16,
  },
  popoverRow: {
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  popoverRowSelected: {
    backgroundColor: '#ECECF0',
  },
  popoverCheckSlot: {
    width: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  popoverLabel: {
    flex: 1,
    fontSize: 15,
    fontWeight: '400',
    color: '#101010',
    letterSpacing: -0.15,
  },
  popoverLabelSelected: {
    fontWeight: '600',
  },
  popoverCount: {
    fontSize: 12.5,
    color: '#8E8E93',
    fontVariant: ['tabular-nums'],
  },
  popoverDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: '#E5E5EA',
    marginVertical: 5,
    marginHorizontal: 14,
  },
  popoverGroupTitle: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.4,
    color: '#8E8E93',
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 2,
  },
  popoverDangerLabel: {
    color: '#C4242A',
    fontWeight: '500',
  },
  telemetryStrip: {
    flexDirection: 'row',
    alignItems: 'stretch',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: '#E8E8ED',
    overflow: 'hidden',
  },
  telemetryCell: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  telemetryCellWide: {
    flex: 1.35,
  },
  telemetryCellCompact: {
    flex: 0.85,
  },
  telemetryHairline: {
    width: 1,
    backgroundColor: '#EFEFF3',
  },
  telemetryLabel: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#66666D',
  },
  telemetryValue: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#101010',
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  providerLimitCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: '#E8E8ED',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  providerCardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  providerCardName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#101010',
    letterSpacing: -0.2,
  },
  providerCardSpacer: {
    flex: 1,
  },
  semanticPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  semanticPillPos: {
    backgroundColor: '#E6F4EC',
  },
  semanticPillNeutral: {
    backgroundColor: '#EFEFF3',
  },
  semanticPillNeg: {
    backgroundColor: '#FEECEB',
  },
  semanticPillDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  semanticPillText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  semanticPillTextPos: {
    color: '#0F5132',
  },
  semanticPillTextNeutral: {
    color: '#55555B',
  },
  semanticPillTextNeg: {
    color: '#991B1B',
  },
  compactLimitRow: {
    marginBottom: 9,
  },
  compactLimitRowLast: {
    marginBottom: 0,
  },
  compactLimitLabel: {
    fontSize: 13.5,
    fontWeight: '500',
    color: '#101010',
  },
  compactLimitValue: {
    fontSize: 12.5,
    color: '#55555B',
    fontVariant: ['tabular-nums'],
  },
  compactLimitBarTrack: {
    height: 4,
    borderRadius: 2,
    backgroundColor: '#EBEBF0',
    overflow: 'hidden',
    marginTop: 5,
  },
  compactLimitBarFill: {
    height: 4,
    borderRadius: 2,
  },
  sessionScrollContent: {
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  sessionTimestamp: {
    fontSize: 12.5,
    fontWeight: '500',
    color: '#66666D',
    textAlign: 'center',
    marginBottom: 20,
    fontVariant: ['tabular-nums'],
  },
  sessionDraftWrap: {
    flexGrow: 1,
  },
  sessionDraftCenter: {
    alignItems: 'center',
    paddingTop: 28,
    paddingHorizontal: 8,
  },
  sessionDraftBadge: {
    width: 52,
    height: 52,
    borderRadius: 16,
    borderCurve: 'continuous',
    backgroundColor: '#F4F4F6',
    borderWidth: 1,
    borderColor: '#E4E4EA',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  sessionDraftTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#101010',
    letterSpacing: -0.3,
    textAlign: 'center',
  },
  sessionDraftSub: {
    fontSize: 13.5,
    color: '#66666D',
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 19,
    maxWidth: 280,
  },
  starterChipsWrap: {
    width: '100%',
    gap: 8,
    marginTop: 24,
  },
  starterChip: {
    backgroundColor: '#F6F6F8',
    borderWidth: 1,
    borderColor: '#E8E8ED',
    borderRadius: 16,
    borderCurve: 'continuous',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  starterChipText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#101010',
  },
  scrollToBottomWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 21,
  },
  scrollToBottomBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(16, 16, 20, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  msgWrap: { marginVertical: 6 },
  msgUserWrap: { alignItems: 'flex-end' },
  msgAssistantWrap: { alignItems: 'flex-start', width: '100%' },
  userBubble: {
    maxWidth: '84%',
    backgroundColor: '#F2F2F5',
    borderRadius: 20,
    borderBottomRightRadius: 6,
    paddingVertical: 11,
    paddingHorizontal: 15,
  },
  userText: {
    fontSize: 15.5,
    lineHeight: 22,
    color: '#101010',
  },
  emptyTitle: {
    fontSize: 16.5,
    fontWeight: '600',
    color: '#101010',
    textAlign: 'center',
    letterSpacing: -0.25,
  },
  emptyBody: {
    fontSize: 13.5,
    color: '#66666D',
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 19,
    maxWidth: 270,
  },
  emptyCta: {
    marginTop: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 42,
    paddingHorizontal: 18,
    borderRadius: 21,
    backgroundColor: '#111113',
  },
  emptyCtaText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  orbActionSheetCard: {
    marginTop: 'auto',
    backgroundColor: '#F6F6F8',
    borderRadius: 34,
    borderCurve: 'continuous',
    padding: 10,
    gap: 8,
  },
  orbTerminalPill: {
    height: 48,
    borderRadius: 24,
    backgroundColor: '#111113',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
  },
  orbTerminalPillText: {
    fontSize: 15.5,
    fontWeight: '600',
    color: '#FFFFFF',
    letterSpacing: -0.1,
  },
  orbSettingsPillBtn: {
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D4D4DC',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  orbSettingsPillText: {
    fontSize: 15.5,
    fontWeight: '600',
    color: '#101010',
  },
  orbComposerWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 16,
    paddingTop: 4,
    zIndex: 20,
  },
  pressed: { opacity: 0.72 },
  quickSheetCard: {
    paddingHorizontal: 16,
  },
  quickSheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 6,
    paddingBottom: 10,
  },
  quickSheetHostPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    maxWidth: '78%',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#F3F3F6',
  },
  quickSheetConnTag: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#55555B',
    paddingLeft: 4,
  },
  quickCoderChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingBottom: 10,
  },
  quickSheetStack: {
    gap: 10,
  },
  quickInstallBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#F6F6F8',
    borderRadius: 20,
    borderCurve: 'continuous',
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  layerCardBody: {
    paddingHorizontal: 18,
    paddingTop: 12,
  },
  layerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  installHeader: {
    paddingHorizontal: 14,
    paddingTop: 6,
    marginBottom: 6,
  },
  layerTitle: {
    fontSize: 16.5,
    fontWeight: '700',
    color: '#101010',
    letterSpacing: -0.25,
  },
  wizardHeader: {
    paddingHorizontal: 14,
    paddingTop: 6,
    marginBottom: 6,
  },
  wizardStepPill: {
    width: 44,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F3F3F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  wizardStepText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#101010',
    fontVariant: ['tabular-nums'],
  },
  wizardProgressTrack: {
    height: 3,
    marginHorizontal: 18,
    marginBottom: 8,
    borderRadius: 2,
    backgroundColor: '#EBEBF0',
    overflow: 'hidden',
  },
  wizardProgressFill: {
    height: 3,
    borderRadius: 2,
    backgroundColor: '#111113',
  },
  wizardScroll: {
    flexShrink: 1,
  },
  wizardQuestion: {
    fontSize: 21,
    fontWeight: '700',
    color: '#101010',
    letterSpacing: -0.3,
    marginBottom: 6,
  },
  wizardSub: {
    fontSize: 14,
    lineHeight: 20,
    color: '#55555B',
    marginBottom: 16,
  },
  providerTile: {
    alignItems: 'center',
    paddingVertical: 18,
    paddingHorizontal: 8,
  },
  providerTileName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#101010',
    letterSpacing: -0.2,
    textAlign: 'center',
  },
  providerTileSub: {
    fontSize: 12,
    color: '#55555B',
    marginTop: 3,
    textAlign: 'center',
  },
  otherServerCard: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: '#E2E2E8',
    paddingVertical: 14,
    paddingHorizontal: 14,
  },
  wizardOptionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: '#E2E2E8',
    paddingVertical: 15,
    paddingHorizontal: 14,
    marginBottom: 10,
  },
  wizardOptionTexts: {
    flex: 1,
    minWidth: 0,
  },
  wizardOptionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  wizardOptionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#101010',
    letterSpacing: -0.2,
  },
  wizardOptionSub: {
    fontSize: 13,
    color: '#55555B',
    marginTop: 2,
  },
  recommendedPill: {
    backgroundColor: '#111113',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  recommendedPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.2,
  },
  wizardFooter: {
    paddingHorizontal: 18,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#ECECF0',
    backgroundColor: '#FFFFFF',
    gap: 10,
  },
  serverTileRow: {
    flexDirection: 'row',
    gap: 10,
  },
  serverTile: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: '#E2E2E8',
    paddingVertical: 14,
    paddingHorizontal: 10,
  },
  serverTileSelected: {
    borderColor: '#111113',
    borderWidth: 1.5,
    backgroundColor: '#FAFAFC',
  },
  serverLogoWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  moshDetectedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
    backgroundColor: '#E6F4EC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#C5E6D3',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  moshDetectedText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    color: '#0F5132',
    fontVariant: ['tabular-nums'],
  },
  moshNoteBox: {
    marginTop: 10,
    backgroundColor: '#F6F6F8',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  moshNote: {
    fontSize: 12.5,
    lineHeight: 18,
    color: '#55555B',
  },
  fieldGroupBox: {
    backgroundColor: '#F3F3F6',
    borderRadius: 22,
    borderCurve: 'continuous',
    padding: 8,
    paddingTop: 10,
  },
  fieldHeaderRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
    marginBottom: 8,
  },
  fieldLabel: {
    fontSize: 11.5,
    fontWeight: '600',
    letterSpacing: 0.4,
    color: '#55555B',
  },
  fieldHelper: {
    fontSize: 12,
    color: '#66666D',
  },
  fieldWhiteRow: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: '#E5E5EB',
    height: 48,
    paddingHorizontal: 9,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  fieldIconBadge: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#F3F3F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fieldTextInput: {
    flex: 1,
    minWidth: 0,
    fontSize: 16,
    color: '#101010',
    paddingVertical: 0,
    paddingHorizontal: 0,
    textAlignVertical: 'center',
  },
  fieldEyeBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorBox: {
    backgroundColor: '#FEECEB',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#F8C9C6',
  },
  errorText: {
    fontSize: 13,
    color: '#991B1B',
    lineHeight: 18,
  },
  primaryCta: {
    height: 52,
    borderRadius: 26,
    backgroundColor: '#111113',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryCtaDisabled: {
    opacity: 0.55,
  },
  ctaLoadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  primaryCtaText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  hostPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: 155,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: '#F3F3F6',
  },
  hostPillText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#101010',
  },
  coderGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  installCoderSub: {
    fontSize: 13.5,
    color: '#55555B',
    marginBottom: 12,
  },
  coderTileContainer: {
    flexBasis: '47%',
    flexGrow: 1,
  },
  coderTile: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: '#E2E2E8',
    padding: 13,
  },
  coderTileSelected: {
    borderColor: '#111113',
    borderWidth: 1.5,
    backgroundColor: '#FAFAFC',
  },
  coderTileTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  coderTileName: {
    fontSize: 14.5,
    fontWeight: '600',
    color: '#101010',
    letterSpacing: -0.2,
  },
  coderTileSub: {
    fontSize: 12.5,
    color: '#55555B',
    marginTop: 2,
  },
  installProgressBox: {
    marginTop: 14,
    gap: 8,
  },
  installTrack: {
    height: 5,
    borderRadius: 3,
    backgroundColor: '#EBEBF0',
    overflow: 'hidden',
  },
  installFill: {
    height: '100%',
    backgroundColor: '#111113',
    borderRadius: 3,
  },
  installStepText: {
    fontSize: 12.5,
    color: '#55555B',
    textAlign: 'center',
  },
  installLogBox: {
    backgroundColor: '#F5F5F7',
    borderRadius: 12,
    padding: 10,
    gap: 3,
  },
  installLogLine: {
    fontSize: 11.5,
    color: '#3A3A3C',
    fontFamily: MONO_FONT,
  },
  orbSettingsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingTop: 6,
    paddingBottom: 10,
  },
  orbSettingsTitle: {
    fontSize: 16.5,
    fontWeight: '700',
    color: '#101010',
    letterSpacing: -0.25,
  },
  circleHit: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E4E4EA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  orbSettingsBody: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 12,
  },
  settingsPageTabs: {
    flexDirection: 'row',
    backgroundColor: '#ECECF0',
    borderRadius: 22,
    padding: 3,
    marginBottom: 4,
  },
  settingsPageTabContainer: {
    flex: 1,
  },
  settingsPageTab: {
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingsPageTabSelected: {
    backgroundColor: '#111111',
  },
  settingsPageTabText: {
    fontSize: 13.5,
    fontWeight: '500',
    color: '#55555B',
  },
  settingsPageTabTextSelected: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  groupHeading: {
    fontSize: 11.5,
    fontWeight: '600',
    letterSpacing: 0.4,
    color: '#55555B',
    marginTop: 12,
    marginBottom: 6,
    marginLeft: 4,
  },
  settingsGroup: {
    backgroundColor: '#F6F6F8',
    borderRadius: 20,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  settingsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 11,
  },
  settingsRowMain: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  settingsRowTexts: { flex: 1, minWidth: 0 },
  settingsRowTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: '500',
    color: '#101010',
  },
  settingsRowSub: {
    fontSize: 12.5,
    color: '#55555B',
    marginTop: 1,
  },
  tabularMetaText: {
    fontSize: 12.5,
    color: '#55555B',
    fontVariant: ['tabular-nums'],
  },
  settingsDivider: {
    height: 1,
    backgroundColor: '#ECECF0',
    marginLeft: 57,
  },
  serverRowBadge: {
    width: 32,
    height: 32,
    borderRadius: 10,
    borderCurve: 'continuous',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E8E8ED',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  trashHitBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accountSummaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    gap: 11,
  },
  accountIconTile: {
    width: 36,
    height: 36,
    borderRadius: 11,
    borderCurve: 'continuous',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E5EB',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  disabledRow: {
    opacity: 0.45,
  },
  coderSectionBody: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 14,
  },
  coderChipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  coderChip: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E2E8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  coderChipWithIcon: {
    flexDirection: 'row',
    gap: 7,
  },
  coderChipSelected: {
    backgroundColor: '#111113',
    borderColor: '#111113',
  },
  coderChipText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#101010',
  },
  coderChipTextSelected: {
    color: '#FFFFFF',
  },
  limitRow: {
    paddingVertical: 9,
    gap: 5,
  },
  limitHeadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  limitValueText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#55555B',
    fontVariant: ['tabular-nums'],
  },
  limitBarTrack: {
    height: 5,
    borderRadius: 3,
    backgroundColor: '#EBEBF0',
    overflow: 'hidden',
  },
  limitBarFill: {
    height: 5,
    borderRadius: 3,
  },
  quickButtonsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  quickButtonDark: {
    minHeight: 48,
    borderRadius: 24,
    backgroundColor: '#111113',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 14,
  },
  quickButtonLight: {
    minHeight: 48,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D4D4DC',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 14,
  },
  saveSettingsBtn: {
    marginTop: 12,
    minHeight: 48,
    borderRadius: 24,
    backgroundColor: '#111113',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  quickButtonDarkText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  quickButtonLightText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#101010',
  },
  segmentBlock: {
    marginBottom: 12,
  },
  segmentLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#55555B',
    marginBottom: 7,
    paddingHorizontal: 2,
  },
  segmentedRow: {
    flexDirection: 'row',
    gap: 3,
    padding: 3,
    borderRadius: 14,
    backgroundColor: '#EAEAEF',
  },
  segmentOption: {
    flex: 1,
    minHeight: 38,
    borderRadius: 11,
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  segmentOptionSelected: {
    backgroundColor: '#111113',
  },
  segmentText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#4A4A52',
    textAlign: 'center',
  },
  segmentTextSelected: {
    color: '#FFFFFF',
  },
  hapticsToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  hapticsProfileWrap: {
    marginTop: 14,
  },
  settingsSavedText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0F5132',
    marginTop: 10,
  },
  settingsErrorText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#991B1B',
    marginTop: 10,
  },
  terminalHeaderCenter: {
    alignItems: 'center',
    flex: 1,
    paddingHorizontal: 8,
  },
  terminalHeaderSub: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 1,
  },
  terminalModePill: {
    minHeight: 32,
    paddingHorizontal: 11,
    borderRadius: 16,
    backgroundColor: '#F3F3F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  terminalModeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#101010',
  },
  terminalOutputBox: {
    flex: 1,
    marginHorizontal: 16,
    backgroundColor: '#0D0D10',
    borderRadius: 20,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  terminalStatusBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 9,
    backgroundColor: '#17171B',
    borderBottomWidth: 1,
    borderBottomColor: '#27272D',
  },
  terminalStatusLeft: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginRight: 8,
  },
  terminalStatusText: {
    fontFamily: MONO_FONT,
    fontSize: 11.5,
    color: '#B4B4BD',
    flexShrink: 1,
  },
  terminalStatusAction: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  terminalStatusActionText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#F4F4F5',
  },
  terminalOutputScroll: {
    flex: 1,
    padding: 14,
  },
  terminalEntryBlock: {
    marginBottom: 10,
  },
  terminalCmdText: {
    fontFamily: MONO_FONT,
    fontSize: 12.5,
    lineHeight: 19,
    fontWeight: '700',
    color: '#93C5FD',
    marginBottom: 2,
  },
  terminalOutputText: {
    fontFamily: MONO_FONT,
    fontSize: 12.5,
    lineHeight: 19,
    color: '#E8E8ED',
  },
  terminalOutputEmpty: {
    fontFamily: MONO_FONT,
    fontSize: 12.5,
    lineHeight: 19,
    color: '#94949D',
  },
  terminalQuickScroll: {
    flexGrow: 0,
    marginTop: 10,
  },
  terminalQuickRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: 16,
  },
  terminalChip: {
    height: 34,
    paddingHorizontal: 12,
    borderRadius: 17,
    backgroundColor: '#F3F3F6',
    borderWidth: 1,
    borderColor: '#E4E4EA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  terminalChipText: {
    fontFamily: MONO_FONT,
    fontSize: 12,
    fontWeight: '600',
    color: '#101010',
  },
  terminalInputRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 10,
    alignItems: 'center',
  },
  terminalInputPill: {
    flex: 1,
    minWidth: 0,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#F3F3F6',
    borderWidth: 1,
    borderColor: '#E4E4EA',
    paddingLeft: 14,
    paddingRight: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  terminalInputPrefix: {
    fontFamily: MONO_FONT,
    fontSize: 15,
    fontWeight: '700',
    color: '#55555B',
  },
  terminalInputField: {
    flex: 1,
    minWidth: 0,
    height: '100%',
    fontFamily: MONO_FONT,
    fontSize: 16,
    color: '#101010',
    paddingVertical: 0,
  },
  terminalInputClear: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#E4E4EA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  terminalSendBtn: {
    height: 46,
    minWidth: 64,
    borderRadius: 23,
    backgroundColor: '#111113',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  terminalSendBtnDisabled: {
    opacity: 0.38,
  },
  terminalSendText: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  orbSettingsFooter: {
    paddingHorizontal: 16,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#ECECF0',
    backgroundColor: '#FFFFFF',
  },
  appSettingsPill: {
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#D4D4DC',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  appSettingsPillText: {
    fontSize: 14.5,
    fontWeight: '600',
    color: '#101010',
  },
  orbSlashBox: {
    marginHorizontal: 16,
    marginBottom: 8,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.96)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(0,0,0,0.08)',
    paddingVertical: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 6,
  },
  orbSlashRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 9,
    gap: 10,
  },
  orbSlashCmd: {
    fontSize: 14,
    fontWeight: '700',
    color: '#101010',
  },
  orbSlashDesc: {
    flex: 1,
    fontSize: 12.5,
    color: '#6E6E73',
    textAlign: 'right',
  },
  orbImagePreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    marginHorizontal: 18,
    marginBottom: 8,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 14,
    backgroundColor: '#F3F3F5',
    gap: 8,
  },
  orbImageThumb: {
    width: 30,
    height: 30,
    borderRadius: 7,
  },
  orbImageName: {
    maxWidth: 180,
    fontSize: 13,
    fontWeight: '500',
    color: '#101010',
  },
  orbImageRemove: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(0,0,0,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  orbImageRemoveText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#101010',
  },
  terminalAccessoryBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 8,
    gap: 8,
  },
  terminalAccessoryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F3F3F5',
    borderRadius: 999,
    paddingHorizontal: 6,
    paddingVertical: 4,
    gap: 2,
  },
  terminalAccessoryKey: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  terminalAccessoryText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#18181B',
  },
  orbControlStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginHorizontal: 16,
    marginBottom: 6,
  },
  orbControlChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(0,0,0,0.09)',
  },
  orbShieldText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#D97706',
  },
  orbModelText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#18181B',
    maxWidth: 130,
  },
  orbControlLinkText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#52525B',
    maxWidth: 120,
  },
});
