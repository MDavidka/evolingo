import { showActions } from '../components/action-sheet';
import { FlashList } from '@shopify/flash-list';
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Keyboard,
} from 'react-native';
import {
  ARLEN_ICON_STROKE,
  ArlenAwardIcon,
  ArlenClockIcon,
  ArlenCloseIcon,
  ArlenMoreIcon,
  ArlenPlusIcon,
  ArlenSearchIcon,
  ArlenWorkflowIcon,
} from '../components/ArlenIcons';
import { EdgeBlurFade } from '../components/EdgeBlurFade';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EvoTheme } from '../theme/tokens';
import { EvolingoHeader } from '../components/EvolingoHeader';
import { LiquidGlassComposer, ChatMode } from '../components/LiquidGlassComposer';

export type TaskStatusTab = 'active' | 'paused' | 'completed';

export interface EvolingoTask {
  id: string;
  title: string;
  subtitle: string;
  status: TaskStatusTab;
  kind: 'long' | 'recurring';
  iconKind: 'search' | 'award' | 'clock';
  currentStep?: number;
  totalSteps?: number;
  stepDetail?: string;
}

interface ScheduleScreenProps {
  tasks: EvolingoTask[];
  onUpdateTasks: React.Dispatch<React.SetStateAction<EvolingoTask[]>>;
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  onOpenProfile: () => void;
  userName?: string;
  onStartPrompt?: (prompt: string) => void;
}

const STATUS_TABS: Array<{ key: TaskStatusTab; label: string }> = [
  { key: 'active', label: 'Active' },
  { key: 'paused', label: 'Paused' },
  { key: 'completed', label: 'Completed' },
];

