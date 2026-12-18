import * as Haptics from '../native/haptics';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ARLEN_ICON_STROKE,
  ArlenArchiveIcon,
  ArlenBackIcon,
  ArlenBookIcon,
  ArlenBriefcaseIcon,
  ArlenCheckIcon,
  ArlenChevronRightIcon,
  ArlenCloseIcon,
  ArlenCodeIcon,
  ArlenFilesIcon,
  ArlenFlaskIcon,
  ArlenMoreIcon,
  ArlenPlusIcon,
  ArlenRocketIcon,
} from '../components/ArlenIcons';
import { EdgeBlurFade } from '../components/EdgeBlurFade';
import { EvolingoHeader } from '../components/EvolingoHeader';
import { LiquidGlassSearchField } from '../components/LiquidGlassSearchField';
import { showActions } from '../components/action-sheet';
import { Colors, EvoTheme, Layout, Radii, Typography } from '../theme/tokens';

interface ProjectsScreenProps {
  onOpenSidebar: () => void;
  onOpenProfile?: () => void;
  isSidebarOpen?: boolean;
  onStartPrompt?: (prompt: string) => void;
  onSendToCowork?: (prompt: string) => void;
  promotedChat?: { title: string; ts: number } | null;
  resetToken?: number;
}

type IconKind = 'rocket' | 'cap' | 'flask' | 'briefcase' | 'code' | 'file';
type Category = 'Dev' | 'Study' | 'Grants' | 'Personal';
type HubTab = 'overview' | 'chats' | 'files' | 'tasks' | 'rules';
type SortMode = 'recent' | 'alpha' | 'pinned';

interface ProjTask { id: string; text: string; done: boolean; due: string; priority: 'High' | 'Med' | 'Low' }
interface ProjDoc { id: string; title: string; kind: 'PDF' | 'Markdown' | 'Note'; indexed: boolean; content: string }
interface Project {
  id: string;
  title: string;
  category: Category;
  icon: IconKind;
  docs: ProjDoc[];
  tasks: ProjTask[];
  chats: number;
  updatedMins: number;
  deadlineDays?: number;
  instructions: string;
  pinned: boolean;
  archived: boolean;
  notes: string;
  versions: string[];
  activity: string[];
  linked: string[];
}

const ICONS: Record<IconKind, React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>> = {
  rocket: ArlenRocketIcon,
  cap: ArlenBookIcon,
  flask: ArlenFlaskIcon,
  briefcase: ArlenBriefcaseIcon,
  code: ArlenCodeIcon,
  file: ArlenFilesIcon,
};
const CATEGORIES: Category[] = ['Dev', 'Study', 'Grants', 'Personal'];
const TEMPLATES: { name: string; category: Category; doc: string }[] = [
  { name: 'App Redesign Spec', category: 'Dev', doc: 'Redesign spec.md' },
  { name: 'Exam Study Guide', category: 'Study', doc: 'Study notes.md' },
  { name: 'Grant Application', category: 'Grants', doc: 'Application outline.md' },
  { name: 'Research Brief', category: 'Personal', doc: 'Research brief.md' },
];

const task = (id: string, text: string, done: boolean, due: string, priority: ProjTask['priority']): ProjTask => ({
  id, text, done, due, priority,
});
const doc = (id: string, title: string, kind: ProjDoc['kind'], content: string): ProjDoc => ({
  id, title, kind, indexed: true, content,
});

const SEED_PROJECTS: Project[] = [
  {
    id: 'proj-1',
    title: 'Arlen iOS 2.0 Redesign',
    category: 'Dev',
    icon: 'rocket',
    docs: [
      doc('d1', 'Sidebar spec.md', 'Markdown', 'Panel gutter 16pt, rows 48pt, banner 64pt. Icons and titles share one 20pt left edge.'),
      doc('d2', 'Glass tab bar notes.md', 'Markdown', 'Spring pill 66x38, scrub haptics on index change.'),
      doc('d3', 'Liquid glass research.pdf', 'PDF', 'Real iOS 26 GlassView refraction notes and fallbacks.'),
      doc('d4', 'Header audit.pdf', 'PDF', '44pt circles, hairline borders across all four tabs.'),
      doc('d5', 'Icon unification.md', 'Markdown', 'Single stroke weight 1.8, optical bounding boxes.'),
      doc('d6', 'Release checklist.md', 'Markdown', 'Typecheck, 393pt screenshots, tap tests.'),
    ],
    tasks: [
      task('t1', 'Finalize sidebar spec', true, 'Today', 'High'),
      task('t2', 'Verify glass on iOS 26 device', false, 'Fri', 'High'),
      task('t3', 'Audit Dynamic Type at AX5', false, 'Next week', 'Med'),
    ],
    chats: 12,
    updatedMins: 18,
    instructions: 'Prefer native iOS patterns. Keep EvolingoHeader chrome identical on every tab.',
    pinned: true,
    archived: false,
    notes: '# Redesign notes\n- One left edge in the drawer\n- 48pt rows everywhere',
    versions: [],
    activity: ['Sidebar spec updated', 'GlassTabBar notes added', 'Release checklist completed 2 of 6'],
    linked: ['iOS Liquid Glass Tab Bar'],
  },
  {
    id: 'proj-2',
    title: 'Erasmus+ Grant Materials',
    category: 'Grants',
    icon: 'cap',
    docs: [
      doc('g1', 'Cover letter draft.md', 'Markdown', 'Motivation: study abroad in sustainability engineering.'),
      doc('g2', 'CV 2026.pdf', 'PDF', 'Education and language certificates.'),
      doc('g3', 'Language prep notes.md', 'Note', 'B2 German phrases and exam dates.'),
    ],
    tasks: [
      task('gt1', 'Proofread cover letter', false, 'Tomorrow', 'High'),
      task('gt2', 'Collect transcript', true, 'Mon', 'Med'),
    ],
    chats: 4,
    updatedMins: 60 * 26,
    deadlineDays: 12,
    instructions: 'Formal, concise tone. EU formatting conventions.',
    pinned: false,
    archived: false,
    notes: '# Deadline\nSubmit by the end of the month.',
    versions: [],
    activity: ['Cover letter draft edited'],
    linked: [],
  },
  {
    id: 'proj-3',
    title: 'Advanced Biology Exam Review',
    category: 'Study',
    icon: 'flask',
    docs: [
      doc('b1', 'Sejttan összefoglaló.pdf', 'PDF', 'Cell structure: membrane, cytoplasm, organelles and their functions.'),
      doc('b2', 'Biokémia jegyzet.md', 'Markdown', 'Enzymes, ATP cycle, photosynthesis equations.'),
      doc('b3', 'Genetika áttekintés.md', 'Markdown', 'Mendel laws, Punnett squares, mutation types.'),
    ],
    tasks: [
      task('bt1', 'Flashcards: cell biology', true, 'Today', 'Med'),
      task('bt2', 'Practice quiz genetics', false, 'Tomorrow', 'High'),
      task('bt3', 'Summarize biochemistry', false, 'Sun', 'Med'),
    ],
    chats: 7,
    updatedMins: 60 * 5,
    deadlineDays: 6,
    instructions: 'Answers in Hungarian first, English terms in parentheses.',
    pinned: false,
    archived: false,
    notes: '# Exam focus\n- Sejtbiológia\n- Genetika',
    versions: [],
    activity: ['Quiz generated from Sejttan PDF', 'New flashcards added'],
    linked: [],
  },
];

