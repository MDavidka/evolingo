import Animated, {
  ReduceMotion,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import { scheduleOnRN } from 'react-native-worklets';
import * as Haptics from './src/native/haptics';
import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BackHandler,
  Linking,
  Platform,
  Pressable,
  Text,
  TextInput,
  useWindowDimensions,
  StyleSheet,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { StatusBar } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { sendArlenChat } from './src/api/arlenClient';
import { ActionSheetHost } from './src/components/action-sheet';
import { Colors, Radii } from './src/theme/tokens';
import {
  ChatSession,
  EvolingoRoute,
  LayeredSidebar,
} from './src/components/LayeredSidebar';
import {
  ARLEN_ICON_STROKE,
  ArlenArtifactsIcon,
  ArlenBackIcon,
  ArlenChatIcon,
  ArlenCheckIcon,
  ArlenCloseIcon,
  ArlenCoworkIcon,
  ArlenFolderIcon,
} from './src/components/ArlenIcons';
import { SvgXml } from 'react-native-svg';
import LinearGradient from 'react-native-linear-gradient';
import { CONNECTOR_SVGS } from './src/components/connectorLogos';
import { ConnectPopup } from './src/components/ConnectPopup';
import {
  getTabBarClearance,
  GlassTabBar,
  MAIN_TAB_ROUTES,
} from './src/components/GlassTabBar';
import { AttachGlassMenu, type AttachGlassMenuProps } from './src/components/AttachGlassMenu';
import { LoginScreen } from './src/components/LoginScreen';
import { OrbSheet } from './src/components/OrbPrimitives';
import { ChatScreen } from './src/screens/ChatScreen';
import type { ComposerAttachment } from './src/components/LiquidGlassComposer';
import type { LibraryItem } from './src/screens/LibraryScreen';
import { ImagesScreen } from './src/screens/ImagesScreen';
import { MiniAppsScreen } from './src/screens/MiniAppsScreen';
import {
  getMiniAppById,
  isVerifiedMiniAppId,
  MINI_APPS_CATALOG,
  MINI_APPS_STORAGE_KEY,
  type MiniAppDef,
  type MiniAppId,
  type MiniAppsPrefs,
} from './src/screens/miniAppsData';
import { EvolingoTask, ScheduleScreen } from './src/screens/ScheduleScreen';
import { SpaceScreen } from './src/screens/SpaceScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
import { CodexScreen } from './src/screens/SubScreens';

// The sidebar floats over the foreground sheet, which peeks in from the right.
const SESSIONS_STORAGE_KEY = 'evolingo.sessions.v1';
const HAPTICS_STORAGE_KEY = 'evolingo_haptics_v1';

const INITIAL_SESSIONS: ChatSession[] = [
  {
    id: 'draft-initial',
    title: 'New chat',
    isDraft: true,
    updatedAt: Date.now(),
    messages: [],
  },
  {
    id: 'pinned-1',
    title: 'Unify Profile Navigation',
    pinned: true,
    workspace: 'Dev',
    updatedAt: Date.now() - 3600_000,
    messages: [
      {
        id: 'p-1',
        role: 'assistant',
        content:
          'Az egységesített fejléc (EvolingoHeader) minden képernyőn a bal oldali rácsgombot és a jobb oldali profilkapszulát használja.',
      },
    ],
  },
  {
    id: 'recent-1',
    title: 'Create Demo Settings Tab',
    updatedAt: Date.now() - 120_000,
    messages: [
      {
        id: 'm-1a',
        role: 'user',
        content: 'Szia! Megnézzük, hogy működik-e az új Settings fül és a görgetés?',
      },
      {
        id: 'm-1',
        role: 'assistant',
        content:
          'Igen, működik. Ha ez a hatodik teszt volt, akkor a rendszer stabil — most már jöhetne valami igazi kérdés is, szívesen foglalkozom bármivel.',
      },
      {
        id: 'm-1b',
        role: 'user',
        content: 'Foglald össze röviden, mi változott a fejlécen, az oldalsávon és a chat görgetésén.',
      },
      {
        id: 'm-1c',
        role: 'assistant',
        content:
          '## Fő változások\n\n- **Fejléc**: a felső sáv most átlátszóan lebeg a tartalom felett, 44 pt-s Arlen ikonokkal.\n- **Oldalsáv**: tiszta szekciók, keresőpaletta és finom elhalványulás a lábléc felett.\n- **Görgetés**: a chat tetején és alján progresszív blur lágyítja az üzeneteket a kemény vágás helyett.\n\n```ts\nconst edgeBlur = {\n  topHeight: insets.top + 72,\n  bottomHeight: 124,\n};\n```\n\nSzólj, ha mehetünk tovább a Cowork képernyő finomítására is.',
      },
      {
        id: 'm-1d',
        role: 'user',
        content: 'És mi a helyzet az ikonokkal és a kontraszttal?',
      },
      {
        id: 'm-1e',
        role: 'assistant',
        content:
          'Minden képernyő az **Arlen UI 2.1** 1,75 px-es körvonalas ikonjait és a kontrasztbiztos szürke skálát (`#626262` másodlagos szöveg, `#101010` elsődleges fókusz) használja.\n\nHa tovább görgetsz lefelé vagy felfelé, az üzenetek széle lágyan beleolvad a háttérbe anélkül, hogy hirtelen elvágódna a szöveg.',
      },
    ],
  },
  {
    id: 'recent-2',
    title: 'Gabbira írás magyarázata',
    updatedAt: Date.now() - 1800_000,
    messages: [
      {
        id: 'm-2u',
        role: 'user',
        content: 'Mit jelent a gabbira kifejezés a régi magyar szövegekben?',
      },
      {
        id: 'm-2',
        role: 'assistant',
        content:
          'A kifejezés kontextusát és nyelvjárási hátterét részletesen összefoglaltam: többnyire táji hangalak-eltérés vagy átírási változat áll mögötte.',
      },
    ],
  },
  {
    id: 'recent-3',
    title: 'Free AI Providers Comparison',
    workspace: 'Dev',
    projectTag: 'Arlen iOS 2.0 Redesign',
    updatedAt: Date.now() - 5400_000,
    messages: [
      {
        id: 'm-3u',
        role: 'user',
        content: 'Compare Groq, OpenRouter free tier, and Cloudflare Workers AI for a mobile study app.',
      },
      {
        id: 'm-3a',
        role: 'assistant',
        content:
          '## Free Tier Comparison\n\n- **Groq**: lowest latency for short tutor turns, tight daily token cap.\n- **OpenRouter**: broadest model routing with `free` models, rate-limited per minute.\n- **Cloudflare Workers AI**: steady edge latency and generous daily neuron allowance for small batches.\n\nFor interactive chat, pair **Workers AI** as primary with **OpenRouter** fallback.',
      },
    ],
  },
  {
    id: 'recent-4',
    title: 'Cloudflare Free Requests Estimate',
    updatedAt: Date.now() - 7200_000,
    messages: [
      {
        id: 'm-4u',
        role: 'user',
        content: 'How many daily chat turns fit inside the Cloudflare Workers free plan?',
      },
      {
        id: 'm-4a',
        role: 'assistant',
        content:
          'Cloudflare Workers Free includes **100,000 requests/day** for HTTP routing. The real bottleneck is LLM inference (10,000 Neurons/day on Workers AI), which covers roughly **150–300 short tutor turns** depending on model size.',
      },
    ],
  },
  {
    id: 'recent-5',
    title: 'Ajándék ötlet javaslat',
    updatedAt: Date.now() - 9600_000,
    messages: [
      {
        id: 'm-5u',
        role: 'user',
        content: 'Adj 3 praktikus ajándékötletet egyetemista barátnak 15 000 Ft alatt.',
      },
      {
        id: 'm-5a',
        role: 'assistant',
        content:
          '1. **Hőszigetelt kulacs vagy termosz** (pl. Kinto / Stanley kompakt méret) — könyvtárba és órákra ideális.\n2. **Keménytáblás pontozott jegyzetfüzet + finom tűfilc szett** — tanuláshoz és vázlatokhoz.\n3. **Kávékóstoló válogatás** egy helyi pörkölőtől — személyes és elfogyasztható.',
      },
    ],
  },
  {
    id: 'recent-6',
    title: 'Szoknya románul',
    updatedAt: Date.now() - 14400_000,
    messages: [
      {
        id: 'm-6u',
        role: 'user',
        content: 'Hogy mondják románul, hogy szoknya?',
      },
      {
        id: 'm-6a',
        role: 'assistant',
        content:
          'A **szoknya** románul: **fustă** (határozott névelővel: *fusta*, többes számban: *fuste*).\n\nPéldamondat: *Această fustă este foarte frumoasă.* — Ez a szoknya nagyon szép.',
      },
    ],
  },
];

const INITIAL_TASKS: EvolingoTask[] = [
  {
    id: 'task-1',
    title: 'Research project',
    subtitle: 'Running · Long-running',
    status: 'active',
    kind: 'long',
    iconKind: 'search',
    currentStep: 3,
    totalSteps: 5,
    stepDetail: 'Analyzing sources',
  },
  {
    id: 'task-2',
    title: 'Free Twitch Badges',
    subtitle: 'Daily · Monitoring',
    status: 'active',
    kind: 'recurring',
    iconKind: 'award',
  },
  {
    id: 'task-3',
    title: 'Napi szókincs ismétlés',
    subtitle: 'Szüneteltetve · Reggel 8:00',
    status: 'paused',
    kind: 'recurring',
    iconKind: 'clock',
  },
  {
    id: 'task-4',
    title: 'Irodalomkutatás összegzése',
    subtitle: 'Befejezve · 12 forrás feldolgozva',
    status: 'completed',
    kind: 'long',
    iconKind: 'search',
    currentStep: 5,
    totalSteps: 5,
    stepDetail: 'Completed',
  },
];

const INITIAL_LIBRARY_ITEMS: LibraryItem[] = [
  {
    id: 'lib-1',
    title: 'Erasmus',
    subtitle: '8 items',
    kind: 'folder',
    parentId: null,
  },
  {
    id: 'lib-2',
    title: 'Biológia',
    subtitle: '12 items',
    kind: 'folder',
    parentId: null,
  },
  {
    id: 'lib-3',
    title: 'Történelem',
    subtitle: '4 items',
    kind: 'folder',
    parentId: null,
  },
  {
    id: 'lib-4',
    title: 'Angol nyelvtan.pdf',
    subtitle: 'PDF · 2.4 MB',
    sizeMB: 2.4,
    lastOpenedAt: 1765200000000,
    kind: 'file',
    parentId: null,
    content:
      'Angol nyelvtani összefoglaló — igeidők, feltételes mód és kötőszavak.',
  },
  {
    id: 'lib-5',
    title: 'Tanulási jegyzetek',
    subtitle: 'Note',
    lastOpenedAt: 1765100000000,
    kind: 'note',
    parentId: null,
    content: 'Kulcsfogalmak és vizsgafeladatok gyűjteménye.',
  },
  {
    id: 'lib-erasmus-1',
    title: 'Motivációs levél.pdf',
    subtitle: 'PDF · 840 KB',
    kind: 'file',
    parentId: 'lib-1',
  },
  {
    id: 'lib-bio-1',
    title: 'Sejtbiológia jegyzet',
    subtitle: 'Note',
    lastOpenedAt: 1765100000000,
    kind: 'note',
    parentId: 'lib-2',
  },
];

class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { hasError: boolean }> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return (
        <View style={styles.boundaryBox}>
          <Text style={styles.boundaryTitle}>Something went wrong here</Text>
          <Text style={styles.boundaryBody}>The rest of Arlen still works. Tap retry to reload this screen.</Text>
          <Pressable
            onPress={() => this.setState({ hasError: false })}
            style={styles.boundaryBtn}
            accessibilityRole="button"
            accessibilityLabel="Retry this screen"
          >
            <Text style={styles.boundaryBtnText}>Retry</Text>
          </Pressable>
        </View>
      );
    }
    return this.props.children;
  }
}

