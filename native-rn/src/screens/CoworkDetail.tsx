import * as DocumentPicker from '../native/documentPicker';
import * as ImagePicker from '../native/imagePicker';
import React, { useMemo, useRef, useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ARLEN_ICON_STROKE,
  ArlenAttachIcon,
  ArlenBackIcon,
  ArlenCheckIcon,
  ArlenCloseIcon,
  ArlenCopyIcon,
  ArlenGlobeIcon,
  ArlenMicIcon,
  ArlenMoreIcon,
  ArlenRefreshIcon,
  ArlenSendIcon,
} from '../components/ArlenIcons';
import { ArlenSwitch } from '../components/ArlenSwitch';
import { startDictation, type DictationController } from '../components/voiceDictation';
import { EdgeBlurFade } from '../components/EdgeBlurFade';
import { showActions } from '../components/action-sheet';
import {
  MODELS,
  PERMISSION_LABELS,
  STATUS_COLORS,
  STATUS_LABELS,
  diffToText,
  type CloudSession,
  type FeedAgent,
  type PermissionMode,
} from './coworkData';
import { Colors, EvoTheme, Layout } from '../theme/tokens';

interface CoworkDetailProps {
  session: CloudSession;
  onBack: () => void;
  onPatch: (id: string, patch: Partial<CloudSession>) => void;
  onOpenSettings: () => void;
  onStatusNote: (msg: string) => void;
  defaultModel: string;
}

type Seg = 'feed' | 'diffs' | 'files' | 'terminal';
const SEGS: { id: Seg; label: string }[] = [
  { id: 'feed', label: 'Feed' },
  { id: 'diffs', label: 'Diffs' },
  { id: 'files', label: 'Files' },
  { id: 'terminal', label: 'Terminal' },
];