const updatedLabel = (mins: number) =>
  mins < 60 ? `${mins}m ago` : mins < 60 * 24 ? `${Math.round(mins / 60)}h ago` : `${Math.round(mins / 1440)}d ago`;

export const ProjectsScreen: React.FC<ProjectsScreenProps> = ({
  onOpenSidebar,
  onOpenProfile,
  isSidebarOpen,
  onStartPrompt,
  onSendToCowork,
  promotedChat,
  resetToken,
}) => {
  const insets = useSafeAreaInsets();
  const [search, setSearch] = useState('');
  const [projects, setProjects] = useState<Project[]>(SEED_PROJECTS);
  const [sortMode, setSortMode] = useState<SortMode>('recent');
  const [showArchived, setShowArchived] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [newOpen, setNewOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  useEffect(() => {
    if (resetToken) setSelectedId(null);
  }, [resetToken]);

  const note = (msg: string) => {
    setStatusNote(msg);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  };

  const patchProject = useCallback((id: string, patch: Partial<Project>) => {
    setProjects((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  }, []);

  useEffect(() => {
    if (!promotedChat) return;
    const project: Project = {
      id: `proj-${Date.now()}`,
      title: promotedChat.title,
      category: 'Personal',
      icon: 'briefcase',
      docs: [],
      tasks: [],
      chats: 1,
      updatedMins: 0,
      instructions: '',
      pinned: false,
      archived: false,
      notes: '',
      versions: [],
      activity: [`Promoted from chat “${promotedChat.title}”`],
      linked: [],
    };
    setProjects((prev) => [project, ...prev]);
    note('Chat promoted to a Project.');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [promotedChat?.ts]);

  const togglePin = (project: Project) => {
    if (!project.pinned && projects.filter((p) => p.pinned).length >= 3) {
      note('Up to 3 pinned projects. Unpin one first.');
      return;
    }
    patchProject(project.id, { pinned: !project.pinned });
    note(project.pinned ? 'Unpinned.' : 'Pinned to top.');
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = projects.filter((p) => {
      if (p.archived !== showArchived) return false;
      if (!q) return true;
      const inner = [
        p.title,
        p.instructions,
        ...p.tasks.map((t) => t.text),
        ...p.docs.map((d) => `${d.title} ${d.content}`),
        p.notes,
      ].join(' ').toLowerCase();
      return inner.includes(q);
    });
    const sorted = [...list];
    if (sortMode === 'alpha') sorted.sort((a, b) => a.title.localeCompare(b.title));
    else if (sortMode === 'pinned') sorted.sort((a, b) => Number(b.pinned) - Number(a.pinned) || a.updatedMins - b.updatedMins);
    else sorted.sort((a, b) => Number(b.pinned) - Number(a.pinned) || a.updatedMins - b.updatedMins);
    return sorted;
  }, [projects, search, sortMode, showArchived]);

  const selected = projects.find((p) => p.id === selectedId) || null;

  const sortMenu = () => {
    const check = (label: string, active: boolean) => (active ? `${label} ✓` : label);
    showActions('Sort & filter Projects', showArchived ? 'Showing archived' : 'Showing active', [
      { text: check('Recently Updated', sortMode === 'recent'), onPress: () => setSortMode('recent') },
      { text: check('Alphabetical', sortMode === 'alpha'), onPress: () => setSortMode('alpha') },
      { text: check('Pinned First', sortMode === 'pinned'), onPress: () => setSortMode('pinned') },
      { text: showArchived ? 'Show Active Projects' : 'Show Archived', onPress: () => setShowArchived((v) => !v) },
      { text: 'New Project', onPress: () => setNewOpen(true) },
      { text: 'Cancel', style: 'cancel' as const },
    ]);
  };

  const exportProject = async (project: Project) => {
    const md = [
      `# ${project.title}`,
      '',
      `Category: ${project.category} · Updated ${updatedLabel(project.updatedMins)}`,
      '',
      '## Custom instructions',
      project.instructions || '(none)',
      '',
      '## Tasks',
      ...project.tasks.map((t) => `- [${t.done ? 'x' : ' '}] ${t.text} (${t.due}, ${t.priority})`),
      '',
      '## Documents',
      ...project.docs.map((d) => `- ${d.title} — ${d.content}`),
      '',
      '## Notes',
      project.notes || '(empty)',
    ].join('\n');
    try {
      await Share.share({ message: md });
    } catch {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(md).catch(() => {});
        note('Project Markdown copied.');
        return;
      }
    }
    note('Project exported as Markdown.');
  };

  const projectMenu = (project: Project) => {
    showActions(project.title, `${project.category} · ${updatedLabel(project.updatedMins)}`, [
      { text: 'Open Project', onPress: () => setSelectedId(project.id) },
      { text: project.pinned ? 'Unpin' : 'Pin (max 3)', onPress: () => togglePin(project) },
      {
        text: 'Move Up',
        onPress: () => {
          setProjects((prev) => {
            const i = prev.findIndex((p) => p.id === project.id);
            if (i <= 0) return prev;
            const next = [...prev];
            [next[i - 1], next[i]] = [next[i], next[i - 1]];
            return next;
          });
          note('Moved up.');
        },
      },
      {
        text: 'Move Down',
        onPress: () => {
          setProjects((prev) => {
            const i = prev.findIndex((p) => p.id === project.id);
            if (i < 0 || i >= prev.length - 1) return prev;
            const next = [...prev];
            [next[i + 1], next[i]] = [next[i], next[i + 1]];
            return next;
          });
          note('Moved down.');
        },
      },
      {
        text: 'Copy share link',
        onPress: async () => {
          const link = `https://evolingo.app/p/${project.id}`;
          if (typeof navigator !== 'undefined' && navigator.clipboard) await navigator.clipboard.writeText(link).catch(() => {});
          note('Share link copied.');
        },
      },
      { text: 'Export as Markdown', onPress: () => void exportProject(project) },
      {
        text: project.archived ? 'Restore from Archive' : 'Archive Project',
        onPress: () => { patchProject(project.id, { archived: !project.archived }); note(project.archived ? 'Project restored.' : 'Project archived. Files and chats are kept.'); },
      },
      {
        text: 'Delete Project',
        style: 'destructive' as const,
        onPress: () => { setProjects((prev) => prev.filter((p) => p.id !== project.id)); note('Project deleted.'); },
      },
      { text: 'Cancel', style: 'cancel' as const },
    ]);
  };

  if (selected) {
    return (
      <ProjectHub
        project={selected}
        onBack={() => setSelectedId(null)}
        onPatch={(patch) => patchProject(selected.id, patch)}
        onStartPrompt={onStartPrompt}
        onSendToCowork={onSendToCowork}
        onMenu={() => projectMenu(selected)}
        onNote={note}
      />
    );
  }

  return (
    <View style={[styles.container, { paddingTop: Math.max(insets.top, 12) }]}>
      <EvolingoHeader
        title="Projects"
        onOpenSidebar={onOpenSidebar}
        onOpenProfile={onOpenProfile}
        isSidebarOpen={isSidebarOpen}
        onAdd={() => setNewOpen(true)}
        onMorePress={sortMenu}
      />
      <View style={styles.searchWrap}>
        <LiquidGlassSearchField value={search} onChangeText={setSearch} placeholder="Search projects…" />
      </View>
      {statusNote && <Text style={styles.statusNote} accessibilityLiveRegion="polite">{statusNote}</Text>}

      <View style={styles.scrollWrap}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => { setRefreshing(true); setTimeout(() => setRefreshing(false), 700); }}
              tintColor="#626262"
            />
          }
        >
          {filtered.length === 0 ? (
            <View style={styles.emptyState}>
              <ArlenArchiveIcon size={36} color={EvoTheme.colors.secondary} strokeWidth={ARLEN_ICON_STROKE} />
              <Text style={styles.emptyTitle}>
                {search.trim() ? `No results for “${search.trim()}”` : showArchived ? 'Nothing archived' : 'No projects yet'}
              </Text>
              <Text style={styles.emptyBody}>
                {search.trim() ? 'Search covers notes, tasks and document text.' : 'Tap + to create your first project.'}
              </Text>
            </View>
          ) : (
            filtered.map((project) => (
              <ProjectCard
                key={project.id}
                project={project}
                onOpen={() => setSelectedId(project.id)}
                onMenu={() => projectMenu(project)}
              />
            ))
          )}
        </ScrollView>
        <EdgeBlurFade edge="bottom" height={28} tint="#FFFFFF" intensity={20} />
      </View>

      <NewProjectSheet
        visible={newOpen}
        onClose={() => setNewOpen(false)}
        onCreate={(project) => {
          setProjects((prev) => [project, ...prev]);
          setNewOpen(false);
          setSelectedId(project.id);
          note('Project created.');
        }}
      />
    </View>
  );
};