function AppShell() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeRoute, setActiveRoute] = useState<EvolingoRoute>('chat');
  const [profilePhotoUri, setProfilePhotoUri] = useState<string>();
  const [userName, setUserName] = useState('Dávid Márton');
  const [isStreaming, setIsStreaming] = useState(false);

  const [sessions, setSessions] = useState<ChatSession[]>(INITIAL_SESSIONS);
  const [currentSessionId, setCurrentSessionId] = useState('draft-initial');
  const [tasks, setTasks] = useState<EvolingoTask[]>(INITIAL_TASKS);
  const [libraryItems, setLibraryItems] = useState<LibraryItem[]>(
    INITIAL_LIBRARY_ITEMS
  );
  const [coworkAlert, setCoworkAlert] = useState(true);
  // True while an Orb session is open: the tab bar hides and the Orb
  // composer drops into its place at the bottom of the screen.
  const [orbInSession, setOrbInSession] = useState(false);
  const handleOrbInSessionChange = useCallback((inSession: boolean) => {
    setOrbInSession(inSession);
  }, []);
  // Leaving Orb always brings the tab bar back on the other tabs.
  useEffect(() => {
    if (activeRoute !== 'codex') {
      setOrbInSession(false);
    }
  }, [activeRoute]);
  const [coworkSeed, setCoworkSeed] = useState<{ text: string; ts: number } | null>(null);
  const [promotedChat, setPromotedChat] = useState<{ title: string; ts: number } | null>(null);
  const [navResetToken, setNavResetToken] = useState(0);
  const [chatAttachOverlay, setChatAttachOverlay] = useState<AttachGlassMenuProps | null>(null);
  const [showLogin, setShowLogin] = useState(true);
  const [onboardStep, setOnboardStep] = useState(0);
  const [onboardDone, setOnboardDone] = useState<boolean | null>(null);
  const [onboardWorkflow, setOnboardWorkflow] = useState('Chat');
  const [onboardLinks, setOnboardLinks] = useState({ github: false, storage: false });
  const [onboardConnectTarget, setOnboardConnectTarget] = useState<'github' | 'storage' | null>(null);
  const [onboardName, setOnboardName] = useState('');

  useEffect(() => {
    AsyncStorage.getItem('evolingo_onboarded')
      .then((v) => setOnboardDone(v === '1'))
      .catch(() => setOnboardDone(true));
    AsyncStorage.getItem('evolingo_onboard_profile')
      .then((raw) => {
        if (!raw) return;
        try {
          const profile = JSON.parse(raw) as { name?: string | null };
          if (profile.name) setUserName(profile.name);
        } catch {}
      })
      .catch(() => {});
  }, []);

  // Persist conversations so reloads, restarts and backgrounding keep them.
  const hydratedRef = useRef(false);
  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(SESSIONS_STORAGE_KEY)
      .then((raw) => {
        if (!alive || !raw) return;
        try {
          const parsed = JSON.parse(raw) as {
            sessions?: ChatSession[];
            currentSessionId?: string;
          };
          if (Array.isArray(parsed.sessions) && parsed.sessions.length > 0) {
            // Anonymous chats are never restored, even from older storage.
            const stored = parsed.sessions.filter((s) => !s.anonymous);
            // Every launch opens on a fresh empty chat. Reuse an untouched
            // draft when one exists so launches do not pile up empties;
            // older conversations stay available in the sidebar list.
            const emptyDraft =
              stored.find((s) => s.isDraft && s.messages.length === 0) ??
              stored.find((s) => s.messages.length === 0);
            if (emptyDraft) {
              setSessions(stored);
              setCurrentSessionId(emptyDraft.id);
            } else {
              const draft: ChatSession = {
                id: `session-${Date.now()}`,
                title: 'Új beszélgetés',
                isDraft: true,
                updatedAt: Date.now(),
                messages: [],
              };
              setSessions([draft, ...stored]);
              setCurrentSessionId(draft.id);
            }
          }
        } catch {
          // Corrupt stored data: keep the seed sessions.
        }
      })
      .catch(() => {})
      .finally(() => {
        if (alive) hydratedRef.current = true;
      });
    // Every launch opens on the Chat home screen; the last tab is not restored.
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!hydratedRef.current) return;
    AsyncStorage.setItem(
      SESSIONS_STORAGE_KEY,
      JSON.stringify({
        // Anonymous chats are session-only: never written to storage.
        sessions: sessions.filter((s) => !s.anonymous),
        currentSessionId,
      })
    ).catch(() => {});
  }, [sessions, currentSessionId]);

  const { width } = useWindowDimensions();
  const drawerWidth = width;
  const [pageWidth, setPageWidth] = useState(width);
  const pageWidthSV = useSharedValue(width);
  const insets = useSafeAreaInsets();
  const tabBarClearance = getTabBarClearance(insets.bottom);
  const reducedMotion = useReducedMotion();
  const progress = useSharedValue(0);
  const target = useSharedValue(false);
  const tabProgress = useSharedValue(0);
  const drawerWidthSV = useSharedValue(width);
  const pagerEdgeTranslate = useSharedValue(0);
  const pagerRef = useRef<React.ComponentRef<typeof Animated.ScrollView>>(null);
  // Last explicit tab tap. Momentum-end commits that disagree with it
  // shortly after the tap are stray mid-animation offsets, not swipes.
  const explicitNavRef = useRef<{ index: number; at: number } | null>(null);
  const shouldAnimateNavRef = useRef(false);
  // Synchronous mirrors for the pager swipe commit: on native, layout
  // changes (sidebar closing, secondary pages mounting) can fire stray
  // momentum-end events that must not override the current route.
  const activeRouteRef = useRef<EvolingoRoute>('chat');
  const sidebarOpenRef = useRef(false);
  const lastMainRouteRef = useRef<EvolingoRoute>('chat');
  useEffect(() => {
    activeRouteRef.current = activeRoute;
    if (MAIN_TAB_ROUTES.includes(activeRoute)) {
      lastMainRouteRef.current = activeRoute;
    }
  }, [activeRoute]);
  useEffect(() => {
    sidebarOpenRef.current = sidebarOpen;
  }, [sidebarOpen]);

  const [hapticsEnabled, setHapticsEnabled] = useState(true);
  const [addedMiniAppIds, setAddedMiniAppIds] = useState<MiniAppId[]>([]);
  const [pinnedNavbarAppId, setPinnedNavbarAppId] = useState<MiniAppId | null>(null);
  const miniAppsHydratedRef = useRef(false);
  const [navbarSwitcherOpen, setNavbarSwitcherOpen] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(HAPTICS_STORAGE_KEY)
      .then((stored) => {
        if (stored === '0') setHapticsEnabled(false);
        else if (stored === '1') setHapticsEnabled(true);
      })
      .catch(() => {});

    AsyncStorage.getItem(MINI_APPS_STORAGE_KEY)
      .then((raw) => {
        if (!raw) return;
        try {
          const parsed = JSON.parse(raw) as Partial<MiniAppsPrefs>;
          if (Array.isArray(parsed.addedIds)) {
            // Drop apps removed from the verified list; only Arlen Mail ships.
            setAddedMiniAppIds(parsed.addedIds.filter(isVerifiedMiniAppId));
          }
          if (isVerifiedMiniAppId(parsed.pinnedNavbarAppId)) {
            setPinnedNavbarAppId(parsed.pinnedNavbarAppId);
          }
        } catch {}
      })
      .catch(() => {})
      .finally(() => {
        miniAppsHydratedRef.current = true;
      });
  }, []);

  useEffect(() => {
    if (!miniAppsHydratedRef.current) return;
    AsyncStorage.setItem(
      MINI_APPS_STORAGE_KEY,
      JSON.stringify({
        addedIds: addedMiniAppIds,
        pinnedNavbarAppId,
      })
    ).catch(() => {});
  }, [addedMiniAppIds, pinnedNavbarAppId]);

  const handleAddMiniApp = useCallback((id: MiniAppId, pinToNavbar = false) => {
    setAddedMiniAppIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    if (pinToNavbar) {
      setPinnedNavbarAppId(id);
    }
  }, []);

  const handleRemoveMiniApp = useCallback((id: MiniAppId) => {
    setAddedMiniAppIds((prev) => prev.filter((item) => item !== id));
    setPinnedNavbarAppId((prev) => (prev === id ? null : prev));
  }, []);

  const handlePinNavbarApp = useCallback((id: MiniAppId | null) => {
    if (id) {
      setAddedMiniAppIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    }
    setPinnedNavbarAppId(id);
  }, []);

  const pinnedMiniApp = useMemo(
    () => getMiniAppById(pinnedNavbarAppId),
    [pinnedNavbarAppId]
  );

  const addedMiniApps = useMemo(
    () =>
      addedMiniAppIds
        .map((id) => getMiniAppById(id))
        .filter((app): app is MiniAppDef => Boolean(app)),
    [addedMiniAppIds]
  );

  const quickPinCandidates = useMemo(
    () =>
      MINI_APPS_CATALOG.filter(
        (app) => app.slide === 0 && !addedMiniAppIds.includes(app.id)
      ),
    [addedMiniAppIds]
  );

  const handleChangeHaptics = useCallback((next: boolean) => {
    setHapticsEnabled(next);
    void AsyncStorage.setItem(HAPTICS_STORAGE_KEY, next ? '1' : '0').catch(() => {});
  }, []);

  const commitSidebar = useCallback((open: boolean, changed: boolean) => {
    if (changed && hapticsEnabled) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    sidebarOpenRef.current = open;
    setSidebarOpen(open);
  }, [hapticsEnabled]);

  const animateSidebar = useCallback((open: boolean) => {
    const changed = open !== target.get();
    target.set(open);
    progress.set(withSpring(open ? 1 : 0, DRAWER_SPRING));
    commitSidebar(open, changed);
  }, [commitSidebar, progress, target]);

  const navigateToRoute = useCallback(
    (route: EvolingoRoute, animated = false) => {
      const mainIdx = MAIN_TAB_ROUTES.indexOf(route);
      if (MAIN_TAB_ROUTES.includes(route)) {
        setNavResetToken((t) => t + 1);
      }
      shouldAnimateNavRef.current = animated && MAIN_TAB_ROUTES.includes(activeRoute);
      activeRouteRef.current = route;
      setActiveRoute(route);
      if (mainIdx >= 0) {
        explicitNavRef.current = { index: mainIdx, at: Date.now() };
      } else {
        explicitNavRef.current = null;
      }
    },
    [activeRoute]
  );

  const handleSelectTab = useCallback(
    (route: EvolingoRoute, index: number, fromScrub = false) => {
      explicitNavRef.current = { index, at: Date.now() };
      const isCurrentlyMainTab = MAIN_TAB_ROUTES.includes(activeRoute);
      setNavResetToken((t) => t + 1);
      shouldAnimateNavRef.current = !fromScrub && isCurrentlyMainTab;
      activeRouteRef.current = route;
      setActiveRoute(route);
      if (sidebarOpen) {
        animateSidebar(false);
      }
      if (fromScrub) {
        tabProgress.value = index;
        pagerRef.current?.scrollTo({ x: index * pageWidth, animated: false });
      }
    },
    [activeRoute, animateSidebar, pageWidth, sidebarOpen, tabProgress]
  );

  const commitTabSwipe = useCallback(
    (index: number) => {
      // Stray native momentum/layout events must never override a
      // secondary page (Settings, Connectors, Schedule) or fire while
      // the sidebar is open.
      if (!MAIN_TAB_ROUTES.includes(activeRouteRef.current)) return;
      if (sidebarOpenRef.current) return;
      const nav = explicitNavRef.current;
      if (nav && Date.now() - nav.at < 900) {
        if (index !== nav.index) return;
        explicitNavRef.current = null;
      }
      const nextRoute = MAIN_TAB_ROUTES[index];
      if (!nextRoute) return;
      if (activeRouteRef.current !== nextRoute) {
        setNavResetToken((t) => t + 1);
      }
      activeRouteRef.current = nextRoute;
      setActiveRoute((prev) => {
        if (prev !== nextRoute && hapticsEnabled) {
          void Haptics.selectionAsync().catch(() => {});
        }
        return nextRoute;
      });
    },
    [hapticsEnabled]
  );

  // System back: close popups/attach overlay or sidebar first, then return to chat.
  const handleSystemBack = useCallback((): boolean => {
    if (navbarSwitcherOpen) {
      setNavbarSwitcherOpen(false);
      return true;
    }
    if (chatAttachOverlay) {
      chatAttachOverlay.onDismiss();
      return true;
    }
    if (sidebarOpen) {
      animateSidebar(false);
      return true;
    }
    if (activeRoute !== 'chat') {
      navigateToRoute(
        MAIN_TAB_ROUTES.includes(activeRoute) ? 'chat' : lastMainRouteRef.current,
      );
      return true;
    }
    return false;
  }, [activeRoute, animateSidebar, chatAttachOverlay, navbarSwitcherOpen, navigateToRoute, sidebarOpen]);
  const systemBackRef = useRef(handleSystemBack);
  useEffect(() => {
    systemBackRef.current = handleSystemBack;
  }, [handleSystemBack]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () =>
      systemBackRef.current()
    );
    return () => subscription.remove();
  }, []);

  // Web browser back: push an entry per non-chat route so Back walks
  // to chat instead of leaving the app.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    if (activeRoute !== 'chat') {
      window.history.pushState({ route: activeRoute }, '');
    }
  }, [activeRoute]);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onPopState = () => {
      systemBackRef.current();
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const tabScrollHandler = useAnimatedScrollHandler({
    onScroll: (event) => {
      const w = pageWidthSV.value;
      if (w > 0) {
        tabProgress.value = event.contentOffset.x / w;
      }
    },
    onEndDrag: (event) => {
      const vx = event.velocity?.x ?? 0;
      const w = pageWidthSV.value;
      if (Math.abs(vx) < 0.05 && w > 0) {
        const idx = Math.max(
          0,
          Math.min(MAIN_TAB_ROUTES.length - 1, Math.round(event.contentOffset.x / w))
        );
        scheduleOnRN(commitTabSwipe, idx);
      }
    },
    onMomentumEnd: (event) => {
      const w = pageWidthSV.value;
      if (w > 0) {
        const idx = Math.max(
          0,
          Math.min(MAIN_TAB_ROUTES.length - 1, Math.round(event.contentOffset.x / w))
        );
        scheduleOnRN(commitTabSwipe, idx);
      }
    },
  });

  // Edge overswipes replace the old elastic bounce (the pager no longer
  // bounces): on the first tab a wide rightward drag pulls the sidebar open
  // and the drawer follows the finger; on the last tab a wide leftward drag
  // wraps back to the first tab with a small damped resistance while held.
  const edgePanGesture = useMemo(() => {
    const idx = MAIN_TAB_ROUTES.indexOf(activeRoute);
    const isFirst = idx === 0;
    const isLast = idx === MAIN_TAB_ROUTES.length - 1;
    return Gesture.Pan()
      .enabled((isFirst || isLast) && !sidebarOpen && !chatAttachOverlay)
      .activeOffsetX(isFirst ? [-9999, 16] : [-16, 9999])
      .failOffsetX(isFirst ? [-16, 9999] : [-9999, 16])
      .failOffsetY([-14, 14])
      .onUpdate((event) => {
        if (isFirst) {
          const w = drawerWidthSV.value;
          progress.value = w > 0 ? Math.min(1, Math.max(0, event.translationX / w)) : 0;
        } else {
          pagerEdgeTranslate.value = -Math.min(Math.abs(event.translationX) * 0.35, 48);
        }
      })
      .onEnd((event) => {
        if (isFirst) {
          if (event.translationX > 110) {
            scheduleOnRN(animateSidebar, true);
          } else {
            progress.set(withSpring(0, { duration: 220, dampingRatio: 0.8, overshootClamping: true }));
          }
        } else {
          pagerEdgeTranslate.set(
            withSpring(0, { duration: 220, dampingRatio: 0.8, overshootClamping: true })
          );
          if (event.translationX < -110) {
            scheduleOnRN(handleSelectTab, MAIN_TAB_ROUTES[0], 0);
          }
        }
      });
  }, [
    activeRoute,
    animateSidebar,
    chatAttachOverlay,
    drawerWidthSV,
    handleSelectTab,
    pagerEdgeTranslate,
    progress,
    sidebarOpen,
  ]);

  useEffect(() => {
    setPageWidth(width);
    pageWidthSV.value = width;
    drawerWidthSV.value = width;
  }, [drawerWidthSV, pageWidthSV, width]);

  useEffect(() => {
    const idx = MAIN_TAB_ROUTES.indexOf(activeRoute);
    if (idx < 0 || pageWidth <= 0) return;
    const animate = shouldAnimateNavRef.current;
    shouldAnimateNavRef.current = false;
    const raf = requestAnimationFrame(() => {
      pagerRef.current?.scrollTo({ x: idx * pageWidth, animated: animate });
      tabProgress.value = animate
        ? withSpring(idx, { damping: 24, stiffness: 320, mass: 0.75 })
        : idx;
    });
    return () => cancelAnimationFrame(raf);
  }, [activeRoute, pageWidth, sidebarOpen, tabProgress]);

  const sidebarMotion = useAnimatedStyle(() => ({
    transform: [{ translateX: reducedMotion ? 0 : (progress.get() - 1) * 18 }],
  }));
  const foregroundMotion = useAnimatedStyle(() => ({
    transform: [{ translateX: progress.get() * drawerWidth }],
  }));
  const pagerEdgeStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: pagerEdgeTranslate.value }],
  }));

  const currentSession =
    sessions.find((s) => s.id === currentSessionId) || sessions[0];

  const handleNewChat = () => {
    const newId = `session-${Date.now()}`;
    const nextSession: ChatSession = {
      id: newId,
      title: 'Új beszélgetés',
      isDraft: true,
      updatedAt: Date.now(),
      messages: [],
    };
    setSessions((prev) => [nextSession, ...prev]);
    setCurrentSessionId(newId);
    navigateToRoute('chat');
    animateSidebar(false);
  };

  // Instant in-place switch: the open chat becomes anonymous (or normal
  // again) without navigating away or losing the messages on screen.
  const handleToggleAnonymous = useCallback((id: string) => {
    setSessions((prev) =>
      prev.map((s) => (s.id === id ? { ...s, anonymous: !s.anonymous } : s))
    );
  }, []);

  const handleClearChat = () => {
    setSessions((prev) =>
      prev.map((s) =>
        s.id === currentSession.id ? { ...s, messages: [] } : s
      )
    );
  };

  const handleTogglePinSession = useCallback((id: string) => {
    setSessions((prev) =>
      prev.map((s) =>
        s.id === id
          ? // Pinning bumps the timestamp so the newly pinned chat
            // sorts to the very front of the merged sidebar list.
            { ...s, pinned: !s.pinned, updatedAt: s.pinned ? s.updatedAt : Date.now() }
          : s,
      ),
    );
  }, []);

  const handleDeleteSession = useCallback((id: string) => {
    setSessions((prev) => {
      const remaining = prev.filter((s) => s.id !== id);
      if (remaining.length === 0) {
        const fallback: ChatSession = {
          id: `session-${Date.now()}`,
          title: 'Új beszélgetés',
          updatedAt: Date.now(),
          messages: [],
        };
        setCurrentSessionId(fallback.id);
        return [fallback];
      }
      if (id === currentSessionId) {
        setCurrentSessionId(remaining[0].id);
      }
      return remaining;
    });
  }, [currentSessionId]);

  const selectSession = useCallback((id: string) => {
    setCurrentSessionId(id);
    navigateToRoute('chat');
    animateSidebar(false);
  }, [animateSidebar, navigateToRoute]);

  const handleSendMessage = async (text: string, attachment?: ComposerAttachment | null) => {
    const userMsgId = `u-${Date.now()}`;
    const aiMsgId = `a-${Date.now() + 1}`;

    setSessions((prev) =>
      prev.map((s) => {
        if (s.id !== currentSession.id) return s;
        const autoTitle = text
          .trim()
          .split(/\s+/)
          .slice(0, 5)
          .join(' ')
          .slice(0, 42);
        const updatedTitle =
          s.messages.length === 0 && !s.anonymous ? autoTitle || s.title : s.title;
        return {
          ...s,
          title: updatedTitle,
          isDraft: false,
          updatedAt: Date.now(),
          messages: [
            ...s.messages,
            {
              id: userMsgId,
              role: 'user',
              content: text,
              attachmentName: attachment?.name,
              attachmentUri: attachment?.uri,
              attachmentKind: attachment?.kind,
            },
          ],
        };
      })
    );

    setIsStreaming(true);
    try {
      const systemPrompt = await AsyncStorage.getItem('evolingo_system_prompt').catch(() => null);
      // Anonymous chats send without any conversation history.
      const historyMessages = currentSession.anonymous
        ? []
        : currentSession.messages.map((m) => ({
            role: m.role,
            content: m.content,
          }));
      const { reply } = await sendArlenChat(
        [...historyMessages, { role: 'user' as const, content: text }],
        systemPrompt || undefined
      );

      setSessions((prev) =>
        prev.map((s) =>
          s.id === currentSession.id
            ? {
                ...s,
                updatedAt: Date.now(),
                messages: [
                  ...s.messages,
                  { id: aiMsgId, role: 'assistant', content: reply.trim() },
                ],
              }
            : s
        )
      );
    } catch (err) {
      const detail =
        err instanceof Error && err.message
          ? err.message
          : 'Kapcsolati hiba történt. Kérlek ellenőrizd az internetkapcsolatot.';
      setSessions((prev) =>
        prev.map((s) =>
          s.id === currentSession.id
            ? {
                ...s,
                messages: [
                  ...s.messages,
                  {
                    id: aiMsgId,
                    role: 'assistant',
                    content: detail,
                    isError: true,
                  },
                ],
              }
            : s
        )
      );
    } finally {
      setIsStreaming(false);
    }
  };

  const handleAddLibraryItem = (item: Omit<LibraryItem, 'id'>) => {
    setLibraryItems((prev) => [{ ...item, id: `lib-${Date.now()}` }, ...prev]);
  };

  const handleDeleteLibraryItem = (id: string) => {
    setLibraryItems((prev) =>
      prev.filter((item) => item.id !== id && item.parentId !== id)
    );
  };

  const handleUpdateLibraryItem = (id: string, content: string) => {
    setLibraryItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, content } : item))
    );
  };

  const handleMutateLibraryItem = (id: string, patch: Partial<LibraryItem>) => {
    setLibraryItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
    );
  };

  const handleRenameSession = useCallback((id: string, title: string) => {
    setSessions((prev) => prev.map((s) => (s.id === id ? { ...s, title } : s)));
  }, []);

  const handleTagSessionProject = useCallback((id: string, projectTag: string) => {
    setSessions((prev) => prev.map((s) => (s.id === id ? { ...s, projectTag } : s)));
  }, []);

  const handlePromoteToProject = useCallback((session: ChatSession) => {
    setPromotedChat({ title: session.title, ts: Date.now() });
  }, []);

  const handleSendToCowork = useCallback(
    (prompt: string) => {
      setCoworkSeed({ text: prompt, ts: Date.now() });
      navigateToRoute('codex');
    },
    [navigateToRoute]
  );

  const handleSaveToLibrary = useCallback((title: string, content: string) => {
    handleAddLibraryItem({
      title: title || 'Saved note',
      subtitle: 'Note',
      kind: 'note',
      parentId: null,
      content,
      lastOpenedAt: Date.now(),
    });
  }, []);

  const toggleSidebar = useCallback(() => {
    animateSidebar(!sidebarOpen);
  }, [animateSidebar, sidebarOpen]);

  const openProfile = useCallback(() => {
    navigateToRoute('profile');
    animateSidebar(false);
  }, [animateSidebar, navigateToRoute]);

  const handleStartPrompt = useCallback(
    (prompt: string) => {
      navigateToRoute('chat', true);
      void handleSendMessage(prompt);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [navigateToRoute, currentSession.id]
  );

  // Deep links: app://cowork/:id · app://project/:id · app://chat/:id · app://file/:id
  useEffect(() => {
    const handleUrl = (url: string | null | undefined) => {
      if (!url) return;
      const path = url.split('://')[1] ?? url;
      const [name, id] = path.split('/').filter(Boolean);
      if (name === 'cowork') navigateToRoute('codex');
      else if (name === 'project' || name === 'projects' || name === 'artifact' || name === 'artifacts') {
        navigateToRoute('projects');
      } else if (name === 'file' || name === 'files' || name === 'image' || name === 'images') {
        navigateToRoute('library');
      } else if (name === 'chat') {
        if (id && sessions.some((s) => s.id === id)) selectSession(id);
        else navigateToRoute('chat');
      }
    };
    void Linking.getInitialURL().then(handleUrl).catch(() => {});
    const sub = Linking.addEventListener('url', (e) => handleUrl(e.url));
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navigateToRoute, sessions]);

  // External keyboard shortcuts (web / iPad): Cmd+1-4 tabs, Cmd+N new chat, Cmd+K drawer, Cmd+, settings.
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onKey = (e: KeyboardEvent) => {
      const meta = e.metaKey || e.ctrlKey;
      if (!meta) return;
      const k = e.key.toLowerCase();
      if (k === '1') { e.preventDefault(); navigateToRoute('chat'); }
      else if (k === '2') { e.preventDefault(); navigateToRoute('library'); }
      else if (k === '3') { e.preventDefault(); navigateToRoute('codex'); }
      else if (k === '4') { e.preventDefault(); navigateToRoute('projects'); }
      else if (k === 'n') { e.preventDefault(); handleNewChat(); }
      else if (k === 'k') { e.preventDefault(); toggleSidebar(); }
      else if (k === ',') { e.preventDefault(); openProfile(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navigateToRoute, handleNewChat, toggleSidebar, openProfile]);

  const finishOnboarding = async () => {
    const trimmedName = onboardName.trim();
    const profile = {
      name: trimmedName || null,
      workflow: onboardWorkflow,
      github: onboardLinks.github,
      storage: onboardLinks.storage,
      guest: true,
      completedAt: new Date().toISOString(),
    };
    try {
      await Promise.all([
        AsyncStorage.setItem('evolingo_onboarded', '1'),
        AsyncStorage.setItem('evolingo_onboard_profile', JSON.stringify(profile)),
        AsyncStorage.setItem(
          'evolingo_sync_connectors',
          JSON.stringify({
            'Google Drive': onboardLinks.storage,
            'iCloud Drive': onboardLinks.storage,
          })
        ),
        AsyncStorage.getItem('evolingo_connectors_v1').then(async (raw) => {
          let map: Record<string, boolean> = {};
          try {
            map = raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
          } catch {
            map = {};
          }
          await AsyncStorage.setItem(
            'evolingo_connectors_v1',
            JSON.stringify({
              ...map,
              github: onboardLinks.github,
              'google-drive': onboardLinks.storage,
            })
          );
        }),
      ]);
    } catch {
      // Storage unavailable: onboarding still completes on this device,
      // and the choices apply again if storage recovers later.
    }
    if (trimmedName) setUserName(trimmedName);
    setOnboardDone(true);
    const routeByWorkflow: Record<string, EvolingoRoute> = {
      Chat: 'chat',
      Cowork: 'codex',
      Projects: 'projects',
      Files: 'library',
    };
    navigateToRoute(routeByWorkflow[onboardWorkflow] ?? 'chat');
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  };

  const handleLogout = async () => {
    await AsyncStorage.multiRemove(['evolingo_onboarded', 'evolingo_onboard_profile']).catch(() => {});
    setUserName('Dávid Márton');
    setOnboardStep(0);
    setOnboardName('');
    setOnboardWorkflow('Chat');
    setOnboardLinks({ github: false, storage: false });
    setOnboardConnectTarget(null);
    setShowLogin(true);
    navigateToRoute('chat');
    setOnboardDone(false);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  };

  const renderSecondaryOverlay = () => {
    switch (activeRoute) {
      case 'schedule':
        return (
          <View style={styles.secondaryScreenOverlay}>
            <ScheduleScreen
              tasks={tasks}
              onUpdateTasks={setTasks}
              sidebarOpen={sidebarOpen}
              onToggleSidebar={toggleSidebar}
              onOpenProfile={openProfile}
              userName={userName}
              onStartPrompt={handleStartPrompt}
            />
          </View>
        );
      case 'plugins':
        return (
          <View style={styles.secondaryScreenOverlay}>
            <SpaceScreen
              onOpenSidebar={toggleSidebar}
              onOpenProfile={openProfile}
              isSidebarOpen={sidebarOpen}
              userName={userName}
              onStartPrompt={handleStartPrompt}
            />
          </View>
        );
      case 'profile':
        return (
          <View
            style={[
              styles.settingsPopupWrap,
              {
                paddingTop: Math.max(insets.top + 64, 72),
                paddingBottom: 10,
              },
            ]}
          >
            <Pressable
              style={styles.settingsBackdrop}
              onPress={() => navigateToRoute(lastMainRouteRef.current)}
              accessibilityRole="button"
              accessibilityLabel="Close settings"
            />
            <View style={styles.settingsPopupCard}>
            <ProfileScreen
              onBack={() => navigateToRoute(lastMainRouteRef.current)}
              userName={userName}
              onUpdateUserName={setUserName}
              photoUri={profilePhotoUri}
              onChangePhoto={setProfilePhotoUri}
              hapticsEnabled={hapticsEnabled}
              onChangeHaptics={handleChangeHaptics}
              onOpenConnectors={() => navigateToRoute('plugins')}
              onLogout={() => void handleLogout()}
            />
            </View>
          </View>
        );
      default:
        return null;
    }
  };

  // Settings floats over the screen it was opened from, so the pager stays
  // visible behind it; only full secondary pages hide the pager.
  const isSecondaryRoute =
    activeRoute === 'plugins' || activeRoute === 'schedule';

  return (
      <View style={styles.root}>
        <StatusBar barStyle="dark-content" />

        {/* Secondary Layer: Off-Canvas Sidebar */}
        <Animated.View
          style={[
            styles.secondaryLayer,
            { width: drawerWidth },
            sidebarMotion,
          ]}
          pointerEvents={sidebarOpen ? 'auto' : 'none'}
          accessibilityElementsHidden={!sidebarOpen}
          importantForAccessibility={sidebarOpen ? 'auto' : 'no-hide-descendants'}
        >
          <LayeredSidebar
            sessions={sessions.filter((s) => !s.anonymous)}
            currentSessionId={currentSession.id}
            activeRoute={activeRoute}
            userName={userName}
            onNavigate={(route) => {
              if (route === 'chat' && activeRoute === 'chat') {
                const draft = sessions.find((s) => s.isDraft && s.messages.length === 0);
                if (draft) {
                  setCurrentSessionId(draft.id);
                } else {
                  handleNewChat();
                  return;
                }
              }
              navigateToRoute(route);
              animateSidebar(false);
            }}
            onSelectSession={selectSession}
            onTogglePinSession={handleTogglePinSession}
            onDeleteSession={handleDeleteSession}
            onRenameSession={handleRenameSession}
            onTagSessionProject={handleTagSessionProject}
            onPromoteToProject={(session) => { handlePromoteToProject(session); animateSidebar(false); navigateToRoute('projects'); }}
            onNewChat={handleNewChat}
            onClose={() => animateSidebar(false)}
          />
        </Animated.View>

        {/* Top Foreground Layer: Active Screen */}
        <Animated.View
          style={[
            styles.topLayer,
            foregroundMotion,
            sidebarOpen && styles.openCorners,
          ]}
        >
          {/* Ambient backdrop so the Liquid Glass chrome has content to refract. */}
          <LinearGradient
            colors={['#FFFFFF', '#EDF2F9', '#DFE9F4', '#D3E1F1']}
            locations={[0, 0.45, 0.75, 1]}
            style={styles.ambientBackdrop}
            pointerEvents="none"
          />
          <View
            style={styles.topLayerClip}
            onLayout={(event) => {
              const measuredWidth = event.nativeEvent.layout.width;
              if (measuredWidth > 0 && Math.abs(measuredWidth - pageWidth) > 0.5) {
                setPageWidth(measuredWidth);
                pageWidthSV.value = measuredWidth;
                const idx = MAIN_TAB_ROUTES.indexOf(activeRoute);
                if (idx >= 0) {
                  pagerRef.current?.scrollTo({ x: idx * measuredWidth, animated: false });
                  tabProgress.value = idx;
                }
              }
            }}
            pointerEvents={sidebarOpen ? 'none' : 'auto'}
          >
            <GestureDetector gesture={edgePanGesture}>
            <Animated.View style={[styles.pagerWrap, isSecondaryRoute && styles.pagerHidden, pagerEdgeStyle]}>
            <Animated.ScrollView
              ref={pagerRef}
              horizontal
              pagingEnabled
              bounces={false}
              directionalLockEnabled
              showsHorizontalScrollIndicator={false}
              scrollEventThrottle={16}
              decelerationRate="fast"
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              scrollEnabled={MAIN_TAB_ROUTES.includes(activeRoute) && !sidebarOpen && !chatAttachOverlay && !orbInSession}
              onScroll={tabScrollHandler}
              style={styles.pager}
            >
              <View style={[styles.page, { width: pageWidth }]}>
                <ChatScreen
                  session={currentSession}
                  userName={userName}
                  sidebarOpen={sidebarOpen}
                  onToggleSidebar={toggleSidebar}
                  onOpenProfile={openProfile}
                  onSendMessage={handleSendMessage}
                  onToggleAnonymous={() => handleToggleAnonymous(currentSession.id)}
                  onNewChat={handleNewChat}
                  onClearChat={handleClearChat}
                  isStreaming={isStreaming}
                  onStopStreaming={() => setIsStreaming(false)}
                  tabBarClearance={tabBarClearance}
                  hapticsEnabled={hapticsEnabled}
                  isActive={activeRoute === 'chat'}
                  onAttachOverlayChange={setChatAttachOverlay}
                  onOpenCowork={() => navigateToRoute('codex')}
                  onSaveToLibrary={handleSaveToLibrary}
                  resetToken={activeRoute === 'chat' ? navResetToken : 0}
                />
              </View>
              <View style={[styles.page, { width: pageWidth }]}>
                <ErrorBoundary>
                  <CodexScreen
                    onOpenSidebar={toggleSidebar}
                    onOpenProfile={openProfile}
                    isSidebarOpen={sidebarOpen}
                    onStartPrompt={handleStartPrompt}
                    incomingPrompt={coworkSeed}
                    onStatusChange={setCoworkAlert}
                    onInSessionChange={handleOrbInSessionChange}
                    hapticsEnabled={hapticsEnabled}
                    onChangeHaptics={handleChangeHaptics}
                    resetToken={activeRoute === 'codex' ? navResetToken : 0}
                  />
                </ErrorBoundary>
              </View>
              <View style={[styles.page, { width: pageWidth }]}>
                <ImagesScreen
                  onOpenSidebar={toggleSidebar}
                  isSidebarOpen={sidebarOpen}
                  onStartPrompt={handleStartPrompt}
                  resetToken={activeRoute === 'library' ? navResetToken : 0}
                />
              </View>
              <View style={[styles.page, { width: pageWidth }]}>
                <ErrorBoundary>
                  <MiniAppsScreen
                    onOpenSidebar={toggleSidebar}
                    isSidebarOpen={sidebarOpen}
                    onStartPrompt={handleStartPrompt}
                    addedAppIds={addedMiniAppIds}
                    pinnedNavbarAppId={pinnedNavbarAppId}
                    onAddApp={handleAddMiniApp}
                    onRemoveApp={handleRemoveMiniApp}
                    onPinNavbarApp={handlePinNavbarApp}
                    onOpenNavbarSwitcher={() => setNavbarSwitcherOpen(true)}
                    libraryItems={libraryItems}
                    promotedChat={promotedChat}
                    profilePhotoUri={profilePhotoUri ?? null}
                    userName={userName}
                    onOpenProfile={() => navigateToRoute('profile')}
                    hapticsEnabled={hapticsEnabled}
                    resetToken={activeRoute === 'projects' ? navResetToken : 0}
                  />
                </ErrorBoundary>
              </View>
            </Animated.ScrollView>
            </Animated.View>
            </GestureDetector>
            {renderSecondaryOverlay()}
          </View>

          {!sidebarOpen && !orbInSession && activeRoute !== 'profile' && activeRoute !== 'plugins' && (
            <GlassTabBar
              activeRoute={activeRoute}
              tabProgress={tabProgress}
              onSelectTab={handleSelectTab}
              hapticsEnabled={hapticsEnabled}
              coworkAlert={coworkAlert && activeRoute !== 'codex'}
              pinnedMiniApp={pinnedMiniApp}
              onLongPressMiniAppsTab={() => {
                if (hapticsEnabled) {
                  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
                }
                setNavbarSwitcherOpen(true);
              }}
            />
          )}

          {chatAttachOverlay && activeRoute === 'chat' && !sidebarOpen && (
            <AttachGlassMenu {...chatAttachOverlay} />
          )}

          {sidebarOpen && (
            <TouchableWithoutFeedback
              onPress={() => animateSidebar(false)}
              accessibilityRole="button"
              accessibilityLabel="Oldalsáv bezárása"
            >
              <View style={StyleSheet.absoluteFill} />
            </TouchableWithoutFeedback>
          )}
        </Animated.View>

        {onboardDone === false && showLogin && (
          <LoginScreen onContinue={() => setShowLogin(false)} />
        )}
        {onboardDone === false && !showLogin && (
          <View style={[styles.onboardOverlay, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 20 }]}>
            <View style={styles.onboardTopRow}>
              {onboardStep > 0 ? (
                <Pressable
                  onPress={() => setOnboardStep(onboardStep - 1)}
                  style={styles.onboardBackBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Back"
                >
                  <ArlenBackIcon size={24} color={Colors.textPrimary} strokeWidth={ARLEN_ICON_STROKE} />
                </Pressable>
              ) : (
                <View style={styles.onboardBackBtn} />
              )}
              <Text style={styles.onboardTitle}>Arlen</Text>
              <View style={styles.onboardBackBtn} />
            </View>
            <View style={styles.onboardDotsRow}>
              {[0, 1, 2].map((idx) => (
                <Pressable
                  key={idx}
                  onPress={() => {
                    if (idx <= onboardStep) setOnboardStep(idx);
                  }}
                  style={styles.onboardDotHit}
                  accessibilityRole="button"
                  accessibilityLabel={`Onboarding step ${idx + 1}`}
                  accessibilityState={{ selected: onboardStep === idx }}
                >
                  <View style={[styles.onboardDot, onboardStep === idx && styles.onboardDotActive]} />
                </Pressable>
              ))}
            </View>
            {onboardStep === 0 && (
              <>
                <Text style={styles.onboardHeading}>Welcome to Arlen</Text>
                <Text style={styles.onboardBody}>Chat, code in the cloud, projects and files — in one calm workspace.</Text>
                <TextInput
                  style={styles.onboardNameInput}
                  value={onboardName}
                  onChangeText={setOnboardName}
                  placeholder="Your name (optional)"
                  placeholderTextColor={Colors.textMuted}
                  autoCapitalize="words"
                  returnKeyType="done"
                  accessibilityLabel="Your name"
                />
                <Text style={styles.onboardNote}>
                  Continue as a guest now — you can add an account and change your name anytime in Settings.
                </Text>
                <Pressable
                  onPress={() => {
                    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                    setOnboardStep(1);
                  }}
                  style={styles.onboardBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Continue as guest"
                >
                  <Text style={styles.onboardBtnText}>Continue as guest</Text>
                </Pressable>
              </>
            )}
            {onboardStep === 1 && (
              <>
                <Text style={styles.onboardHeading}>What will you use most?</Text>
                <Text style={styles.onboardBody}>Arlen opens here first. Switch anytime from the bottom tabs.</Text>
                <View style={styles.onboardChips}>
                  {(
                    [
                      ['Chat', ArlenChatIcon],
                      ['Cowork', ArlenCoworkIcon],
                      ['Projects', ArlenArtifactsIcon],
                      ['Files', ArlenFolderIcon],
                    ] as const
                  ).map(([name, Icon]) => (
                    <Pressable
                      key={name}
                      onPress={() => setOnboardWorkflow(name)}
                      style={[styles.onboardChip, onboardWorkflow === name && styles.onboardChipActive]}
                      accessibilityRole="button"
                      accessibilityLabel={name}
                      accessibilityState={{ selected: onboardWorkflow === name }}
                    >
                      <Icon
                        size={20}
                        color={onboardWorkflow === name ? '#FFFFFF' : Colors.textPrimary}
                        strokeWidth={ARLEN_ICON_STROKE}
                        filled={onboardWorkflow === name}
                      />
                      <Text style={[styles.onboardChipText, onboardWorkflow === name && styles.onboardChipTextActive]}>{name}</Text>
                    </Pressable>
                  ))}
                </View>
                <Pressable
                  onPress={() => {
                    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                    setOnboardStep(2);
                  }}
                  style={styles.onboardBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Continue"
                >
                  <Text style={styles.onboardBtnText}>Continue</Text>
                </Pressable>
              </>
            )}
            {onboardStep === 2 && (
              <>
                <Text style={styles.onboardHeading}>Link your workspace</Text>
                <Text style={styles.onboardBody}>Optional links — you can change these anytime in Connectors.</Text>
                {([['github', 'GitHub'], ['storage', 'Storage (Drive / iCloud)']] as const).map(([key, label]) => (
                  <Pressable
                    key={key}
                    onPress={() => {
                      if (!onboardLinks[key]) {
                        setOnboardConnectTarget(key);
                      } else {
                        setOnboardLinks((prev) => ({ ...prev, [key]: false }));
                      }
                    }}
                    style={styles.onboardToggleRow}
                    accessibilityRole="button"
                    accessibilityLabel={`Link ${label}`}
                    accessibilityState={{ checked: onboardLinks[key] }}
                  >
                    <Text style={styles.onboardToggleLabel}>{label}</Text>
                    <View style={[styles.onboardToggleTrack, onboardLinks[key] && styles.onboardToggleTrackOn]}>
                      <View style={[styles.onboardToggleThumb, onboardLinks[key] && styles.onboardToggleThumbOn]} />
                    </View>
                  </Pressable>
                ))}
                <Pressable
                  onPress={() => void finishOnboarding()}
                  style={styles.onboardBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Finish setup"
                >
                  <Text style={styles.onboardBtnText}>Start using Arlen</Text>
                </Pressable>
              </>
            )}
          </View>
        )}

      <ConnectPopup
        visible={onboardConnectTarget !== null}
        icon={
          onboardConnectTarget ? (
            <SvgXml
              xml={onboardConnectTarget === 'github' ? CONNECTOR_SVGS.github : CONNECTOR_SVGS['google-drive']}
              width={40}
              height={40}
            />
          ) : undefined
        }
        title={onboardConnectTarget === 'github' ? 'GitHub' : 'Google Drive'}
        subtitle={
          onboardConnectTarget === 'github'
            ? 'Repositories, issues and pull requests'
            : 'Files and folders from Google Drive'
        }
        byline="By Arlen"
        onLearnMore={() => {
          void Linking.openURL(
            onboardConnectTarget === 'github' ? 'https://github.com' : 'https://drive.google.com'
          ).catch(() => {});
        }}
        paragraphs={[
          [
            {
              t: `Arlen may receive relevant context you choose to share with this app to support interactions with it. ${onboardConnectTarget === 'github' ? 'GitHub' : 'Google Drive'}'s use of this data is subject to their terms and privacy policy.`,
            },
          ],
          [
            { t: 'You can disconnect ' },
            { t: onboardConnectTarget === 'github' ? 'GitHub' : 'Google Drive', link: true },
            { t: ' in Connectors settings to stop new access, or remove content it synced. ' },
            { t: 'Learn more', link: true },
          ],
        ]}
        primaryLabel={onboardConnectTarget === 'github' ? 'Connect GitHub' : 'Connect Google Drive'}
        onConnect={() => {
          if (onboardConnectTarget) {
            setOnboardLinks((prev) => ({ ...prev, [onboardConnectTarget]: true }));
          }
          setOnboardConnectTarget(null);
        }}
        onDismiss={() => setOnboardConnectTarget(null)}
      />

      <OrbSheet
        visible={navbarSwitcherOpen}
        onClose={() => setNavbarSwitcherOpen(false)}
        backdropLabel="Close navbar shortcut switcher"
        insetsTop={insets.top}
        hapticsEnabled={hapticsEnabled}
      >
        <View style={[styles.switcherBody, { paddingBottom: Math.max(insets.bottom, 16) + 8 }]}>
          <View style={styles.switcherHeader}>
            <View style={styles.switcherHeaderText}>
              <Text style={styles.switcherTitle}>Navbar shortcut</Text>
              <Text style={styles.switcherSub}>Replace the last tab icon</Text>
            </View>
            <Pressable
              onPress={() => setNavbarSwitcherOpen(false)}
              hitSlop={8}
              style={styles.switcherCloseBtn}
              accessibilityRole="button"
              accessibilityLabel="Close navbar shortcut"
            >
              <ArlenCloseIcon size={18} color={Colors.textPrimary} strokeWidth={ARLEN_ICON_STROKE} />
            </Pressable>
          </View>

          <Pressable
            onPress={() => {
              handlePinNavbarApp(null);
              setNavbarSwitcherOpen(false);
              navigateToRoute('projects');
            }}
            style={({ pressed }) => [
              styles.switcherRow,
              pinnedNavbarAppId === null && styles.switcherRowActive,
              pressed && styles.switcherPressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Mini Apps, Verified apps and navbar shortcuts"
            accessibilityState={{ selected: pinnedNavbarAppId === null }}
          >
            <View style={styles.switcherIconBox}>
              <ArlenArtifactsIcon size={20} color={Colors.textPrimary} strokeWidth={ARLEN_ICON_STROKE} />
            </View>
            <View style={styles.switcherRowMeta}>
              <Text style={styles.switcherRowTitle}>Mini Apps</Text>
              <Text style={styles.switcherRowSub}>Verified apps & navbar shortcuts</Text>
            </View>
            {pinnedNavbarAppId === null && (
              <ArlenCheckIcon size={18} color={Colors.textPrimary} strokeWidth={2.3} />
            )}
          </Pressable>

          {addedMiniApps.map((app) => {
            const AppIcon = app.Icon;
            const selected = pinnedNavbarAppId === app.id;
            return (
              <Pressable
                key={app.id}
                onPress={() => {
                  handlePinNavbarApp(app.id);
                  setNavbarSwitcherOpen(false);
                  navigateToRoute('projects');
                }}
                style={({ pressed }) => [
                  styles.switcherRow,
                  selected && styles.switcherRowActive,
                  pressed && styles.switcherPressed,
                ]}
                accessibilityRole="button"
                accessibilityLabel={app.name}
                accessibilityState={{ selected }}
              >
                <View style={styles.switcherIconBox}>
                  <AppIcon size={20} color={Colors.textPrimary} strokeWidth={ARLEN_ICON_STROKE} />
                </View>
                <View style={styles.switcherRowMeta}>
                  <Text style={styles.switcherRowTitle}>{app.name}</Text>
                  <Text style={styles.switcherRowSub} numberOfLines={1}>{app.tagline}</Text>
                </View>
                {selected && (
                  <ArlenCheckIcon size={18} color={Colors.textPrimary} strokeWidth={2.3} />
                )}
              </Pressable>
            );
          })}

          {addedMiniApps.length < 4 && quickPinCandidates.length > 0 && (
            <View style={styles.quickAddWrap}>
              <Text style={styles.quickAddLabel}>Quick add & pin</Text>
              <View style={styles.quickAddGrid}>
                {quickPinCandidates.map((app) => {
                  const AppIcon = app.Icon;
                  return (
                    <Pressable
                      key={app.id}
                      onPress={() => {
                        handleAddMiniApp(app.id, true);
                        setNavbarSwitcherOpen(false);
                        navigateToRoute('projects');
                      }}
                      style={({ pressed }) => [styles.quickAddTile, pressed && styles.switcherPressed]}
                      accessibilityRole="button"
                      accessibilityLabel={`Quick add and pin ${app.name}`}
                    >
                      <AppIcon size={17} color={Colors.textPrimary} strokeWidth={ARLEN_ICON_STROKE} />
                      <Text style={styles.quickAddTileText} numberOfLines={1}>
                        {app.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          )}
        </View>
      </OrbSheet>
      </View>
  );
}

export default function App() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <AppShell />
        <ActionSheetHost />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const DRAWER_SPRING = { duration: 220, dampingRatio: 0.8, overshootClamping: true, reduceMotion: ReduceMotion.System };

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.background,
    overflow: 'hidden',
  },
  secondaryLayer: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
  },
  topLayer: {
    flex: 1,
    backgroundColor: 'transparent',
    shadowColor: '#000000',
    shadowOffset: { width: -6, height: 0 },
    shadowOpacity: 0.16,
    shadowRadius: 20,
    elevation: 10,
    overflow: 'hidden',
  },
  ambientBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#EDF2F9',
  },
  openCorners: {
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.borderSubtle,
    borderTopLeftRadius: Radii.foregroundSheet,
    borderBottomLeftRadius: Radii.foregroundSheet,
    shadowOpacity: 0,
    elevation: 0,
  },
  topLayerClip: {
    flex: 1,
  },
  pager: {
    flex: 1,
  },
  page: {
    flex: 1,
    overflow: 'hidden',
  },
  secondaryScreenOverlay: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  settingsPopupWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 10,
  },
  settingsBackdrop: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    backgroundColor: 'rgba(18, 18, 22, 0.07)',
  },
  settingsPopupCard: {
    flex: 1,
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 38,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: 'rgba(0, 0, 0, 0.05)',
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.12,
    shadowRadius: 32,
    elevation: 14,
  },
  pagerWrap: {
    flex: 1,
  },
  pagerHidden: {
    display: 'none',
  },
  boundaryBox: {
    flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32, backgroundColor: Colors.background,
  },
  boundaryTitle: { fontSize: 17, fontWeight: '600', color: Colors.textPrimary, textAlign: 'center' },
  boundaryBody: { fontSize: 14, lineHeight: 20, color: Colors.textSecondary, textAlign: 'center', marginTop: 8 },
  boundaryBtn: {
    height: 44, paddingHorizontal: 22, borderRadius: 22, backgroundColor: Colors.primaryDark,
    alignItems: 'center', justifyContent: 'center', marginTop: 18,
  },
  boundaryBtnText: { fontSize: 15, fontWeight: '600', color: '#FFFFFF' },
  onboardOverlay: {
    position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, zIndex: 40,
    backgroundColor: '#FFFFFF', paddingHorizontal: 28, alignItems: 'stretch',
  },
  onboardTitle: { flex: 1, fontSize: 28, fontWeight: '700', color: Colors.textPrimary, textAlign: 'center' },
  onboardTopRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  onboardBackBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  onboardDotsRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginBottom: 18 },
  onboardDotHit: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  onboardDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.progressTrack },
  onboardDotActive: { backgroundColor: Colors.primaryDark },
  onboardHeading: { fontSize: 23, lineHeight: 28, fontWeight: '700', color: Colors.textPrimary, letterSpacing: -0.3, marginBottom: 8 },
  onboardNameInput: {
    height: 52, borderRadius: 16, backgroundColor: Colors.surfaceInput,
    paddingHorizontal: 16, fontSize: 16, color: Colors.textPrimary, marginBottom: 10,
  },
  onboardNote: { fontSize: 13, lineHeight: 19, color: Colors.textSecondary, marginBottom: 18 },
  onboardBody: { fontSize: 16, lineHeight: 23, color: Colors.textSecondary, marginBottom: 22 },
  onboardBtn: {
    height: 52, borderRadius: 26, backgroundColor: Colors.primaryDark,
    alignItems: 'center', justifyContent: 'center', marginTop: 10,
  },
  onboardBtnText: { fontSize: 16, fontWeight: '600', color: '#FFFFFF' },
  onboardChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 9, marginBottom: 18 },
  onboardChip: {
    minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingHorizontal: 17, borderRadius: 22, backgroundColor: Colors.surfaceInput, justifyContent: 'center',
  },
  onboardChipActive: { backgroundColor: Colors.primaryDark },
  onboardChipText: { fontSize: 15, fontWeight: '500', color: Colors.textPrimary },
  onboardChipTextActive: { color: '#FFFFFF', fontWeight: '600' },
  onboardToggleRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 56,
    paddingVertical: 13, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Colors.borderSubtle,
  },
  onboardToggleLabel: { fontSize: 16, color: Colors.textPrimary },
  onboardToggleTrack: {
    width: 51, height: 31, borderRadius: 16, backgroundColor: Colors.progressTrack, padding: 2,
  },
  onboardToggleTrackOn: { backgroundColor: Colors.primaryDark },
  onboardToggleThumb: {
    width: 27, height: 27, borderRadius: 14, backgroundColor: '#FFFFFF',
  },
  onboardToggleThumbOn: { alignSelf: 'flex-end' },
  onboardDots: { textAlign: 'center', color: Colors.textMuted, fontSize: 13, marginTop: 22, letterSpacing: 4 },
  switcherBody: {
    paddingHorizontal: 20,
    paddingTop: 18,
    gap: 10,
  },
  switcherHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  switcherHeaderText: {
    flex: 1,
  },
  switcherTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  switcherSub: {
    fontSize: 13,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  switcherCloseBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F3F3F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  switcherRow: {
    minHeight: 54,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 18,
    backgroundColor: '#F7F7F9',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  switcherRowActive: {
    backgroundColor: '#ECECF0',
  },
  switcherPressed: {
    opacity: 0.72,
  },
  switcherIconBox: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  switcherRowMeta: {
    flex: 1,
    minWidth: 0,
  },
  switcherRowTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  switcherRowSub: {
    fontSize: 12.5,
    color: Colors.textSecondary,
  },
  quickAddWrap: {
    marginTop: 4,
    gap: 8,
  },
  quickAddLabel: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.5,
    color: Colors.textSecondary,
    marginLeft: 4,
  },
  quickAddGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 8,
  },
  quickAddTile: {
    width: '48.5%',
    minHeight: 46,
    paddingHorizontal: 12,
    borderRadius: 16,
    backgroundColor: '#F4F4F6',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  quickAddTileText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '500',
    color: Colors.textPrimary,
  },
});
