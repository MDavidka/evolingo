import AsyncStorage from '@react-native-async-storage/async-storage';
import * as DocumentPicker from '../native/documentPicker';
import { Image as ExpoImage } from 'react-native';
import * as ImagePicker from '../native/imagePicker';
import { FlashList } from '@shopify/flash-list';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  KeyboardAvoidingView,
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
import {
  ARLEN_ICON_STROKE,
  ArlenCheckIcon,
  ArlenChevronRightIcon,
  ArlenCloseIcon,
  ArlenCloudIcon,
  ArlenFilesIcon,
  ArlenFolderIcon,
  ArlenGridIcon,
  ArlenListIcon,
  ArlenMoreIcon,
  ArlenNoteIcon,
  ArlenPlusIcon,
  ArlenScanIcon,
  ArlenTrashIcon,
} from '../components/ArlenIcons';
import { ArlenSwitch } from '../components/ArlenSwitch';
import { EdgeBlurFade } from '../components/EdgeBlurFade';
import { showActions } from '../components/action-sheet';
import { EvolingoHeader } from '../components/EvolingoHeader';
import { LiquidGlassSearchField } from '../components/LiquidGlassSearchField';
import { Colors, EvoTheme, Layout, Radii, Typography } from '../theme/tokens';

export interface LibraryItem {
  id: string;
  title: string;
  subtitle: string;
  kind: 'folder' | 'file' | 'note';
  parentId: string | null;
  content?: string;
  starred?: boolean;
  offline?: boolean;
  lastOpenedAt?: number;
  sizeMB?: number;
  projectTag?: string;
}

interface LibraryScreenProps {
  onOpenSidebar: () => void;
  onOpenProfile?: () => void;
  isSidebarOpen?: boolean;
  items: LibraryItem[];
  onAddItem: (item: Omit<LibraryItem, 'id'>) => void;
  onDeleteItem: (id: string) => void;
  onUpdateItem?: (id: string, content: string) => void;
  onMutateItem?: (id: string, patch: Partial<LibraryItem>) => void;
  onAskAI?: (prompt: string) => void;
  titleOverride?: string;
  resetToken?: number;
}

export const LIB_LANG_KEY = 'evolingo_lang';
const STRINGS = {
  en: { search: 'Search files and folders', myFiles: 'My Files', new: 'New', storage: 'Storage', items: 'items' },
  hu: { search: 'Fájlok és mappák keresése', myFiles: 'Saját fájlok', new: 'Új', storage: 'Tárhely', items: 'elem' },
  ro: { search: 'Caută fișiere și foldere', myFiles: 'Fișierele mele', new: 'Nou', storage: 'Stocare', items: 'elemente' },
} as const;
type Lang = keyof typeof STRINGS;
const PROJECT_TAGS = ['Arlen iOS 2.0 Redesign', 'Erasmus+ Grant Materials', 'Advanced Biology Exam Review'];
const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'pdf', label: 'PDF' },
  { id: 'notes', label: 'Notes' },
  { id: 'images', label: 'Images' },
  { id: 'code', label: 'Code' },
  { id: 'audio', label: 'Audio' },
  { id: 'recent', label: 'Recent' },
  { id: 'starred', label: 'Starred' },
  { id: 'large', label: 'Large Files' },
  { id: 'unsorted', label: 'Unsorted' },
  { id: 'trash', label: 'Recently Deleted' },
] as const;
type FileFilter = (typeof FILTERS)[number]['id'];
const extOf = (title: string) => {
  const m = title.toLowerCase().match(/\.([a-z0-9]+)(?:\s|$)/);
  return m?.[1] ?? '';
};
const isImage = (item: LibraryItem) => ['png', 'jpg', 'jpeg', 'heic', 'gif', 'webp'].includes(extOf(item.title)) || item.subtitle.startsWith('Image');
const isCode = (item: LibraryItem) => ['ts', 'tsx', 'js', 'jsx', 'swift', 'py', 'json', 'md'].includes(extOf(item.title));
const isAudio = (item: LibraryItem) => ['m4a', 'mp3', 'wav'].includes(extOf(item.title)) || item.subtitle.startsWith('Audio');
const matchesFilter = (item: LibraryItem, filter: FileFilter) => {
  switch (filter) {
    case 'all':
    case 'recent':
      return true;
    case 'pdf':
      return extOf(item.title) === 'pdf' || item.subtitle.startsWith('PDF');
    case 'notes':
      return item.kind === 'note';
    case 'images':
      return isImage(item);
    case 'code':
      return isCode(item);
    case 'audio':
      return isAudio(item);
    case 'starred':
      return !!item.starred;
    case 'large':
      return (item.sizeMB ?? 0) >= 2 || item.subtitle.includes('2,4 MB') || item.subtitle.includes('2.4 MB');
    case 'unsorted':
      return item.parentId === null && item.kind !== 'folder';
    case 'trash':
      return false;
  }
};

