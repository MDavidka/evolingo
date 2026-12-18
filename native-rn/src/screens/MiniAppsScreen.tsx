import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from '../native/haptics';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import {
  ARLEN_ICON_STROKE,
  ArlenArchiveIcon,
  ArlenArtifactsIcon,
  ArlenAttachIcon,
  ArlenBackIcon,
  ArlenCheckIcon,
  ArlenCloseIcon,
  ArlenComposeIcon,
  ArlenChevronDownIcon,
  ArlenMailIcon,
  ArlenMoreIcon,
  ArlenPinIcon,
  ArlenPlusIcon,
  ArlenSearchIcon,
  ArlenSendIcon,
  ArlenSparkIcon,
  ArlenSlidersIcon,
  ArlenTrashIcon,
  ArlenTwoLineMenuIcon,
  ArlenUserIcon,
} from '../components/ArlenIcons';
import { EdgeBlurFade } from '../components/EdgeBlurFade';
import { GlassSurface, LIQUID_GLASS_AVAILABLE } from '../components/glass';
import { getTabBarClearance } from '../components/GlassTabBar';
import { OrbSheet } from '../components/OrbPrimitives';
import {
  getMiniAppById,
  MINI_APP_DATA_STORAGE_KEY,
  MINI_APPS_CATALOG,
  type MiniAppDef,
  type MiniAppId,
} from './miniAppsData';
import { EvoTheme } from '../theme/tokens';

export interface MiniAppsScreenProps {
  onOpenSidebar: () => void;
  isSidebarOpen?: boolean;
  onStartPrompt?: (prompt: string) => void;
  addedAppIds: MiniAppId[];
  pinnedNavbarAppId: MiniAppId | null;
  onAddApp: (id: MiniAppId, pinToNavbar?: boolean) => void;
  onRemoveApp: (id: MiniAppId) => void;
  onPinNavbarApp: (id: MiniAppId | null) => void;
  onOpenNavbarSwitcher: () => void;
  /** Kept for caller compatibility; Arlen Mail does not read library items. */
  libraryItems?: unknown[];
  /** Kept for caller compatibility; promoted chats no longer create mini apps. */
  promotedChat?: { title: string; ts: number } | null;
  profilePhotoUri?: string | null;
  userName?: string;
  onOpenProfile?: () => void;
  hapticsEnabled?: boolean;
  resetToken?: number;
}

type MailFolder = 'inbox' | 'drafts' | 'sent' | 'archive';

interface MailItem {
  id: string;
  folder: MailFolder;
  sender: string;
  subject: string;
  snippet: string;
  body: string;
  time: string;
  tag?: string;
  unread?: boolean;
}

interface MailStore {
  mails: MailItem[];
}

const MAIL_BLUE = EvoTheme.colors.chatBluePill;
const TAG_BG = '#E3EFE3';
const TAG_TEXT = '#33683F';
const HAIRLINE = '#EDEDED';

const DEFAULT_STORE: MailStore = {
  mails: [
    {
      id: 'm1',
      folder: 'inbox',
      sender: 'Ricky, Jennie',
      subject: 'Urgent: Hiring Decision Needed for Backend Engineer',
      snippet: 'We need to make a final call on the backend shortlist before Friday’s panel.',
      body: 'Hi,\n\nWe need to make a final call on the backend shortlist before Friday’s panel. Ricky prefers the staff-level candidate; Jennie raised concerns about handover risk.\n\nCan we lock the decision in today’s sync so offers can go out this week?',
      time: '9:48 AM',
      tag: 'Hiring',
      unread: true,
    },
    {
      id: 'm2',
      folder: 'inbox',
      sender: 'Maya Chen',
      subject: 'Sprint review moved to Thursday',
      snippet: 'Calendar updated — demos start at 10:00 instead of Wednesday afternoon.',
      body: 'Hi,\n\nSprint review moved to Thursday. Demos start at 10:00 instead of Wednesday afternoon, and the room booking has been updated.\n\nPlease upload your part by Wednesday evening.',
      time: '9:12 AM',
      tag: 'Work',
      unread: true,
    },
    {
      id: 'm3',
      folder: 'inbox',
      sender: 'Arlen Workspace',
      subject: 'Weekly study & project digest',
      snippet: '3 tasks completed this week. Tap to draft a quick follow-up or summary.',
      body: 'Your weekly digest is ready: 3 tasks completed, 2 projects updated, and one Orb session still waiting for review.\n\nTap “Draft AI reply” below any message to turn it into a follow-up with Arlen.',
      time: 'Yesterday',
      tag: 'Updates',
    },
    {
      id: 'm4',
      folder: 'inbox',
      sender: 'Erasmus Office',
      subject: 'Motivation letter feedback',
      snippet: 'Your updated PDF draft looks clean — ready for final submission.',
      body: 'Thank you for the revised motivation letter. The structure now reads clearly and the PDF draft looks clean.\n\nYou are ready for final submission whenever you are.',
      time: 'Yesterday',
      tag: 'Study',
    },
    {
      id: 'm5',
      folder: 'inbox',
      sender: 'Product Design',
      subject: 'New prototype is ready for review',
      snippet: 'The latest flow is in the shared folder — comments welcome before Thursday.',
      body: 'The new onboarding prototype is ready for review in the shared folder.\n\nPlease leave comments before Thursday so we can fold them into the next pass.',
      time: 'Tue',
      tag: 'Design',
      unread: true,
    },
    {
      id: 'm6',
      folder: 'inbox',
      sender: 'Finance Team',
      subject: 'March expense summary is ready',
      snippet: 'Totals are up slightly this month. Receipts are attached for review.',
      body: 'Your March expense summary is ready. Totals are up slightly this month, mostly from cloud hosting and travel.\n\nReceipts are attached for review.',
      time: 'Mon',
      tag: 'Finance',
    },
    {
      id: 'm7',
      folder: 'drafts',
      sender: 'To: Study Group',
      subject: 'Exam review notes',
      snippet: 'Sharing our cellular biology summary and flashcard deck before Friday.',
      body: 'Sharing our cellular biology summary and flashcard deck before Friday. Add your missing sections tonight.',
      time: 'Draft',
    },
    {
      id: 'm8',
      folder: 'sent',
      sender: 'To: Ricky, Jennie',
      subject: 'Re: Backend shortlist',
      snippet: 'Thanks both — I will recap the trade-offs in today’s sync notes.',
      body: 'Thanks both — I will recap the trade-offs in today’s sync notes and confirm the final call after the panel.',
      time: 'Sent',
      tag: 'Hiring',
    },
  ],
};

const TOUCH_HIT_SLOP = { top: 8, bottom: 8, left: 8, right: 8 };
const TOUCH_RETENTION = { top: 18, bottom: 18, left: 18, right: 18 };
const MAIL_APP = MINI_APPS_CATALOG[0];
const ACCOUNT_EMAIL = 'dmarton336@gmail.com';

function senderInitial(sender: string): string {
  const clean = sender.replace(/^To:\s*/i, '').trim();
  return (clean.charAt(0) || '?').toUpperCase();
}

const SWIPE_OPEN_X = -132;

interface MailRowProps {
  item: MailItem;
  expanded: boolean;
  swiped: boolean;
  onToggle: (item: MailItem) => void;
  onSwipeOpen: (id: string) => void;
  onSwipeClose: () => void;
  onDelete: (item: MailItem) => void;
  onArchive: (item: MailItem) => void;
  onDraftReply: ((item: MailItem) => void) | null;
}

