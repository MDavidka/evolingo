import React, { useState } from 'react';
import {
  LayoutAnimation,
  Platform,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  UIManager,
  View,
  ViewStyle,
} from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { AgentEvent } from './types';
import { getAgentTheme, ThemeMode } from './theme';
import { WorkingStatus } from './WorkingStatus';
import { ThinkingBlock } from './ThinkingBlock';
import { SubagentRow } from './SubagentRow';
import { SkillRow } from './SkillRow';
import { EditBlock } from './EditBlock';
import { StepRow } from './StepRow';
import { ProblemNotice } from './ProblemNotice';
import { AssistantMessage } from './AssistantMessage';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

export interface AgentStreamProps {
  events: AgentEvent[];
  theme?: ThemeMode;
  isLive?: boolean;
  compactCompleted?: boolean;
  summaryDurationLabel?: string;
  onRetryProblem?: (eventId: string) => void;
  onCopyCode?: (code: string) => void;
  onCopyMessage?: (markdown: string) => void;
  onRegenerate?: () => void;
  style?: StyleProp<ViewStyle>;
}

const isWorkHistoryKind = (kind: AgentEvent['kind']) =>
  kind === 'working' ||
  kind === 'thinking' ||
  kind === 'step' ||
  kind === 'skill' ||
  kind === 'subagent';

const isCompletedRoutineStep = (ev: AgentEvent) =>
  (ev.kind === 'working' && ev.status === 'done') ||
  (ev.kind === 'thinking' && ev.status === 'done') ||
  (ev.kind === 'step' && ev.status === 'done');