export const ScheduleScreen: React.FC<ScheduleScreenProps> = ({
  tasks,
  onUpdateTasks,
  sidebarOpen,
  onToggleSidebar,
  onOpenProfile,
  userName = 'Dávid Márton',
  onStartPrompt,
}) => {
  const insets = useSafeAreaInsets();
  const [selectedTab, setSelectedTab] = useState<TaskStatusTab>('active');
  const [composerText, setComposerText] = useState('');
  const [activeMode, setActiveMode] = useState<ChatMode>('Tutor');
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);

  // New Task Modal state
  const [createModalKind, setCreateModalKind] = useState<'long' | 'recurring' | null>(null);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskSubtitle, setNewTaskSubtitle] = useState('');
  const [titleError, setTitleError] = useState(false);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSub = Keyboard.addListener(showEvent, () => setIsKeyboardVisible(true));
    const hideSub = Keyboard.addListener(hideEvent, () => setIsKeyboardVisible(false));

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const visibleTasks = tasks.filter((t) => t.status === selectedTab);

  const handleTaskMenu = React.useCallback((task: EvolingoTask) => {
    const actions: Array<{
      text: string;
      style?: 'default' | 'cancel' | 'destructive';
      onPress?: () => void;
    }> = [];

    if (task.kind === 'long' && (task.currentStep || 1) < (task.totalSteps || 5)) {
      actions.push({
        text: 'Advance to Next Step',
        onPress: () => {
          onUpdateTasks((prev) =>
            prev.map((item) => {
              if (item.id !== task.id) return item;
              const nextStep = Math.min(item.totalSteps || 5, (item.currentStep || 1) + 1);
              const isDone = nextStep >= (item.totalSteps || 5);
              return {
                ...item,
                currentStep: nextStep,
                status: isDone ? 'completed' : item.status,
                stepDetail: isDone ? 'Completed' : `Step ${nextStep} in progress`,
              };
            })
          );
        },
      });
    }

    if (task.status === 'active') {
      actions.push({
        text: 'Pause Task',
        onPress: () => {
          onUpdateTasks((prev) =>
            prev.map((item) =>
              item.id === task.id ? { ...item, status: 'paused' } : item
            )
          );
        },
      });
    } else if (task.status === 'paused') {
      actions.push({
        text: 'Resume Task',
        onPress: () => {
          onUpdateTasks((prev) =>
            prev.map((item) =>
              item.id === task.id ? { ...item, status: 'active' } : item
            )
          );
        },
      });
    }

    if (task.status !== 'completed') {
      actions.push({
        text: 'Mark as Completed',
        onPress: () => {
          onUpdateTasks((prev) =>
            prev.map((item) =>
              item.id === task.id ? { ...item, status: 'completed' } : item
            )
          );
        },
      });
    }

    actions.push({
      text: 'Delete Task',
      style: 'destructive',
      onPress: () => {
        onUpdateTasks((prev) => prev.filter((item) => item.id !== task.id));
      },
    });

    actions.push({ text: 'Cancel', style: 'cancel' });

    showActions(task.title, task.subtitle, actions);
  }, [onUpdateTasks]);

  const handleCreateTask = () => {
    if (!newTaskTitle.trim()) {
      setTitleError(true);
      return;
    }
    setTitleError(false);

    const newTask: EvolingoTask = {
      id: `task-${Date.now()}`,
      title: newTaskTitle.trim(),
      subtitle:
        newTaskSubtitle.trim() ||
        (createModalKind === 'long'
          ? 'Running · Multi-step background agent'
          : 'Daily · Automated recurring task'),
      status: 'active',
      kind: createModalKind || 'long',
      iconKind: createModalKind === 'long' ? 'search' : 'clock',
      currentStep: createModalKind === 'long' ? 1 : undefined,
      totalSteps: createModalKind === 'long' ? 5 : undefined,
      stepDetail: createModalKind === 'long' ? 'Step 1 of 5 · Initializing' : undefined,
    };

    onUpdateTasks((prev) => [newTask, ...prev]);
    setNewTaskTitle('');
    setNewTaskSubtitle('');
    setCreateModalKind(null);
    setSelectedTab('active');
  };

  const handleSendPrompt = () => {
    const text = composerText.trim();
    if (!text) return;
    Keyboard.dismiss();
    setComposerText('');
    onStartPrompt?.(text);
  };

  return (
    <View style={styles.container}>
      {/* Top Safe Area & EvolingoHeader */}
      <View style={{ paddingTop: Math.max(insets.top, 12) }}>
        <EvolingoHeader
          title="Schedule"
          sidebarOpen={sidebarOpen}
          onToggleSidebar={onToggleSidebar}
          onOpenProfile={onOpenProfile}
          userName={userName}
        />
      </View>

      <KeyboardAvoidingView
        style={styles.keyboardContainer}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Status Segmented Control matching reference */}
        <View style={styles.tabBar}>
          {STATUS_TABS.map((tab) => {
            const isSelected = selectedTab === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                style={[styles.tabButton, isSelected && styles.tabButtonActive]}
                onPress={() => setSelectedTab(tab.key)}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                accessibilityLabel={tab.label}
              >
                <Text
                  style={[
                    styles.tabLabel,
                    isSelected && styles.tabLabelActive,
                  ]}
                >
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.hairlineDivider} />

        {/* Task Cards List */}
        <View style={styles.listWrap}>
          <FlashList
            data={visibleTasks}
            keyExtractor={(task) => task.id}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            bounces
            directionalLockEnabled
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={<View style={styles.emptyState}>
                <ArlenClockIcon size={32} color={EvoTheme.colors.secondary} strokeWidth={ARLEN_ICON_STROKE} />
                <Text style={styles.emptyTitle}>No {selectedTab} tasks</Text>
                <Text style={styles.emptySubtitle}>
                  Create a new task below or ask the AI agent to automate one.
                </Text>
              </View>}
            renderItem={({ item: task }) => <TaskRow task={task} handleTaskMenu={handleTaskMenu} />}
          />
          <EdgeBlurFade edge="bottom" height={24} tint="#FFFFFF" intensity={20} />
        </View>

        {/* Floating Liquid Glass Composer */}
        <View style={styles.bottomDock}>
          <View style={styles.quickActionsBar}>
            <TouchableOpacity
              style={styles.longTaskPill}
              onPress={() => setCreateModalKind('long')}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel="Create long task"
            >
              <ArlenWorkflowIcon size={15} color={EvoTheme.colors.ink} strokeWidth={ARLEN_ICON_STROKE} />
              <Text style={styles.longTaskPillText}>Long task</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.newTaskPill}
              onPress={() => setCreateModalKind('recurring')}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Create new task"
            >
              <ArlenPlusIcon size={15} color="#FFFFFF" strokeWidth={ARLEN_ICON_STROKE} />
              <Text style={styles.newTaskPillText}>New task</Text>
            </TouchableOpacity>
          </View>

          <View
            style={[
              styles.composerWrapper,
              {
                paddingBottom: isKeyboardVisible ? 8 : 6,
              },
            ]}
          >
            <LiquidGlassComposer
              value={composerText}
              onChangeText={setComposerText}
              onSend={handleSendPrompt}
              placeholder="Ask anything"
              onPressPlus={() => setCreateModalKind('long')}
              activeMode={activeMode}
              onChangeMode={setActiveMode}
            />
          </View>
        </View>
      </KeyboardAvoidingView>

      {/* Modal: Create Task Bottom Sheet */}
      <Modal
        visible={createModalKind !== null}
        animationType="slide"
        presentationStyle={Platform.OS === 'ios' ? 'pageSheet' : 'fullScreen'}
        onRequestClose={() => setCreateModalKind(null)}
      >
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {createModalKind === 'long' ? 'New Long-Running Task' : 'New Recurring Task'}
              </Text>
              <TouchableOpacity
                onPress={() => {
                  setCreateModalKind(null);
                  setTitleError(false);
                }}
                style={styles.modalClose}
                accessibilityRole="button"
                accessibilityLabel="Close"
              >
                <ArlenCloseIcon size={20} color={EvoTheme.colors.secondary} strokeWidth={ARLEN_ICON_STROKE} />
              </TouchableOpacity>
            </View>

            <TextInput
              style={styles.modalInput}
              placeholder="Task name (e.g., Biology Literature Review)"
              placeholderTextColor="#8E8E93"
              value={newTaskTitle}
              onChangeText={(text) => {
                setNewTaskTitle(text);
                if (text.trim()) setTitleError(false);
              }}
              autoFocus
              accessibilityLabel="Task name"
            />
            {titleError && (
              <Text style={styles.modalError} accessibilityLiveRegion="polite">
                Please enter a task title.
              </Text>
            )}

            <TextInput
              style={styles.modalInput}
              placeholder="Subtitle or cadence (e.g., Daily at 9:00 AM)"
              placeholderTextColor="#8E8E93"
              value={newTaskSubtitle}
              onChangeText={setNewTaskSubtitle}
              accessibilityLabel="Subtitle or cadence"
            />

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => {
                  setCreateModalKind(null);
                  setTitleError(false);
                }}
                accessibilityRole="button"
                accessibilityLabel="Cancel"
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.createBtn}
                onPress={handleCreateTask}
                accessibilityRole="button"
                accessibilityLabel="Create task"
              >
                <Text style={styles.createBtnText}>Create Task</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
};