export const LibraryScreen: React.FC<LibraryScreenProps> = ({
  onOpenSidebar,
  onOpenProfile,
  isSidebarOpen = false,
  items,
  onAddItem,
  onDeleteItem,
  onUpdateItem,
  onMutateItem,
  onAskAI,
  titleOverride,
  resetToken,
}) => {
  const insets = useSafeAreaInsets();
  const [lang, setLang] = useState<Lang>('en');
  const t = STRINGS[lang];
  const [searchQuery, setSearchQuery] = useState('');
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [newSheetOpen, setNewSheetOpen] = useState(false);
  const [newKind, setNewKind] = useState<'folder' | 'note' | 'file'>('folder');
  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');
  const [webUrl, setWebUrl] = useState('');
  const [selectedItem, setSelectedItem] = useState<LibraryItem | null>(null);
  const [actionMenuItem, setActionMenuItem] = useState<LibraryItem | null>(null);
  const [filter, setFilter] = useState<FileFilter>('all');
  const [trash, setTrash] = useState<LibraryItem[]>([]);
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [storageOpen, setStorageOpen] = useState(false);
  const [renameDraft, setRenameDraft] = useState('');
  const [moveOpenItem, setMoveOpenItem] = useState<LibraryItem | null>(null);
  const [syncConnectors, setSyncConnectors] = useState<Record<string, boolean>>({ 'iCloud Drive': false, 'Google Drive': true });

  useEffect(() => {
    if (resetToken) {
      setCurrentFolderId(null);
      setSelectMode(false);
      setSelectedIds([]);
    }
  }, [resetToken]);

  useEffect(() => {
    AsyncStorage.getItem(LIB_LANG_KEY).then((raw) => {
      if (raw === 'hu' || raw === 'ro' || raw === 'en') setLang(raw);
    }).catch(() => {});
    AsyncStorage.getItem('evolingo_sync_connectors').then((raw) => {
      if (raw) { try { setSyncConnectors(JSON.parse(raw)); } catch {} }
    }).catch(() => {});
  }, []);

  const mutate = (id: string, patch: Partial<LibraryItem>) => {
    if (onMutateItem) onMutateItem(id, patch);
    else if (patch.content !== undefined) onUpdateItem?.(id, patch.content);
  };

  const currentFolder = useMemo(
    () => items.find((item) => item.id === currentFolderId) || null,
    [items, currentFolderId]
  );

  const breadcrumbs = useMemo(() => {
    const crumbs: LibraryItem[] = [];
    let cursor: LibraryItem | null = currentFolder;
    const guard = new Set<string>();
    while (cursor && !guard.has(cursor.id)) {
      guard.add(cursor.id);
      crumbs.unshift(cursor);
      cursor = items.find((i) => i.id === cursor?.parentId) || null;
    }
    return crumbs;
  }, [currentFolder, items]);

  const visibleItems = useMemo(() => {
    if (filter === 'trash') return trash;
    const q = searchQuery.trim().toLowerCase();
    let list = items.filter((item) => {
      if (q) {
        const hit =
          item.title.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q) ||
          (item.content ?? '').toLowerCase().includes(q);
        return hit && (filter === 'all' || matchesFilter(item, filter));
      }
      if (!matchesFilter(item, filter)) return false;
      return filter === 'all' || filter === 'recent' || filter === 'starred' || filter === 'large' || filter === 'unsorted'
        ? true
        : item.parentId === currentFolderId;
    });
    if (filter === 'recent') {
      list = [...list].sort((a, b) => (b.lastOpenedAt ?? 0) - (a.lastOpenedAt ?? 0));
    }
    return list;
  }, [items, searchQuery, currentFolderId, filter, trash]);

  const softDelete = (item: LibraryItem) => {
    setTrash((prev) => [...prev, item]);
    onDeleteItem(item.id);
  };

  const restoreItem = (item: LibraryItem) => {
    const { id: _id, ...rest } = item;
    onAddItem(rest);
    setTrash((prev) => prev.filter((x) => x.id !== item.id));
  };

  const handleCreate = () => {
    const trimmed = newTitle.trim();
    if (!trimmed) return;
    const defaultSubtitle =
      newKind === 'folder'
        ? `0 ${t.items}`
        : newKind === 'file'
        ? 'PDF · 1.1 MB'
        : 'Note';

    onAddItem({
      title: trimmed,
      subtitle: defaultSubtitle,
      kind: newKind,
      parentId: currentFolderId,
      content: newContent.trim() || undefined,
      lastOpenedAt: Date.now(),
    });
    setNewTitle('');
    setNewContent('');
    setNewSheetOpen(false);
  };

  const importFromPicker = async (mode: 'scan' | 'photo' | 'file') => {
    try {
      if (mode === 'file') {
        const res = await DocumentPicker.getDocumentAsync({ multiple: true });
        if (res.canceled) return;
        res.assets.forEach((a) =>
          onAddItem({
            title: a.name,
            subtitle: `File · ${Math.max(0.1, (a.size ?? 0) / 1048576).toFixed(1)} MB`,
            kind: 'file',
            parentId: currentFolderId,
            content: a.name,
            sizeMB: Math.max(0.1, (a.size ?? 0) / 1048576),
            lastOpenedAt: Date.now(),
          })
        );
      } else {
        if (mode === 'scan' && Platform.OS !== 'web') {
          let permission = await ImagePicker.getCameraPermissionsAsync();
          if (!permission.granted) {
            permission = await ImagePicker.requestCameraPermissionsAsync();
          }
          if (!permission.granted) return;
        }
        const res =
          mode === 'scan'
            ? await ImagePicker.launchCameraAsync({ quality: 0.7 })
            : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
        if (res.canceled) return;
        const name = res.assets[0].fileName ?? `${mode === 'scan' ? 'Scan' : 'Photo'}-${Date.now()}.jpg`;
        onAddItem({
          title: name,
          subtitle: mode === 'scan' ? 'Scan · Indexed' : 'Image · Indexed',
          kind: 'file',
          parentId: currentFolderId,
          content: `${name} — captured ${mode === 'scan' ? 'scan' : 'photo'}, text indexed for search.`,
          lastOpenedAt: Date.now(),
        });
      }
      setNewSheetOpen(false);
    } catch {
      // Picker unavailable on this platform; leave Files unchanged.
    }
  };

  const saveWebPage = () => {
    const url = webUrl.trim();
    if (!url) return;
    onAddItem({
      title: url.replace(/^https?:\/\//, '').slice(0, 42),
      subtitle: 'Web page',
      kind: 'file',
      parentId: currentFolderId,
      content: url,
      lastOpenedAt: Date.now(),
    });
    setWebUrl('');
    setNewSheetOpen(false);
  };

  const openItem = React.useCallback((item: LibraryItem) => {
    if (selectMode) {
      setSelectedIds((prev) => (prev.includes(item.id) ? prev.filter((x) => x !== item.id) : [...prev, item.id]));
      return;
    }
    if (filter === 'trash') return;
    mutate(item.id, { lastOpenedAt: Date.now() });
    if (item.kind === 'folder') setCurrentFolderId(item.id);
    else setSelectedItem(item);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectMode, filter]);

  const startSelect = (item: LibraryItem) => {
    setSelectMode(true);
    setSelectedIds([item.id]);
  };

  const headerMenu = () => {
    showActions('Files', undefined, [
      { text: 'Storage Breakdown', onPress: () => setStorageOpen(true) },
      { text: 'Recently Deleted', onPress: () => setFilter('trash') },
      { text: 'Select Multiple', onPress: () => { setSelectMode(true); setSelectedIds([]); } },
      { text: 'New Folder', onPress: () => { setNewKind('folder'); setNewSheetOpen(true); } },
      { text: 'Cancel', style: 'cancel' as const },
    ]);
  };

  return (
    <View style={[styles.container, { paddingTop: Math.max(insets.top, 12) }]}>
      {/* Unified App Header (with back navigation when inside a folder) */}
      <EvolingoHeader
        title={currentFolder ? currentFolder.title : 'Files'}
        onOpenSidebar={onOpenSidebar}
        onOpenProfile={onOpenProfile}
        isSidebarOpen={isSidebarOpen}
        showBackButton={currentFolderId !== null}
        onBack={() => setCurrentFolderId(currentFolder?.parentId ?? null)}
        onAdd={() => setNewSheetOpen(true)}
        onMorePress={headerMenu}
      />

      {/* Top Search Field */}
      <View style={styles.searchContainer}>
        <LiquidGlassSearchField
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder={t.search}
        />
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}
        style={styles.filterScroll}
        keyboardShouldPersistTaps="handled"
      >
        {FILTERS.map((f) => {
          const active = filter === f.id;
          return (
            <Pressable
              key={f.id}
              onPress={() => setFilter(f.id)}
              style={[styles.filterPill, active && styles.filterPillActive]}
              accessibilityRole="button"
              accessibilityLabel={`${f.label} filter`}
              accessibilityState={{ selected: active }}
            >
              <Text style={[styles.filterPillText, active && styles.filterPillTextActive]}>{f.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {breadcrumbs.length > 0 && (
        <View style={styles.breadcrumbs}>
          <Pressable onPress={() => setCurrentFolderId(null)} hitSlop={8} accessibilityRole="button" accessibilityLabel="Go to Files root">
            <Text style={styles.crumbText}>{t.myFiles}</Text>
          </Pressable>
          {breadcrumbs.map((crumb) => (
            <View key={crumb.id} style={styles.crumbItem}>
              <ArlenChevronRightIcon size={13} color={Colors.textSecondary} strokeWidth={ARLEN_ICON_STROKE} />
              <Pressable onPress={() => setCurrentFolderId(crumb.id)} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Go to ${crumb.title}`}>
                <Text style={styles.crumbText} numberOfLines={1}>{crumb.title}</Text>
              </Pressable>
            </View>
          ))}
        </View>
      )}

      {/* Section Header Row */}
      <View style={styles.sectionToolbar}>
        <Text style={styles.sectionTitle} maxFontSizeMultiplier={1.2}>
          {filter === 'trash' ? 'Recently Deleted' : currentFolder ? currentFolder.title : titleOverride ?? t.myFiles}
        </Text>

        <View style={styles.toolbarActions}>
          <Pressable
            onPress={() => setViewMode((v) => (v === 'list' ? 'grid' : 'list'))}
            accessibilityRole="button"
            accessibilityLabel={viewMode === 'list' ? 'Grid view' : 'List view'}
            style={({ pressed }) => [
              styles.viewToggleButton,
              pressed && styles.pressed,
            ]}
          >
            {viewMode === 'list' ? (
              <ArlenGridIcon size={20} color={Colors.textSecondary} strokeWidth={ARLEN_ICON_STROKE} />
            ) : (
              <ArlenListIcon size={20} color={Colors.textSecondary} strokeWidth={ARLEN_ICON_STROKE} />
            )}
          </Pressable>

          <Pressable
            onPress={() => setNewSheetOpen(true)}
            accessibilityRole="button"
            accessibilityLabel="Create new item"
            style={({ pressed }) => [styles.newPillButton, pressed && styles.pressed]}
          >
            <ArlenPlusIcon size={16} color={Colors.textPrimary} strokeWidth={ARLEN_ICON_STROKE} />
            <Text style={styles.newPillText} maxFontSizeMultiplier={1.15}>
              {t.new}
            </Text>
          </Pressable>
        </View>
      </View>

      {/* File & Folder List / Grid */}
      <View style={styles.listScrollWrap}>
        <FlashList
          key={viewMode}
          data={visibleItems}
          numColumns={viewMode === 'grid' ? 2 : 1}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          keyboardShouldPersistTaps="handled"
          bounces
          directionalLockEnabled
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => (
            <LibraryRow
              item={item}
              viewMode={viewMode}
              selecting={selectMode}
              selected={selectedIds.includes(item.id)}
              onOpen={filter === 'trash' ? () => restoreItem(item) : openItem}
              onMenu={(it) => { setRenameDraft(it.title); setActionMenuItem(it); }}
              onLongPress={filter === 'trash' ? undefined : startSelect}
            />
          )}
          ListEmptyComponent={<View style={styles.emptyState}>
              <Text style={styles.emptyStateTitle}>
                {filter === 'trash' ? 'Nothing deleted recently' : 'Nothing here yet'}
              </Text>
              <Text style={styles.emptyStateSubtitle}>
                {filter === 'trash'
                  ? 'Deleted items stay here for 30 days before permanent removal.'
                  : `Tap “+ ${t.new}” to create a folder or note.`}
              </Text>
              {filter === 'trash' && (
                <Text style={styles.emptyStateSubtitle}>Tap an item in Recently Deleted to restore it.</Text>
              )}
            </View>}
        />
        <EdgeBlurFade edge="bottom" height={28} tint="#FFFFFF" intensity={20} />
      </View>

      {selectMode && (
        <View style={[styles.selectBar, { paddingBottom: Math.max(insets.bottom, 8) + 8 }]}>
          <Text style={styles.selectBarText}>{selectedIds.length} selected</Text>
          <Pressable
            onPress={() => {
              selectedIds.forEach((id) => mutate(id, { starred: true }));
              setSelectMode(false);
              setSelectedIds([]);
            }}
            style={styles.selectBtn}
            accessibilityRole="button"
            accessibilityLabel="Star selected items"
          >
            <Text style={styles.selectBtnText}>Star</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              visibleItems
                .filter((i) => selectedIds.includes(i.id))
                .forEach((i) => softDelete(i));
              setSelectMode(false);
              setSelectedIds([]);
            }}
            style={styles.selectBtn}
            accessibilityRole="button"
            accessibilityLabel="Delete selected items"
          >
            <Text style={[styles.selectBtnText, { color: '#D92D20' }]}>Delete</Text>
          </Pressable>
          <Pressable
            onPress={() => { setSelectMode(false); setSelectedIds([]); }}
            style={styles.selectBtn}
            accessibilityRole="button"
            accessibilityLabel="Cancel selection"
          >
            <Text style={styles.selectBtnText}>Done</Text>
          </Pressable>
        </View>
      )}

      {/* Bottom Storage Meter */}
      <Pressable
        onPress={() => setStorageOpen(true)}
        style={[
          styles.storageFooter,
          { paddingBottom: 10 },
        ]}
        accessibilityRole="button"
        accessibilityLabel="Open storage breakdown"
      >
        <View style={styles.storageLabelRow}>
          <View style={styles.storageLeftLabel}>
            <ArlenCloudIcon size={16} color={Colors.textSecondary} strokeWidth={ARLEN_ICON_STROKE} />
            <Text style={styles.storageLabelText} maxFontSizeMultiplier={1.15}>
              {t.storage}
            </Text>
          </View>
          <Text style={styles.storageValueText} maxFontSizeMultiplier={1.15}>
            1.2 GB / 5 GB
          </Text>
        </View>
        <View style={styles.storageTrack}>
          <View style={[styles.storageFill, { width: '24%' }]} />
        </View>
      </Pressable>

      {/* Create Item Modal */}
      <Modal
        visible={newSheetOpen}
        presentationStyle={Platform.OS === 'ios' ? 'pageSheet' : 'fullScreen'}
        animationType="slide"
        onRequestClose={() => setNewSheetOpen(false)}
      >
        <KeyboardAvoidingView style={styles.modalBackdrop} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>New Item</Text>
              <Pressable
                onPress={() => setNewSheetOpen(false)}
                style={styles.closeButton}
                accessibilityLabel="Close new item"
              >
                <ArlenCloseIcon size={20} color={Colors.textSecondary} strokeWidth={ARLEN_ICON_STROKE} />
              </Pressable>
            </View>

            <View style={styles.createOptions}>
              <Pressable onPress={() => void importFromPicker('scan')} style={styles.createOption} accessibilityRole="button" accessibilityLabel="Scan document">
                <ArlenScanIcon size={19} color={Colors.textPrimary} strokeWidth={ARLEN_ICON_STROKE} />
                <Text style={styles.createOptionText}>Scan Document</Text>
              </Pressable>
              <Pressable onPress={() => void importFromPicker('file')} style={styles.createOption} accessibilityRole="button" accessibilityLabel="Import file">
                <ArlenFilesIcon size={19} color={Colors.textPrimary} strokeWidth={ARLEN_ICON_STROKE} />
                <Text style={styles.createOptionText}>Import File</Text>
              </Pressable>
              <Pressable onPress={() => void importFromPicker('photo')} style={styles.createOption} accessibilityRole="button" accessibilityLabel="Import photo">
                <ArlenNoteIcon size={19} color={Colors.textPrimary} strokeWidth={ARLEN_ICON_STROKE} />
                <Text style={styles.createOptionText}>Import Photo</Text>
              </Pressable>
            </View>
            <View style={styles.kindTabs}>
              {(
                [
                  { id: 'folder', label: 'Folder' },
                  { id: 'note', label: 'Note' },
                  { id: 'file', label: 'Document' },
                ] as const
              ).map((k) => {
                const active = newKind === k.id;
                return (
                  <Pressable
                    key={k.id}
                    onPress={() => setNewKind(k.id)}
                    style={[styles.kindTab, active && styles.kindTabActive]}
                    accessibilityRole="button"
                    accessibilityLabel={k.label}
                    accessibilityState={{ selected: active }}
                  >
                    <Text
                      style={[
                        styles.kindTabText,
                        active && styles.kindTabTextActive,
                      ]}
                    >
                      {k.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <TextInput
              style={styles.modalInput}
              value={newTitle}
              onChangeText={setNewTitle}
              placeholder={
                newKind === 'folder'
                  ? 'Folder name (e.g. Physics)'
                  : newKind === 'note'
                  ? 'Note title'
                  : 'File name (e.g. Notes.pdf)'
              }
              placeholderTextColor={Colors.textMuted}
              accessibilityLabel="New item title"
            />

            {newKind !== 'folder' && (
              <TextInput
                style={[styles.modalInput, styles.modalTextarea]}
                value={newContent}
                onChangeText={setNewContent}
                placeholder="Content or short description..."
                placeholderTextColor={Colors.textMuted}
                multiline
                accessibilityLabel="New item content"
              />
            )}

            <Pressable onPress={handleCreate} style={styles.primaryModalBtn} accessibilityRole="button" accessibilityLabel="Create item">
              <Text style={styles.primaryModalBtnText}>Create</Text>
            </Pressable>

            <Text style={styles.modalSectionLabel}>Save web page</Text>
            <View style={styles.webRow}>
              <TextInput
                style={[styles.modalInput, styles.webInput]}
                value={webUrl}
                onChangeText={setWebUrl}
                placeholder="https://…"
                placeholderTextColor={Colors.textMuted}
                autoCapitalize="none"
                accessibilityLabel="Web page URL"
              />
              <Pressable onPress={saveWebPage} style={styles.webSaveBtn} accessibilityRole="button" accessibilityLabel="Save web page">
                <Text style={styles.webSaveBtnText}>Save</Text>
              </Pressable>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>

      {/* File / Note Viewer Modal */}
      <Modal
        visible={selectedItem !== null}
        presentationStyle={Platform.OS === 'ios' ? 'pageSheet' : 'fullScreen'}
        animationType="slide"
        onRequestClose={() => setSelectedItem(null)}
      >
        <KeyboardAvoidingView style={styles.modalBackdrop} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle} numberOfLines={1}>
                {selectedItem?.title}
              </Text>
              <Pressable
                onPress={() => setSelectedItem(null)}
                style={styles.closeButton}
                accessibilityRole="button"
                accessibilityLabel="Close viewer"
              >
                <ArlenCloseIcon size={20} color={Colors.textSecondary} strokeWidth={ARLEN_ICON_STROKE} />
              </Pressable>
            </View>
            <Text style={styles.previewSubtitle}>{selectedItem?.subtitle}</Text>
            <View style={styles.infoCard}>
              <Text style={styles.infoLine}>
                Type: {extOf(selectedItem?.title ?? '') ? `.${extOf(selectedItem?.title ?? '')}` : selectedItem?.kind}
                {selectedItem?.sizeMB ? ` · ${selectedItem.sizeMB.toFixed(1)} MB` : ''}
                {' · Indexed for search'}
              </Text>
              <Text style={styles.infoLine}>
                Summary: {selectedItem?.title} — {(selectedItem?.content ?? '').slice(0, 80) || 'No preview text yet.'}
              </Text>
              <View style={styles.infoToggleRow}>
                <Text style={styles.infoToggleLabel}>Available Offline</Text>
                <ArlenSwitch
                  value={!!selectedItem?.offline}
                  onValueChange={(v) => {
                    if (selectedItem) {
                      setSelectedItem({ ...selectedItem, offline: v });
                      mutate(selectedItem.id, { offline: v });
                    }
                  }}
                  accessibilityLabel="Available offline"
                />
              </View>
              <View style={styles.infoToggleRow}>
                <Text style={styles.infoToggleLabel}>Starred</Text>
                <ArlenSwitch
                  value={!!selectedItem?.starred}
                  onValueChange={(v) => {
                    if (selectedItem) {
                      setSelectedItem({ ...selectedItem, starred: v });
                      mutate(selectedItem.id, { starred: v });
                    }
                  }}
                  accessibilityLabel="Starred"
                />
              </View>
            </View>
            <TextInput
              style={[styles.modalInput, styles.modalTextarea]}
              value={
                selectedItem?.content ??
                `${selectedItem?.title ?? ''} — synced Arlen document.`
              }
              onChangeText={(txt) => {
                if (selectedItem) {
                  setSelectedItem({ ...selectedItem, content: txt });
                  onUpdateItem?.(selectedItem.id, txt);
                }
              }}
              multiline
              accessibilityLabel="Document content"
            />
            <Pressable
              onPress={() => {
                const item = selectedItem;
                setSelectedItem(null);
                if (item) onAskAI?.(`About “${item.title}”: `);
              }}
              style={[styles.primaryModalBtn, styles.askAiBtn]}
              accessibilityRole="button"
              accessibilityLabel="Ask AI about this document"
            >
              <Text style={[styles.primaryModalBtnText, styles.askAiBtnText]}>Ask AI</Text>
            </Pressable>
            <Pressable
              onPress={() => setSelectedItem(null)}
              style={styles.primaryModalBtn}
              accessibilityRole="button"
              accessibilityLabel="Done"
            >
              <Text style={styles.primaryModalBtnText}>Done</Text>
            </Pressable>
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>

      {/* Item Action Sheet */}
      <Modal
        visible={actionMenuItem !== null}
        presentationStyle={Platform.OS === 'ios' ? 'pageSheet' : 'fullScreen'}
        animationType="slide"
        onRequestClose={() => setActionMenuItem(null)}
      >
        <KeyboardAvoidingView style={styles.modalBackdrop} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle} numberOfLines={1}>
                {actionMenuItem?.title}
              </Text>
              <Pressable
                onPress={() => setActionMenuItem(null)}
                style={styles.closeButton}
                accessibilityRole="button"
                accessibilityLabel="Close actions"
              >
                <ArlenCloseIcon size={20} color={Colors.textSecondary} strokeWidth={ARLEN_ICON_STROKE} />
              </Pressable>
            </View>

            <TextInput
              style={styles.modalInput}
              value={renameDraft}
              onChangeText={setRenameDraft}
              placeholder="Name"
              placeholderTextColor={Colors.textMuted}
              accessibilityLabel="Rename item"
            />
            <View style={styles.actionGrid}>
              <Pressable
                onPress={() => {
                  if (actionMenuItem && renameDraft.trim()) mutate(actionMenuItem.id, { title: renameDraft.trim() });
                  setActionMenuItem(null);
                }}
                style={styles.actionBtn}
                accessibilityRole="button"
                accessibilityLabel="Save name"
              >
                <Text style={styles.actionBtnText}>Rename</Text>
              </Pressable>
              <Pressable
                onPress={() => { const it = actionMenuItem; setActionMenuItem(null); if (it) setMoveOpenItem(it); }}
                style={styles.actionBtn}
                accessibilityRole="button"
                accessibilityLabel="Move to folder"
              >
                <Text style={styles.actionBtnText}>Move</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  const it = actionMenuItem;
                  setActionMenuItem(null);
                  if (!it) return;
                  showActions('Add to Project', it.title, [
                    ...PROJECT_TAGS.map((name) => ({
                      text: name,
                      onPress: () => mutate(it.id, { projectTag: name }),
                    })),
                    { text: 'Cancel', style: 'cancel' as const },
                  ]);
                }}
                style={styles.actionBtn}
                accessibilityRole="button"
                accessibilityLabel="Add to project"
              >
                <Text style={styles.actionBtnText}>Add to Project</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  const it = actionMenuItem;
                  setActionMenuItem(null);
                  if (it) onAskAI?.(`About “${it.title}”: `);
                }}
                style={styles.actionBtn}
                accessibilityRole="button"
                accessibilityLabel="Start chat about this item"
              >
                <Text style={styles.actionBtnText}>Start Chat</Text>
              </Pressable>
              <Pressable
                onPress={async () => {
                  const it = actionMenuItem;
                  setActionMenuItem(null);
                  if (!it) return;
                  try { await Share.share({ message: `${it.title}\n${it.content ?? it.subtitle}` }); } catch {}
                }}
                style={styles.actionBtn}
                accessibilityRole="button"
                accessibilityLabel="Share item"
              >
                <Text style={styles.actionBtnText}>Share</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  const it = actionMenuItem;
                  setActionMenuItem(null);
                  if (!it) return;
                  const { id: _id, ...rest } = it;
                  onAddItem({ ...rest, title: `${it.title} copy` });
                }}
                style={styles.actionBtn}
                accessibilityRole="button"
                accessibilityLabel="Duplicate item"
              >
                <Text style={styles.actionBtnText}>Duplicate</Text>
              </Pressable>
              <Pressable
                onPress={() => { if (actionMenuItem) mutate(actionMenuItem.id, { starred: !actionMenuItem.starred }); }}
                style={styles.actionBtn}
                accessibilityRole="button"
                accessibilityLabel="Toggle star"
              >
                <Text style={styles.actionBtnText}>{actionMenuItem?.starred ? 'Unstar' : 'Star'}</Text>
              </Pressable>
              <Pressable
                onPress={() => { if (actionMenuItem) mutate(actionMenuItem.id, { offline: !actionMenuItem.offline }); }}
                style={styles.actionBtn}
                accessibilityRole="button"
                accessibilityLabel="Toggle available offline"
              >
                <Text style={styles.actionBtnText}>{actionMenuItem?.offline ? 'Offline On' : 'Make Offline'}</Text>
              </Pressable>
            </View>

            <Pressable
              onPress={() => {
                if (actionMenuItem) {
                  softDelete(actionMenuItem);
                  setActionMenuItem(null);
                }
              }}
              style={styles.dangerBtn}
              accessibilityRole="button"
              accessibilityLabel="Delete item"
            >
              <ArlenTrashIcon size={18} color={EvoTheme.colors.danger} strokeWidth={ARLEN_ICON_STROKE} />
              <Text style={styles.dangerBtnText}>Delete Item</Text>
            </Pressable>
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>

      {/* Storage Breakdown Modal */}
      <Modal
        visible={storageOpen}
        presentationStyle={Platform.OS === 'ios' ? 'pageSheet' : 'fullScreen'}
        animationType="slide"
        onRequestClose={() => setStorageOpen(false)}
      >
        <KeyboardAvoidingView style={styles.modalBackdrop} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Storage</Text>
              <Pressable onPress={() => setStorageOpen(false)} style={styles.closeButton} accessibilityLabel="Close storage">
                <ArlenCloseIcon size={20} color={Colors.textSecondary} strokeWidth={ARLEN_ICON_STROKE} />
              </Pressable>
            </View>
            <Text style={styles.previewSubtitle}>1.2 GB of 5 GB · {items.length} items · {trash.length} in Recently Deleted</Text>
            {[
              { label: 'Documents', value: `${items.filter((i) => i.kind === 'file').length} files` },
              { label: 'Notes', value: `${items.filter((i) => i.kind === 'note').length} notes` },
              { label: 'Offline Cache', value: `${items.filter((i) => i.offline).length} available offline` },
              { label: 'Trash', value: `${trash.length} items` },
            ].map((row) => (
              <View key={row.label} style={styles.storageRow}>
                <Text style={styles.storageRowLabel}>{row.label}</Text>
                <Text style={styles.storageRowValue}>{row.value}</Text>
              </View>
            ))}
            <Text style={styles.modalSectionLabel}>Sync connectors</Text>
            {Object.entries(syncConnectors).map(([name, on]) => (
              <View key={name} style={styles.infoToggleRow}>
                <Text style={styles.infoToggleLabel}>{name}{on ? ' · Connected' : ''}</Text>
                <ArlenSwitch
                  value={on}
                  onValueChange={(v) => {
                    const next = { ...syncConnectors, [name]: v };
                    setSyncConnectors(next);
                    AsyncStorage.setItem('evolingo_sync_connectors', JSON.stringify(next)).catch(() => {});
                  }}
                  accessibilityLabel={`${name} sync`}
                />
              </View>
            ))}
            <Pressable
              onPress={async () => {
                try {
                  await ExpoImage.clearDiskCache();
                  await ExpoImage.clearMemoryCache();
                } catch {}
              }}
              style={styles.primaryModalBtn}
              accessibilityRole="button"
              accessibilityLabel="Clear image cache"
            >
              <Text style={styles.primaryModalBtnText}>Clear Cache</Text>
            </Pressable>
            <Pressable
              onPress={() => { setStorageOpen(false); setFilter('trash'); }}
              style={[styles.primaryModalBtn, styles.askAiBtn]}
              accessibilityRole="button"
              accessibilityLabel="Open Recently Deleted"
            >
              <Text style={[styles.primaryModalBtnText, styles.askAiBtnText]}>Recently Deleted</Text>
            </Pressable>
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>

      {/* Move to Folder Modal */}
      <Modal
        visible={moveOpenItem !== null}
        presentationStyle={Platform.OS === 'ios' ? 'pageSheet' : 'fullScreen'}
        animationType="slide"
        onRequestClose={() => setMoveOpenItem(null)}
      >
        <KeyboardAvoidingView style={styles.modalBackdrop} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Move to Folder</Text>
              <Pressable onPress={() => setMoveOpenItem(null)} style={styles.closeButton} accessibilityLabel="Close move">
                <ArlenCloseIcon size={20} color={Colors.textSecondary} strokeWidth={ARLEN_ICON_STROKE} />
              </Pressable>
            </View>
            <Pressable
              onPress={() => { if (moveOpenItem) mutate(moveOpenItem.id, { parentId: null }); setMoveOpenItem(null); }}
              style={styles.folderPickRow}
              accessibilityRole="button"
              accessibilityLabel="Move to My Files root"
            >
              <ArlenFolderIcon size={19} color={Colors.textPrimary} strokeWidth={ARLEN_ICON_STROKE} />
              <Text style={styles.folderPickText}>{t.myFiles} (root)</Text>
            </Pressable>
            {items.filter((i) => i.kind === 'folder').map((folder) => (
              <Pressable
                key={folder.id}
                onPress={() => { if (moveOpenItem) mutate(moveOpenItem.id, { parentId: folder.id }); setMoveOpenItem(null); }}
                style={styles.folderPickRow}
                accessibilityRole="button"
                accessibilityLabel={`Move to ${folder.title}`}
              >
                <ArlenFolderIcon size={19} color={Colors.textPrimary} strokeWidth={ARLEN_ICON_STROKE} />
                <Text style={styles.folderPickText}>{folder.title}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
};

const renderItemIcon = (kind: LibraryItem['kind']) => {
    switch (kind) {
      case 'folder':
        return <ArlenFolderIcon size={22} color={Colors.textPrimary} strokeWidth={ARLEN_ICON_STROKE} />;
      case 'file':
        return <ArlenFilesIcon size={22} color={Colors.textPrimary} strokeWidth={ARLEN_ICON_STROKE} />;
      case 'note':
        return <ArlenNoteIcon size={22} color={Colors.textPrimary} strokeWidth={ARLEN_ICON_STROKE} />;
    }
  };

const LibraryRow = React.memo(function LibraryRow({ item, viewMode, selecting, selected, onOpen, onMenu, onLongPress }: {
  item: LibraryItem;
  viewMode: 'list' | 'grid';
  selecting?: boolean;
  selected?: boolean;
  onOpen: (item: LibraryItem) => void;
  onMenu: (item: LibraryItem) => void;
  onLongPress?: (item: LibraryItem) => void;
}) {
  const badges = (
    <>
      {item.offline && <Text style={styles.badgeChip}>Offline</Text>}
      {item.starred && <Text style={styles.badgeChip}>Starred</Text>}
      {item.projectTag && <Text style={styles.badgeChip} numberOfLines={1}>{item.projectTag}</Text>}
    </>
  );
  const check = selecting ? (
    <View style={[styles.selectCircle, selected && styles.selectCircleOn]}>
      {selected && <ArlenCheckIcon size={13} color="#FFFFFF" strokeWidth={2.2} />}
    </View>
  ) : null;
  return (viewMode === 'list' ? (
    <View style={styles.fileRow}>
      <Pressable
        onPress={() => onOpen(item)}
        onLongPress={onLongPress ? () => onLongPress(item) : undefined}
        delayLongPress={350}
        style={({ pressed }) => [
          styles.fileRowMain,
          pressed && styles.rowPressed,
        ]}
        accessibilityRole="button"
        accessibilityLabel={`${item.title}${item.offline ? ', available offline' : ''}${selecting ? `, ${selected ? 'selected' : 'not selected'}` : ''}`}
        accessibilityState={{ selected: !!selected }}
      >
        {check}
        <View style={styles.iconTile}>{renderItemIcon(item.kind)}</View>

        <View style={styles.fileTextColumn}>
          <Text
            style={styles.fileTitle}
            numberOfLines={1}
          >
            {item.title}
          </Text>
          <Text
            style={styles.fileSubtitle}
            numberOfLines={1}
          >
            {item.subtitle}
          </Text>
          {(item.offline || item.starred || item.projectTag) && <View style={styles.badgeRow}>{badges}</View>}
        </View>
      </Pressable>

      {!selecting && (
        <Pressable
          onPress={() => onMenu(item)}
          accessibilityRole="button"
          accessibilityLabel={`${item.title} actions`}
          style={({ pressed }) => [
            styles.moreButton,
            pressed && styles.pressed,
          ]}
        >
          <ArlenMoreIcon size={19} color={Colors.textSecondary} strokeWidth={ARLEN_ICON_STROKE} />
        </Pressable>
      )}
    </View>
  ) : (
    <View style={styles.gridCard}>
      <View style={styles.gridCardTop}>
        <Pressable
          onPress={() => onOpen(item)}
          onLongPress={onLongPress ? () => onLongPress(item) : undefined}
          delayLongPress={350}
          style={({ pressed }) => [styles.gridCardMain, pressed && styles.rowPressed]}
          accessibilityRole="button"
          accessibilityLabel={`${item.title}${selecting ? `, ${selected ? 'selected' : 'not selected'}` : ''}`}
          accessibilityState={{ selected: !!selected }}
        >
          <View style={styles.iconTile}>{renderItemIcon(item.kind)}</View>
        </Pressable>
        {selecting ? check : (
          <Pressable
            onPress={() => onMenu(item)}
            style={styles.moreButton}
            accessibilityRole="button"
            accessibilityLabel={`${item.title} actions`}
          >
            <ArlenMoreIcon size={18} color={Colors.textSecondary} strokeWidth={ARLEN_ICON_STROKE} />
          </Pressable>
        )}
      </View>
      <Pressable
        onPress={() => onOpen(item)}
        onLongPress={onLongPress ? () => onLongPress(item) : undefined}
        delayLongPress={350}
        accessibilityRole="button"
        accessibilityLabel={item.title}
        accessibilityHint={onLongPress ? 'Long press for actions' : undefined}
      >
        <Text style={styles.fileTitle} numberOfLines={1}>
          {item.title}
        </Text>
        <Text style={styles.fileSubtitle} numberOfLines={1}>
          {item.subtitle}
        </Text>
        {(item.offline || item.starred || item.projectTag) && <View style={styles.badgeRow}>{badges}</View>}
      </Pressable>
    </View>
  ));
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  searchContainer: {
    paddingHorizontal: Layout.screenHorizontalPadding,
    paddingTop: 10,
    paddingBottom: 6,
  },
  sectionToolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Layout.screenHorizontalPadding,
    paddingTop: 18,
    paddingBottom: 10,
  },
  sectionTitle: {
    ...Typography.sectionHeading,
  },
  toolbarActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  viewToggleButton: {
    width: Layout.minTapTarget,
    height: Layout.minTapTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
  },
  newPillButton: {
    height: 38,
    paddingHorizontal: 15,
    borderRadius: Radii.pill,
    backgroundColor: Colors.surfaceWhite,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  newPillText: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  listScrollWrap: {
    flex: 1,
    position: 'relative',
    overflow: 'hidden',
  },
  listScroll: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: Layout.screenHorizontalPadding,
    paddingBottom: 32,
  },
  gridContent: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 12,
  },
  fileRow: {
    minHeight: 74,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#EFEFEF',
  },
  fileRowMain: {
    flex: 1,
    minWidth: 0,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  rowPressed: {
    opacity: 0.72,
  },
  iconTile: {
    width: 50,
    height: 50,
    borderRadius: Radii.iconTile,
    backgroundColor: Colors.iconTileBg,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  fileTextColumn: {
    flex: 1,
    justifyContent: 'center',
    paddingRight: 8,
  },
  fileTitle: {
    ...Typography.cardTitle,
    fontWeight: '500',
    marginBottom: 3,
  },
  fileSubtitle: {
    ...Typography.secondaryLabel,
  },
  moreButton: {
    width: Layout.minTapTarget,
    height: Layout.minTapTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gridCard: {
    flex: 1,
    marginHorizontal: 4,
    backgroundColor: Colors.surfaceWhite,
    borderRadius: Radii.card,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    padding: 14,
    marginBottom: 4,
  },
  gridCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  gridCardMain: {
    alignItems: 'flex-start',
  },
  emptyState: {
    paddingVertical: 48,
    alignItems: 'center',
  },
  emptyStateTitle: {
    ...Typography.cardTitle,
    marginBottom: 6,
  },
  emptyStateSubtitle: {
    ...Typography.secondaryLabel,
    textAlign: 'center',
  },
  storageFooter: {
    paddingHorizontal: Layout.screenHorizontalPadding,
    paddingTop: 12,
    backgroundColor: Colors.background,
  },
  storageLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  storageLeftLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  storageLabelText: {
    ...Typography.secondaryLabel,
  },
  storageValueText: {
    ...Typography.secondaryLabel,
    fontVariant: ['tabular-nums'],
  },
  storageTrack: {
    height: 4.5,
    borderRadius: 3,
    backgroundColor: Colors.progressTrack,
    overflow: 'hidden',
  },
  storageFill: {
    height: '100%',
    borderRadius: 3,
    backgroundColor: Colors.progressFill,
  },
  pressed: {
    opacity: 0.72,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: Colors.surfaceWhite,
  },
  modalCard: {
    backgroundColor: Colors.surfaceWhite,
    borderRadius: 24,
    padding: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: Colors.textPrimary,
    flex: 1,
  },
  closeButton: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kindTabs: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  kindTab: {
    flex: 1,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.surfaceInput,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kindTabActive: {
    backgroundColor: Colors.primaryDark,
  },
  kindTabText: {
    fontSize: 14,
    fontWeight: '500',
    color: Colors.textSecondary,
  },
  kindTabTextActive: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  modalInput: {
    height: 48,
    borderRadius: 14,
    backgroundColor: Colors.surfaceInput,
    paddingHorizontal: 14,
    fontSize: 16,
    color: Colors.textPrimary,
    marginBottom: 12,
  },
  modalTextarea: {
    height: 110,
    paddingTop: 12,
    textAlignVertical: 'top',
  },
  previewSubtitle: {
    ...Typography.secondaryLabel,
    marginBottom: 12,
  },
  primaryModalBtn: {
    height: 46,
    borderRadius: 23,
    backgroundColor: Colors.primaryDark,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  primaryModalBtnText: {
    fontSize: 15.5,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  dangerBtn: {
    height: 48,
    borderRadius: 16,
    backgroundColor: '#FEF3F2',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  dangerBtnText: {
    fontSize: 15.5,
    fontWeight: '600',
    color: '#D92D20',
  },
  filterScroll: { flexGrow: 0 },
  filterRow: { paddingHorizontal: Layout.screenHorizontalPadding, paddingVertical: 8, gap: 8, flexDirection: 'row' },
  filterPill: {
    height: 34, paddingHorizontal: 13, borderRadius: 17, backgroundColor: Colors.surfaceWhite,
    borderWidth: 1, borderColor: Colors.borderSubtle, justifyContent: 'center',
  },
  filterPillActive: { backgroundColor: Colors.primaryDark, borderColor: Colors.primaryDark },
  filterPillText: { fontSize: 13.5, fontWeight: '500', color: Colors.textPrimary },
  filterPillTextActive: { color: '#FFFFFF', fontWeight: '600' },
  breadcrumbs: {
    flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6,
    paddingHorizontal: Layout.screenHorizontalPadding, paddingBottom: 4,
  },
  crumbItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  crumbText: { fontSize: 13, fontWeight: '500', color: Colors.textSecondary, maxWidth: 150 },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginTop: 5 },
  badgeChip: {
    fontSize: 11, fontWeight: '500', color: Colors.textSecondary, backgroundColor: Colors.iconTileBg,
    paddingHorizontal: 7, paddingVertical: 2, borderRadius: 7, overflow: 'hidden',
  },
  selectCircle: {
    width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, borderColor: Colors.borderSubtle,
    alignItems: 'center', justifyContent: 'center', marginRight: 10, backgroundColor: Colors.surfaceWhite,
  },
  selectCircleOn: { backgroundColor: Colors.primaryDark, borderColor: Colors.primaryDark },
  selectBar: {
    flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: Layout.screenHorizontalPadding,
    paddingTop: 10, backgroundColor: Colors.surfaceWhite,
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.borderSubtle,
  },
  selectBarText: { flex: 1, fontSize: 14, fontWeight: '600', color: Colors.textPrimary },
  selectBtn: {
    height: 38, paddingHorizontal: 15, borderRadius: 19, backgroundColor: Colors.surfaceInput, justifyContent: 'center',
  },
  selectBtnText: { fontSize: 14, fontWeight: '600', color: Colors.textPrimary },
  createOptions: { flexDirection: 'row', gap: 9, marginBottom: 14 },
  createOption: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7,
    height: 44, borderRadius: 14, backgroundColor: Colors.surfaceInput,
  },
  createOptionText: { fontSize: 13, fontWeight: '600', color: Colors.textPrimary },
  modalSectionLabel: { fontSize: 13, fontWeight: '600', color: Colors.textSecondary, marginTop: 18, marginBottom: 9 },
  webRow: { flexDirection: 'row', gap: 9, alignItems: 'flex-start' },
  webInput: { flex: 1, marginBottom: 0 },
  webSaveBtn: {
    height: 48, paddingHorizontal: 18, borderRadius: 14, backgroundColor: Colors.primaryDark, justifyContent: 'center',
  },
  webSaveBtnText: { fontSize: 14.5, fontWeight: '600', color: '#FFFFFF' },
  infoCard: {
    backgroundColor: Colors.surfaceInput, borderRadius: 16, padding: 13, marginBottom: 12,
  },
  infoLine: { fontSize: 13, color: Colors.textSecondary, lineHeight: 18 },
  infoToggleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8 },
  infoToggleLabel: { fontSize: 14.5, color: Colors.textPrimary },
  askAiBtn: { backgroundColor: Colors.surfaceWhite, borderWidth: 1, borderColor: Colors.borderSubtle, marginBottom: 10 },
  askAiBtnText: { color: Colors.textPrimary },
  actionGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 9, marginBottom: 14 },
  actionBtn: {
    height: 40, paddingHorizontal: 15, borderRadius: 20, backgroundColor: Colors.surfaceInput, justifyContent: 'center',
  },
  actionBtnText: { fontSize: 14, fontWeight: '600', color: Colors.textPrimary },
  storageRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Colors.borderSubtle,
  },
  storageRowLabel: { fontSize: 15, color: Colors.textPrimary },
  storageRowValue: { fontSize: 14, color: Colors.textSecondary },
  folderPickRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52 },
  folderPickText: { fontSize: 15.5, color: Colors.textPrimary },
});