export const CoworkDetail: React.FC<CoworkDetailProps> = ({
  session,
  onBack,
  onPatch,
  onOpenSettings,
  onStatusNote,
  defaultModel,
}) => {
  const insets = useSafeAreaInsets();
  const [seg, setSeg] = useState<Seg>('feed');
  const [agentFilter, setAgentFilter] = useState<'all' | FeedAgent>('all');
  const [steer, setSteer] = useState('');
  const [attachments, setAttachments] = useState<string[]>([]);
  const [fileQuery, setFileQuery] = useState('');
  const [regexOn, setRegexOn] = useState(false);
  const [openPath, setOpenPath] = useState<string | null>(null);
  const [fileDraft, setFileDraft] = useState('');
  const [termLines, setTermLines] = useState<string[]>([
    `${session.model} on ${session.repo}`,
    ...session.audit,
  ]);
  const [termInput, setTermInput] = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const [histIdx, setHistIdx] = useState(-1);
  const [listening, setListening] = useState(false);
  const recRef = useRef<DictationController | null>(null);
  const [sessSettingsOpen, setSessSettingsOpen] = useState(false);
  const [prOpen, setPrOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewChecked, setPreviewChecked] = useState('just now');

  const patch = (p: Partial<CloudSession>) => onPatch(session.id, p);
  const appendFeed = (kind: string, text: string, agent: FeedAgent = 'main') => {
    patch({
      feed: [
        ...session.feed,
        { id: `f-${Date.now()}`, agent, kind, text, time: 'now' },
      ],
    });
  };

  const sendSteer = () => {
    const text = steer.trim();
    if (!text) return;
    appendFeed(
      'Steer',
      attachments.length
        ? `${text} (${attachments.length} attachment${attachments.length > 1 ? 's' : ''})`
        : text
    );
    setSteer('');
    setAttachments([]);
    onStatusNote('Instruction sent to the running agent.');
  };

  const attach = async (fromCamera: boolean) => {
    try {
      if (fromCamera) {
        const res = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          quality: 0.7,
        });
        if (!res.canceled) {
          setAttachments((prev) => [...prev, res.assets[0].fileName ?? 'photo.jpg']);
        }
      } else {
        const res = await DocumentPicker.getDocumentAsync({ multiple: true });
        if (!res.canceled) {
          setAttachments((prev) => [...prev, ...res.assets.map((a) => a.name)]);
        }
      }
    } catch {
      onStatusNote('Attachment picker unavailable here.');
    }
  };

  const dictate = async () => {
    if (listening) {
      recRef.current?.stop();
      recRef.current = null;
      setListening(false);
      return;
    }
    const base = steer;
    setListening(true);
    const controller = await startDictation({
      onText: (text) =>
        setSteer(base && text ? `${base.replace(/\s+$/, '')} ${text}` : base || text),
      onError: (error) => {
        setListening(false);
        recRef.current = null;
        onStatusNote(
          error === 'not-allowed' || error === 'service-not-allowed'
            ? 'Microphone access was denied for dictation.'
            : 'Dictation is not available here.'
        );
      },
    });
    if (!controller) {
      setListening(false);
      onStatusNote('Dictation needs microphone and speech recognition on this device.');
      return;
    }
    recRef.current = controller;
  };

  const hunkAction = (
    filePath: string,
    hunkId: string,
    action: 'accepted' | 'rejected' | 'comment',
    commentText?: string
  ) => {
    if (action === 'comment') {
      const text = commentText ?? 'Needs a closer look.';
      patch({
        diff: session.diff.map((f) =>
          f.path !== filePath
            ? f
            : {
                ...f,
                hunks: f.hunks.map((h) =>
                  h.id === hunkId ? { ...h, comments: [...h.comments, text] } : h
                ),
              }
        ),
      });
      onStatusNote('Comment added to hunk.');
      return;
    }
    patch({
      diff: session.diff.map((f) =>
        f.path !== filePath
          ? f
          : {
              ...f,
              hunks: f.hunks.map((h) => (h.id === hunkId ? { ...h, state: action } : h)),
            }
      ),
    });
    onStatusNote(action === 'accepted' ? 'Hunk accepted.' : 'Hunk rejected.');
  };

  const askAboutLine = (path: string, lineNo: number, text: string) => {
    setSteer(`Ask Cowork about ${path}:${lineNo}: ${text.trim()}`);
    setSeg('feed');
    onStatusNote('Line attached to the composer.');
  };

  const runTerm = (raw?: string) => {
    const cmd = (raw ?? termInput).trim();
    if (!cmd) return;
    const out = [
      `$ ${cmd}`,
      session.status === 'running' ? 'running…' : 'sandbox idle — output queued',
    ];
    setTermLines((prev) => [...prev, ...out]);
    setHistory((prev) => [cmd, ...prev.filter((c) => c !== cmd)]);
    setHistIdx(-1);
    setTermInput('');
    patch({ audit: [...session.audit, `$ ${cmd}`] });
  };

  const exportDiff = async () => {
    const text = diffToText(session);
    try {
      await Share.share({ message: text });
    } catch {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(text).catch(() => {});
        onStatusNote('Diff copied to clipboard.');
      }
    }
  };

  const moreMenu = () => {
    showActions(session.title, `${session.repo} · ${session.model}`, [
      { text: 'Create PR Draft', onPress: () => setPrOpen(true) },
      { text: 'Session Settings', onPress: () => setSessSettingsOpen(true) },
      { text: 'Export .diff', onPress: () => void exportDiff() },
      ...(session.hasPreview ? [{ text: 'Preview', onPress: () => setPreviewOpen(true) }] : []),
      { text: 'Cancel', style: 'cancel' as const },
    ]);
  };

  const filteredFeed = useMemo(
    () => (agentFilter === 'all' ? session.feed : session.feed.filter((f) => f.agent === agentFilter)),
    [session.feed, agentFilter]
  );

  const filteredFiles = useMemo(() => {
    const q = fileQuery.trim();
    if (!q) return session.files;
    if (regexOn) {
      try {
        const re = new RegExp(q, 'i');
        return session.files.filter((f) => re.test(f.path) || re.test(f.content));
      } catch {
        return session.files;
      }
    }
    const lower = q.toLowerCase();
    return session.files.filter(
      (f) => f.path.toLowerCase().includes(lower) || f.content.toLowerCase().includes(lower)
    );
  }, [session.files, fileQuery, regexOn]);

  return (
    <View style={[styles.container, { paddingTop: Math.max(insets.top, 12) }]}>
      <View style={styles.detailHeader}>
        <Pressable
          onPress={onBack}
          style={({ pressed }) => [styles.headerCircleBtn, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel="Back to sessions"
        >
          <ArlenBackIcon size={20} color={EvoTheme.colors.ink} strokeWidth={ARLEN_ICON_STROKE} />
        </Pressable>
        <View style={styles.headerTitleBlock}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {session.title}
          </Text>
          <Text style={styles.headerSub} numberOfLines={1}>
            {session.repo} · {session.model}
          </Text>
        </View>
        <Pressable
          onPress={moreMenu}
          style={({ pressed }) => [styles.headerCircleBtn, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel="Session actions"
        >
          <ArlenMoreIcon size={19} color={EvoTheme.colors.ink} strokeWidth={ARLEN_ICON_STROKE} />
        </Pressable>
      </View>

      <View style={styles.telemetryRow}>
        <View style={styles.statusChip}>
          <View style={[styles.statusDot, { backgroundColor: STATUS_COLORS[session.status] }]} />
          <Text style={styles.statusChipText}>{STATUS_LABELS[session.status]}</Text>
        </View>
        <Text style={styles.telemetryText} numberOfLines={1}>
          {session.model} · {session.repo}
        </Text>
      </View>

      {(session.checks.length > 0 || session.hasPreview) && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.checksScroll}
          contentContainerStyle={styles.checksRow}
        >
          {session.checks.map((c) => (
            <View key={c.name} style={[styles.checkPill, c.ok ? styles.checkOk : styles.checkFail]}>
              <Text style={[styles.checkPillLabel, c.ok ? styles.checkOkText : styles.checkFailText]}>
                {c.name} {c.ok ? '✓' : '✗'}
              </Text>
            </View>
          ))}
          {session.hasPreview && (
            <Pressable
              onPress={() => setPreviewOpen(true)}
              style={({ pressed }) => [styles.checkPillBtn, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Open preview"
            >
              <ArlenGlobeIcon size={13} color={Colors.textPrimary} strokeWidth={ARLEN_ICON_STROKE} />
              <Text style={styles.checkPillText}>Preview :{session.port ?? 3001}</Text>
            </Pressable>
          )}
        </ScrollView>
      )}

      <View style={styles.segBar}>
        {SEGS.map((s) => {
          const active = seg === s.id;
          return (
            <Pressable
              key={s.id}
              onPress={() => setSeg(s.id)}
              style={styles.segTab}
              accessibilityRole="button"
              accessibilityLabel={`${s.label} tab`}
              accessibilityState={{ selected: active }}
            >
              <Text style={[styles.segText, active && styles.segTextActive]}>{s.label}</Text>
              {active && <View style={styles.segIndicator} />}
            </Pressable>
          );
        })}
      </View>

      <View style={styles.scrollWrap}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          {seg === 'feed' && (
            <>
              <View style={styles.agentRow}>
                {(['all', 'main', 'tests', 'docs'] as const).map((a) => (
                  <Pressable
                    key={a}
                    onPress={() => setAgentFilter(a)}
                    style={[styles.agentChip, agentFilter === a && styles.agentChipActive]}
                    accessibilityRole="button"
                    accessibilityLabel={a === 'all' ? 'All agents' : a === 'main' ? 'Main' : a === 'tests' ? 'Tests' : 'Docs'}
                    accessibilityState={{ selected: agentFilter === a }}
                  >
                    <Text
                      style={[
                        styles.agentChipText,
                        agentFilter === a && styles.agentChipTextActive,
                      ]}
                    >
                      {a === 'all' ? 'All agents' : a === 'main' ? 'Main' : a === 'tests' ? 'Tests' : 'Docs'}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <View style={styles.card}>
                <Text style={styles.cardLabel}>Agent Activity</Text>
                {filteredFeed.length === 0 ? (
                  <Text style={styles.muted}>No activity yet.</Text>
                ) : (
                  filteredFeed.map((f, idx) => (
                    <View
                      key={f.id}
                      style={[styles.feedRow, idx > 0 && styles.feedRowDivider]}
                    >
                      <View style={styles.feedDot} />
                      <View style={styles.feedBody}>
                        <View style={styles.feedTop}>
                          <Text style={styles.feedKind}>{f.kind}</Text>
                          <Text style={styles.feedTime}>{f.time}</Text>
                        </View>
                        <Text style={styles.feedText}>{f.text}</Text>
                      </View>
                    </View>
                  ))
                )}
              </View>

              {session.checkpoints.length > 0 && (
                <View style={styles.card}>
                  <Text style={styles.cardLabel}>Checkpoints</Text>
                  {session.checkpoints.map((cp, idx) => (
                    <View
                      key={cp.id}
                      style={[styles.cpRow, idx > 0 && styles.feedRowDivider]}
                    >
                      <View style={styles.cpBody}>
                        <Text style={styles.feedText}>{cp.label}</Text>
                        <Text style={styles.cpTime}>{cp.time}</Text>
                      </View>
                      <Pressable
                        onPress={() => {
                          appendFeed('Rewind', `Rewound to “${cp.label}”`);
                          onStatusNote(`Rewound to ${cp.label}.`);
                        }}
                        style={({ pressed }) => [styles.outlineBtn, pressed && styles.pressed]}
                        accessibilityRole="button"
                        accessibilityLabel={`Rewind to ${cp.label}`}
                      >
                        <ArlenRefreshIcon size={14} color={Colors.textPrimary} strokeWidth={ARLEN_ICON_STROKE} />
                        <Text style={styles.outlineBtnText}>Rewind</Text>
                      </Pressable>
                    </View>
                  ))}
                </View>
              )}
            </>
          )}

          {seg === 'diffs' && (
            <>
              {session.conflict === true && (
                <View style={styles.conflictBox}>
                  <Text style={styles.cardLabel}>Merge conflict</Text>
                  <Text style={styles.muted}>
                    The remote branch moved ahead. Resolve conflicts before pushing.
                  </Text>
                  <View style={styles.hunkActions}>
                    <Pressable
                      onPress={() => {
                        patch({ conflict: false });
                        appendFeed('Git', 'Kept local changes over remote');
                        onStatusNote('Conflict resolved: kept yours.');
                      }}
                      style={({ pressed }) => [styles.outlineBtn, pressed && styles.pressed]}
                      accessibilityRole="button"
                      accessibilityLabel="Keep my changes"
                    >
                      <Text style={styles.outlineBtnText}>Keep mine</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => {
                        patch({ conflict: false });
                        appendFeed('Git', 'Accepted remote changes');
                        onStatusNote('Conflict resolved: kept theirs.');
                      }}
                      style={({ pressed }) => [styles.outlineBtn, pressed && styles.pressed]}
                      accessibilityRole="button"
                      accessibilityLabel="Keep their changes"
                    >
                      <Text style={styles.outlineBtnText}>Keep theirs</Text>
                    </Pressable>
                  </View>
                </View>
              )}
              {session.diff.length === 0 ? (
                <View style={styles.card}>
                  <Text style={styles.muted}>No diffs yet.</Text>
                </View>
              ) : (
                <>
                  {session.diff.map((file) => (
                    <View key={file.path} style={styles.card}>
                      <Text style={styles.filePath}>{file.path}</Text>
                      {file.hunks.map((hunk) => (
                        <View key={hunk.id} style={styles.hunkBox}>
                          <Text style={styles.hunkHeader}>
                            {hunk.header}
                            {hunk.state !== 'pending' ? `  ·  ${hunk.state}` : ''}
                          </Text>
                          {hunk.lines.map((line, i) => (
                            <Pressable
                              key={i}
                              onLongPress={() => askAboutLine(file.path, i + 1, line.text)}
                              accessibilityLabel={`${line.text}. Long press to ask Cowork about this line.`}
                            >
                              <Text
                                style={[
                                  styles.diffLine,
                                  line.t === '+' && styles.diffAdd,
                                  line.t === '-' && styles.diffDel,
                                ]}
                              >
                                {line.t === ' ' ? '  ' : line.t}
                                {line.text}
                              </Text>
                            </Pressable>
                          ))}
                          <View style={styles.hunkActions}>
                            <Pressable
                              onPress={() => hunkAction(file.path, hunk.id, 'accepted')}
                              style={({ pressed }) => [styles.outlineBtn, pressed && styles.pressed]}
                              accessibilityRole="button"
                              accessibilityLabel="Accept hunk"
                            >
                              <Text style={styles.outlineBtnText}>Accept</Text>
                            </Pressable>
                            <Pressable
                              onPress={() => hunkAction(file.path, hunk.id, 'rejected')}
                              style={({ pressed }) => [styles.outlineBtn, pressed && styles.pressed]}
                              accessibilityRole="button"
                              accessibilityLabel="Reject hunk"
                            >
                              <Text style={styles.outlineBtnText}>Reject</Text>
                            </Pressable>
                            <Pressable
                              onPress={() =>
                                showActions('Comment on hunk', hunk.header, [
                                  {
                                    text: 'Looks good, keep it simple',
                                    onPress: () =>
                                      hunkAction(
                                        file.path,
                                        hunk.id,
                                        'comment',
                                        'Looks good, keep it simple'
                                      ),
                                  },
                                  {
                                    text: 'Add a test for this',
                                    onPress: () =>
                                      hunkAction(
                                        file.path,
                                        hunk.id,
                                        'comment',
                                        'Add a test for this'
                                      ),
                                  },
                                  { text: 'Cancel', style: 'cancel' as const },
                                ])
                              }
                              style={({ pressed }) => [styles.outlineBtn, pressed && styles.pressed]}
                              accessibilityRole="button"
                              accessibilityLabel="Comment on hunk"
                            >
                              <Text style={styles.outlineBtnText}>Comment</Text>
                            </Pressable>
                          </View>
                          {hunk.comments.map((c, i) => (
                            <Text key={i} style={styles.hunkComment}>
                              Comment: {c}
                            </Text>
                          ))}
                        </View>
                      ))}
                    </View>
                  ))}
                  <Text style={styles.muted}>Long-press any line to ask about it.</Text>
                </>
              )}
            </>
          )}

          {seg === 'files' && (
            <>
              <View style={styles.fileSearchRow}>
                <TextInput
                  style={styles.fileSearchInput}
                  value={fileQuery}
                  onChangeText={setFileQuery}
                  placeholder="Search files and content…"
                  placeholderTextColor={Colors.textSecondary}
                  accessibilityLabel="Search repository files"
                />
                <Text style={styles.regexLabel}>Regex</Text>
                <ArlenSwitch
                  value={regexOn}
                  onValueChange={setRegexOn}
                  accessibilityLabel="Regex search"
                />
              </View>
              {filteredFiles.length === 0 ? (
                <Text style={styles.muted}>
                  {fileQuery.trim() ? 'No files match.' : 'No files yet.'}
                </Text>
              ) : (
                filteredFiles.map((file) => (
                  <View key={file.path} style={styles.card}>
                    <Pressable
                      onPress={() => {
                        setOpenPath(file.path);
                        setFileDraft(file.content);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={`Open ${file.path}`}
                    >
                      <Text style={styles.filePath}>{file.path}</Text>
                      <Text style={styles.muted} numberOfLines={2}>
                        {file.content}
                      </Text>
                    </Pressable>
                    {openPath === file.path && (
                      <View style={styles.fileEditor}>
                        <TextInput
                          style={styles.fileEditorInput}
                          value={fileDraft}
                          onChangeText={setFileDraft}
                          multiline
                          accessibilityLabel={`Edit ${file.path}`}
                        />
                        <View style={styles.hunkActions}>
                          <Pressable
                            onPress={() => {
                              patch({
                                files: session.files.map((f) =>
                                  f.path === file.path ? { ...f, content: fileDraft } : f
                                ),
                              });
                              appendFeed('Edit', `Manual edit saved in ${file.path}`);
                              onStatusNote('File saved.');
                            }}
                            style={({ pressed }) => [styles.outlineBtn, pressed && styles.pressed]}
                            accessibilityRole="button"
                            accessibilityLabel="Save file edits"
                          >
                            <Text style={styles.outlineBtnText}>Save</Text>
                          </Pressable>
                          <Pressable
                            onPress={() => setOpenPath(null)}
                            style={({ pressed }) => [styles.outlineBtn, pressed && styles.pressed]}
                            accessibilityRole="button"
                            accessibilityLabel="Close editor"
                          >
                            <Text style={styles.outlineBtnText}>Close</Text>
                          </Pressable>
                        </View>
                      </View>
                    )}
                  </View>
                ))
              )}
            </>
          )}

          {seg === 'terminal' && (
            <>
              <View style={styles.termBox}>
                {termLines.map((line, i) => (
                  <Text key={i} style={styles.termLine}>
                    {line}
                  </Text>
                ))}
              </View>
              <View style={styles.termAccessory}>
                <Pressable
                  onPress={() => {
                    setTermLines((prev) => [...prev, '^C', '— interrupted']);
                    patch({ audit: [...session.audit, '^C'] });
                  }}
                  style={styles.termAccBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Send Ctrl C"
                >
                  <Text style={styles.termAccText}>Ctrl+C</Text>
                </Pressable>
                <Pressable
                  onPress={() => setTermInput((v) => `${v}\t`)}
                  style={styles.termAccBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Insert Tab"
                >
                  <Text style={styles.termAccText}>Tab</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    if (history.length === 0) return;
                    const next = Math.min(history.length - 1, histIdx + 1);
                    setHistIdx(next);
                    setTermInput(history[next]);
                  }}
                  style={styles.termAccBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Previous command"
                >
                  <Text style={styles.termAccText}>↑</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    const next = histIdx - 1;
                    setHistIdx(next);
                    setTermInput(next < 0 ? '' : history[next]);
                  }}
                  style={styles.termAccBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Next command"
                >
                  <Text style={styles.termAccText}>↓</Text>
                </Pressable>
                <Pressable
                  onPress={() => setTermLines(['(cleared)'])}
                  style={styles.termAccBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Clear terminal"
                >
                  <Text style={styles.termAccText}>Clear</Text>
                </Pressable>
              </View>
              <View style={styles.card}>
                <Text style={styles.cardLabel}>Audit Log</Text>
                {session.audit.length === 0 ? (
                  <Text style={styles.muted}>No commands run yet.</Text>
                ) : (
                  session.audit.map((entry, i) => (
                    <Text key={i} style={styles.auditLine}>
                      {entry}
                    </Text>
                  ))
                )}
              </View>
            </>
          )}
        </ScrollView>
        <EdgeBlurFade edge="bottom" height={24} tint="#FFFFFF" intensity={18} />
      </View>

      {/* Contextual pinned bottom bar for the active tab */}
      {seg === 'feed' && (
        <View style={styles.pinnedFooter}>
          {attachments.length > 0 && (
            <View style={styles.attachRow}>
              {attachments.map((name) => (
                <Text key={name} style={styles.attachChip} numberOfLines={1}>
                  {name}
                </Text>
              ))}
            </View>
          )}
          <View style={styles.steerInputRow}>
            <Pressable
              onPress={() => void attach(false)}
              style={styles.footerIconHit}
              accessibilityRole="button"
              accessibilityLabel="Attach file or screenshot"
            >
              <ArlenAttachIcon size={19} color={Colors.textSecondary} strokeWidth={ARLEN_ICON_STROKE} />
            </Pressable>
            <TextInput
              style={styles.steerInput}
              value={steer}
              onChangeText={setSteer}
              placeholder={
                session.status === 'running'
                  ? 'Steer the running agent…'
                  : 'Message this session…'
              }
              placeholderTextColor={Colors.textSecondary}
              returnKeyType="send"
              onSubmitEditing={sendSteer}
              accessibilityLabel="Steer instruction"
            />
            <Pressable
              onPress={() => void dictate()}
              style={styles.footerIconHit}
              accessibilityRole="button"
              accessibilityLabel={listening ? 'Stop dictation' : 'Dictate task'}
            >
              <ArlenMicIcon
                size={19}
                color={listening ? EvoTheme.colors.danger : Colors.textSecondary}
                strokeWidth={ARLEN_ICON_STROKE}
              />
            </Pressable>
            <Pressable
              onPress={sendSteer}
              style={({ pressed }) => [styles.sendBtn, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Send steering instruction"
            >
              <ArlenSendIcon size={17} color="#FFFFFF" strokeWidth={ARLEN_ICON_STROKE} />
            </Pressable>
          </View>
        </View>
      )}

      {seg === 'diffs' && (
        <View style={styles.gitBar}>
          <View style={styles.gitMeta}>
            <Text style={styles.gitBranch} numberOfLines={1}>
              {session.branch}
            </Text>
            <Text style={styles.gitDirty}>{session.dirty} dirty</Text>
          </View>
          <Pressable
            onPress={() => {
              patch({ dirty: 0 });
              appendFeed('Git', 'Stashed working changes');
              onStatusNote('Changes stashed.');
            }}
            style={({ pressed }) => [styles.gitBtn, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Stash changes"
          >
            <Text style={styles.gitBtnText}>Stash</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              patch({ dirty: 0 });
              appendFeed('Git', `Pushed ${session.branch}`);
              onStatusNote(`Pushed ${session.branch}.`);
            }}
            style={({ pressed }) => [styles.gitBtn, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Push branch"
          >
            <Text style={styles.gitBtnText}>Push</Text>
          </Pressable>
          <Pressable
            onPress={() => setPrOpen(true)}
            style={({ pressed }) => [styles.gitBtnDark, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Create pull request draft"
          >
            <Text style={styles.gitBtnDarkText}>Create PR</Text>
          </Pressable>
        </View>
      )}

      {seg === 'terminal' && (
        <View style={styles.pinnedFooter}>
          <View style={styles.termInputRow}>
            <Text style={styles.termPrompt}>$</Text>
            <TextInput
              style={styles.termInput}
              value={termInput}
              onChangeText={setTermInput}
              placeholder="npm test"
              placeholderTextColor={EvoTheme.colors.secondary}
              returnKeyType="send"
              onSubmitEditing={() => runTerm()}
              accessibilityLabel="Terminal command"
            />
            <Pressable
              onPress={() => runTerm()}
              style={({ pressed }) => [styles.sendBtn, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Run command"
            >
              <ArlenSendIcon size={17} color="#FFFFFF" strokeWidth={ARLEN_ICON_STROKE} />
            </Pressable>
          </View>
        </View>
      )}

      <Modal
        visible={sessSettingsOpen}
        presentationStyle={Platform.OS === 'ios' ? 'pageSheet' : 'fullScreen'}
        animationType="slide"
        onRequestClose={() => setSessSettingsOpen(false)}
      >
        <View style={[styles.sheet, { paddingTop: Math.max(insets.top, 12) }]}>
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>Session Settings</Text>
            <Pressable
              onPress={() => setSessSettingsOpen(false)}
              style={styles.closeBtn}
              accessibilityRole="button"
              accessibilityLabel="Close session settings"
            >
              <ArlenCloseIcon size={20} color={Colors.textPrimary} strokeWidth={ARLEN_ICON_STROKE} />
            </Pressable>
          </View>
          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[styles.sheetBody, { paddingBottom: 40 + insets.bottom }]}
          >
            <Text style={styles.cardLabel}>Permission mode</Text>
            {(Object.keys(PERMISSION_LABELS) as PermissionMode[]).map((mode) => (
              <Pressable
                key={mode}
                onPress={() => {
                  patch({ permission: mode });
                  onStatusNote(`Permission: ${PERMISSION_LABELS[mode]}.`);
                }}
                style={styles.radioRow}
                accessibilityRole="button"
                accessibilityLabel={PERMISSION_LABELS[mode]}
                accessibilityState={{ selected: session.permission === mode }}
              >
                <Text style={styles.radioLabel}>{PERMISSION_LABELS[mode]}</Text>
                {session.permission === mode && (
                  <ArlenCheckIcon size={17} color={Colors.textPrimary} strokeWidth={ARLEN_ICON_STROKE} />
                )}
              </Pressable>
            ))}
            <Text style={[styles.cardLabel, { marginTop: 18 }]}>Model</Text>
            <View style={styles.chipWrap}>
              {MODELS.map((m) => (
                <Pressable
                  key={m}
                  onPress={() => patch({ model: m })}
                  style={[styles.pickChip, session.model === m && styles.pickChipActive]}
                  accessibilityRole="button"
                  accessibilityLabel={m}
                  accessibilityState={{ selected: session.model === m }}
                >
                  <Text
                    style={[
                      styles.pickChipText,
                      session.model === m && styles.pickChipTextActive,
                    ]}
                  >
                    {m}
                  </Text>
                </Pressable>
              ))}
            </View>
            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>Dry Run / Read-Only</Text>
              <ArlenSwitch
                value={session.dryRun}
                onValueChange={(v) => patch({ dryRun: v })}
                accessibilityLabel="Dry run mode"
              />
            </View>
            <Text style={[styles.muted, { marginTop: 14 }]}>
              Default coder for new sessions: {defaultModel}
            </Text>
          </ScrollView>
        </View>
      </Modal>

      <Modal
        visible={prOpen}
        presentationStyle={Platform.OS === 'ios' ? 'pageSheet' : 'fullScreen'}
        animationType="slide"
        onRequestClose={() => setPrOpen(false)}
      >
        <View style={[styles.sheet, { paddingTop: Math.max(insets.top, 12) }]}>
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>Pull Request Draft</Text>
            <Pressable
              onPress={() => setPrOpen(false)}
              style={styles.closeBtn}
              accessibilityRole="button"
              accessibilityLabel="Close pull request draft"
            >
              <ArlenCloseIcon size={20} color={Colors.textPrimary} strokeWidth={ARLEN_ICON_STROKE} />
            </Pressable>
          </View>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[styles.sheetBody, { paddingBottom: 40 + insets.bottom }]}
          >
            <Text style={styles.prTitle}>{session.title}</Text>
            <Text style={styles.muted}>
              {session.repo} · {session.branch} → main · +{session.additions} −{session.deletions} ·{' '}
              {session.filesChanged} files
            </Text>
            <Text style={[styles.cardLabel, { marginTop: 18 }]}>Changelog</Text>
            {session.diff.map((f) => (
              <Text key={f.path} style={styles.feedText}>
                • {f.path} ({f.hunks.length} hunk{f.hunks.length > 1 ? 's' : ''})
              </Text>
            ))}
            <Text style={[styles.cardLabel, { marginTop: 18 }]}>Verification</Text>
            {session.checks.map((c) => (
              <Text key={c.name} style={styles.feedText}>
                {c.ok ? '✓' : '✗'} {c.name}
              </Text>
            ))}
            <Pressable
              onPress={async () => {
                const text = `${session.title}\n\n${session.diff.map((f) => `- ${f.path}`).join('\n')}`;
                try {
                  await Share.share({ message: text });
                } catch {
                  if (typeof navigator !== 'undefined' && navigator.clipboard) {
                    await navigator.clipboard.writeText(text).catch(() => {});
                  }
                }
                onStatusNote('PR draft shared.');
              }}
              style={({ pressed }) => [styles.createBtn, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Share pull request draft"
            >
              <ArlenCopyIcon size={16} color="#FFFFFF" strokeWidth={ARLEN_ICON_STROKE} />
              <Text style={styles.createBtnText}>Share draft</Text>
            </Pressable>
          </ScrollView>
        </View>
      </Modal>

      <Modal
        visible={previewOpen}
        presentationStyle={Platform.OS === 'ios' ? 'pageSheet' : 'fullScreen'}
        animationType="slide"
        onRequestClose={() => setPreviewOpen(false)}
      >
        <View style={[styles.sheet, { paddingTop: Math.max(insets.top, 12) }]}>
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>Preview</Text>
            <Pressable
              onPress={() => setPreviewOpen(false)}
              style={styles.closeBtn}
              accessibilityRole="button"
              accessibilityLabel="Close preview"
            >
              <ArlenCloseIcon size={20} color={Colors.textPrimary} strokeWidth={ARLEN_ICON_STROKE} />
            </Pressable>
          </View>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[styles.sheetBody, { paddingBottom: 40 + insets.bottom }]}
          >
            <View style={styles.previewBox}>
              <ArlenGlobeIcon size={36} color={Colors.textSecondary} strokeWidth={ARLEN_ICON_STROKE} />
              <Text style={styles.prTitle}>localhost:{session.port ?? 3001}</Text>
              <Text style={styles.muted}>Sandbox dev server · checked {previewChecked}</Text>
              <Text style={[styles.muted, { textAlign: 'center' }]}>
                The live page renders inside the sandbox browser on device. Reload re-checks the port from here.
              </Text>
            </View>
            <Pressable
              onPress={() => setPreviewChecked('just now')}
              style={({ pressed }) => [styles.createBtn, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Reload preview check"
            >
              <ArlenRefreshIcon size={16} color="#FFFFFF" strokeWidth={ARLEN_ICON_STROKE} />
              <Text style={styles.createBtnText}>Reload check</Text>
            </Pressable>
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: EvoTheme.colors.canvas },
  detailHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 10,
    gap: 8,
  },
  headerCircleBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: EvoTheme.colors.line,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  headerTitleBlock: { flex: 1, minWidth: 0, paddingHorizontal: 2 },
  headerTitle: { fontSize: 16, fontWeight: '600', color: Colors.textPrimary },
  headerSub: { fontSize: 12.5, color: Colors.textSecondary, marginTop: 1 },
  telemetryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  statusChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: EvoTheme.colors.surface,
    flexShrink: 0,
  },
  statusDot: { width: 7, height: 7, borderRadius: 4 },
  statusChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: EvoTheme.colors.ink,
  },
  telemetryText: {
    flex: 1,
    minWidth: 0,
    fontSize: 12,
    color: Colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  contextPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: EvoTheme.colors.line,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    flexShrink: 0,
  },
  contextText: {
    fontSize: 12,
    fontWeight: '500',
    color: Colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  compactText: { fontSize: 12, fontWeight: '600', color: Colors.textPrimary },
  checksScroll: { flexGrow: 0 },
  checksRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 16,
    paddingBottom: 10,
  },
  checkPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  checkOk: { backgroundColor: '#DCFAE5' },
  checkFail: { backgroundColor: '#FFEDEA' },
  checkPillLabel: { fontSize: 12, fontWeight: '600' },
  checkOkText: { color: '#04250E' },
  checkFailText: { color: '#831C1E' },
  checkPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: EvoTheme.colors.line,
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  checkPillText: { fontSize: 12, fontWeight: '500', color: Colors.textPrimary },
  segBar: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: EvoTheme.colors.line,
  },
  segTab: {
    flex: 1,
    minHeight: 42,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  segText: { fontSize: 14, fontWeight: '500', color: Colors.textSecondary },
  segTextActive: { color: Colors.textPrimary, fontWeight: '600' },
  segIndicator: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 0,
    height: 2,
    backgroundColor: EvoTheme.colors.ink,
    borderRadius: 1,
  },
  scrollWrap: {
    flex: 1,
    position: 'relative',
    overflow: 'hidden',
  },
  scroll: { flex: 1 },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 28,
    gap: 14,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: EvoTheme.colors.line,
    padding: 16,
  },
  cardLabel: { fontSize: 13, fontWeight: '600', color: Colors.textSecondary, marginBottom: 10 },
  cardLabelInline: { fontSize: 14, fontWeight: '600', color: Colors.textPrimary },
  muted: { fontSize: 13, color: Colors.textSecondary, lineHeight: 18 },
  agentRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  agentChip: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: EvoTheme.colors.line,
    justifyContent: 'center',
  },
  agentChipActive: { backgroundColor: EvoTheme.colors.ink, borderColor: EvoTheme.colors.ink },
  agentChipText: { fontSize: 13.5, fontWeight: '500', color: Colors.textPrimary },
  agentChipTextActive: { color: '#FFFFFF', fontWeight: '600' },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 40,
  },
  planRow: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 9 },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: EvoTheme.colors.lineStrong,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  checkboxOn: { backgroundColor: EvoTheme.colors.ink, borderColor: EvoTheme.colors.ink },
  planText: { fontSize: 14.5, color: Colors.textPrimary, flex: 1 },
  planTextDone: { color: Colors.textSecondary, textDecorationLine: 'line-through' },
  feedRow: { flexDirection: 'row', gap: 11, paddingVertical: 8 },
  feedRowDivider: {
    borderTopWidth: 1,
    borderTopColor: '#EFEFEF',
  },
  feedDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: EvoTheme.colors.ink,
    marginTop: 6,
  },
  feedBody: { flex: 1, minWidth: 0 },
  feedTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  feedKind: { fontSize: 12.5, fontWeight: '600', color: Colors.textSecondary },
  feedTime: { fontSize: 12, color: Colors.textSecondary, fontVariant: ['tabular-nums'] },
  feedText: { fontSize: 14, color: Colors.textPrimary, marginTop: 2, lineHeight: 20 },
  cpRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  cpBody: { flex: 1, minWidth: 0 },
  cpTime: { fontSize: 12, color: Colors.textSecondary, marginTop: 2, fontVariant: ['tabular-nums'] },
  outlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: EvoTheme.colors.line,
    justifyContent: 'center',
  },
  outlineBtnText: { fontSize: 13.5, fontWeight: '600', color: Colors.textPrimary },
  pressed: { opacity: 0.72 },
  pinnedFooter: {
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: EvoTheme.colors.line,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  attachRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginBottom: 8 },
  attachChip: {
    fontSize: 12,
    fontWeight: '500',
    color: Colors.textPrimary,
    backgroundColor: EvoTheme.colors.surface,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    overflow: 'hidden',
  },
  steerInputRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  footerIconHit: {
    width: 40,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  steerInput: {
    flex: 1,
    minWidth: 0,
    fontSize: 16,
    color: Colors.textPrimary,
    paddingVertical: 8,
  },
  sendBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: EvoTheme.colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  filePath: { fontSize: 14, fontWeight: '600', color: Colors.textPrimary, marginBottom: 4 },
  hunkBox: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#EFEFEF',
  },
  hunkHeader: { fontSize: 12.5, fontWeight: '600', color: Colors.textSecondary, marginBottom: 6 },
  diffLine: {
    fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }),
    fontSize: 12.5,
    lineHeight: 18,
    color: Colors.textPrimary,
  },
  diffAdd: { color: '#04250E', backgroundColor: '#DCFAE5' },
  diffDel: { color: '#831C1E', backgroundColor: '#FFEDEA' },
  hunkActions: { flexDirection: 'row', gap: 9, marginTop: 11 },
  hunkComment: { fontSize: 13, color: Colors.textSecondary, marginTop: 9 },
  conflictBox: {
    backgroundColor: '#FFFBEB',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#FDE68A',
    padding: 15,
  },
  fileSearchRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  fileSearchInput: {
    flex: 1,
    height: 46,
    borderRadius: 14,
    backgroundColor: EvoTheme.colors.surface,
    borderWidth: 1,
    borderColor: EvoTheme.colors.line,
    paddingHorizontal: 14,
    fontSize: 16,
    color: Colors.textPrimary,
  },
  regexLabel: { fontSize: 13.5, fontWeight: '500', color: Colors.textPrimary },
  fileEditor: { marginTop: 12 },
  fileEditorInput: {
    minHeight: 120,
    borderRadius: 14,
    backgroundColor: EvoTheme.colors.surface,
    borderWidth: 1,
    borderColor: EvoTheme.colors.line,
    padding: 12,
    fontSize: 13.5,
    fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }),
    color: Colors.textPrimary,
    textAlignVertical: 'top',
  },
  termBox: {
    backgroundColor: '#101010',
    borderRadius: 16,
    padding: 14,
    minHeight: 170,
  },
  termLine: {
    fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }),
    fontSize: 12.5,
    lineHeight: 19,
    color: '#D8F3DC',
  },
  termAccessory: { flexDirection: 'row', gap: 8 },
  termAccBtn: {
    flex: 1,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: EvoTheme.colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  termAccText: { fontSize: 13.5, fontWeight: '600', color: Colors.textPrimary },
  termInputRow: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  termPrompt: { fontSize: 15, fontWeight: '700', color: Colors.textPrimary },
  termInput: {
    flex: 1,
    height: 44,
    borderRadius: 14,
    backgroundColor: EvoTheme.colors.surface,
    borderWidth: 1,
    borderColor: EvoTheme.colors.line,
    paddingHorizontal: 13,
    fontSize: 16,
    color: Colors.textPrimary,
    fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }),
  },
  auditLine: {
    fontSize: 12.5,
    color: Colors.textSecondary,
    paddingVertical: 3,
    fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }),
  },
  gitBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: EvoTheme.colors.line,
  },
  gitMeta: { flex: 1, minWidth: 0 },
  gitBranch: { fontSize: 13.5, fontWeight: '600', color: Colors.textPrimary },
  gitDirty: { fontSize: 12, color: Colors.textSecondary, fontVariant: ['tabular-nums'] },
  gitBtn: {
    height: 38,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: EvoTheme.colors.line,
    justifyContent: 'center',
  },
  gitBtnText: { fontSize: 13.5, fontWeight: '600', color: Colors.textPrimary },
  gitBtnDark: {
    height: 38,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: EvoTheme.colors.ink,
    justifyContent: 'center',
  },
  gitBtnDarkText: { fontSize: 13.5, fontWeight: '600', color: '#FFFFFF' },
  sheet: { flex: 1, backgroundColor: '#FFFFFF' },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 12,
  },
  sheetTitle: { fontSize: 18, fontWeight: '600', color: Colors.textPrimary },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: EvoTheme.colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetBody: { paddingHorizontal: Layout.screenHorizontalPadding, paddingBottom: 40 },
  radioRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 50,
    borderBottomWidth: 1,
    borderBottomColor: '#EFEFEF',
  },
  radioLabel: { fontSize: 15.5, color: Colors.textPrimary },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  pickChip: {
    height: 38,
    paddingHorizontal: 14,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: EvoTheme.colors.line,
    justifyContent: 'center',
  },
  pickChipActive: { backgroundColor: EvoTheme.colors.ink, borderColor: EvoTheme.colors.ink },
  pickChipText: { fontSize: 14, fontWeight: '500', color: Colors.textPrimary },
  pickChipTextActive: { color: '#FFFFFF', fontWeight: '600' },
  switchLabel: { fontSize: 15.5, color: Colors.textPrimary },
  prTitle: { fontSize: 17, fontWeight: '600', color: Colors.textPrimary, marginBottom: 6 },
  createBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 48,
    borderRadius: 16,
    backgroundColor: EvoTheme.colors.ink,
    marginTop: 22,
  },
  createBtnText: { fontSize: 15.5, fontWeight: '600', color: '#FFFFFF' },
  previewBox: { alignItems: 'center', gap: 10, paddingTop: 40, paddingHorizontal: 20 },
});