const TaskRow = React.memo(function TaskRow({task, handleTaskMenu}: { task: EvolingoTask; handleTaskMenu: (task: EvolingoTask) => void }) {
  const currentStep = task.currentStep || 1;
  const totalSteps = task.totalSteps || 5;
  const progressPct =
    task.status === 'completed'
      ? 100
      : Math.round((currentStep / totalSteps) * 100);

  return (
    <View style={styles.taskCard}>
      <View style={styles.taskTopRow}>
        <View style={styles.iconTile}>
          {task.iconKind === 'search' ? (
            <ArlenSearchIcon size={20} color={EvoTheme.colors.ink} strokeWidth={ARLEN_ICON_STROKE} />
          ) : task.iconKind === 'award' ? (
            <ArlenAwardIcon size={20} color={EvoTheme.colors.ink} strokeWidth={ARLEN_ICON_STROKE} />
          ) : (
            <ArlenClockIcon size={20} color={EvoTheme.colors.ink} strokeWidth={ARLEN_ICON_STROKE} />
          )}
        </View>

        <View style={styles.taskBody}>
          <Text style={styles.taskTitle}>{task.title}</Text>
          <Text style={styles.taskSubtitle}>{task.subtitle}</Text>
        </View>

        <TouchableOpacity
          style={styles.menuHit}
          onPress={() => handleTaskMenu(task)}
          activeOpacity={0.6}
          accessibilityRole="button"
          accessibilityLabel={`${task.title} actions`}
        >
          <ArlenMoreIcon size={18} color={EvoTheme.colors.secondary} strokeWidth={ARLEN_ICON_STROKE} />
        </TouchableOpacity>
      </View>

      {task.kind === 'long' && (
        <View style={styles.progressSection}>
          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                { width: `${progressPct}%` },
              ]}
            />
          </View>
          <Text style={styles.stepDetail}>
            {task.stepDetail ||
              `Step ${currentStep} of ${totalSteps} · In progress`}
          </Text>
        </View>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: EvoTheme.colors.canvas,
  },
  keyboardContainer: {
    flex: 1,
  },
  tabBar: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 8,
    gap: 8,
  },
  tabButton: {
    minHeight: 38,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: 'transparent',
    justifyContent: 'center',
  },
  tabButtonActive: {
    backgroundColor: EvoTheme.colors.ink,
  },
  tabLabel: {
    fontSize: 14.5,
    fontWeight: '500',
    color: EvoTheme.colors.secondary,
  },
  tabLabelActive: {
    fontWeight: '600',
    color: '#FFFFFF',
  },
  hairlineDivider: {
    height: 1,
    backgroundColor: EvoTheme.colors.line,
    marginHorizontal: 16,
    marginBottom: 8,
  },
  listWrap: {
    flex: 1,
    position: 'relative',
    overflow: 'hidden',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 44,
    gap: 12,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: '#1C1C1F',
  },
  emptySubtitle: {
    fontSize: 14,
    color: '#8E8E93',
    textAlign: 'center',
    maxWidth: 260,
  },
  taskCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: EvoTheme.colors.line,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  taskTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconTile: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: EvoTheme.colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  taskBody: {
    flex: 1,
  },
  taskTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: EvoTheme.colors.ink,
    marginBottom: 3,
  },
  taskSubtitle: {
    fontSize: 13,
    fontWeight: '500',
    color: EvoTheme.colors.secondary,
  },
  menuHit: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressSection: {
    marginTop: 12,
    gap: 6,
  },
  progressTrack: {
    height: 4,
    borderRadius: 2,
    backgroundColor: '#EFEFF1',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 2,
    backgroundColor: '#1C1C1F',
  },
  stepDetail: {
    fontSize: 12.5,
    fontWeight: '500',
    color: '#8E8E93',
  },
  bottomDock: {
    flexShrink: 0,
    backgroundColor: '#FFFFFF',
  },
  quickActionsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 6,
    gap: 10,
  },
  longTaskPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 38,
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: EvoTheme.colors.line,
  },
  longTaskPillText: {
    fontSize: 14,
    fontWeight: '600',
    color: EvoTheme.colors.ink,
  },
  newTaskPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 38,
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: EvoTheme.colors.ink,
  },
  newTaskPillText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  composerWrapper: {
    paddingHorizontal: 16,
    paddingTop: 4,
    backgroundColor: 'transparent',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  modalSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: 36,
    gap: 14,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1C1C1F',
  },
  modalClose: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalError: {
    fontSize: 13,
    fontWeight: '500',
    color: '#FF3B30',
    marginTop: 6,
  },
  modalInput: {
    height: 48,
    borderWidth: 1,
    borderColor: '#E5E5EA',
    borderRadius: 14,
    paddingHorizontal: 14,
    fontSize: 15,
    color: '#1C1C1F',
    backgroundColor: '#F9F9FB',
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },
  cancelBtn: {
    flex: 1,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#F2F2F4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1C1C1F',
  },
  createBtn: {
    flex: 1,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#202127',
    alignItems: 'center',
    justifyContent: 'center',
  },
  createBtnText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});