const ProjectCard: React.FC<{ project: Project; onOpen: () => void; onMenu: () => void }> = ({ project, onOpen, onMenu }) => {
  const Icon = ICONS[project.icon];
  const done = project.tasks.filter((t) => t.done).length;
  return (
    <Pressable
      onPress={onOpen}
      onLongPress={onMenu}
      delayLongPress={350}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={`${project.title}, ${project.category}, ${done} of ${project.tasks.length} tasks done`}
    >
      <View style={styles.cardRow}>
        <View style={styles.iconTile}>
          <Icon size={22} color={Colors.textPrimary} strokeWidth={ARLEN_ICON_STROKE} />
        </View>
        <View style={styles.cardBody}>
          <Text style={styles.cardTitle} numberOfLines={1}>{project.title}</Text>
          <Text style={styles.cardSubtitle} numberOfLines={1}>
            {project.tasks.length > 0 ? `${done}/${project.tasks.length} tasks · ` : ''}
            {project.docs.length} docs · {project.chats} chats · {updatedLabel(project.updatedMins)}
          </Text>
          <View style={styles.metaRow}>
            <Text style={styles.chip}>{project.category}</Text>
            {project.pinned && <Text style={styles.chip}>Pinned</Text>}
            {project.deadlineDays !== undefined && (
              <Text style={styles.deadlineChip}>Due in {project.deadlineDays}d</Text>
            )}
            {project.linked.length > 0 && <Text style={styles.chip}>{project.linked.length} Cowork linked</Text>}
          </View>
        </View>
        <ArlenChevronRightIcon size={18} color={Colors.textSecondary} strokeWidth={ARLEN_ICON_STROKE} />
      </View>
    </Pressable>
  );
};

