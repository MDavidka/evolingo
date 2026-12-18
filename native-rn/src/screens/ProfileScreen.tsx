import AsyncStorage from '@react-native-async-storage/async-storage';
import { Image } from 'react-native';
import * as ImagePicker from '../native/imagePicker';
import React, { useEffect, useState } from 'react';
import {
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { showActions } from '../components/action-sheet';
import { ARLEN_ICON_STROKE,
  ArlenBackIcon,
  ArlenCheckIcon,
  ArlenChevronRightIcon,
  ArlenCloseIcon,
  ArlenConnectorsIcon,
  ArlenGlobeIcon,
  ArlenInfoIcon,
  ArlenKeyIcon,
  ArlenLogoutIcon,
  ArlenRefreshIcon,
  ArlenShareIcon,
  ArlenSlidersIcon,
  ArlenTrashIcon,
  ArlenVibrateIcon,
} from '../components/ArlenIcons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArlenSwitch } from '../components/ArlenSwitch';

interface ProfileScreenProps {
  onBack: () => void;
  photoUri?: string;
  onChangePhoto: (uri: string) => void;
  hapticsEnabled: boolean;
  onChangeHaptics: (value: boolean) => void;
  userName?: string;
  onUpdateUserName?: (name: string) => void;
  onOpenConnectors?: () => void;
  onLogout?: () => void;
}

const PROVIDERS = ['OpenRouter', 'Anthropic', 'OpenAI', 'Gemini', 'Cloudflare AI Gateway'] as const;
const LANGS = [
  { id: 'en', label: 'English' },
  { id: 'hu', label: 'Magyar' },
  { id: 'ro', label: 'Română' },
] as const;

const PERSONALITIES = ['Friendly', 'Professional', 'Concise'] as const;
type Personality = (typeof PERSONALITIES)[number];
type SettingsSubView = 'root' | 'personalization' | 'models';

const DANGER_RED = '#C93B2B';
const INK = '#101010';
const SECONDARY = '#6E6E73';
const SURFACE = '#F7F7F8';
const DIVIDER = '#ECECEF';

export const ProfileScreen: React.FC<ProfileScreenProps> = ({
  onBack,
  photoUri,
  onChangePhoto,
  userName = 'Dávid Márton',
  onUpdateUserName,
  hapticsEnabled,
  onChangeHaptics,
  onOpenConnectors,
  onLogout,
}) => {
  const insets = useSafeAreaInsets();
  const [subView, setSubView] = useState<SettingsSubView>('root');
  const [displayName, setDisplayName] = useState(userName);
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(userName);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [personality, setPersonality] = useState<Personality>('Friendly');
  const [systemPrompt, setSystemPrompt] = useState('');
  const [memoryFacts, setMemoryFacts] = useState<string[]>([]);
  const [memoryDraft, setMemoryDraft] = useState('');

  const [langCode, setLangCode] = useState('en');
  const [byok, setByok] = useState<Record<string, string>>({});
  const [byokProvider, setByokProvider] = useState<string | null>(null);
  const [byokDraft, setByokDraft] = useState('');
  const [healthText, setHealthText] = useState<string | null>(null);

  useEffect(() => {
    setDisplayName(userName);
  }, [userName]);

  useEffect(() => {
    const load = async () => {
      try {
        const pairs = await AsyncStorage.multiGet([
          'evolingo_lang',
          'evolingo_byok',
          'evolingo_memory',
          'evolingo_system_prompt',
          'evolingo_personality',
        ]);
        const map = Object.fromEntries(pairs);
        if (map.evolingo_lang) setLangCode(map.evolingo_lang);
        if (map.evolingo_byok) setByok(JSON.parse(map.evolingo_byok) as Record<string, string>);
        if (map.evolingo_memory) setMemoryFacts(JSON.parse(map.evolingo_memory) as string[]);
        if (map.evolingo_system_prompt) setSystemPrompt(map.evolingo_system_prompt);
        if (
          map.evolingo_personality &&
          (PERSONALITIES as readonly string[]).includes(map.evolingo_personality)
        ) {
          setPersonality(map.evolingo_personality as Personality);
        }
      } catch {
        // Ignore storage read errors and keep defaults.
      }
    };
    void load();
  }, []);

  const persist = (key: string, value: string) => {
    AsyncStorage.setItem(key, value).catch(() => {});
  };

  const initials =
    displayName
      .split(' ')
      .filter(Boolean)
      .map((n) => n[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'AR';

  const saveName = () => {
    const trimmed = draftName.trim();
    if (trimmed) {
      setDisplayName(trimmed);
      onUpdateUserName?.(trimmed);
      AsyncStorage.getItem('evolingo_onboard_profile')
        .then((raw) => {
          const profile = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
          return AsyncStorage.setItem(
            'evolingo_onboard_profile',
            JSON.stringify({ ...profile, name: trimmed })
          );
        })
        .catch(() => {});
    }
    setEditingName(false);
  };

  const chooseProfilePhoto = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });
      if (!result.canceled) {
        onChangePhoto(result.assets[0].uri);
        setStatusMessage(null);
      }
    } catch {
      setStatusMessage('Photo unavailable. Try choosing the photo again.');
    }
  };

  const chooseLanguage = () => {
    showActions('Language', 'Choose display language', [
      ...LANGS.map((l) => ({
        text: langCode === l.id ? `${l.label} ✓` : l.label,
        onPress: () => {
          setLangCode(l.id);
          persist('evolingo_lang', l.id);
          setStatusMessage(`Language set to ${l.label}.`);
        },
      })),
      { text: 'Cancel', style: 'cancel' as const },
    ]);
  };

  const saveByok = () => {
    if (!byokProvider || !byokDraft.trim()) return;
    const next = { ...byok, [byokProvider]: byokDraft.trim() };
    setByok(next);
    persist('evolingo_byok', JSON.stringify(next));
    setByokDraft('');
    setByokProvider(null);
    setStatusMessage(`Key saved for ${byokProvider}.`);
  };

  const checkHealth = async () => {
    setHealthText('Checking api.sycord.site…');
    const start = Date.now();
    try {
      const res = await fetch('https://api.sycord.site/', { method: 'GET' });
      setHealthText(`api.sycord.site · ${res.status} · ${Date.now() - start}ms`);
    } catch {
      setHealthText(`api.sycord.site unreachable · ${Date.now() - start}ms`);
    }
  };

  const addMemoryFact = () => {
    const text = memoryDraft.trim();
    if (!text) return;
    const next = [...memoryFacts, text];
    setMemoryFacts(next);
    persist('evolingo_memory', JSON.stringify(next));
    setMemoryDraft('');
  };

  const exportMyData = async () => {
    try {
      const keys = await AsyncStorage.getAllKeys();
      const pairs = await AsyncStorage.multiGet(keys.filter((k) => k.startsWith('evolingo')));
      const data = Object.fromEntries(pairs);
      await Share.share({ message: JSON.stringify(data, null, 2).slice(0, 12000) });
    } catch {
      setStatusMessage('Export unavailable here.');
    }
  };

  const handleClearCache = () => {
    showActions('Clear image cache?', 'Cached images will reload when needed.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Clear Cache',
        style: 'destructive',
        onPress: async () => {
          try {
            if (!(await Image.clearDiskCache())) throw new Error('Cache unavailable');
            await Image.clearMemoryCache();
            setStatusMessage('Image cache cleared.');
          } catch {
            setStatusMessage('Could not clear image cache.');
          }
        },
      },
    ]);
  };

  const deleteLocalData = () => {
    showActions(
      'Delete local data?',
      'Chats, projects, and preferences stored on this device will be cleared.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await AsyncStorage.clear();
            } catch {}
            setStatusMessage('Local data cleared.');
          },
        },
      ]
    );
  };

  const handleLogout = () => {
    showActions(
      'Log out?',
      'You will return to the welcome screen. Your chats, projects and sessions on this device stay saved.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Log out',
          style: 'destructive',
          onPress: () => onLogout?.(),
        },
      ]
    );
  };

  const handleAbout = () => {
    showActions('About Arlen', 'Arlen for iOS, version 1.0.', [{ text: 'Done', style: 'cancel' }]);
  };

  const savedKeyCount = Object.values(byok).filter(Boolean).length;
  const currentLangLabel = LANGS.find((l) => l.id === langCode)?.label ?? 'English';
  const headerTitle =
    subView === 'personalization'
      ? 'Personalization'
      : subView === 'models'
        ? 'Models & API Keys'
        : 'Settings';

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        {subView === 'root' ? (
          <Pressable
            onPress={onBack}
            style={({ pressed }) => [styles.circleHit, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Close settings"
          >
            <View style={styles.circleButton}>
              <ArlenCloseIcon size={16} color={INK} strokeWidth={ARLEN_ICON_STROKE} />
            </View>
          </Pressable>
        ) : (
          <Pressable
            onPress={() => setSubView('root')}
            style={({ pressed }) => [styles.circleHit, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Back to settings"
          >
            <View style={styles.circleButton}>
              <ArlenBackIcon size={18} color={INK} strokeWidth={ARLEN_ICON_STROKE} />
            </View>
          </Pressable>
        )}

        <Text style={styles.headerTitle}>{headerTitle}</Text>

        {subView === 'root' ? (
          <Pressable
            onPress={handleAbout}
            style={({ pressed }) => [styles.circleHit, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="About Arlen"
          >
            <View style={styles.circleButton}>
              <ArlenInfoIcon size={18} color={INK} strokeWidth={ARLEN_ICON_STROKE} />
            </View>
          </Pressable>
        ) : (
          <View style={styles.circleHit} />
        )}
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {statusMessage && (
          <Text style={styles.statusMessage} accessibilityLiveRegion="polite">
            {statusMessage}
          </Text>
        )}

        {subView === 'root' && (
          <>
            <View style={styles.group}>
              {editingName ? (
                <View style={styles.profileRow}>
                  <Pressable
                    onPress={chooseProfilePhoto}
                    style={({ pressed }) => pressed && styles.pressed}
                    accessibilityRole="button"
                    accessibilityLabel="Change profile photo"
                  >
                    {photoUri ? (
                      <Image
                        source={photoUri}
                        style={styles.avatar}
                        contentFit="cover"
                        cachePolicy="memory-disk"
                        transition={120}
                      />
                    ) : (
                      <View style={styles.avatarFallback}>
                        <Text style={styles.avatarInitials}>{initials}</Text>
                      </View>
                    )}
                  </Pressable>
                  <TextInput
                    style={styles.nameInput}
                    value={draftName}
                    onChangeText={setDraftName}
                    autoFocus
                    returnKeyType="done"
                    onSubmitEditing={saveName}
                    accessibilityLabel="Display name"
                  />
                  <Pressable
                    onPress={saveName}
                    hitSlop={10}
                    accessibilityRole="button"
                    accessibilityLabel="Save display name"
                  >
                    <Text style={styles.inlineSave}>Save</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setEditingName(false)}
                    hitSlop={10}
                    accessibilityRole="button"
                    accessibilityLabel="Cancel editing display name"
                  >
                    <Text style={styles.inlineCancel}>Cancel</Text>
                  </Pressable>
                </View>
              ) : (
                <View style={styles.profileRow}>
                  <Pressable
                    onPress={chooseProfilePhoto}
                    style={({ pressed }) => pressed && styles.pressed}
                    accessibilityRole="button"
                    accessibilityLabel="Change profile photo"
                  >
                    {photoUri ? (
                      <Image
                        source={photoUri}
                        style={styles.avatar}
                        contentFit="cover"
                        cachePolicy="memory-disk"
                        transition={120}
                      />
                    ) : (
                      <View style={styles.avatarFallback}>
                        <Text style={styles.avatarInitials}>{initials}</Text>
                      </View>
                    )}
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      setDraftName(displayName);
                      setEditingName(true);
                    }}
                    style={({ pressed }) => [styles.profileTextPress, pressed && styles.rowPressed]}
                    accessibilityRole="button"
                    accessibilityLabel={`Edit profile name ${displayName}`}
                  >
                    <View style={styles.profileMeta}>
                      <Text style={styles.profileName} numberOfLines={1}>
                        {displayName}
                      </Text>
                      <Text style={styles.profileSub}>Personal workspace</Text>
                    </View>
                    <ArlenChevronRightIcon size={17} color="#AEAEB2" strokeWidth={ARLEN_ICON_STROKE} />
                  </Pressable>
                </View>
              )}
            </View>

            <Text style={styles.sectionLabel}>WORKSPACE</Text>
            <View style={styles.group}>
              <Pressable
                onPress={() => setSubView('personalization')}
                style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
                accessibilityRole="button"
                accessibilityLabel="Personalization"
              >
                <View style={styles.rowIcon}>
                  <ArlenSlidersIcon size={19} color={INK} strokeWidth={ARLEN_ICON_STROKE} />
                </View>
                <Text style={styles.rowLabel}>Personalization</Text>
                <Text style={styles.rowValue}>{personality}</Text>
                <ArlenChevronRightIcon size={17} color="#AEAEB2" strokeWidth={ARLEN_ICON_STROKE} />
              </Pressable>

              <View style={styles.separator} />

              <Pressable
                onPress={() => setSubView('models')}
                style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
                accessibilityRole="button"
                accessibilityLabel="Models and API Keys"
              >
                <View style={styles.rowIcon}>
                  <ArlenKeyIcon size={19} color={INK} strokeWidth={ARLEN_ICON_STROKE} />
                </View>
                <Text style={styles.rowLabel}>Models &amp; API Keys</Text>
                <Text style={styles.rowValue}>
                  {savedKeyCount > 0 ? `${savedKeyCount} saved` : 'Default'}
                </Text>
                <ArlenChevronRightIcon size={17} color="#AEAEB2" strokeWidth={ARLEN_ICON_STROKE} />
              </Pressable>

              <View style={styles.separator} />

              <Pressable
                onPress={() => onOpenConnectors?.()}
                style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
                accessibilityRole="button"
                accessibilityLabel="Connectors"
              >
                <View style={styles.rowIcon}>
                  <ArlenConnectorsIcon size={19} color={INK} strokeWidth={ARLEN_ICON_STROKE} />
                </View>
                <Text style={styles.rowLabel}>Connectors</Text>
                <ArlenChevronRightIcon size={17} color="#AEAEB2" strokeWidth={ARLEN_ICON_STROKE} />
              </Pressable>
            </View>

            <Text style={styles.sectionLabel}>PREFERENCES</Text>
            <View style={styles.group}>
              <View style={styles.row}>
                <View style={styles.rowIcon}>
                  <ArlenVibrateIcon size={19} color={INK} strokeWidth={ARLEN_ICON_STROKE} />
                </View>
                <Text style={styles.rowLabel}>Haptics</Text>
                <ArlenSwitch
                  value={hapticsEnabled}
                  onValueChange={onChangeHaptics}
                  accessibilityLabel="Haptics"
                />
              </View>

              <View style={styles.separator} />

              <Pressable
                onPress={chooseLanguage}
                style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
                accessibilityRole="button"
                accessibilityLabel={`Language, ${currentLangLabel}`}
              >
                <View style={styles.rowIcon}>
                  <ArlenGlobeIcon size={19} color={INK} strokeWidth={ARLEN_ICON_STROKE} />
                </View>
                <Text style={styles.rowLabel}>Language</Text>
                <Text style={styles.rowValue}>{currentLangLabel}</Text>
                <ArlenChevronRightIcon size={17} color="#AEAEB2" strokeWidth={ARLEN_ICON_STROKE} />
              </Pressable>
            </View>

            <Text style={styles.sectionLabel}>DATA &amp; PRIVACY</Text>
            <View style={styles.group}>
              <Pressable
                onPress={() => void exportMyData()}
                style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
                accessibilityRole="button"
                accessibilityLabel="Export data"
              >
                <View style={styles.rowIcon}>
                  <ArlenShareIcon size={19} color={INK} strokeWidth={ARLEN_ICON_STROKE} />
                </View>
                <Text style={styles.rowLabel}>Export data</Text>
                <ArlenChevronRightIcon size={17} color="#AEAEB2" strokeWidth={ARLEN_ICON_STROKE} />
              </Pressable>

              <View style={styles.separator} />

              <Pressable
                onPress={handleClearCache}
                style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
                accessibilityRole="button"
                accessibilityLabel="Clear cache"
              >
                <View style={styles.rowIcon}>
                  <ArlenRefreshIcon size={19} color={INK} strokeWidth={ARLEN_ICON_STROKE} />
                </View>
                <Text style={styles.rowLabel}>Clear cache</Text>
              </Pressable>

              <View style={styles.separator} />

              <Pressable
                onPress={deleteLocalData}
                style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
                accessibilityRole="button"
                accessibilityLabel="Delete local data"
              >
                <View style={styles.rowIcon}>
                  <ArlenTrashIcon size={19} color={DANGER_RED} strokeWidth={ARLEN_ICON_STROKE} />
                </View>
                <Text style={styles.destructiveLabel}>Delete local data</Text>
              </Pressable>
            </View>
          </>
        )}

        {subView === 'personalization' && (
          <>
            <Text style={styles.sectionLabel}>PERSONALITY</Text>
            <View style={styles.group}>
              {PERSONALITIES.map((option, idx) => (
                <View key={option}>
                  <Pressable
                    onPress={() => {
                      setPersonality(option);
                      persist('evolingo_personality', option);
                    }}
                    style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
                    accessibilityRole="button"
                    accessibilityLabel={`${option} personality`}
                    accessibilityState={{ selected: personality === option }}
                  >
                    <Text style={styles.rowLabel}>{option}</Text>
                    {personality === option && (
                      <ArlenCheckIcon size={18} color={INK} strokeWidth={ARLEN_ICON_STROKE} />
                    )}
                  </Pressable>
                  {idx < PERSONALITIES.length - 1 && <View style={styles.separatorPlain} />}
                </View>
              ))}
            </View>

            <Text style={styles.sectionLabel}>SYSTEM INSTRUCTIONS</Text>
            <View style={styles.groupPadded}>
              <TextInput
                style={styles.promptInput}
                value={systemPrompt}
                onChangeText={setSystemPrompt}
                multiline
                placeholder="Instructions applied to new chats…"
                placeholderTextColor="#9A9AA0"
                accessibilityLabel="Global system prompt"
              />
              <Pressable
                onPress={() => {
                  persist('evolingo_system_prompt', systemPrompt);
                  setStatusMessage('Instructions saved.');
                }}
                style={({ pressed }) => [styles.smallPillBtn, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel="Save instructions"
              >
                <Text style={styles.smallPillBtnText}>Save instructions</Text>
              </Pressable>
            </View>

            <Text style={styles.sectionLabel}>MEMORY</Text>
            <View style={styles.groupPadded}>
              {memoryFacts.length === 0 ? (
                <Text style={styles.emptyHint}>No saved facts yet.</Text>
              ) : (
                memoryFacts.map((fact) => (
                  <View key={fact} style={styles.memoryRow}>
                    <Text style={styles.memoryFact} numberOfLines={2}>
                      {fact}
                    </Text>
                    <Pressable
                      onPress={() => {
                        const next = memoryFacts.filter((f) => f !== fact);
                        setMemoryFacts(next);
                        persist('evolingo_memory', JSON.stringify(next));
                      }}
                      hitSlop={10}
                      accessibilityRole="button"
                      accessibilityLabel={`Delete memory ${fact}`}
                    >
                      <ArlenTrashIcon size={17} color={DANGER_RED} strokeWidth={ARLEN_ICON_STROKE} />
                    </Pressable>
                  </View>
                ))
              )}
              <View style={styles.memoryAddRow}>
                <TextInput
                  style={styles.memoryInput}
                  value={memoryDraft}
                  onChangeText={setMemoryDraft}
                  placeholder="Remember that…"
                  placeholderTextColor="#9A9AA0"
                  returnKeyType="done"
                  onSubmitEditing={addMemoryFact}
                  accessibilityLabel="New memory fact"
                />
                <Pressable
                  onPress={addMemoryFact}
                  style={({ pressed }) => [styles.smallPillBtn, pressed && styles.pressed]}
                  accessibilityRole="button"
                  accessibilityLabel="Save memory fact"
                >
                  <Text style={styles.smallPillBtnText}>Add</Text>
                </Pressable>
              </View>
            </View>
          </>
        )}

        {subView === 'models' && (
          <>
            <Text style={styles.sectionLabel}>API KEYS</Text>
            <View style={styles.group}>
              {PROVIDERS.map((name, idx) => {
                const saved = byok[name];
                const open = byokProvider === name;
                return (
                  <View key={name}>
                    <Pressable
                      onPress={() => {
                        setByokProvider(open ? null : name);
                        setByokDraft('');
                      }}
                      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
                      accessibilityRole="button"
                      accessibilityLabel={`${name} key. ${saved ? 'Saved' : 'Not set'}`}
                    >
                      <View style={styles.rowIcon}>
                        <ArlenKeyIcon size={19} color={INK} strokeWidth={ARLEN_ICON_STROKE} />
                      </View>
                      <Text style={styles.rowLabel} numberOfLines={1}>
                        {name}
                      </Text>
                      <Text style={styles.rowValue}>
                        {saved ? `••••${saved.slice(-4)}` : 'Not set'}
                      </Text>
                      <ArlenChevronRightIcon
                        size={17}
                        color="#AEAEB2"
                        strokeWidth={ARLEN_ICON_STROKE}
                        style={open ? styles.chevronDown : undefined}
                      />
                    </Pressable>
                    {open && (
                      <View style={styles.byokBox}>
                        <TextInput
                          style={styles.byokInput}
                          value={byokDraft}
                          onChangeText={setByokDraft}
                          placeholder="Paste API key"
                          placeholderTextColor="#9A9AA0"
                          secureTextEntry
                          accessibilityLabel={`${name} API key`}
                        />
                        <Pressable
                          onPress={saveByok}
                          style={({ pressed }) => [styles.smallPillBtn, pressed && styles.pressed]}
                          accessibilityRole="button"
                          accessibilityLabel={`Save ${name} key`}
                        >
                          <Text style={styles.smallPillBtnText}>Save</Text>
                        </Pressable>
                      </View>
                    )}
                    {idx < PROVIDERS.length - 1 && <View style={styles.separator} />}
                  </View>
                );
              })}
            </View>

            <Text style={styles.sectionLabel}>DIAGNOSTICS</Text>
            <View style={styles.group}>
              <Pressable
                onPress={() => void checkHealth()}
                style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
                accessibilityRole="button"
                accessibilityLabel="Check provider health"
              >
                <View style={styles.rowIcon}>
                  <ArlenGlobeIcon size={19} color={INK} strokeWidth={ARLEN_ICON_STROKE} />
                </View>
                <Text style={styles.rowLabel}>Check gateway health</Text>
                <ArlenChevronRightIcon size={17} color="#AEAEB2" strokeWidth={ARLEN_ICON_STROKE} />
              </Pressable>
            </View>
            {healthText && <Text style={styles.subHint}>{healthText}</Text>}
            <Text style={styles.subHint}>Keys are stored locally on this device only.</Text>
          </>
        )}
      </ScrollView>

      {subView === 'root' && (
        <View style={[styles.logoutFooter, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          <Pressable
            onPress={handleLogout}
            style={({ pressed }) => [styles.logoutButton, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Log out"
          >
            <ArlenLogoutIcon size={19} color={DANGER_RED} strokeWidth={ARLEN_ICON_STROKE} />
            <Text style={styles.logoutText}>Log out</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 10,
  },
  circleHit: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(0, 0, 0, 0.06)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  headerTitle: {
    fontSize: 16.5,
    fontWeight: '700',
    color: INK,
    letterSpacing: -0.25,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 20,
  },
  statusMessage: {
    fontSize: 13,
    color: SECONDARY,
    textAlign: 'center',
    marginBottom: 12,
  },
  sectionLabel: {
    fontSize: 11.5,
    fontWeight: '600',
    letterSpacing: 0.5,
    color: '#8E8E93',
    marginTop: 16,
    marginBottom: 8,
    marginLeft: 4,
  },
  group: {
    backgroundColor: SURFACE,
    borderRadius: 20,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  groupPadded: {
    backgroundColor: SURFACE,
    borderRadius: 20,
    borderCurve: 'continuous',
    padding: 14,
    gap: 10,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 12,
  },
  profileTextPress: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 42,
  },
  profileMeta: {
    flex: 1,
    minWidth: 0,
  },
  profileName: {
    fontSize: 16,
    fontWeight: '600',
    color: INK,
    letterSpacing: -0.2,
  },
  profileSub: {
    fontSize: 12.5,
    color: SECONDARY,
    marginTop: 1,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
  },
  avatarFallback: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#141416',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  nameInput: {
    flex: 1,
    minWidth: 0,
    fontSize: 16,
    color: INK,
    paddingVertical: 0,
  },
  inlineSave: {
    fontSize: 14.5,
    fontWeight: '600',
    color: INK,
  },
  inlineCancel: {
    fontSize: 14.5,
    color: SECONDARY,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 50,
    paddingHorizontal: 14,
    paddingVertical: 8,
    gap: 11,
  },
  rowIcon: {
    width: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowLabel: {
    flex: 1,
    minWidth: 0,
    fontSize: 15.5,
    fontWeight: '500',
    color: INK,
  },
  rowValue: {
    fontSize: 14,
    color: SECONDARY,
  },
  destructiveLabel: {
    flex: 1,
    fontSize: 15.5,
    fontWeight: '500',
    color: DANGER_RED,
  },
  separator: {
    height: 1,
    backgroundColor: DIVIDER,
    marginLeft: 49,
  },
  separatorPlain: {
    height: 1,
    backgroundColor: DIVIDER,
    marginLeft: 14,
  },
  chevronDown: {
    transform: [{ rotate: '90deg' }],
  },
  promptInput: {
    minHeight: 84,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    padding: 12,
    fontSize: 14.5,
    color: INK,
    textAlignVertical: 'top',
  },
  smallPillBtn: {
    alignSelf: 'flex-start',
    height: 36,
    paddingHorizontal: 16,
    borderRadius: 18,
    backgroundColor: '#141416',
    alignItems: 'center',
    justifyContent: 'center',
  },
  smallPillBtnText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  emptyHint: {
    fontSize: 13.5,
    color: SECONDARY,
  },
  memoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  memoryFact: {
    flex: 1,
    fontSize: 14,
    color: INK,
  },
  memoryAddRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  memoryInput: {
    flex: 1,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    fontSize: 14,
    color: INK,
  },
  byokBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingBottom: 12,
  },
  byokInput: {
    flex: 1,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    fontSize: 14,
    color: INK,
  },
  subHint: {
    fontSize: 12.5,
    color: SECONDARY,
    marginTop: 8,
    marginLeft: 4,
    lineHeight: 18,
  },
  logoutFooter: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 16,
    backgroundColor: '#FFFFFF',
  },
  logoutButton: {
    height: 52,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: '#E8E8EC',
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    gap: 10,
  },
  logoutText: {
    fontSize: 15.5,
    fontWeight: '500',
    color: DANGER_RED,
  },
  pressed: {
    opacity: 0.65,
  },
  rowPressed: {
    opacity: 0.65,
  },
});