/** Continuous composable agent stream with ChatGPT Codex compaction and zero-icon minimalism */
export const AgentStream: React.FC<AgentStreamProps> = React.memo(
  ({
    events,
    theme = 'light',
    isLive = false,
    compactCompleted = true,
    summaryDurationLabel,
    onRetryProblem,
    onCopyCode,
    onCopyMessage,
    onRegenerate,
    style,
  }) => {
    const t = getAgentTheme(theme);
    const reducedMotion = useReducedMotion();
    const [workExpanded, setWorkExpanded] = useState(false);
    const [liveOlderExpanded, setLiveOlderExpanded] = useState(false);

    const hasActiveWorkEvent = events.some(
      (ev) =>
        (ev.kind === 'working' && ev.status !== 'done') ||
        (ev.kind === 'thinking' && ev.status === 'active') ||
        (ev.kind === 'subagent' && ev.status === 'active') ||
        (ev.kind === 'skill' && ev.status === 'active') ||
        (ev.kind === 'edit' && ev.status === 'active') ||
        (ev.kind === 'step' && ev.status === 'active')
    );

    const renderEvent = (event: AgentEvent) => {
      switch (event.kind) {
        case 'working':
          return (
            <WorkingStatus
              key={event.id}
              status={event.status}
              label={event.label}
              durationLabel={event.durationLabel}
              theme={theme}
            />
          );
        case 'thinking':
          return (
            <ThinkingBlock
              key={event.id}
              status={event.status}
              content={event.content}
              durationLabel={event.durationLabel}
              theme={theme}
            />
          );
        case 'subagent':
          return (
            <SubagentRow
              key={event.id}
              name={event.name}
              detail={event.detail}
              color={event.color}
              status={event.status}
              theme={theme}
            />
          );
        case 'skill':
          return (
            <SkillRow
              key={event.id}
              name={event.name}
              status={event.status}
              theme={theme}
            />
          );
        case 'edit':
          return (
            <EditBlock
              key={event.id}
              fileName={event.fileName}
              status={event.status}
              additions={event.additions}
              deletions={event.deletions}
              diff={event.diff}
              theme={theme}
            />
          );
        case 'step':
          return (
            <StepRow
              key={event.id}
              status={event.status}
              label={event.label}
              doneLabel={event.doneLabel}
              detail={event.detail}
              output={event.output}
              durationLabel={event.durationLabel}
              theme={theme}
            />
          );
        case 'problem':
          return (
            <ProblemNotice
              key={event.id}
              message={event.message}
              details={event.details}
              onRetry={onRetryProblem ? () => onRetryProblem(event.id) : undefined}
              theme={theme}
            />
          );
        case 'message':
          return (
            <AssistantMessage
              key={event.id}
              markdown={event.markdown}
              status={event.status}
              theme={theme}
              showStreamingStatus={!hasActiveWorkEvent}
              onCopyCode={onCopyCode}
              onCopyMessage={onCopyMessage}
              onRegenerate={onRegenerate}
            />
          );
      }
    };

    const toggleWork = () => {
      if (Platform.OS !== 'web' && !reducedMotion) {
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      }
      setWorkExpanded((v) => !v);
    };

    const toggleLiveOlder = () => {
      if (Platform.OS !== 'web' && !reducedMotion) {
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      }
      setLiveOlderExpanded((v) => !v);
    };

    // Completed turn compaction: collapse 2+ routine/work steps into one calm summary row.
    if (!isLive && compactCompleted) {
      const workEvents = events.filter((ev) => isWorkHistoryKind(ev.kind));
      const surfaceEvents = events.filter((ev) => !isWorkHistoryKind(ev.kind));

      if (workEvents.length === 0) {
        return <View style={[styles.container, style]}>{surfaceEvents.map(renderEvent)}</View>;
      }

      if (workEvents.length === 1) {
        return <View style={[styles.container, style]}>{events.map(renderEvent)}</View>;
      }

      const summaryTitle = summaryDurationLabel
        ? `Worked for ${summaryDurationLabel} · ${workEvents.length} steps`
        : `Worked · ${workEvents.length} steps`;

      return (
        <View style={[styles.container, style]}>
          <View style={styles.compactBlock}>
            <Pressable
              onPress={toggleWork}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              accessibilityRole="button"
              accessibilityState={{ expanded: workExpanded }}
              accessibilityLabel={`${summaryTitle}, ${workExpanded ? 'hide details' : 'show details'}`}
              style={({ pressed }) => [styles.compactTrigger, pressed && styles.pressed]}
            >
              <Text style={[styles.compactTitle, { color: t.muted }]} numberOfLines={1}>
                {summaryTitle}
              </Text>
              <Text style={[styles.compactToggle, { color: t.subtle }]}>
                {workExpanded ? 'Hide' : 'Details'}
              </Text>
            </Pressable>

            {workExpanded ? (
              <View style={[styles.expandedWorkList, { borderLeftColor: t.border }]}>
                {workEvents.map(renderEvent)}
              </View>
            ) : null}
          </View>

          {surfaceEvents.map(renderEvent)}
        </View>
      );
    }

    // Live turn compaction: keep active steps, edits, skills, subagents, problems,
    // the most recent completed routine step, and the live message surfaced;
    // fold 3+ older completed routine steps into one clean toggle row.
    if (isLive && compactCompleted) {
      const completedRoutineIds = events.filter(isCompletedRoutineStep).map((ev) => ev.id);
      if (completedRoutineIds.length >= 4) {
        const olderIds = new Set(completedRoutineIds.slice(0, -1));
        const olderEvents = events.filter((ev) => olderIds.has(ev.id));
        let placedOlderRow = false;

        return (
          <View style={[styles.container, style]}>
            {events.map((ev) => {
              if (!olderIds.has(ev.id)) {
                return renderEvent(ev);
              }
              if (placedOlderRow) return null;
              placedOlderRow = true;
              const label = `Completed ${olderEvents.length} steps`;
              return (
                <View key="live-older-steps" style={styles.compactBlock}>
                  <Pressable
                    onPress={toggleLiveOlder}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    accessibilityRole="button"
                    accessibilityState={{ expanded: liveOlderExpanded }}
                    accessibilityLabel={`${label}, ${liveOlderExpanded ? 'hide' : 'show'}`}
                    style={({ pressed }) => [styles.compactTrigger, pressed && styles.pressed]}
                  >
                    <Text style={[styles.compactTitle, { color: t.muted }]} numberOfLines={1}>
                      {label}
                    </Text>
                    <Text style={[styles.compactToggle, { color: t.subtle }]}>
                      {liveOlderExpanded ? 'Hide' : 'Details'}
                    </Text>
                  </Pressable>
                  {liveOlderExpanded ? (
                    <View style={[styles.expandedWorkList, { borderLeftColor: t.border }]}>
                      {olderEvents.map(renderEvent)}
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>
        );
      }
    }

    return <View style={[styles.container, style]}>{events.map(renderEvent)}</View>;
  }
);

AgentStream.displayName = 'AgentStream';

const styles = StyleSheet.create({
  container: { width: '100%', gap: 10 },
  compactBlock: { width: '100%' },
  compactTrigger: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  pressed: { opacity: 0.6 },
  compactTitle: {
    fontSize: 14.5,
    lineHeight: 21,
    fontWeight: '500',
    letterSpacing: -0.15,
    fontVariant: ['tabular-nums'],
    flexShrink: 1,
  },
  compactToggle: {
    fontSize: 12,
    fontWeight: '500',
    flexShrink: 0,
  },
  expandedWorkList: {
    marginTop: 6,
    paddingLeft: 10,
    borderLeftWidth: 1.5,
    gap: 8,
  },
});