const HUB_TABS: { id: HubTab; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'chats', label: 'Chats' },
  { id: 'files', label: 'Files' },
  { id: 'tasks', label: 'Tasks' },
  { id: 'rules', label: 'Rules' },
];

const ProjectHub: React.FC<{
  project: Project;
  onBack: () => void;
  onPatch: (patch: Partial<Project>) => void;
  onStartPrompt?: (prompt: string) => void;
  onSendToCowork?: (prompt: string) => void;
  onMenu: () => void;
  onNote: (msg: string) => void;
}> = ({ project, onBack, onPatch, onStartPrompt, onSendToCowork, onMenu, onNote }) => {
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<HubTab>('overview');
  const [notesDraft, setNotesDraft] = useState(project.notes);
  const [rulesDraft, setRulesDraft] = useState(project.instructions);
  const [newTask, setNewTask] = useState('');
  const [openDoc, setOpenDoc] = useState<ProjDoc | null>(null);
  const [flipped, setFlipped] = useState<number | null>(null);

  useEffect(() => {
    setNotesDraft(project.notes);
    setRulesDraft(project.instructions);
  }, [project.id]);

  const Icon = ICONS[project.icon];
  const doneCount = project.tasks.filter((t) => t.done).length;

  const addDoc = (title: string, kind: ProjDoc['kind'] = 'Markdown', content = '') => {
    const d = doc(`d-${Date.now()}`, title, kind, content || `New document in ${project.title}.`);
    onPatch({
      docs: [...project.docs, d],
      activity: [`Added ${title}`, ...project.activity],
      updatedMins: 0,
    });
    onNote('Document added and indexed.');
  };

  const addTask = (text: string) => {
    const t = task(`t-${Date.now()}`, text, false, 'No due date', 'Med');
    onPatch({ tasks: [...project.tasks, t], activity: [`Task added: ${text}`, ...project.activity], updatedMins: 0 });
    onNote('Task added.');
  };

  const saveNotes = () => {
    onPatch({
      notes: notesDraft,
      versions: [project.notes, ...project.versions].filter(Boolean).slice(0, 5),
      updatedMins: 0,
    });
    onNote('Notes saved. Previous version kept in history.');
  };

  const insertSnippet = (snippet: string) => setNotesDraft((prev) => `${prev}${prev.endsWith('\n') || !prev ? '' : '\n'}${snippet}`);

  return (
    <View style={[styles.container, { paddingTop: Math.max(insets.top, 12) }]}>
      <View style={styles.hubHeader}>
        <Pressable onPress={onBack} style={styles.headerBtn} accessibilityRole="button" accessibilityLabel="Back to projects">
          <ArlenBackIcon size={20} color={Colors.textPrimary} strokeWidth={ARLEN_ICON_STROKE} />
        </Pressable>
        <View style={styles.hubIconTile}><Icon size={19} color={Colors.textPrimary} strokeWidth={ARLEN_ICON_STROKE} /></View>
        <View style={styles.hubTitleBlock}>
          <Text style={styles.hubTitle} numberOfLines={1}>{project.title}</Text>
          <Text style={styles.hubSub} numberOfLines={1}>
            {project.category} · {doneCount}/{project.tasks.length} tasks · {updatedLabel(project.updatedMins)}
            {project.deadlineDays !== undefined ? ` · Due in ${project.deadlineDays}d` : ''}
          </Text>
        </View>
        <Pressable onPress={onMenu} style={styles.headerBtn} accessibilityRole="button" accessibilityLabel="Project actions">
          <ArlenMoreIcon size={20} color={Colors.textPrimary} strokeWidth={ARLEN_ICON_STROKE} />
        </Pressable>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.captureRow} style={styles.captureScroll}>
        <Pressable onPress={() => onStartPrompt?.(`New chat in project ${project.title}: `)} style={styles.capturePill} accessibilityRole="button" accessibilityLabel="New chat in project">
          <Text style={styles.captureText}>New Chat</Text>
        </Pressable>
        <Pressable onPress={() => { addDoc(`Note ${project.docs.length + 1}`, 'Note', ''); setTab('files'); }} style={styles.capturePill} accessibilityRole="button" accessibilityLabel="New note">
          <Text style={styles.captureText}>New Note</Text>
        </Pressable>
        <Pressable onPress={() => { addDoc(`Document ${project.docs.length + 1}.md`); setTab('files'); }} style={styles.capturePill} accessibilityRole="button" accessibilityLabel="Add file">
          <Text style={styles.captureText}>Add File</Text>
        </Pressable>
        <Pressable onPress={() => setTab('tasks')} style={styles.capturePill} accessibilityRole="button" accessibilityLabel="Add task">
          <Text style={styles.captureText}>Add Task</Text>
        </Pressable>
      </ScrollView>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabRow} style={styles.captureScroll}>
        {HUB_TABS.map((t) => (
          <Pressable
            key={t.id}
            onPress={() => setTab(t.id)}
            style={[styles.hubTabBtn, tab === t.id && styles.hubTabBtnActive]}
            accessibilityRole="button"
            accessibilityLabel={t.label}
            accessibilityState={{ selected: tab === t.id }}
          >
            <Text style={[styles.hubTabText, tab === t.id && styles.hubTabTextActive]}>{t.label}</Text>
          </Pressable>
        ))}
      </ScrollView>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        {tab === 'overview' && (
          <>
            {project.docs.length === 0 && project.tasks.length === 0 && (
              <View style={styles.card}>
                <Text style={styles.cardLabel}>Get started</Text>
                <Pressable onPress={() => addDoc('Getting started.md')} style={styles.outlineBtn} accessibilityRole="button">
                  <Text style={styles.outlineBtnText}>Add a starter document</Text>
                </Pressable>
                <Pressable onPress={() => addTask('Plan the first milestone')} style={[styles.outlineBtn, { marginTop: 9 }]} accessibilityRole="button">
                  <Text style={styles.outlineBtnText}>Add a starter task</Text>
                </Pressable>
              </View>
            )}
            {project.instructions ? (
              <View style={styles.card}>
                <Text style={styles.cardLabel}>Custom instructions</Text>
                <Text style={styles.bodyText}>{project.instructions}</Text>
              </View>
            ) : null}
            {project.linked.length > 0 && (
              <View style={styles.card}>
                <Text style={styles.cardLabel}>Linked Cowork sessions</Text>
                {project.linked.map((name) => (
                  <Text key={name} style={styles.bodyText}>• {name}</Text>
                ))}
              </View>
            )}
            {project.category === 'Study' && project.docs.length > 0 && (
              <View style={styles.card}>
                <Text style={styles.cardLabel}>Study Module — tap a card to flip</Text>
                {project.docs.slice(0, 3).map((d, i) => (
                  <Pressable
                    key={d.id}
                    onPress={() => setFlipped(flipped === i ? null : i)}
                    style={styles.flashCard}
                    accessibilityRole="button"
                    accessibilityLabel={flipped === i ? `Answer: ${d.content}` : `Question for ${d.title}. Activate to reveal.`}
                  >
                    <Text style={styles.flashKind}>{flipped === i ? 'Answer' : 'Question'}</Text>
                    <Text style={styles.flashText}>
                      {flipped === i ? d.content : `What is the key idea of “${d.title}”?`}
                    </Text>
                  </Pressable>
                ))}
              </View>
            )}
            <View style={styles.card}>
              <Text style={styles.cardLabel}>Activity</Text>
              {project.activity.length === 0 ? (
                <Text style={styles.muted}>No activity yet.</Text>
              ) : (
                project.activity.map((a, i) => <Text key={i} style={styles.bodyText}>• {a}</Text>)
              )}
            </View>
            <View style={styles.card}>
              <Text style={styles.cardLabel}>Project notes (Markdown)</Text>
              <View style={styles.snippetRow}>
                <Pressable onPress={() => insertSnippet('\n## Section\n')} style={styles.snippetChip} accessibilityRole="button" accessibilityLabel="Insert heading"><Text style={styles.snippetText}>/ Heading</Text></Pressable>
                <Pressable onPress={() => insertSnippet('- [ ] Checklist item\n')} style={styles.snippetChip} accessibilityRole="button" accessibilityLabel="Insert checklist"><Text style={styles.snippetText}>/ Checklist</Text></Pressable>
                <Pressable onPress={() => insertSnippet('| Col A | Col B |\n| --- | --- |\n| 1 | 2 |\n')} style={styles.snippetChip} accessibilityRole="button" accessibilityLabel="Insert table"><Text style={styles.snippetText}>/ Table</Text></Pressable>
              </View>
              <TextInput
                style={styles.notesInput}
                value={notesDraft}
                onChangeText={setNotesDraft}
                multiline
                placeholder="Write project notes…"
                placeholderTextColor={Colors.textMuted}
                accessibilityLabel="Project notes"
              />
              <Pressable onPress={saveNotes} style={({ pressed }) => [styles.saveBtn, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel="Save notes">
                <Text style={styles.saveBtnText}>Save notes</Text>
              </Pressable>
              {project.versions.length > 0 && (
                <>
                  <Text style={[styles.cardLabel, { marginTop: 16 }]}>Version history</Text>
                  {project.versions.map((v, i) => (
                    <View key={i} style={styles.versionRow}>
                      <Text style={styles.muted} numberOfLines={1}>v{project.versions.length - i}: {v}</Text>
                      <Pressable
                        onPress={() => { onPatch({ notes: v }); setNotesDraft(v); onNote('Note version restored.'); }}
                        hitSlop={8}
                        accessibilityRole="button"
                        accessibilityLabel={`Restore note version ${i + 1}`}
                      >
                        <Text style={styles.restoreText}>Restore</Text>
                      </Pressable>
                    </View>
                  ))}
                </>
              )}
            </View>
          </>
        )}

        {tab === 'chats' && (
          <View style={styles.card}>
            <Text style={styles.cardLabel}>Chats in this project</Text>
            {Array.from({ length: Math.max(1, project.chats) }).map((_, i) => {
              const title = i === 0 ? `Planning — ${project.title}` : i === 1 ? `Questions on ${project.docs[0]?.title ?? 'documents'}` : `Review session ${i + 1}`;
              return (
                <Pressable
                  key={i}
                  onPress={() => onStartPrompt?.(`Continue chat in project ${project.title}: ${title}`)}
                  style={styles.chatRow}
                  accessibilityRole="button"
                  accessibilityLabel={title}
                >
                  <Text style={styles.bodyText}>{title}</Text>
                  <ArlenChevronRightIcon size={16} color={Colors.textSecondary} strokeWidth={ARLEN_ICON_STROKE} />
                </Pressable>
              );
            })}
          </View>
        )}

        {tab === 'files' && (
          <>
            <Pressable onPress={() => addDoc(`Document ${project.docs.length + 1}.md`)} style={({ pressed }) => [styles.saveBtn, pressed && styles.pressed, { marginTop: 0 }]} accessibilityRole="button" accessibilityLabel="Add document to knowledge base">
              <ArlenPlusIcon size={16} color="#FFFFFF" strokeWidth={ARLEN_ICON_STROKE} />
              <Text style={styles.saveBtnText}>Add to Knowledge Base</Text>
            </Pressable>
            {project.docs.length === 0 ? (
              <Text style={styles.muted}>No documents yet. Added files are indexed for search across project chats.</Text>
            ) : (
              project.docs.map((d) => (
                <Pressable key={d.id} onPress={() => setOpenDoc(d)} style={({ pressed }) => [styles.card, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel={`Open ${d.title}`}>
                  <View style={styles.cardRow}>
                    <View style={styles.docTile}><ArlenFilesIcon size={20} color={Colors.textPrimary} strokeWidth={ARLEN_ICON_STROKE} /></View>
                    <View style={styles.cardBody}>
                      <Text style={styles.cardTitle} numberOfLines={1}>{d.title}</Text>
                      <Text style={styles.cardSubtitle}>{d.kind}{d.indexed ? ' · Indexed for RAG' : ''}</Text>
                    </View>
                    <ArlenChevronRightIcon size={17} color={Colors.textSecondary} strokeWidth={ARLEN_ICON_STROKE} />
                  </View>
                </Pressable>
              ))
            )}
          </>
        )}

        {tab === 'tasks' && (
          <>
            <View style={styles.card}>
              {project.tasks.length === 0 ? (
                <Text style={styles.muted}>No tasks yet.</Text>
              ) : (
                project.tasks.map((t) => (
                  <View key={t.id} style={styles.taskRow}>
                    <Pressable
                      onPress={() =>
                        onPatch({
                          tasks: project.tasks.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)),
                          activity: [`${!t.done ? 'Completed' : 'Reopened'}: ${t.text}`, ...project.activity],
                        })
                      }
                      style={[styles.checkbox, t.done && styles.checkboxOn]}
                      accessibilityRole="button"
                      accessibilityLabel={t.done ? `Mark ${t.text} not done` : `Mark ${t.text} done`}
                      accessibilityState={{ checked: t.done }}
                    >
                      {t.done && <ArlenCheckIcon size={13} color="#FFFFFF" strokeWidth={2.2} />}
                    </Pressable>
                    <View style={styles.taskBody}>
                      <Text style={[styles.bodyText, t.done && styles.taskDone]}>{t.text}</Text>
                      <Text style={styles.muted}>{t.due} · {t.priority} priority</Text>
                    </View>
                    <Pressable
                      onPress={() => {
                        if (onSendToCowork) onSendToCowork(`[${project.title}] ${t.text}`);
                        else onStartPrompt?.(`Cowork task from ${project.title}: ${t.text}`);
                        onNote('Sent to Cowork as a new session.');
                      }}
                      style={({ pressed }) => [styles.outlineBtn, pressed && styles.pressed]}
                      accessibilityRole="button"
                      accessibilityLabel={`Send task ${t.text} to Cowork`}
                    >
                      <Text style={styles.outlineBtnText}>Send to Cowork</Text>
                    </Pressable>
                  </View>
                ))
              )}
              <View style={styles.newTaskRow}>
                <TextInput
                  style={styles.newTaskInput}
                  value={newTask}
                  onChangeText={setNewTask}
                  placeholder="New task…"
                  placeholderTextColor={Colors.textMuted}
                  returnKeyType="done"
                  onSubmitEditing={() => { if (newTask.trim()) { addTask(newTask.trim()); setNewTask(''); } }}
                  accessibilityLabel="New task title"
                />
                <Pressable
                  onPress={() => { if (newTask.trim()) { addTask(newTask.trim()); setNewTask(''); } }}
                  style={({ pressed }) => [styles.saveBtn, pressed && styles.pressed, styles.newTaskBtn]}
                  accessibilityRole="button"
                  accessibilityLabel="Add task"
                >
                  <ArlenPlusIcon size={16} color="#FFFFFF" strokeWidth={ARLEN_ICON_STROKE} />
                </Pressable>
              </View>
            </View>
          </>
        )}

        {tab === 'rules' && (
          <View style={styles.card}>
            <Text style={styles.cardLabel}>Custom instructions</Text>
            <Text style={styles.muted}>Applied automatically to every chat started in this project.</Text>
            <TextInput
              style={[styles.notesInput, { marginTop: 12 }]}
              value={rulesDraft}
              onChangeText={setRulesDraft}
              multiline
              placeholder="Tone, formatting, sources, language…"
              placeholderTextColor={Colors.textMuted}
              accessibilityLabel="Project custom instructions"
            />
            <Pressable
              onPress={() => { onPatch({ instructions: rulesDraft.trim(), updatedMins: 0 }); onNote('Custom instructions saved.'); }}
              style={({ pressed }) => [styles.saveBtn, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Save custom instructions"
            >
              <Text style={styles.saveBtnText}>Save instructions</Text>
            </Pressable>
          </View>
        )}
      </ScrollView>

      <Modal visible={openDoc !== null} presentationStyle={Platform.OS === 'ios' ? 'pageSheet' : 'fullScreen'} animationType="slide" onRequestClose={() => setOpenDoc(null)}>
        <View style={styles.sheet}>
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle} numberOfLines={1}>{openDoc?.title}</Text>
            <Pressable onPress={() => setOpenDoc(null)} style={styles.headerBtn} accessibilityLabel="Close document">
              <ArlenCloseIcon size={20} color={Colors.textPrimary} strokeWidth={ARLEN_ICON_STROKE} />
            </Pressable>
          </View>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.sheetBody}>
            <Text style={styles.muted}>{openDoc?.kind}{openDoc?.indexed ? ' · Indexed' : ''}</Text>
            <Text style={[styles.bodyText, { marginTop: 12 }]}>{openDoc?.content}</Text>
            <Pressable
              onPress={() => { setOpenDoc(null); onStartPrompt?.(`About “${openDoc?.title}” in project ${project.title}: `); }}
              style={({ pressed }) => [styles.saveBtn, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Ask AI about this document"
            >
              <Text style={styles.saveBtnText}>Ask AI about this doc</Text>
            </Pressable>
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
};

const NewProjectSheet: React.FC<{
  visible: boolean;
  onClose: () => void;
  onCreate: (p: Project) => void;
}> = ({ visible, onClose, onCreate }) => {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<Category>('Personal');
  const [icon, setIcon] = useState<IconKind>('briefcase');
  const [templateDoc, setTemplateDoc] = useState<string | null>(null);

  const applyTemplate = (t: (typeof TEMPLATES)[number]) => {
    setTitle(t.name);
    setCategory(t.category);
    setTemplateDoc(t.doc);
  };

  const create = () => {
    const finalTitle = title.trim() || 'New Project';
    onCreate({
      id: `proj-${Date.now()}`,
      title: finalTitle,
      category,
      icon,
      docs: templateDoc ? [doc(`d-${Date.now()}`, templateDoc, 'Markdown', `Starter document for ${finalTitle}.`)] : [],
      tasks: templateDoc ? [task(`t-${Date.now()}`, 'Review the starter document', false, 'No due date', 'Med')] : [],
      chats: 0,
      updatedMins: 0,
      instructions: '',
      pinned: false,
      archived: false,
      notes: '',
      versions: [],
      activity: ['Project created'],
      linked: [],
    });
    setTitle('');
    setTemplateDoc(null);
  };

  return (
    <Modal visible={visible} presentationStyle={Platform.OS === 'ios' ? 'pageSheet' : 'fullScreen'} animationType="slide" onRequestClose={onClose}>
      <View style={styles.sheet}>
        <View style={styles.sheetHeader}>
          <Text style={styles.sheetTitle}>New Project</Text>
          <Pressable onPress={onClose} style={styles.headerBtn} accessibilityLabel="Close new project">
            <ArlenCloseIcon size={20} color={Colors.textPrimary} strokeWidth={ARLEN_ICON_STROKE} />
          </Pressable>
        </View>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.sheetBody} keyboardShouldPersistTaps="handled">
          <Text style={styles.sheetLabel}>Starter templates</Text>
          <View style={styles.chipWrap}>
            {TEMPLATES.map((t) => (
              <Pressable key={t.name} onPress={() => applyTemplate(t)} style={({ pressed }) => [styles.pickChip, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel={`Template ${t.name}`}>
                <Text style={styles.pickChipText}>{t.name}</Text>
              </Pressable>
            ))}
          </View>

          <TextInput
            style={styles.sheetInput}
            value={title}
            onChangeText={setTitle}
            placeholder="Project name"
            placeholderTextColor={Colors.textMuted}
            accessibilityLabel="Project name"
          />

          <Text style={styles.sheetLabel}>Icon</Text>
          <View style={styles.iconPickerRow}>
            {(Object.keys(ICONS) as IconKind[]).map((kind) => {
              const PickerIcon = ICONS[kind];
              const active = icon === kind;
              return (
                <Pressable
                  key={kind}
                  onPress={() => setIcon(kind)}
                  style={[styles.iconPickBtn, active && styles.iconPickBtnActive]}
                  accessibilityRole="button"
                  accessibilityLabel={`Icon ${kind}`}
                  accessibilityState={{ selected: active }}
                >
                  <PickerIcon size={21} color={active ? '#FFFFFF' : Colors.textPrimary} strokeWidth={ARLEN_ICON_STROKE} />
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.sheetLabel}>Category</Text>
          <View style={styles.chipWrap}>
            {CATEGORIES.map((c) => (
              <Pressable key={c} onPress={() => setCategory(c)} style={[styles.pickChip, category === c && styles.pickChipActive]} accessibilityState={{ selected: category === c }}>
                <Text style={[styles.pickChipText, category === c && styles.pickChipTextActive]}>{c}</Text>
              </Pressable>
            ))}
          </View>

          <Pressable onPress={create} style={({ pressed }) => [styles.saveBtn, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel="Create project">
            <ArlenPlusIcon size={16} color="#FFFFFF" strokeWidth={ARLEN_ICON_STROKE} />
            <Text style={styles.saveBtnText}>Create project</Text>
          </Pressable>
        </ScrollView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  searchWrap: { paddingHorizontal: Layout.screenHorizontalPadding, paddingTop: 10, paddingBottom: 6 },
  statusNote: {
    fontSize: 13, color: Colors.textSecondary, textAlign: 'center',
    paddingHorizontal: Layout.screenHorizontalPadding, paddingBottom: 4,
  },
  scrollWrap: { flex: 1, position: 'relative', overflow: 'hidden' },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: Layout.screenHorizontalPadding, paddingBottom: 36, gap: 14 },
  card: {
    backgroundColor: Colors.surfaceWhite, borderRadius: Radii.card, borderWidth: 1,
    borderColor: Colors.borderSubtle, paddingHorizontal: 16, paddingVertical: 15,
  },
  cardRow: { flexDirection: 'row', alignItems: 'center' },
  iconTile: {
    width: 50, height: 50, borderRadius: Radii.iconTile, backgroundColor: Colors.iconTileBg,
    alignItems: 'center', justifyContent: 'center', marginRight: 14,
  },
  docTile: {
    width: 44, height: 44, borderRadius: 12, backgroundColor: Colors.iconTileBg,
    alignItems: 'center', justifyContent: 'center', marginRight: 12,
  },
  cardBody: { flex: 1, paddingRight: 6, minWidth: 0 },
  cardTitle: { ...Typography.cardTitle, marginBottom: 3 },
  cardSubtitle: { ...Typography.secondaryLabel, fontVariant: ['tabular-nums'] },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8, flexWrap: 'wrap' },
  chip: {
    fontSize: 11.5, fontWeight: '500', color: Colors.textSecondary, backgroundColor: Colors.iconTileBg,
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, overflow: 'hidden',
  },
  deadlineChip: {
    fontSize: 11.5, fontWeight: '600', color: '#8A5A00', backgroundColor: '#FFF3D6',
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, overflow: 'hidden',
  },
  emptyState: { alignItems: 'center', justifyContent: 'center', paddingTop: 64, paddingHorizontal: 24 },
  emptyTitle: { fontSize: 17, fontWeight: '600', color: Colors.textPrimary, textAlign: 'center', marginTop: 14 },
  emptyBody: { fontSize: 14, fontWeight: '400', color: Colors.textSecondary, textAlign: 'center', marginTop: 6 },
  pressed: { opacity: 0.75 },
  hubHeader: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingBottom: 4 },
  headerBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  ellipsis: { fontSize: 15, fontWeight: '700', color: Colors.textPrimary, letterSpacing: 1 },
  hubIconTile: {
    width: 34, height: 34, borderRadius: 10, backgroundColor: Colors.iconTileBg,
    alignItems: 'center', justifyContent: 'center', marginLeft: 2, marginRight: 10,
  },
  hubTitleBlock: { flex: 1, minWidth: 0 },
  hubTitle: { fontSize: 16.5, fontWeight: '600', color: Colors.textPrimary },
  hubSub: { fontSize: 12.5, color: Colors.textSecondary },
  captureScroll: { flexGrow: 0 },
  captureRow: { paddingHorizontal: Layout.screenHorizontalPadding, paddingVertical: 8, gap: 8, flexDirection: 'row' },
  capturePill: {
    height: 36, paddingHorizontal: 15, borderRadius: 18, backgroundColor: Colors.surfaceWhite,
    borderWidth: 1, borderColor: Colors.borderSubtle, justifyContent: 'center',
  },
  captureText: { fontSize: 13.5, fontWeight: '600', color: Colors.textPrimary },
  tabRow: { paddingHorizontal: Layout.screenHorizontalPadding, paddingBottom: 10, gap: 8, flexDirection: 'row' },
  hubTabBtn: {
    height: 36, paddingHorizontal: 15, borderRadius: 18, backgroundColor: Colors.surfaceInput, justifyContent: 'center',
  },
  hubTabBtnActive: { backgroundColor: Colors.primaryDark },
  hubTabText: { fontSize: 14, fontWeight: '500', color: Colors.textSecondary },
  hubTabTextActive: { color: '#FFFFFF', fontWeight: '600' },
  cardLabel: { fontSize: 13, fontWeight: '600', color: Colors.textSecondary, marginBottom: 9 },
  bodyText: { fontSize: 14.5, color: Colors.textPrimary, lineHeight: 20 },
  muted: { fontSize: 13, color: Colors.textSecondary, lineHeight: 18 },
  outlineBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6, height: 38, paddingHorizontal: 14,
    borderRadius: 19, backgroundColor: Colors.surfaceWhite, borderWidth: 1, borderColor: Colors.borderSubtle,
    justifyContent: 'center', alignSelf: 'flex-start',
  },
  outlineBtnText: { fontSize: 13.5, fontWeight: '600', color: Colors.textPrimary },
  flashCard: {
    backgroundColor: Colors.surfaceInput, borderRadius: 14, padding: 14, marginTop: 10,
  },
  flashKind: { fontSize: 11.5, fontWeight: '700', color: Colors.textSecondary, letterSpacing: 0.6 },
  flashText: { fontSize: 15, color: Colors.textPrimary, marginTop: 5, lineHeight: 21 },
  snippetRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  snippetChip: {
    height: 32, paddingHorizontal: 11, borderRadius: 16, backgroundColor: Colors.iconTileBg, justifyContent: 'center',
  },
  snippetText: { fontSize: 12.5, fontWeight: '600', color: Colors.textPrimary },
  notesInput: {
    minHeight: 120, borderRadius: 14, backgroundColor: Colors.surfaceInput, padding: 13,
    fontSize: 14.5, color: Colors.textPrimary, textAlignVertical: 'top', lineHeight: 20,
  },
  saveBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    height: 46, borderRadius: 23, backgroundColor: Colors.primaryDark, marginTop: 14, paddingHorizontal: 18,
  },
  saveBtnText: { fontSize: 15, fontWeight: '600', color: '#FFFFFF' },
  versionRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 7 },
  restoreText: { fontSize: 13.5, fontWeight: '600', color: Colors.textPrimary },
  chatRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 11 },
  taskRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  taskBody: { flex: 1, minWidth: 0 },
  taskDone: { color: Colors.textMuted, textDecorationLine: 'line-through' },
  checkbox: {
    width: 26, height: 26, borderRadius: 8, borderWidth: 1.5, borderColor: Colors.borderSubtle,
    alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.surfaceWhite,
  },
  checkboxOn: { backgroundColor: Colors.primaryDark, borderColor: Colors.primaryDark },
  newTaskRow: { flexDirection: 'row', gap: 9, marginTop: 12, alignItems: 'center' },
  newTaskInput: {
    flex: 1, height: 46, borderRadius: 14, backgroundColor: Colors.surfaceInput,
    paddingHorizontal: 13, fontSize: 15, color: Colors.textPrimary,
  },
  newTaskBtn: { marginTop: 0, width: 46, paddingHorizontal: 0 },
  sheet: { flex: 1, backgroundColor: Colors.background },
  sheetHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingTop: 16, paddingBottom: 12,
  },
  sheetTitle: { fontSize: 18, fontWeight: '600', color: Colors.textPrimary, flex: 1, paddingRight: 12 },
  sheetBody: { paddingHorizontal: Layout.screenHorizontalPadding, paddingBottom: 40 },
  sheetLabel: { fontSize: 13, fontWeight: '600', color: Colors.textSecondary, marginTop: 18, marginBottom: 9 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pickChip: {
    height: 36, paddingHorizontal: 14, borderRadius: 18, backgroundColor: Colors.surfaceWhite,
    borderWidth: 1, borderColor: Colors.borderSubtle, justifyContent: 'center',
  },
  pickChipActive: { backgroundColor: Colors.primaryDark, borderColor: Colors.primaryDark },
  pickChipText: { fontSize: 14, fontWeight: '500', color: Colors.textPrimary },
  pickChipTextActive: { color: '#FFFFFF', fontWeight: '600' },
  sheetInput: {
    height: 50, borderRadius: 14, backgroundColor: Colors.surfaceInput, paddingHorizontal: 14,
    fontSize: 15.5, color: Colors.textPrimary, marginTop: 16,
  },
  iconPickerRow: { flexDirection: 'row', gap: 10 },
  iconPickBtn: {
    width: 48, height: 48, borderRadius: 14, backgroundColor: Colors.surfaceWhite,
    borderWidth: 1, borderColor: Colors.borderSubtle, alignItems: 'center', justifyContent: 'center',
  },
  iconPickBtnActive: { backgroundColor: Colors.primaryDark, borderColor: Colors.primaryDark },
});