/** iOS-style swipe row: swipe left reveals purple Archive and red Delete circles. */
function MailRow({
  item,
  expanded,
  swiped,
  onToggle,
  onSwipeOpen,
  onSwipeClose,
  onDelete,
  onArchive,
  onDraftReply,
}: MailRowProps) {
  const translateX = useSharedValue(0);
  const startX = useSharedValue(0);
  const suppressTap = useSharedValue(false);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const target = swiped ? SWIPE_OPEN_X : 0;
    translateX.value = reducedMotion
      ? withTiming(target, { duration: 120 })
      : withSpring(target, { damping: 20, stiffness: 190 });
  }, [reducedMotion, swiped, translateX]);

  const swipeGesture = Gesture.Pan()
    .activeOffsetX([-10, 10])
    .failOffsetY([-14, 14])
    .onBegin(() => {
      startX.value = translateX.value;
    })
    .onUpdate((event) => {
      translateX.value = Math.max(
        SWIPE_OPEN_X,
        Math.min(0, startX.value + event.translationX)
      );
    })
    .onEnd((event) => {
      suppressTap.value = Math.abs(event.translationX) > 12;
      if (translateX.value < SWIPE_OPEN_X / 2) {
        runOnJS(onSwipeOpen)(item.id);
      } else {
        runOnJS(onSwipeClose)();
      }
    });

  const foregroundStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  return (
    <View style={styles.mailRowContainer}>
      <View style={styles.mailRowSwipeArea}>
      <View style={styles.swipeActions}>
        <Pressable
          onPress={() => onArchive(item)}
          hitSlop={TOUCH_HIT_SLOP}
          style={({ pressed }) => [styles.swipeBtn, styles.swipeArchiveBtn, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel={`Archive mail from ${item.sender}`}
        >
          <ArlenArchiveIcon size={20} color="#FFFFFF" strokeWidth={ARLEN_ICON_STROKE} />
        </Pressable>
        <Pressable
          onPress={() => onDelete(item)}
          hitSlop={TOUCH_HIT_SLOP}
          style={({ pressed }) => [styles.swipeBtn, styles.swipeDeleteBtn, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel={`Delete mail from ${item.sender}`}
        >
          <ArlenTrashIcon size={20} color="#FFFFFF" strokeWidth={ARLEN_ICON_STROKE} />
        </Pressable>
      </View>
      <GestureDetector gesture={swipeGesture}>
        <Animated.View style={[styles.mailRowForeground, foregroundStyle]}>
          <Pressable
            onPress={() => {
              if (suppressTap.value) {
                suppressTap.value = false;
                return;
              }
              if (swiped) onSwipeClose();
              else onToggle(item);
            }}
            pressRetentionOffset={TOUCH_RETENTION}
            style={({ pressed }) => [styles.mailRowPress, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel={`${item.sender}: ${item.subject}`}
            accessibilityState={{ expanded }}
          >
            <View style={styles.mailAvatar}>
              <Text style={styles.mailAvatarText}>{senderInitial(item.sender)}</Text>
            </View>
            <View style={styles.mailRowMain}>
              <View style={styles.mailRowTop}>
                <View style={styles.wsSenderRow}>
                  <Text
                    style={[
                      styles.mailSender,
                      item.unread ? styles.mailSenderUnread : styles.mailSenderRead,
                    ]}
                    numberOfLines={1}
                  >
                    {item.sender}
                  </Text>
                  {item.unread && <View style={styles.unreadDot} />}
                </View>
                <Text style={styles.mailTime}>{item.time}</Text>
              </View>
              <Text
                style={[
                  styles.mailSubject,
                  item.unread ? styles.mailSubjectUnread : styles.mailSubjectRead,
                ]}
                numberOfLines={1}
              >
                {item.subject}
              </Text>
              <Text style={styles.mailSnippet} numberOfLines={1}>
                {item.snippet}
              </Text>
            </View>
          </Pressable>
        </Animated.View>
      </GestureDetector>
      </View>
      {expanded && (
        <View style={styles.mailExpanded}>
          {item.tag ? (
            <View style={styles.mailTagPill}>
              <Text style={styles.mailTagText}>{item.tag}</Text>
            </View>
          ) : null}
          <Text style={styles.mailBody}>{item.body}</Text>
          <View style={styles.wsCardFooter}>
            {onDraftReply && (
              <Pressable
                onPress={() => onDraftReply(item)}
                hitSlop={TOUCH_HIT_SLOP}
                style={({ pressed }) => [styles.secondaryBtnSm, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel={`Draft AI reply to ${item.sender}`}
              >
                <Text style={styles.secondaryBtnSmText}>Draft AI reply</Text>
              </Pressable>
            )}
            <Pressable
              onPress={() => onDelete(item)}
              hitSlop={TOUCH_HIT_SLOP}
              style={({ pressed }) => [styles.deleteBtn, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel={`Delete expanded mail from ${item.sender}`}
            >
              <ArlenTrashIcon size={17} color={EvoTheme.colors.secondary} strokeWidth={ARLEN_ICON_STROKE} />
              <Text style={styles.deleteBtnText}>Delete</Text>
            </Pressable>
          </View>
        </View>
      )}
    </View>
  );
}

export const MiniAppsScreen: React.FC<MiniAppsScreenProps> = ({
  onOpenSidebar,
  isSidebarOpen = false,
  onStartPrompt,
  addedAppIds,
  pinnedNavbarAppId,
  onAddApp,
  onRemoveApp,
  onPinNavbarApp,
  onOpenNavbarSwitcher,
  profilePhotoUri = null,
  userName = 'Dávid Márton',
  onOpenProfile,
  hapticsEnabled = true,
  resetToken = 0,
}) => {
  const insets = useSafeAreaInsets();
  const tabBarClearance = getTabBarClearance(insets.bottom);
  const listScrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const [activeAppId, setActiveAppId] = useState<MiniAppId | null>(() =>
    pinnedNavbarAppId ? 'arlen-mail' : null
  );
  const [viewMode, setViewMode] = useState<'discover' | 'hub'>('discover');
  const [detailOpen, setDetailOpen] = useState(false);
  const [folderSheetOpen, setFolderSheetOpen] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const [store, setStore] = useState<MailStore>(DEFAULT_STORE);
  const [storeHydrated, setStoreHydrated] = useState(false);

  const [mailFolder, setMailFolder] = useState<MailFolder>('inbox');
  const [mailQuery, setMailQuery] = useState('');
  const [mailComposing, setMailComposing] = useState(false);
  const [mailTo, setMailTo] = useState('');
  const [mailCc, setMailCc] = useState('');
  const [mailBcc, setMailBcc] = useState('');
  const [showBcc, setShowBcc] = useState(false);
  const [composeHint, setComposeHint] = useState<string | null>(null);
  const toRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const ccRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const subjectRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const bodyRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [mailSubject, setMailSubject] = useState('');
  const [mailBody, setMailBody] = useState('');
  const [expandedMailId, setExpandedMailId] = useState<string | null>(null);
  const [swipedMailId, setSwipedMailId] = useState<string | null>(null);
  const [undoDelete, setUndoDelete] = useState<{ item: MailItem; index: number } | null>(null);

  const triggerTapHaptic = useCallback(() => {
    if (hapticsEnabled) {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
  }, [hapticsEnabled]);

  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(MINI_APP_DATA_STORAGE_KEY)
      .then((raw) => {
        if (!alive || !raw) return;
        try {
          const parsed = JSON.parse(raw) as Partial<MailStore>;
          if (Array.isArray(parsed.mails) && parsed.mails.length > 0) {
            const mails = parsed.mails.filter(
              (m): m is MailItem =>
                Boolean(m && typeof m.id === 'string' && typeof m.sender === 'string' && typeof m.subject === 'string')
            );
            if (mails.length > 0) setStore({ mails });
          }
        } catch {}
      })
      .catch(() => {})
      .finally(() => {
        if (alive) setStoreHydrated(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!storeHydrated) return;
    AsyncStorage.setItem(MINI_APP_DATA_STORAGE_KEY, JSON.stringify(store)).catch(() => {});
  }, [store, storeHydrated]);

  // Fast access: a pinned Arlen Mail opens straight into the inbox.
  const prevPinnedRef = useRef<MiniAppId | null>(pinnedNavbarAppId);
  useEffect(() => {
    if (prevPinnedRef.current !== pinnedNavbarAppId) {
      prevPinnedRef.current = pinnedNavbarAppId;
      setActiveAppId(pinnedNavbarAppId ? 'arlen-mail' : null);
    }
  }, [pinnedNavbarAppId]);

  useEffect(() => {
    if (resetToken > 0) {
      setDetailOpen(false);
      setFolderSheetOpen(false);
      setMailQuery('');
      setMailComposing(false);
      setExpandedMailId(null);
      setSwipedMailId(null);
      if (pinnedNavbarAppId) {
        setActiveAppId('arlen-mail');
      } else {
        setActiveAppId(null);
        setViewMode('discover');
      }
      listScrollRef.current?.scrollTo({ y: 0, animated: false });
    }
  }, [pinnedNavbarAppId, resetToken]);

  useEffect(() => {
    if (!undoDelete) return;
    const t = setTimeout(() => setUndoDelete(null), 6000);
    return () => clearTimeout(t);
  }, [undoDelete]);

  const undoLastDelete = useCallback(() => {
    if (!undoDelete) return;
    triggerTapHaptic();
    setStore((prev) => {
      if (prev.mails.some((m) => m.id === undoDelete.item.id)) return prev;
      const mails = [...prev.mails];
      mails.splice(Math.max(0, Math.min(undoDelete.index, mails.length)), 0, undoDelete.item);
      return { mails };
    });
    setUndoDelete(null);
    setStatusNote('Mail restored');
  }, [triggerTapHaptic, undoDelete]);

  useEffect(() => {
    if (!statusNote) return;
    const t = setTimeout(() => setStatusNote(null), 2400);
    return () => clearTimeout(t);
  }, [statusNote]);

  const activeApp = useMemo(() => getMiniAppById(activeAppId), [activeAppId]);
  const pinnedApp = useMemo(() => getMiniAppById(pinnedNavbarAppId), [pinnedNavbarAppId]);
  const isAdded = addedAppIds.includes('arlen-mail');
  const isPinned = pinnedNavbarAppId === 'arlen-mail';

  const visibleMails = useMemo(() => {
    const q = mailQuery.trim().toLowerCase();
    return store.mails.filter((m) => {
      if (m.folder !== mailFolder) return false;
      if (!q) return true;
      return [m.sender, m.subject, m.snippet, m.tag ?? '']
        .join('\n')
        .toLowerCase()
        .includes(q);
    });
  }, [mailFolder, mailQuery, store.mails]);

  const folderCount = useCallback(
    (folder: MailFolder) => store.mails.filter((m) => m.folder === folder).length,
    [store.mails]
  );

  const handleOpenMail = (app: MiniAppDef) => {
    triggerTapHaptic();
    onAddApp(app.id, true);
    setDetailOpen(false);
    setActiveAppId(app.id);
    setStatusNote(`${app.name} added to navbar`);
  };

  const toggleMail = (item: MailItem) => {
    triggerTapHaptic();
    const opening = expandedMailId !== item.id;
    setExpandedMailId(opening ? item.id : null);
    if (opening && item.unread) {
      setStore((prev) => ({
        mails: prev.mails.map((m) => (m.id === item.id ? { ...m, unread: false } : m)),
      }));
    }
  };

  const deleteMail = (item: MailItem) => {
    triggerTapHaptic();
    setUndoDelete((prev) => prev ?? { item, index: store.mails.findIndex((m) => m.id === item.id) });
    setStore((prev) => ({ mails: prev.mails.filter((m) => m.id !== item.id) }));
    setExpandedMailId((prev) => (prev === item.id ? null : prev));
    setSwipedMailId((prev) => (prev === item.id ? null : prev));
    setStatusNote('Mail deleted');
  };

  const archiveMail = (item: MailItem) => {
    triggerTapHaptic();
    setStore((prev) => ({
      mails: prev.mails.map((m) =>
        m.id === item.id ? { ...m, folder: 'archive', unread: false } : m
      ),
    }));
    setSwipedMailId(null);
    setExpandedMailId((prev) => (prev === item.id ? null : prev));
    setStatusNote('Mail archived');
  };

  const sendMail = () => {
    if (!mailTo.trim()) {
      setComposeHint('Add a recipient to send');
      return;
    }
    setComposeHint(null);
    triggerTapHaptic();
    const nextMail: MailItem = {
      id: `mail-${Date.now()}`,
      folder: 'sent',
      sender: `To: ${mailTo.trim() || 'Recipient'}`,
      subject: mailSubject.trim() || 'Quick note',
      snippet: mailBody.trim() || 'Sent from Arlen Mail.',
      body: mailBody.trim() || 'Sent from Arlen Mail.',
      time: 'Just now',
    };
    setStore((prev) => ({ mails: [nextMail, ...prev.mails] }));
    setMailTo('');
    setMailCc('');
    setMailBcc('');
    setShowBcc(false);
    setMailSubject('');
    setMailBody('');
    setMailComposing(false);
    setMailFolder('sent');
    setStatusNote('Message sent');
  };

  const renderSidebarButton = () => (
    <GlassSurface
      glassStyle="regular"
      isInteractive
      style={[styles.headerCircle, !LIQUID_GLASS_AVAILABLE && styles.glassShadow]}
    >
      <Pressable
        onPress={() => {
          triggerTapHaptic();
          onOpenSidebar();
        }}
        hitSlop={TOUCH_HIT_SLOP}
        pressRetentionOffset={TOUCH_RETENTION}
        style={({ pressed }) => [styles.headerCircleInner, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel={isSidebarOpen ? 'Oldalsáv bezárása' : 'Oldalsáv megnyitása'}
      >
        <ArlenTwoLineMenuIcon size={20} color={EvoTheme.colors.ink} strokeWidth={ARLEN_ICON_STROKE} />
      </Pressable>
    </GlassSurface>
  );

  const renderVerifiedBadge = () => (
    <View style={styles.verifiedBadge}>
      <ArlenCheckIcon size={13} color={MAIL_BLUE} strokeWidth={2.6} />
      <Text style={styles.verifiedBadgeText}>Verified</Text>
    </View>
  );

  const renderMailCard = () => {
    const AppIcon = MAIL_APP.Icon;
    const statusText = isPinned ? 'On navbar' : isAdded ? 'Added' : '+ Add';
    return (
      <Pressable
        onPress={() => {
          triggerTapHaptic();
          setDetailOpen(true);
        }}
        pressRetentionOffset={TOUCH_RETENTION}
        style={({ pressed }) => [styles.mailCard, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel={MAIL_APP.name}
      >
        <View style={styles.mailCardTopRow}>
          <View style={styles.mailCardIconTile}>
            <AppIcon size={26} color="#111111" strokeWidth={ARLEN_ICON_STROKE} />
          </View>
          {renderVerifiedBadge()}
        </View>
        <Text style={styles.mailCardTitle}>{MAIL_APP.name}</Text>
        <Text style={styles.mailCardTagline}>{MAIL_APP.tagline}</Text>
        <Text style={styles.mailCardDesc}>{MAIL_APP.description}</Text>
        <View style={styles.mailCardFooter}>
          <View style={[styles.catalogStatusBadge, isPinned && styles.catalogStatusBadgeDark]}>
            <Text style={[styles.catalogStatusText, isPinned && styles.catalogStatusTextDark]}>
              {statusText}
            </Text>
          </View>
          <Text style={styles.mailCardHint}>Tap to open</Text>
        </View>
      </Pressable>
    );
  };

  const renderInbox = () => (
    <View style={styles.wsBody}>
      <View style={styles.mailList}>
        {visibleMails.length === 0 ? (
          <View style={styles.wsEmpty}>
            <Text style={styles.wsEmptyTitle}>
              {mailQuery.trim() ? 'No matching mail' : `Nothing in ${mailFolder}`}
            </Text>
            <Text style={styles.wsEmptyBody}>
              {mailQuery.trim()
                ? `Nothing matches \u201c${mailQuery.trim()}\u201d in ${mailFolder}.`
                : mailFolder === 'archive'
                  ? 'Archived mail will appear here.'
                  : mailFolder === 'sent'
                    ? 'Sent mail will appear here.'
                    : 'New mail you compose will appear here.'}
            </Text>
            {mailQuery.trim() ? (
              <Pressable
                onPress={() => {
                  triggerTapHaptic();
                  setMailQuery('');
                }}
                hitSlop={TOUCH_HIT_SLOP}
                style={({ pressed }) => [styles.wsEmptyAction, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel="Clear search"
              >
                <Text style={styles.wsEmptyActionText}>Clear search</Text>
              </Pressable>
            ) : mailFolder === 'inbox' || mailFolder === 'drafts' ? (
              <Pressable
                onPress={() => {
                  triggerTapHaptic();
                  setMailComposing(true);
                }}
                hitSlop={TOUCH_HIT_SLOP}
                style={({ pressed }) => [styles.wsEmptyAction, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel="Compose new mail"
              >
                <Text style={styles.wsEmptyActionText}>New mail</Text>
              </Pressable>
            ) : (
              <Pressable
                onPress={() => {
                  triggerTapHaptic();
                  setMailFolder('inbox');
                }}
                hitSlop={TOUCH_HIT_SLOP}
                style={({ pressed }) => [styles.wsEmptyAction, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel="Go to Inbox"
              >
                <Text style={styles.wsEmptyActionText}>Go to Inbox</Text>
              </Pressable>
            )}
          </View>
        ) : (
          visibleMails.map((item) => (
            <MailRow
              key={item.id}
              item={item}
              expanded={expandedMailId === item.id}
              swiped={swipedMailId === item.id}
              onToggle={toggleMail}
              onSwipeOpen={(id) => setSwipedMailId(id)}
              onSwipeClose={() => setSwipedMailId(null)}
              onDelete={deleteMail}
              onArchive={archiveMail}
              onDraftReply={
                onStartPrompt
                  ? (mail) =>
                      onStartPrompt(
                        `Draft a concise reply to ${mail.sender} regarding \u201c${mail.subject}\u201d: ${mail.snippet}`
                      )
                  : null
              }
            />
          ))
        )}
      </View>
    </View>
  );

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.container, { paddingTop: Math.max(insets.top, 12) }]}
    >
      {activeApp ? (
        <>
          <View style={styles.inboxHeader}>
            <ArlenMailIcon size={25} color={MAIL_BLUE} strokeWidth={ARLEN_ICON_STROKE} />
            <Text style={styles.inboxTitle}>Inbox</Text>
            {store.mails.some((m) => m.folder === 'inbox' && m.unread) && (
              <Text style={styles.inboxCount}>
                {store.mails.filter((m) => m.folder === 'inbox' && m.unread).length > 99
                  ? '99+'
                  : store.mails.filter((m) => m.folder === 'inbox' && m.unread).length}
              </Text>
            )}
            <View style={styles.inboxHeaderSpacer} />
            <Pressable
              onPress={() => {
                triggerTapHaptic();
                onOpenProfile?.();
              }}
              hitSlop={TOUCH_HIT_SLOP}
              pressRetentionOffset={TOUCH_RETENTION}
              style={({ pressed }) => [styles.accountAvatarBtn, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel={`${userName}, profile`}
            >
              {profilePhotoUri ? (
                <Image source={{ uri: profilePhotoUri }} style={styles.accountAvatarImage} />
              ) : (
                <View style={styles.accountAvatar}>
                  <Text style={styles.accountAvatarText}>
                    {userName
                      .trim()
                      .split(/\s+/)
                      .slice(0, 2)
                      .map((part) => part.charAt(0).toUpperCase())
                      .join('')}
                  </Text>
                </View>
              )}
            </Pressable>
          </View>

          <Text style={styles.statusNote} accessibilityLiveRegion="polite">
            {statusNote ?? ''}
          </Text>

          <ScrollView
            ref={listScrollRef}
            style={styles.listScroll}
            contentContainerStyle={[
              styles.wsScrollContent,
              { paddingBottom: tabBarClearance + 102 },
            ]}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
          >
            {renderInbox()}
          </ScrollView>

          <View style={[styles.bottomBar, { bottom: tabBarClearance + 18 }]}>
            <GlassSurface
              glassStyle="regular"
              isInteractive
              style={[styles.bottomCircleGlass, styles.bottomCircleLeft, !LIQUID_GLASS_AVAILABLE && styles.glassShadow]}
            >
              <Pressable
                onPress={() => {
                  triggerTapHaptic();
                  setFolderSheetOpen(true);
                }}
                hitSlop={TOUCH_HIT_SLOP}
                pressRetentionOffset={TOUCH_RETENTION}
                style={({ pressed }) => [styles.bottomCircleInner, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel="Filter mail by folder"
              >
                <ArlenSlidersIcon size={24} color={EvoTheme.colors.ink} strokeWidth={ARLEN_ICON_STROKE} />
              </Pressable>
            </GlassSurface>
            <GlassSurface
              glassStyle="regular"
              style={[styles.bottomSearchGlass, !LIQUID_GLASS_AVAILABLE && styles.glassShadow]}
            >
              <View style={styles.bottomSearchRow}>
                <ArlenSearchIcon size={19} color={EvoTheme.colors.ink} strokeWidth={ARLEN_ICON_STROKE} />
                <TextInput
                  value={mailQuery}
                  onChangeText={setMailQuery}
                  placeholder="Search emails..."
                  placeholderTextColor={EvoTheme.colors.secondary}
                  selectionColor={MAIL_BLUE}
                  style={styles.bottomSearchInput}
                  returnKeyType="search"
                  accessibilityLabel="Search mail"
                />
              </View>
            </GlassSurface>
            <GlassSurface
              glassStyle="regular"
              isInteractive
              style={[styles.bottomCircleGlass, styles.bottomCircleRight, !LIQUID_GLASS_AVAILABLE && styles.glassShadow]}
            >
              <Pressable
                onPress={() => {
                  triggerTapHaptic();
                  setMailComposing((v) => !v);
                }}
                hitSlop={TOUCH_HIT_SLOP}
                pressRetentionOffset={TOUCH_RETENTION}
                style={({ pressed }) => [styles.bottomCircleInner, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel={mailComposing ? 'Close compose' : 'New mail'}
              >
                {mailComposing ? (
                  <ArlenCloseIcon size={21} color={EvoTheme.colors.ink} strokeWidth={ARLEN_ICON_STROKE} />
                ) : (
                  <ArlenComposeIcon size={22} color={EvoTheme.colors.ink} strokeWidth={ARLEN_ICON_STROKE} />
                )}
              </Pressable>
            </GlassSurface>
          </View>

          {undoDelete && (
            <View style={[styles.undoBar, { bottom: tabBarClearance + 90 }]}>
              <Text style={styles.undoBarText}>Mail deleted</Text>
              <Pressable
                onPress={undoLastDelete}
                hitSlop={TOUCH_HIT_SLOP}
                style={({ pressed }) => [styles.undoBtn, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel="Undo mail deletion"
              >
                <Text style={styles.undoBtnText}>Undo</Text>
              </Pressable>
            </View>
          )}
        </>
      ) : viewMode === 'discover' ? (
        <>
          <View style={styles.header}>
            {renderSidebarButton()}
            <Text style={styles.hubHeaderTitle}>Mini Apps</Text>
            <View style={styles.headerSpacer} />
          </View>

          <Text style={styles.statusNote} accessibilityLiveRegion="polite">
            {statusNote ?? ''}
          </Text>

          <View style={[styles.discoverBody, { paddingBottom: tabBarClearance + 14 }]}>
            <Text style={styles.discoverTitle}>Discover mini apps</Text>
            <Text style={styles.discoverSub}>
              Verified Arlen apps, ready to pin to your navbar.
            </Text>

            {pinnedApp && (
              <Pressable
                onPress={() => {
                  triggerTapHaptic();
                  onOpenNavbarSwitcher();
                }}
                hitSlop={TOUCH_HIT_SLOP}
                style={({ pressed }) => [styles.navbarShortcutPill, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel={`Navbar shortcut ${pinnedApp.name}, tap to change`}
              >
                <pinnedApp.Icon size={14} color={EvoTheme.colors.ink} strokeWidth={ARLEN_ICON_STROKE} />
                <Text style={styles.navbarShortcutText}>
                  Navbar: {pinnedApp.name} · Change
                </Text>
              </Pressable>
            )}

            {renderMailCard()}

            <Text style={styles.discoverNote}>
              More verified apps will appear here as they ship.
            </Text>

            <Pressable
              onPress={() => {
                triggerTapHaptic();
                setViewMode('hub');
              }}
              pressRetentionOffset={TOUCH_RETENTION}
              style={({ pressed }) => [styles.getStartedBtn, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Get started"
            >
              <Text style={styles.getStartedText}>Get started</Text>
            </Pressable>
          </View>
        </>
      ) : (
        <>
          <View style={styles.header}>
            <GlassSurface
              glassStyle="regular"
              isInteractive
              style={[styles.headerCircle, !LIQUID_GLASS_AVAILABLE && styles.glassShadow]}
            >
              <Pressable
                onPress={() => {
                  triggerTapHaptic();
                  setViewMode('discover');
                }}
                hitSlop={TOUCH_HIT_SLOP}
                pressRetentionOffset={TOUCH_RETENTION}
                style={({ pressed }) => [styles.headerCircleInner, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel="Back to Discover"
              >
                <ArlenBackIcon size={20} color={EvoTheme.colors.ink} strokeWidth={ARLEN_ICON_STROKE} />
              </Pressable>
            </GlassSurface>
            <Text style={styles.hubHeaderTitle} numberOfLines={1}>
              Mini Apps
            </Text>
            <View style={styles.headerSpacer} />
          </View>

          <Text style={styles.statusNote} accessibilityLiveRegion="polite">
            {statusNote ?? ''}
          </Text>

          <ScrollView
            ref={listScrollRef}
            style={styles.listScroll}
            contentContainerStyle={[
              styles.hubScrollContent,
              { paddingBottom: tabBarClearance + 28 },
            ]}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
          >
            <View style={styles.navbarBannerCard}>
              <View style={styles.navbarBannerIcon}>
                {pinnedApp ? (
                  <pinnedApp.Icon size={20} color={EvoTheme.colors.ink} strokeWidth={ARLEN_ICON_STROKE} />
                ) : (
                  <ArlenArtifactsIcon size={20} color={EvoTheme.colors.ink} strokeWidth={ARLEN_ICON_STROKE} />
                )}
              </View>
              <View style={styles.wsCardText}>
                <Text style={styles.navbarBannerTitle} numberOfLines={1}>
                  {pinnedApp ? `${pinnedApp.name} on navbar` : 'Mini Apps (default)'}
                </Text>
                <Text style={styles.navbarBannerSub} numberOfLines={1}>
                  Fast access on the last bottom tab
                </Text>
              </View>
              <Pressable
                onPress={() => {
                  triggerTapHaptic();
                  onOpenNavbarSwitcher();
                }}
                hitSlop={TOUCH_HIT_SLOP}
                style={({ pressed }) => [styles.changePillBtn, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel="Change navbar icon"
              >
                <Text style={styles.changePillBtnText}>Change</Text>
              </Pressable>
            </View>

            {isAdded && (
              <View style={styles.hubSection}>
                <Text style={styles.hubSectionTitle}>My mini apps</Text>
                <View style={styles.addedRowCard}>
                  <Pressable
                    onPress={() => {
                      triggerTapHaptic();
                      setActiveAppId('arlen-mail');
                    }}
                    style={styles.addedRowMain}
                    accessibilityRole="button"
                    accessibilityLabel="Open Arlen Mail"
                  >
                    <View style={styles.addedRowIconTile}>
                      <ArlenMailIcon size={20} color={EvoTheme.colors.ink} strokeWidth={ARLEN_ICON_STROKE} />
                    </View>
                    <View style={styles.wsCardText}>
                      <Text style={styles.wsItemSubject} numberOfLines={1}>
                        {MAIL_APP.name}
                      </Text>
                      <Text style={styles.wsItemMeta} numberOfLines={1}>
                        {MAIL_APP.tagline}
                      </Text>
                    </View>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      triggerTapHaptic();
                      onPinNavbarApp(isPinned ? null : 'arlen-mail');
                      setStatusNote(
                        isPinned
                          ? 'Restored Mini Apps navbar icon'
                          : 'Arlen Mail pinned to navbar'
                      );
                    }}
                    hitSlop={TOUCH_HIT_SLOP}
                    style={({ pressed }) => [
                      styles.pinTogglePill,
                      isPinned && styles.pinTogglePillActive,
                      pressed && styles.pressed,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={
                      isPinned ? 'Unpin Arlen Mail from navbar' : 'Pin Arlen Mail to navbar'
                    }
                    accessibilityState={{ selected: isPinned }}
                  >
                    <Text
                      style={[
                        styles.pinTogglePillText,
                        isPinned && styles.pinTogglePillTextActive,
                      ]}
                    >
                      {isPinned ? 'On navbar' : 'Pin'}
                    </Text>
                  </Pressable>
                </View>
              </View>
            )}

            <View style={styles.hubSection}>
              <Text style={styles.hubSectionTitle}>Discover</Text>
              {renderMailCard()}
            </View>
          </ScrollView>
        </>
      )}

      <EdgeBlurFade
        edge="bottom"
        height={tabBarClearance + 26}
        tint="#FFFFFF"
        intensity={18}
      />

      <OrbSheet
        visible={detailOpen}
        onClose={() => setDetailOpen(false)}
        backdropLabel="Close mini app details"
        insetsTop={insets.top}
        hapticsEnabled={hapticsEnabled}
      >
        <View style={[styles.sheetBody, { paddingBottom: Math.max(insets.bottom, 16) + 8 }]}>
          <View style={styles.sheetHeaderRow}>
            <View style={styles.sheetIconTile}>
              <ArlenMailIcon size={24} color={EvoTheme.colors.ink} strokeWidth={ARLEN_ICON_STROKE} />
            </View>
            <View style={styles.wsCardText}>
              <Text style={styles.sheetTitle}>{MAIL_APP.name}</Text>
              <Text style={styles.sheetCategory}>{MAIL_APP.category} · Verified</Text>
            </View>
            {renderVerifiedBadge()}
            <Pressable
              onPress={() => setDetailOpen(false)}
              hitSlop={TOUCH_HIT_SLOP}
              style={styles.sheetCloseBtn}
              accessibilityRole="button"
              accessibilityLabel="Close mini app sheet"
            >
              <ArlenCloseIcon size={18} color={EvoTheme.colors.ink} strokeWidth={ARLEN_ICON_STROKE} />
            </Pressable>
          </View>

          <Text style={styles.sheetDesc}>{MAIL_APP.description}</Text>

          {isAdded ? (
            <View style={styles.sheetActions}>
              <Pressable
                onPress={() => {
                  triggerTapHaptic();
                  setDetailOpen(false);
                  setActiveAppId('arlen-mail');
                }}
                style={({ pressed }) => [styles.sheetPrimaryBtn, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel="Open Arlen Mail"
              >
                <Text style={styles.sheetPrimaryBtnText}>Open Arlen Mail</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  triggerTapHaptic();
                  onPinNavbarApp(isPinned ? null : 'arlen-mail');
                  setDetailOpen(false);
                  setStatusNote(
                    isPinned
                      ? 'Restored Mini Apps navbar icon'
                      : 'Arlen Mail pinned to navbar'
                  );
                }}
                style={({ pressed }) => [styles.sheetSecondaryBtn, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel={
                  isPinned ? 'Restore Mini Apps icon' : 'Set Arlen Mail as navbar icon'
                }
              >
                <Text style={styles.sheetSecondaryBtnText}>
                  {isPinned ? 'Restore Mini Apps icon' : 'Set as navbar icon'}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  triggerTapHaptic();
                  if (activeAppId === 'arlen-mail') setActiveAppId(null);
                  onRemoveApp('arlen-mail');
                  setDetailOpen(false);
                  setStatusNote('Removed Arlen Mail');
                }}
                style={({ pressed }) => [styles.sheetDestructiveBtn, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel="Remove Arlen Mail"
              >
                <Text style={styles.sheetDestructiveText}>Remove mini app</Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.sheetActions}>
              <Pressable
                onPress={() => handleOpenMail(MAIL_APP)}
                style={({ pressed }) => [styles.sheetPrimaryBtn, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel="Add and pin Arlen Mail to navbar"
              >
                <Text style={styles.sheetPrimaryBtnText}>Add & replace navbar icon</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  triggerTapHaptic();
                  onAddApp('arlen-mail', false);
                  setDetailOpen(false);
                  setViewMode('hub');
                  setStatusNote('Added Arlen Mail');
                }}
                style={({ pressed }) => [styles.sheetSecondaryBtn, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel="Add Arlen Mail"
              >
                <Text style={styles.sheetSecondaryBtnText}>Add to Mini Apps</Text>
              </Pressable>
            </View>
          )}
        </View>
      </OrbSheet>

      <OrbSheet
        visible={mailComposing}
        onClose={() => setMailComposing(false)}
        backdropLabel="Close compose"
        insetsTop={insets.top}
        fullHeight
        keyboardAvoiding
        hapticsEnabled={hapticsEnabled}
        cardStyle={styles.composePopupCard}
      >
        <View style={[styles.composePopup, { paddingBottom: Math.max(insets.bottom, 16) + 12 }]}>
          <View style={styles.composeHeaderRow}>
            <Pressable
              onPress={() => {
                triggerTapHaptic();
                setMailComposing(false);
              }}
              hitSlop={TOUCH_HIT_SLOP}
              style={({ pressed }) => [styles.composeCloseBtn, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Close compose"
            >
              <ArlenCloseIcon size={19} color="#FFFFFF" strokeWidth={ARLEN_ICON_STROKE} />
            </Pressable>
            <View style={styles.inboxHeaderSpacer} />
            <GlassSurface
              glassStyle="regular"
              colorScheme="dark"
              tintColor="#2E2E30"
              style={styles.composeToolbar}
            >
              <View style={styles.composeToolbarRow}>
                {onStartPrompt && (
                  <Pressable
                    onPress={() =>
                      onStartPrompt(
                        `Help me write an email about: ${mailSubject || mailBody || 'project update'}`
                      )
                    }
                    hitSlop={TOUCH_HIT_SLOP}
                    style={({ pressed }) => [styles.composeToolBtn, pressed && styles.pressed]}
                    accessibilityRole="button"
                    accessibilityLabel="Draft with Arlen"
                  >
                    <ArlenSparkIcon size={19} color="#FFFFFF" strokeWidth={ARLEN_ICON_STROKE} />
                  </Pressable>
                )}
                <Pressable
                  onPress={() => {
                    triggerTapHaptic();
                    setComposeHint('Attachments are not available yet');
                  }}
                  hitSlop={TOUCH_HIT_SLOP}
                  style={({ pressed }) => [styles.composeToolBtn, pressed && styles.pressed]}
                  accessibilityRole="button"
                  accessibilityLabel="Attach file"
                >
                  <ArlenAttachIcon size={19} color="#FFFFFF" strokeWidth={ARLEN_ICON_STROKE} />
                </Pressable>
                <Pressable
                  onPress={sendMail}
                  hitSlop={TOUCH_HIT_SLOP}
                  style={({ pressed }) => [styles.composeToolBtn, pressed && styles.pressed]}
                  accessibilityRole="button"
                  accessibilityLabel="Send email"
                  accessibilityState={{ disabled: !mailTo.trim() }}
                >
                  <ArlenSendIcon size={19} color={mailTo.trim() ? '#FFFFFF' : '#636366'} strokeWidth={ARLEN_ICON_STROKE} />
                </Pressable>
                <Pressable
                  onPress={() => {
                    triggerTapHaptic();
                    setShowBcc((v) => !v);
                  }}
                  hitSlop={TOUCH_HIT_SLOP}
                  style={({ pressed }) => [styles.composeToolBtn, pressed && styles.pressed]}
                  accessibilityRole="button"
                  accessibilityLabel="More addressing options"
                  accessibilityState={{ expanded: showBcc }}
                >
                  <ArlenMoreIcon size={19} color="#FFFFFF" strokeWidth={ARLEN_ICON_STROKE} />
                </Pressable>
              </View>
            </GlassSurface>
          </View>

          {composeHint && (
            <Text style={styles.composeHint} accessibilityLiveRegion="polite">
              {composeHint}
            </Text>
          )}

          <View style={styles.composeFieldRow}>
            <Text style={styles.composeFieldLabel}>To</Text>
            <TextInput
              ref={toRef}
              returnKeyType="next"
              onSubmitEditing={() => ccRef.current?.focus()}
              value={mailTo}
              onChangeText={setMailTo}
              placeholder="name@example.com"
              placeholderTextColor="#8E8E93"
              keyboardType="email-address"
              autoCapitalize="none"
              style={styles.composeFieldInput}
              accessibilityLabel="Mail recipient"
            />
            <ArlenChevronDownIcon size={17} color="#8E8E93" strokeWidth={ARLEN_ICON_STROKE} />
          </View>

          <View style={styles.composeFieldRow}>
            <Text style={styles.composeFieldLabel}>Cc</Text>
            <TextInput
              ref={ccRef}
              returnKeyType="next"
              onSubmitEditing={() => subjectRef.current?.focus()}
              value={mailCc}
              onChangeText={setMailCc}
              placeholder="name@example.com"
              placeholderTextColor="#8E8E93"
              keyboardType="email-address"
              autoCapitalize="none"
              style={styles.composeFieldInput}
              accessibilityLabel="Cc recipients"
            />
            <ArlenChevronDownIcon size={17} color="#8E8E93" strokeWidth={ARLEN_ICON_STROKE} />
          </View>

          {showBcc && (
            <View style={styles.composeFieldRow}>
              <Text style={styles.composeFieldLabel}>Bcc</Text>
              <TextInput
                value={mailBcc}
                onChangeText={setMailBcc}
                placeholder="name@example.com"
                placeholderTextColor="#8E8E93"
                keyboardType="email-address"
                autoCapitalize="none"
                style={styles.composeFieldInput}
                accessibilityLabel="Bcc recipients"
              />
              <ArlenChevronDownIcon size={17} color="#8E8E93" strokeWidth={ARLEN_ICON_STROKE} />
            </View>
          )}

          <View style={styles.composeFieldRow}>
            <Text style={styles.composeFieldLabel}>From</Text>
            <Text style={styles.composeFromValue} numberOfLines={1}>
              {ACCOUNT_EMAIL}
            </Text>
            <ArlenChevronDownIcon size={17} color="#8E8E93" strokeWidth={ARLEN_ICON_STROKE} />
          </View>

          <View style={styles.composeFieldRow}>
            <TextInput
              ref={subjectRef}
              returnKeyType="next"
              onSubmitEditing={() => bodyRef.current?.focus()}
              value={mailSubject}
              onChangeText={setMailSubject}
              placeholder="Subject"
              placeholderTextColor="#8E8E93"
              style={styles.composeFieldInput}
              accessibilityLabel="Mail subject"
            />
          </View>

          <TextInput
            ref={bodyRef}
            value={mailBody}
            onChangeText={setMailBody}
            placeholder="Compose email..."
            placeholderTextColor="#8E8E93"
            multiline
            style={styles.composeBodyInput}
            accessibilityLabel="Mail message"
          />
        </View>
      </OrbSheet>

      <OrbSheet
        visible={folderSheetOpen}
        onClose={() => setFolderSheetOpen(false)}
        backdropLabel="Close folder filter"
        insetsTop={insets.top}
        hapticsEnabled={hapticsEnabled}
      >
        <View style={[styles.sheetBody, { paddingBottom: Math.max(insets.bottom, 16) + 8 }]}>
          <View style={styles.sheetHeaderRow}>
            <Text style={styles.sheetTitle}>Mail folder</Text>
            <Pressable
              onPress={() => setFolderSheetOpen(false)}
              hitSlop={TOUCH_HIT_SLOP}
              style={styles.sheetCloseBtn}
              accessibilityRole="button"
              accessibilityLabel="Close folder filter sheet"
            >
              <ArlenCloseIcon size={18} color={EvoTheme.colors.ink} strokeWidth={ARLEN_ICON_STROKE} />
            </Pressable>
          </View>
          <View style={styles.folderOptionsList}>
            {(['inbox', 'drafts', 'sent', 'archive'] as const).map((f) => {
              const selected = mailFolder === f;
              const label = f[0].toUpperCase() + f.slice(1);
              return (
                <Pressable
                  key={f}
                  onPress={() => {
                    triggerTapHaptic();
                    setMailFolder(f);
                    setExpandedMailId(null);
                    setFolderSheetOpen(false);
                  }}
                  style={({ pressed }) => [
                    styles.folderOptionRow,
                    selected && styles.folderOptionRowActive,
                    pressed && styles.pressed,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={`Select ${label} folder`}
                  accessibilityState={{ selected }}
                >
                  <Text
                    style={[
                      styles.folderOptionText,
                      selected && styles.folderOptionTextActive,
                    ]}
                  >
                    {label} · {folderCount(f)}
                  </Text>
                  {selected && (
                    <ArlenCheckIcon
                      size={17}
                      color="#FFFFFF"
                      strokeWidth={2.3}
                    />
                  )}
                </Pressable>
              );
            })}
          </View>
        </View>
      </OrbSheet>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: EvoTheme.colors.canvas },
  pressed: { opacity: 0.68 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 6,
    zIndex: 20,
  },
  headerSpacer: { width: 44 },
  glassShadow: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
  },
  headerCircle: { width: 44, height: 44, borderRadius: 22 },
  headerCircleInner: {
    width: '100%',
    height: '100%',
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hubHeaderTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 17,
    fontWeight: '700',
    color: EvoTheme.colors.ink,
  },
  statusNote: {
    minHeight: 20,
    textAlign: 'center',
    fontSize: 13,
    fontWeight: '600',
    color: EvoTheme.colors.secondary,
    paddingVertical: 6,
    paddingHorizontal: 20,
  },
  listScroll: { flex: 1 },

  // Discover / hub
  discoverBody: { flex: 1, paddingHorizontal: 20, paddingTop: 8 },
  discoverTitle: { fontSize: 26, fontWeight: '700', color: EvoTheme.colors.ink },
  discoverSub: {
    fontSize: 15,
    color: EvoTheme.colors.secondary,
    marginTop: 6,
    marginBottom: 20,
  },
  discoverNote: {
    fontSize: 13.5,
    color: EvoTheme.colors.tertiary,
    marginTop: 14,
    marginBottom: 22,
  },
  navbarShortcutPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    backgroundColor: EvoTheme.colors.chip,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 16,
    minHeight: 34,
  },
  navbarShortcutText: { fontSize: 13, fontWeight: '600', color: EvoTheme.colors.ink },
  mailCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: EvoTheme.colors.line,
    borderRadius: 24,
    padding: 20,
  },
  mailCardTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  mailCardIconTile: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: '#EFF3FE',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#EAF0FE',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  verifiedBadgeText: { fontSize: 12, fontWeight: '700', color: MAIL_BLUE },
  mailCardTitle: { fontSize: 20, fontWeight: '700', color: EvoTheme.colors.ink },
  mailCardTagline: {
    fontSize: 15,
    fontWeight: '600',
    color: EvoTheme.colors.inkSoft,
    marginTop: 4,
  },
  mailCardDesc: {
    fontSize: 14.5,
    lineHeight: 20,
    color: EvoTheme.colors.secondary,
    marginTop: 8,
  },
  mailCardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 18,
  },
  mailCardHint: { fontSize: 13, fontWeight: '600', color: EvoTheme.colors.tertiary },
  catalogStatusBadge: {
    backgroundColor: EvoTheme.colors.chip,
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  catalogStatusBadgeDark: { backgroundColor: '#111111' },
  catalogStatusText: { fontSize: 12.5, fontWeight: '700', color: EvoTheme.colors.ink },
  catalogStatusTextDark: { color: '#FFFFFF' },
  getStartedBtn: {
    backgroundColor: EvoTheme.colors.action,
    borderRadius: 999,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  getStartedText: { fontSize: 16, fontWeight: '600', color: '#FFFFFF' },
  hubScrollContent: { paddingHorizontal: 20, paddingTop: 10 },
  navbarBannerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: EvoTheme.colors.line,
    borderRadius: 20,
    padding: 14,
  },
  navbarBannerIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: EvoTheme.colors.chip,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  wsCardText: { flex: 1, minWidth: 0 },
  navbarBannerTitle: { fontSize: 15.5, fontWeight: '700', color: EvoTheme.colors.ink },
  navbarBannerSub: { fontSize: 13, color: EvoTheme.colors.secondary, marginTop: 2 },
  changePillBtn: {
    backgroundColor: '#111111',
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 9,
    minHeight: 38,
    justifyContent: 'center',
    flexShrink: 0,
  },
  changePillBtnText: { fontSize: 13.5, fontWeight: '700', color: '#FFFFFF' },
  hubSection: { marginTop: 24 },
  hubSectionTitle: { fontSize: 17, fontWeight: '700', color: EvoTheme.colors.ink, marginBottom: 12 },
  addedRowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: EvoTheme.colors.line,
    borderRadius: 20,
    padding: 12,
  },
  addedRowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minWidth: 0, minHeight: 44 },
  addedRowIconTile: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: EvoTheme.colors.chip,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  wsItemSubject: { fontSize: 15.5, fontWeight: '700', color: EvoTheme.colors.ink },
  wsItemMeta: { fontSize: 13.5, color: EvoTheme.colors.secondary, marginTop: 2 },
  pinTogglePill: {
    backgroundColor: EvoTheme.colors.chip,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 12,
    minHeight: 44,
    justifyContent: 'center',
    flexShrink: 0,
  },
  pinTogglePillActive: { backgroundColor: '#111111' },
  pinTogglePillText: { fontSize: 13, fontWeight: '700', color: EvoTheme.colors.ink },
  pinTogglePillTextActive: { color: '#FFFFFF' },

  // Inbox workspace (matches reference screenshot)
  inboxHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 10,
    gap: 4,
  },
  inboxHeaderIconBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  inboxTitle: { fontSize: 22, fontWeight: '700', color: EvoTheme.colors.ink, marginLeft: 6 },
  inboxCount: { fontSize: 20, fontWeight: '500', color: '#A3A3A3', marginLeft: 7 },
  inboxHeaderSpacer: { flex: 1 },
  accountAvatarBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  accountAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#111111',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  accountAvatarImage: {
    width: 38,
    height: 38,
    borderRadius: 19,
    flexShrink: 0,
  },
  accountAvatarText: { fontSize: 13, fontWeight: '700', color: '#FFFFFF' },
  wsScrollContent: { flexGrow: 1, paddingBottom: 28 },
  wsBody: { paddingHorizontal: 20 },
  searchPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 48,
    borderWidth: 1,
    borderColor: '#E2E2E2',
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    paddingLeft: 16,
    paddingRight: 8,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  searchInput: { flex: 1, minWidth: 0, fontSize: 16, color: EvoTheme.colors.ink, height: '100%' },
  searchMicBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  wsTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 4,
    marginBottom: 4,
    flexWrap: 'wrap',
  },
  segmentRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1, flexWrap: 'wrap' },
  segmentPill: {
    backgroundColor: EvoTheme.colors.chip,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
    minHeight: 36,
    justifyContent: 'center',
  },
  segmentPillActive: { backgroundColor: '#111111' },
  segmentText: { fontSize: 13, fontWeight: '600', color: EvoTheme.colors.ink },
  segmentTextActive: { color: '#FFFFFF' },
  composeCircleBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#111111',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  iconBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  actionPillDark: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#111111',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 10,
    minHeight: 40,
  },
  actionPillDarkText: { fontSize: 13.5, fontWeight: '700', color: '#FFFFFF' },
  composeCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: EvoTheme.colors.line,
    borderRadius: 20,
    padding: 14,
    marginTop: 12,
    gap: 10,
  },
  wsInput: {
    backgroundColor: EvoTheme.colors.surface,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: EvoTheme.colors.ink,
    minHeight: 46,
  },
  wsTextArea: { minHeight: 96, textAlignVertical: 'top' },
  wsBtnRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  primaryBtnSm: {
    backgroundColor: '#111111',
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 10,
    minHeight: 40,
    justifyContent: 'center',
  },
  primaryBtnSmText: { fontSize: 14, fontWeight: '700', color: '#FFFFFF' },
  secondaryBtnSm: {
    backgroundColor: EvoTheme.colors.chip,
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 10,
    minHeight: 40,
    justifyContent: 'center',
  },
  secondaryBtnSmText: { fontSize: 14, fontWeight: '700', color: EvoTheme.colors.ink },
  mailList: { marginTop: 8 },
  mailRowContainer: {
    position: 'relative',
    overflow: 'hidden',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: HAIRLINE,
  },
  mailRowForeground: { backgroundColor: '#FFFFFF' },
  mailRowSwipeArea: { position: 'relative', overflow: 'hidden' },
  swipeActions: {
    position: 'absolute',
    right: 14,
    top: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  swipeBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  swipeArchiveBtn: { backgroundColor: '#7A5FB5' },
  swipeDeleteBtn: { backgroundColor: '#B84A39' },
  mailRowPress: {
    flexDirection: 'row',
    gap: 12,
    paddingVertical: 12,
    minHeight: 52,
  },
  mailAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: '#D9D9D9',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  mailAvatarText: { fontSize: 14, fontWeight: '500', color: '#555555' },
  mailRowMain: { flex: 1, minWidth: 0 },
  mailRowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  wsSenderRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1, minWidth: 0 },
  mailSender: { fontSize: 16, color: EvoTheme.colors.ink, flexShrink: 1 },
  mailSenderUnread: { fontWeight: '700' },
  mailSenderRead: { fontWeight: '500', color: EvoTheme.colors.inkSoft },
  unreadDot: { width: 7, height: 7, borderRadius: 3.5, backgroundColor: MAIL_BLUE, flexShrink: 0 },
  mailTime: { fontSize: 12.5, color: '#8A8A8A', flexShrink: 0 },
  mailSubject: { fontSize: 15.5, color: EvoTheme.colors.ink, marginTop: 2 },
  mailSubjectUnread: { fontWeight: '700' },
  mailSubjectRead: { fontWeight: '500' },
  mailSnippet: { fontSize: 14.5, color: EvoTheme.colors.tertiary, marginTop: 1 },
  mailTagPill: {
    alignSelf: 'flex-start',
    backgroundColor: TAG_BG,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    marginBottom: 10,
  },
  mailTagText: { fontSize: 13, fontWeight: '500', color: TAG_TEXT },
  mailExpanded: { marginLeft: 50, paddingBottom: 16, paddingRight: 2 },
  mailBody: { fontSize: 14.5, lineHeight: 21, color: EvoTheme.colors.inkSoft },
  wsCardFooter: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14, flexWrap: 'wrap' },
  deleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 10,
    minHeight: 40,
  },
  deleteBtnText: { fontSize: 14, fontWeight: '600', color: EvoTheme.colors.secondary },
  wsEmpty: {
    flex: 1,
    minHeight: 300,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 32,
    paddingHorizontal: 24,
  },
  wsEmptyAction: {
    backgroundColor: '#111111',
    borderRadius: 999,
    paddingHorizontal: 20,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 18,
  },
  wsEmptyActionText: { fontSize: 14, fontWeight: '700', color: '#FFFFFF' },
  wsEmptyTitle: { fontSize: 16, fontWeight: '700', color: EvoTheme.colors.ink, textAlign: 'center' },
  wsEmptyBody: { fontSize: 14, color: EvoTheme.colors.secondary, textAlign: 'center', marginTop: 6 },

  // Detail sheet
  sheetBody: { paddingHorizontal: 20, paddingTop: 8 },
  sheetHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  sheetIconTile: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: EvoTheme.colors.chip,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  sheetTitle: { fontSize: 19, fontWeight: '700', color: EvoTheme.colors.ink },
  sheetCategory: { fontSize: 13.5, color: EvoTheme.colors.secondary, marginTop: 2 },
  sheetCloseBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  sheetDesc: { fontSize: 15, lineHeight: 21, color: EvoTheme.colors.secondary, marginTop: 16 },
  sheetActions: { gap: 10, marginTop: 22 },
  sheetPrimaryBtn: {
    backgroundColor: '#111111',
    borderRadius: 999,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetPrimaryBtnText: { fontSize: 16, fontWeight: '700', color: '#FFFFFF' },
  sheetSecondaryBtn: {
    backgroundColor: EvoTheme.colors.chip,
    borderRadius: 999,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetSecondaryBtnText: { fontSize: 16, fontWeight: '700', color: EvoTheme.colors.ink },
  sheetDestructiveBtn: {
    borderRadius: 999,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetDestructiveText: { fontSize: 15, fontWeight: '700', color: EvoTheme.colors.danger },

  // Floating bottom bar (filter circle, search pill, compose circle)
  bottomBar: {
    position: 'absolute',
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    zIndex: 30,
    elevation: 10,
  },
  bottomCircleGlass: {
    width: 56,
    height: 56,
    borderRadius: 28,
    overflow: 'hidden',
    flexShrink: 0,
    zIndex: 2,
  },
  bottomCircleInner: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomCircleLeft: { marginRight: -14 },
  bottomCircleRight: { marginLeft: -14 },
  bottomSearchGlass: {
    flex: 1,
    minWidth: 0,
    height: 52,
    borderRadius: 999,
    overflow: 'hidden',
  },
  bottomSearchRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingLeft: 20,
    paddingRight: 14,
    height: '100%',
  },
  bottomSearchInput: { flex: 1, minWidth: 0, fontSize: 16.5, color: EvoTheme.colors.ink, height: '100%' },
  folderOptionsList: { gap: 8, marginTop: 16 },
  folderOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: EvoTheme.colors.chip,
    borderRadius: 16,
    paddingHorizontal: 16,
    minHeight: 52,
  },
  folderOptionRowActive: { backgroundColor: '#111111' },
  folderOptionText: { fontSize: 15, fontWeight: '600', color: EvoTheme.colors.ink },
  folderOptionTextActive: { color: '#FFFFFF' },

  // Compose popup (dark sheet with To / Cc / From / Subject / body)
  composePopupCard: { backgroundColor: '#161618' },
  composePopup: { paddingHorizontal: 16, paddingTop: 14 },
  composeHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  composeCloseBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#2C2C2E',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  composeToolbar: {
    height: 48,
    borderRadius: 999,
    overflow: 'hidden',
    flexShrink: 0,
  },
  composeToolbarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: '100%',
    paddingHorizontal: 4,
    gap: 2,
  },
  composeToolBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  composeHint: {
    fontSize: 13,
    fontWeight: '600',
    color: '#E8B26A',
    textAlign: 'center',
    marginBottom: 12,
  },
  composeFieldRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#1E1E20',
    borderRadius: 16,
    height: 54,
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  composeFieldLabel: {
    fontSize: 15,
    fontWeight: '500',
    color: '#A1A1A6',
    width: 48,
    flexShrink: 0,
  },
  composeFieldInput: {
    flex: 1,
    minWidth: 0,
    fontSize: 15.5,
    color: '#FFFFFF',
    height: '100%',
  },
  composeFromValue: {
    flex: 1,
    minWidth: 0,
    fontSize: 15.5,
    color: '#FFFFFF',
  },
  undoBar: {
    position: 'absolute',
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: '#111111',
    borderRadius: 999,
    paddingLeft: 18,
    paddingRight: 8,
    minHeight: 48,
    zIndex: 40,
    elevation: 10,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 12,
  },
  undoBarText: { fontSize: 14, fontWeight: '600', color: '#FFFFFF' },
  undoBtn: {
    minHeight: 44,
    minWidth: 64,
    borderRadius: 999,
    backgroundColor: '#2C2C2E',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  undoBtnText: { fontSize: 14, fontWeight: '700', color: '#FFFFFF' },
  composeBodyInput: {
    backgroundColor: '#1E1E20',
    borderRadius: 20,
    paddingHorizontal: 18,
    paddingVertical: 16,
    fontSize: 15.5,
    color: '#FFFFFF',
    minHeight: 200,
    maxHeight: 360,
    textAlignVertical: 'top',
    marginBottom: 8,
  },
});


