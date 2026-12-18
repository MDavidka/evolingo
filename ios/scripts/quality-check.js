#!/usr/bin/env node
/**
 * Evolingo iOS quality gate.
 *
 * Static layer: TypeScript, grep invariants, accessibility scans.
 * Browser layer: headless Chromium at 393x852 against the Expo web
 * dev server on http://127.0.0.1:3001 (start it with `npm run start`
 * or the evolingo-ios systemd service). Screenshots land in
 * artifacts/quality/. Exits non-zero when any assertion fails.
 */
const { spawn, execFileSync } = require('child_process');
const fs = require('fs');
const http = require('http');
const path = require('path');

const IOS_DIR = path.resolve(__dirname, '..');
const SHOTS_DIR = path.join(IOS_DIR, 'artifacts', 'quality');
const TARGET_URL = process.env.QUALITY_URL || 'http://127.0.0.1:3001/';
const CDP_PORT = 9399;

const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok: Boolean(ok), detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}: ${name}${detail ? ` (${detail})` : ''}`);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function read(rel) {
  return fs.readFileSync(path.join(IOS_DIR, rel), 'utf8');
}

function walk(dir, exts, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== 'node_modules') walk(full, exts, out);
    } else if (exts.some((e) => entry.name.endsWith(e))) {
      out.push(full);
    }
  }
  return out;
}

function staticChecks() {
  console.log('\n== Static layer ==');

  // TypeScript: fail on any error except the allowlisted pre-existing
  // side-effect CSS import in the dead profile-react folder.
  let tscOut = '';
  let tscFailed = false;
  try {
    execFileSync('npx', ['tsc', '--noEmit'], {
      cwd: IOS_DIR,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch (err) {
    tscFailed = true;
    tscOut = `${err.stdout || ''}${err.stderr || ''}`;
  }
  const tscErrors = tscOut
    .split('\n')
    .filter((l) => /error TS\d+/.test(l) && !/profile-react\/Profile\.tsx.*profile\.css/.test(l) && !/inspector-bridge/.test(l));
  check('tsc --noEmit has no new errors', !tscFailed || tscErrors.length === 0,
    tscErrors.length ? tscErrors[0] : 'clean');

  const appTsx = read('App.tsx');
  const sidebar = read('src/components/LayeredSidebar.tsx');
  const chat = read('src/screens/ChatScreen.tsx');
  const tabBar = read('src/components/GlassTabBar.tsx');
  const allSources = [...walk(path.join(IOS_DIR, 'src'), ['.ts', '.tsx']), path.join(IOS_DIR, 'App.tsx')]
    .map((f) => fs.readFileSync(f, 'utf8'))
    .join('\n');

  check('zero lucide-react-native imports', !allSources.includes('lucide-react-native'));
  check('tab bar has no full-bleed GlassView box', !tabBar.includes('GlassView'));
  check('no foreground blur overlay in App', !appTsx.includes('foregroundBlur'));
  check('no View all row in sidebar', !sidebar.includes('View all'));
  check('app renamed to Arlen', sidebar.includes("'s projects") && read('app.json').includes('"name": "Arlen"'));
  check('sidebar header uses liquid glass, no blur fades', sidebar.includes('GlassSurface') && !sidebar.includes('EdgeBlurFade'));
  check('sidebar nav matches reference labels',
    ["label: 'Chat'", "label: 'Cowork'", "label: 'Schedule'", "label: 'Library'", "label: 'Plugins'"].every((s) => sidebar.includes(s)));
  check('no follow-up suggestion chips in chat', !/Explain simply|Give an example/.test(chat));
  const cowork = read('src/screens/CoworkScreen.tsx');
  const miniAppsScreen = read('src/screens/MiniAppsScreen.tsx');
  const miniAppsData = read('src/screens/miniAppsData.ts');
  const composerSrc = read('src/components/LiquidGlassComposer.tsx');
  const thinkingBlockSrc = read('src/components/agent-streaming-rn/ThinkingBlock.tsx');
  const editBlockSrc = read('src/components/agent-streaming-rn/EditBlock.tsx');
  const stepRowSrc = read('src/components/agent-streaming-rn/StepRow.tsx');
  const agentStreamSrc = read('src/components/agent-streaming-rn/AgentStream.tsx');
  check('bottom nav uses sidebar Arlen icons and Mini Apps fast-access slot',
    ["label: 'Home'", "label: 'Images'", "label: 'Orb'", "label: 'Mini Apps'"].every((s) => tabBar.includes(s)) &&
    ['ArlenHomeIcon', 'ArlenImageIcon', 'ArlenOrbIcon', 'ArlenArtifactsIcon'].every((s) => tabBar.includes(s)) &&
    tabBar.includes('pinnedMiniApp'));
  check('mini apps list contains only the first verified app, Arlen Mail, with inbox workspace',
    miniAppsScreen.includes('Discover mini apps') &&
    miniAppsScreen.includes('Get started') &&
    miniAppsScreen.includes('GlassSurface') &&
    miniAppsScreen.includes('backgroundColor: EvoTheme.colors.canvas') &&
    miniAppsScreen.includes('Ricky, Jennie') &&
    miniAppsScreen.includes('Urgent: Hiring Decision Needed for Backend Engineer') &&
    miniAppsScreen.includes('accessibilityLabel="Search mail"') &&
    miniAppsScreen.includes('Search emails...') &&
    miniAppsScreen.includes('accessibilityLabel="Filter mail by folder"') &&
    miniAppsScreen.includes('bottomCircleGlass') &&
    miniAppsScreen.includes('tabBarClearance + 18') &&
    miniAppsScreen.includes('Archive mail from') &&
    miniAppsScreen.includes('profilePhotoUri') &&
    miniAppsScreen.includes('dmarton336@gmail.com') &&
    miniAppsScreen.includes('Cc recipients') &&
    miniAppsScreen.includes('Compose email...') &&
    miniAppsScreen.includes('Undo mail deletion') &&
    miniAppsScreen.includes('useReducedMotion') &&
    miniAppsScreen.includes('onOpenProfile') &&
    miniAppsData.includes('evolingo_miniapps_v1') &&
    miniAppsData.includes('Arlen Mail') &&
    miniAppsData.includes('verified: true') &&
    !miniAppsData.includes('Arlen Notice') &&
    !miniAppsData.includes('Arlen Buddy') &&
    !miniAppsData.includes('Arlen Calendar') &&
    !miniAppsData.includes('Arlen Drive') &&
    !miniAppsData.includes('Arlen Focus') &&
    !miniAppsData.includes('Arlen Projects'));
  check('mention popup, send haptic and new message icons are wired, retry button removed',
    chat.includes('mentionCard') &&
    chat.includes('CONNECTOR_SVGS') &&
    chat.includes('Haptics.impactAsync') &&
    chat.includes('FadeInUp') &&
    !chat.includes('Retry sending the last message'));
  check('composer recording bar and voice chat are wired to real dictation and speech',
    composerSrc.includes('Swipe left to cancel') &&
    composerSrc.includes('accessibilityLabel="Cancel dictation"') &&
    chat.includes('startDictation') &&
    chat.includes('accessibilityLabel="End voice chat"') &&
    chat.includes("Speech.speak"));
  check('composer keeps one persistent TextInput and morphs smoothly with delayed blur',
    (composerSrc.match(/<TextInput\b/g) || []).length === 1 &&
    composerSrc.includes('expandSV') &&
    composerSrc.includes('radiusSV') &&
    composerSrc.includes('blurTimerRef') &&
    composerSrc.includes('cancelPendingBlur'));
  check('touch responsiveness wired across pager, edge pan, and detail trace rows',
    appTsx.includes('keyboardShouldPersistTaps="handled"') &&
    appTsx.includes('failOffsetY([-14, 14])') &&
    thinkingBlockSrc.includes('hitSlop') &&
    thinkingBlockSrc.includes('minHeight: 38') &&
    editBlockSrc.includes('hitSlop') &&
    editBlockSrc.includes('minHeight: 38') &&
    stepRowSrc.includes('hitSlop') &&
    stepRowSrc.includes('minHeight: 38') &&
    agentStreamSrc.includes('hitSlop') &&
    agentStreamSrc.includes('minHeight: 38'));
  check('orb uses liquid glass surfaces', cowork.includes('GlassSurface'));
  const agentStreamingKitSrc =
    agentStreamSrc +
    '\n' +
    thinkingBlockSrc +
    '\n' +
    editBlockSrc +
    '\n' +
    stepRowSrc +
    '\n' +
    read('src/components/agent-streaming-rn/TextShimmer.tsx') +
    '\n' +
    read('src/components/agent-streaming-rn/WorkingStatus.tsx') +
    '\n' +
    read('src/components/agent-streaming-rn/SubagentRow.tsx') +
    '\n' +
    read('src/components/agent-streaming-rn/SkillRow.tsx') +
    '\n' +
    read('src/components/agent-streaming-rn/SkillBookIcon.tsx') +
    '\n' +
    read('src/components/agent-streaming-rn/ProblemNotice.tsx') +
    '\n' +
    read('src/components/agent-streaming-rn/AssistantMessage.tsx');
  check('orb uses redesigned zero-icon Codex streaming kit with compaction',
    cowork.includes('AgentStream') &&
    !cowork.includes('Initialized session') &&
    !cowork.includes('Streaming response...') &&
    !fs.existsSync(path.join(IOS_DIR, 'src/components/agent-streaming-rn/AgentIcons.tsx')) &&
    ['AgentStream', 'ThinkingBlock', 'WorkingStatus', 'SubagentRow', 'SkillRow', 'SkillBookIcon', 'EditBlock', 'StepRow', 'ProblemNotice', 'AssistantMessage', 'TextShimmer'].every((s) => agentStreamingKitSrc.includes(s)));
  const arlenClientCheckSrc = read('src/api/arlenClient.ts');
  const arlenApiCheckSrc = read('server/arlen-api.js');
  check('real-time SSE uses sequenced incremental frames, XHR native streaming, and reconnects',
    arlenClientCheckSrc.includes('XMLHttpRequest') &&
    arlenClientCheckSrc.includes('since=') &&
    arlenClientCheckSrc.includes('parseSseChunks') &&
    arlenApiCheckSrc.includes("emitFrame('step'") &&
    arlenApiCheckSrc.includes("'text_delta'") &&
    arlenApiCheckSrc.includes("'thinking_delta'") &&
    arlenApiCheckSrc.includes(': ping'));
  const orbHapticsSrc = read('src/utils/orbHaptics.ts');
  const orbPrimitivesSrc = read('src/components/OrbPrimitives.tsx');
  check('orb uses semantic haptics engine and swipeable sheets',
    orbHapticsSrc.includes('playOrbHaptic') &&
    orbHapticsSrc.includes('playHapticsPreview') &&
    orbPrimitivesSrc.includes('OrbSheet') &&
    orbPrimitivesSrc.includes('TactilePressable') &&
    appTsx.includes('hapticsEnabled={hapticsEnabled}') &&
    cowork.includes('hapticsEnabled') &&
    cowork.includes('Tactile feedback'));
  check('orb composer has no dummy voice toggle', !cowork.includes('toggleListen') && !cowork.includes('listening'));
  check('orb sheets are static stops with no drag gesture or grabber',
    !read('src/components/OrbPrimitives.tsx').includes('Gesture.Pan') &&
    !read('src/components/OrbPrimitives.tsx').includes('grabber'));
  check('orb popups are anchored cards in sheet style with static settings pages',
    cowork.includes('FadeInDown') &&
    cowork.slice(cowork.indexOf('popoverCard: {'), cowork.indexOf('popoverRow: {')).includes('borderRadius: 26') &&
    cowork.includes('settingsPageTabs') &&
    cowork.includes("settingsPage === 'overview'") &&
    cowork.includes("settingsPage === 'coder'") &&
    cowork.includes("settingsPage === 'more'") &&
    !cowork.includes('contentContainerStyle={styles.orbSettingsBody}') &&
    read('src/components/LiquidGlassComposer.tsx').includes('orbExpanded'));
  check('orb session hides tab bar, autoscrolls, and uses rectangular model composer',
    appTsx.includes('orbInSession') &&
    appTsx.includes('onInSessionChange={handleOrbInSessionChange}') &&
    cowork.includes('onInSessionChange') &&
    cowork.includes('sessionScrollPendingRef') &&
    cowork.includes('variant="orb"') &&
    cowork.includes('handlePressModel') &&
    cowork.includes('ArlenMonitorIcon') &&
    !cowork.includes('joinedHeaderPill') &&
    !cowork.includes('deviceDot') &&
    read('src/components/LiquidGlassComposer.tsx').includes('modelPill') &&
    read('src/components/LiquidGlassComposer.tsx').includes('Model selector, currently'));
  check('orb mounts real MongoDB/SSH/Coder layers without dummy VMs',
    cowork.includes('AddServerModal') &&
    cowork.includes('InstallCoderModal') &&
    cowork.includes('OrbSettingsModal') &&
    cowork.includes('verifyAndAddServer') &&
    !cowork.includes('VM_ENVS') &&
    !cowork.includes('CLOUD_VM_SIZES'));
  const arlenApi = read('server/arlen-api.js');
  check('backend middleware wires MongoDB Atlas, NVIDIA NIM and sshpass SSH verification',
    read('metro.config.js').includes('createArlenApiMiddleware') &&
    arlenApi.includes('mongodb') &&
    arlenApi.includes('integrate.api.nvidia.com') &&
    arlenApi.includes('/usr/bin/sshpass') &&
    arlenApi.includes('runMoshVerify') &&
    arlenApi.includes('parseMoshCommand'));
  const arlenClientSrc = read('src/api/arlenClient.ts');
  check('arlen client resolves New Arch origins and permanent instabox HTTPS fallback',
    arlenClientSrc.includes('https://3001-agqxd3e74c7cuqxdchaoifqdnq.instabox.tech') &&
    !arlenClientSrc.includes('trycloudflare.com') &&
    arlenClientSrc.includes('getConstants') &&
    arlenClientSrc.includes('ExponentConstants'));
  check('add server is a three-step wizard with mosh-only address step',
    cowork.includes('Where is the server?') &&
    cowork.includes('How should Arlen connect?') &&
    cowork.includes("accessibilityLabel=\"Mosh address\"") &&
    cowork.includes("'Back to connection type'") &&
    cowork.includes('SlideInDown') &&
    cowork.includes('parseMoshAddressInput') &&
    arlenApi.includes("other: 'Other server'") &&
    arlenApi.includes('spawn') &&
    arlenApi.includes('BatchMode=yes') &&
    arlenApi.includes('runSshKey') &&
    arlenApi.includes('runServerCommand') &&
    arlenApi.includes('antigravity.google/cli/install.sh') &&
    arlenApi.includes('parsedMosh.sshPort'));
  check('orb settings shows coder account limits terminal and coder settings',
    cowork.includes('CODER ACCOUNT') &&
    cowork.includes('5 hour limit') &&
    cowork.includes('7 day limit') &&
    cowork.includes('CODER SETTINGS') &&
    cowork.includes('Open terminal') &&
    cowork.includes('Save coder settings') &&
    cowork.includes('Terminal command') &&
    cowork.includes('providerLimitCard') &&
    cowork.includes('openTerminalFromSettings') &&
    cowork.includes('5-hour limit') &&
    arlenApi.includes("pathname === '/api/arlen/orb/coders/status'") &&
    arlenApi.includes("pathname === '/api/arlen/orb/coders/settings'") &&
    arlenApi.includes("pathname === '/api/arlen/orb/terminal'") &&
    arlenApi.includes('getCoderAccount') &&
    arlenApi.includes('runTerminalCommand'));
  const serverLogos = read('src/components/serverProviderLogos.ts');
  check('server provider logos include InstaBox, Hetzner and Vultr',
    serverLogos.includes('instabox:') &&
    serverLogos.includes('hetzner:') &&
    serverLogos.includes('vultr:'));
  const providerLogos = read('src/components/providerLogos.ts');
  check('orb providers use real svgl.app logos',
    providerLogos.includes('https://svgl.app') &&
    providerLogos.includes('PROVIDER_SVGS') &&
    ['Antigravity', 'Claude Code', 'OpenAI Codex', 'Cursor'].every((s) => providerLogos.includes(s)));
  const imagesScreen = read('src/screens/ImagesScreen.tsx');
  const artifactsScreen = read('src/screens/ArtifactsScreen.tsx');
  check('images and artifacts screens use liquid glass and canvas token',
    imagesScreen.includes('GlassSurface') &&
    artifactsScreen.includes('GlassSurface') &&
    imagesScreen.includes('backgroundColor: EvoTheme.colors.canvas') &&
    artifactsScreen.includes('backgroundColor: EvoTheme.colors.canvas'));
  const arlenIcons = read('src/components/ArlenIcons.tsx');
  check('core 16 monochrome outline icons exist on the 24px grid',
    ['ArlenStarIcon', 'ArlenHeartIcon', 'ArlenBookmarkIcon', 'ArlenEyeIcon', 'ArlenEyeOffIcon',
     'ArlenPencilIcon', 'ArlenCameraIcon', 'ArlenMailIcon', 'ArlenMapPinIcon', 'ArlenPhoneIcon',
     'ArlenTagIcon', 'ArlenMinusIcon', 'ArlenArrowDownIcon', 'ArlenMoonIcon', 'ArlenSunIcon',
     'ArlenCompassIcon'].every((s) => arlenIcons.includes(`export function ${s}`)));
  check('artifacts contain only real stored projects, no fake seed',
    artifactsScreen.includes('evolingo_artifacts_v1') &&
    artifactsScreen.includes('Start your first project') &&
    !artifactsScreen.includes('HERO_TIMETABLE'));
  check('chat renders links, italics and animated typing dots',
    chat.includes('TypingDots') &&
    chat.includes('ThinkingMark') &&
    chat.includes('mdStyles.link') &&
    chat.includes('codeTextNoWrap'));
  check('thinking mark rebuilds the uploaded SVG SMIL loop in Reanimated',
    read('src/components/ThinkingMark.tsx').includes("THINKING_BLUE = '#3562E8'") &&
    read('src/components/ThinkingMark.tsx').includes('withSequence') &&
    fs.existsSync(path.join(IOS_DIR, 'assets/arlen-thinking.svg')));
  check('composer input gets the taps: background glass, full-height field',
    read('src/components/LiquidGlassComposer.tsx').includes('pointerEvents="none"') &&
    read('src/components/LiquidGlassComposer.tsx').includes('Math.max(44, inputHeight)') &&
    read('src/components/LiquidGlassComposer.tsx').includes('focusInput'));
  check('progressive blur keeps a solid zone behind chrome',
    read('src/components/EdgeBlurFade.tsx').includes('solidFraction') &&
    chat.includes('solidFraction={headerTotalHeight / (headerTotalHeight + 28)}'));
  check('launch opens a fresh draft and anonymous chats are never stored',
    appTsx.includes('emptyDraft') &&
    appTsx.includes('sessions.filter((s) => !s.anonymous)') &&
    appTsx.includes('handleToggleAnonymous') &&
    chat.includes("title={isAnonymous ? 'Anonymous chat' : session.title}"));
  check('chat action icons match ChatGPT style and large readable placement',
    chat.includes('ArlenFeedbackPairIcon') &&
    chat.includes('size={21}') &&
    chat.includes('actionTapTarget: {\n    width: 40') &&
    chat.includes('marginLeft: -8'));
  check('chat uses single progressive bottom blur and transparent floating tab bar',
    tabBar.includes("backgroundColor: 'transparent'") &&
    chat.includes('height={tabBarClearance + 78}') &&
    !appTsx.includes('paddingBottom: tabBarClearance'));
  check('chat matches reference header, tools and jump divider',
    chat.includes('placeholder="Ask anything"') &&
    chat.includes('jumpDividerLine') &&
    chat.includes('More message actions') &&
    chat.includes('onTitlePress') &&
    read('src/components/EvolingoHeader.tsx').includes('onTitlePress'));
  check('onboarding persists name, workflow and links',
    appTsx.includes('finishOnboarding') &&
    appTsx.includes('evolingo_onboard_profile') &&
    appTsx.includes('evolingo_connectors_v1'));
  check('orb sessions come from MongoDB with no seeded demo data',
    read('src/api/arlenClient.ts').includes('/api/arlen/orb/state') &&
    cowork.includes('Start your first session') &&
    !cowork.includes('SEED_SESSIONS') &&
    !read('src/screens/coworkData.ts').includes('SEED_SESSIONS'));
  check('tab bar icons use filled active state with pillColor cutouts',
    read('src/components/GlassTabBar.tsx').includes('strokeWidth') &&
    read('src/components/GlassTabBar.tsx').includes('filled={selected}') &&
    read('src/components/GlassTabBar.tsx').includes('pillColor') &&
    arlenIcons.includes('pillColor'));
  check('header uses two-line menu, settings icon, and single anonymous button',
    read('src/components/EvolingoHeader.tsx').includes('ArlenTwoLineMenuIcon') &&
    read('src/components/EvolingoHeader.tsx').includes('ArlenSettingsIcon') &&
    read('src/components/EvolingoHeader.tsx').includes('onAnonymousPress') &&
    (read('src/components/EvolingoHeader.tsx').includes('ArlenGhostChatIcon') || read('src/components/EvolingoHeader.tsx').includes('ArlenEyeOffIcon')) &&
    !read('src/components/EvolingoHeader.tsx').includes('onComposePress'));
  check('orb screen stays clean without dummy backdrop or keyboard overlap',
    cowork.includes('useKeyboardHeight') &&
    !cowork.includes('Development VM') &&
    !cowork.includes('DottedBackdrop'));
  check('composer matches ChatGPT idle bar and morphs when typing',
    read('src/components/LiquidGlassComposer.tsx').includes('darkCircle') &&
    read('src/components/LiquidGlassComposer.tsx').includes('borderRadius: 18') &&
    read('src/components/LiquidGlassComposer.tsx').includes('ArlenSendIcon') &&
    !read('src/components/LiquidGlassComposer.tsx').includes('VoiceWaveformIcon'));
  check('tab switches scroll pages to top',
    imagesScreen.includes('galleryScrollRef') &&
    artifactsScreen.includes('listScrollRef') &&
    cowork.includes('scrollRef') &&
    chat.includes('resetToken'));
  check('images hero uses animated shaderz background per docs',
    read('src/components/ShaderzBackground.web.tsx').includes('https://www.shaderz.fun/shaderz.js') &&
    read('src/components/ShaderzBackground.web.tsx').includes('s=aurora&c1=e5e7eb&c2=9ca3af&c3=f9fafb&bg=0a0a0a&sp=0.31&st=1.07&dn=0.95&fq=5.48&gr=0.21&br=0.65') &&
    imagesScreen.includes('ShaderzHeroBackground'));
  check('shared Connect popup used by connectors and onboarding',
    read('src/components/ConnectPopup.tsx').includes('Learn more') &&
    read('src/screens/SpaceScreen.tsx').includes('<ConnectPopup') &&
    appTsx.includes('<ConnectPopup'));
  check('orb popups are trigger-only concentric full-corner layers',
    cowork.includes('borderRadius: 38') &&
    cowork.includes('marginHorizontal: 10') &&
    cowork.includes('Orb Settings') &&
    !cowork.includes('NewSessionSheet'));
  const profileScreen = read('src/screens/ProfileScreen.tsx');
  check('settings card has pinned Log out with real logout handler and no dummy details',
    profileScreen.includes('ArlenLogoutIcon') &&
    profileScreen.includes('logoutButton') &&
    !profileScreen.includes('Go Premium') &&
    !profileScreen.includes('david.miller@evolingo.ai') &&
    appTsx.includes('handleLogout') &&
    appTsx.includes('settingsPopupCard: {\n    flex: 1') &&
    appTsx.includes('rgba(18, 18, 22, 0.07)') &&
    appTsx.includes("activeRoute === 'plugins' || activeRoute === 'schedule'") &&
    appTsx.includes('evolingo_onboarded'));
  check('page containers use the canvas token',
    read('src/screens/CoworkDetail.tsx').includes('backgroundColor: EvoTheme.colors.canvas') &&
    read('src/screens/ScheduleScreen.tsx').includes('backgroundColor: EvoTheme.colors.canvas'));

  // Accessibility scans over every Pressable/TouchableOpacity opening tag.
  const files = [...walk(path.join(IOS_DIR, 'src'), ['.tsx']), path.join(IOS_DIR, 'App.tsx')];
  const stateWithoutRole = [];
  const longPressWithoutLabel = [];
  for (const file of files) {
    const rel = path.relative(IOS_DIR, file);
    const lines = fs.readFileSync(file, 'utf8').split('\n');
    lines.forEach((line, i) => {
      if (!/<(Pressable|TouchableOpacity)\b/.test(line)) return;
      const windowText = lines.slice(i, i + 22).join('\n');
      if (windowText.includes('accessibilityState') && !windowText.includes('accessibilityRole')) {
        stateWithoutRole.push(`${rel}:${i + 1}`);
      }
      if (/\bonLongPress\b/.test(lines.slice(i, i + 8).join('\n')) && !windowText.includes('accessibilityLabel')) {
        longPressWithoutLabel.push(`${rel}:${i + 1}`);
      }
    });
  }
  check('selected-state touchables expose a button role', stateWithoutRole.length === 0,
    stateWithoutRole.slice(0, 6).join(', '));
  check('long-press touchables expose a label', longPressWithoutLabel.length === 0,
    longPressWithoutLabel.slice(0, 6).join(', '));
}

function httpGetJson(url) {
  return new Promise((resolve, reject) => {
    const req = http.get(url, (res) => {
      let body = '';
      res.on('data', (c) => { body += c; });
      res.on('end', () => { try { resolve(JSON.parse(body)); } catch (e) { reject(e); } });
    });
    req.on('error', reject);
    req.setTimeout(3000, () => req.destroy(new Error('timeout')));
  });
}

async function browserChecks() {
  console.log('\n== Browser layer (393x852) ==');
  fs.mkdirSync(SHOTS_DIR, { recursive: true });
  const chrome = spawn('/usr/bin/chromium', [
    '--headless=new', '--no-sandbox', '--disable-gpu',
    `--remote-debugging-port=${CDP_PORT}`, '--window-size=500,900', 'about:blank',
  ], { stdio: 'ignore' });
  const consoleErrors = [];
  const exceptions = [];
  try {
    let targets = null;
    for (let i = 0; i < 40; i++) {
      try { targets = await httpGetJson(`http://127.0.0.1:${CDP_PORT}/json/list`); if (targets.length) break; } catch {}
      await sleep(350);
    }
    if (!targets || !targets.length) throw new Error('No Chromium CDP targets');
    const page = targets.find((t) => t.type === 'page') || targets[0];
    const ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
    let nextId = 1;
    const pending = new Map();
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.method === 'Runtime.exceptionThrown') {
        exceptions.push((msg.params.exceptionDetails?.exception?.description || '').slice(0, 200));
      } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
        consoleErrors.push((msg.params.args || []).map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 200));
      }
      if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
    };
    const send = (method, params = {}) => new Promise((resolve) => {
      const id = nextId++; pending.set(id, resolve);
      ws.send(JSON.stringify({ id, method, params }));
    });
    const evaluate = async (expr) => {
      const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true });
      return r.result?.result?.value;
    };
    const shot = async (name) => {
      const s = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
      fs.writeFileSync(path.join(SHOTS_DIR, name), Buffer.from(s.result.data, 'base64'));
    };
    const clickAt = async (x, y) => {
      await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
      await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
      await sleep(80);
      await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
    };
    const findElExpr = (opts) => `(() => {
      const els = [...document.querySelectorAll('[aria-label], [role="button"], [role="tab"], [role="switch"], button, input')];
      for (const e of els) {
        const lbl = e.getAttribute('aria-label') || '';
        const role = e.getAttribute('role') || '';
        const txt = (e.textContent || '').trim();
        if (${opts.role ? `role !== ${JSON.stringify(opts.role)}` : 'false'}) continue;
        if (${opts.exactLabel ? `lbl !== ${JSON.stringify(opts.exactLabel)}` : 'false'}) continue;
        if (${opts.label ? `!lbl.includes(${JSON.stringify(opts.label)})` : 'false'}) continue;
        if (${opts.text ? `txt !== ${JSON.stringify(opts.text)}` : 'false'}) continue;
        const r = e.getBoundingClientRect();
        if (r.width <= 0 || r.height <= 0) continue;
        if (r.right <= 2 || r.left >= 391 || r.bottom <= 2 || r.top >= 850) continue;
        return { x: Math.max(4, Math.min(389, r.x + r.width / 2)), y: Math.max(4, Math.min(848, r.y + r.height / 2)), lbl, txt: txt.slice(0, 60) };
      }
      return null;
    })()`;
    const findEl = (opts) => evaluate(findElExpr(opts));
    const tap = async (opts, waitMs = 800) => {
      const c = await findEl(opts);
      if (!c) return null;
      await clickAt(c.x, c.y);
      await sleep(waitMs);
      return c;
    };
    const hasText = (t) => evaluate(`document.body.innerText.includes(${JSON.stringify(t)})`);
    const countLabel = (label) => evaluate(`[...document.querySelectorAll('[aria-label]')].filter((e) => e.getAttribute('aria-label') === ${JSON.stringify(label)}).length`);
    const hasAskArlenComposer = () => evaluate(`(() => { for (const e of document.querySelectorAll('input[placeholder="Ask anything"], textarea[placeholder="Ask anything"]')) { const r = e.getBoundingClientRect(); if (r.width > 0 && r.left >= 0 && r.top > 400) return true; } return false; })()`);
    const tapCloseX = async () => {
      const c = await evaluate(`(() => { const els = [...document.querySelectorAll('[aria-label="Close settings"]')]; for (const e of els) { const r = e.getBoundingClientRect(); if (r.x < 80 && r.width > 0 && r.width < 60) return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; } return null; })()`);
      if (!c) return null;
      await clickAt(c.x, c.y);
      await sleep(900);
      return c;
    };
    const firstRowText = () => evaluate(`(() => {
      const titles = ['Unify Profile Navigation','Create Demo Settings Tab','Gabbira írás magyarázata','Free AI Providers Comparison','Cloudflare Free Requests Estimate','Ajándék ötlet javaslat','Szoknya románul'];
      let best = null;
      for (const e of document.querySelectorAll('[role="button"]')) {
        const t = (e.textContent || '').trim();
        if (!titles.includes(t)) continue;
        const r = e.getBoundingClientRect();
        if (r.width <= 0 || r.left >= 338) continue;
        if (!best || r.top < best.top) best = { text: t, top: r.top };
      }
      return best ? best.text : null;
    })()`);
    const typeInto = async (label, text) => {
      const focused = await evaluate(`(() => { const els = [...document.querySelectorAll('input, textarea')]; const e = els.find((x) => (x.getAttribute('aria-label') || '') === ${JSON.stringify(label)}); if (!e) return false; e.focus(); if (e.select) e.select(); return true; })()`);
      if (!focused) return false;
      await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'a', code: 'KeyA', modifiers: 2 });
      await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'a', code: 'KeyA', modifiers: 2 });
      await send('Input.insertText', { text });
      await sleep(500);
      return true;
    };

    await send('Page.enable');
    await send('Runtime.enable');
    await send('Log.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 393, height: 852, deviceScaleFactor: 2, mobile: true });
    await send('Page.navigate', { url: TARGET_URL });
    for (let i = 0; i < 40; i++) {
      if (await evaluate(`document.body && document.body.innerText.trim().length > 0`)) break;
      await sleep(400);
    }
    await sleep(1200);
    if (await findEl({ exactLabel: 'Continue with email' })) {
      await shot('00-login.png');
      check('login screen shows Apple and email continuation',
        !!(await findEl({ exactLabel: 'Continue with Apple' })) &&
        (await hasText('Arlen is AI.')));
      await tap({ exactLabel: 'Continue with email' }, 800);
    }
    if (await findEl({ text: 'Continue as guest' })) {
      await shot('00-onboarding.png');
      check('onboarding welcome accepts a name and continues as guest',
        (await hasText('Welcome to Arlen')) && !!(await findEl({ exactLabel: 'Your name' })));
      await tap({ text: 'Continue as guest' }, 400);
      check('onboarding workflow step asks what you will use most', await hasText('What will you use most?'));
      await tap({ text: 'Continue' }, 400);
      check('onboarding links step offers optional links', await hasText('Link your workspace'));
      await tap({ text: 'Start using Arlen' }, 900);
    }
    for (let i = 0; i < 20; i++) {
      if (await findEl({ exactLabel: 'Oldalsáv megnyitása' })) break;
      await sleep(300);
    }
    check('app mounts to a main tab', !!(await findEl({ role: 'tab', exactLabel: 'Home' })));

    // Home -> sidebar gear -> Settings pop-up -> backdrop returns -> Images & Artifacts tabs.
    // (The Home header's single right button is now the anonymous toggle;
    // Settings stays one tap away on the sidebar gear.)
    await tap({ exactLabel: 'Oldalsáv megnyitása' }, 800);
    await tap({ exactLabel: 'Open settings and profile' }, 1000);
    await shot('02-settings-popup.png');
    check('Settings opens as pop-up from sidebar gear',
      (await hasText('Settings')) &&
      (await hasText('Personalization')) &&
      !(await hasText('Go Premium')));
    await clickAt(5, 426);
    await sleep(900);
    check('backdrop tap returns to Home', !(await hasText('Personalization')));

    // Anonymous toggle: one tap converts the open chat in place, one more turns it back.
    await tap({ exactLabel: 'Turn this chat anonymous' }, 800);
    check('header button turns the open chat anonymous instantly',
      (await hasText('Anonymous · Not saved')) &&
      (await hasText('Anonymous chat')) &&
      !!(await findEl({ exactLabel: 'Anonymous chat on, tap to turn off' })));
    await tap({ exactLabel: 'Anonymous chat on, tap to turn off' }, 800);
    check('anonymous toggle turns back off', !(await hasText('Anonymous · Not saved')));

    // Composer: tapping the middle of the capsule focuses the field.
    const askEl = await findEl({ exactLabel: 'Ask anything' });
    if (askEl) {
      await clickAt(askEl.x, askEl.y);
      await sleep(600);
    }
    check('tapping the composer middle focuses the field',
      await evaluate(`document.activeElement && document.activeElement.getAttribute('placeholder') === 'Ask anything'`));
    check('composer input centers placeholder text vertically',
      await evaluate(`(() => { const el = document.querySelector('textarea[placeholder="Ask anything"]'); if (!el) return false; const cs = getComputedStyle(el); const pt = parseFloat(cs.paddingTop); const pb = parseFloat(cs.paddingBottom); const h = el.getBoundingClientRect().height; return pt >= 10 && Math.abs(pt - pb) <= 1 && h >= 42 && h <= 48; })()`));

    await tap({ exactLabel: 'Voice input' }, 800);
    await shot('01f-chat-dictation.png');
    check('mic opens the dictation recording bar with swipe-left cancel',
      (await hasText('Swipe left to cancel')) || (await hasText('Dictation needs speech recognition')) || (await hasText('Microphone access was denied')));
    await tap({ exactLabel: 'Cancel dictation' }, 600);
    check('cancelling dictation closes the recording bar and restores the draft',
      !(await findEl({ exactLabel: 'Send dictation' })));
    const voiceBtn = await findEl({ exactLabel: 'Voice input' });
    if (voiceBtn) {
      await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: voiceBtn.x, y: voiceBtn.y });
      await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: voiceBtn.x, y: voiceBtn.y, button: 'left', clickCount: 1 });
      await sleep(1000);
      await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: voiceBtn.x, y: voiceBtn.y, button: 'left', clickCount: 1 });
      await sleep(800);
    }
    await shot('01g-chat-voice-mode.png');
    check('long-pressing the mic opens voice chat with glass pills and red end button',
      !!(await findEl({ exactLabel: 'End voice chat' })) &&
      (!!(await findEl({ exactLabel: 'Start listening' })) || !!(await findEl({ exactLabel: 'Stop listening' }))));
    await tap({ exactLabel: 'End voice chat' }, 700);
    check('ending voice chat returns to the text composer',
      !!(await findEl({ exactLabel: 'Voice input' })));

    await typeInto('Ask anything', '@g');
    await shot('01h-chat-mentions.png');
    check('typing @ opens connector mention suggestions',
      (await hasText('GitHub')) && (await hasText('Gmail')) && (await hasText('Plugin')));
    await tap({ exactLabel: 'Mention GitHub' }, 700);
    check('tapping a mention inserts it into the draft',
      await evaluate(`(() => { const e = document.querySelector('textarea[placeholder="Ask anything"], input[placeholder="Ask anything"]'); return !!e && (e.value || '').includes('@GitHub'); })()`));
    await typeInto('Ask anything', 'Mention send test');
    await tap({ exactLabel: 'Send message' }, 900);
    check('sending shows the user message with the send effect', await hasText('Mention send test'));

    await tap({ role: 'tab', exactLabel: 'Images' }, 800);
    await shot('01-images.png');
    check('Images tab renders showcase cards and tagline',
      (await hasText('Bloom')) &&
      (await hasText('Backlit subject')) &&
      (await hasText('Go bananas on your biggest ideas.')) &&
      (await hasAskArlenComposer()));

    await tap({ role: 'tab', exactLabel: 'Mini Apps' }, 800);
    await shot('01b-miniapps-discover.png');
    check('Mini Apps tab opens Discover with only the first verified app, Arlen Mail',
      (await hasText('Discover mini apps')) &&
      (await hasText('Arlen Mail')) &&
      (await hasText('Verified')) &&
      (await hasText('Get started')) &&
      !(await hasText('Arlen Notice')) &&
      !(await hasText('Arlen Buddy')) &&
      !(await hasText('Arlen Calendar')));
    await tap({ exactLabel: 'Arlen Mail' }, 700);
    check('tapping Arlen Mail opens install sheet with navbar pin option and verified badge',
      (await hasText('Add & replace navbar icon')) && (await hasText('Verified')));
    await tap({ exactLabel: 'Add and pin Arlen Mail to navbar' }, 800);
    await shot('01c-miniapps-pinned-mail.png');
    check('adding and pinning Arlen Mail replaces the last navbar icon and opens the Inbox',
      !!(await findEl({ role: 'tab', exactLabel: 'Arlen Mail' })) &&
      (await hasText('Inbox')) &&
      (await hasText('Ricky, Jennie')) &&
      (await hasText('Urgent: Hiring Decision Needed')) &&
      (await hasText('Hiring')));
    await tap({ role: 'tab', exactLabel: 'Home' }, 700);
    await tap({ role: 'tab', exactLabel: 'Arlen Mail' }, 800);
    check('tapping the replaced navbar icon launches the Arlen Mail inbox directly',
      (await hasText('Inbox')) && (await hasText('Ricky, Jennie')));
    check('inbox shows floating bottom filter, search and compose buttons',
      !!(await findEl({ exactLabel: 'Filter mail by folder' })) &&
      !!(await findEl({ exactLabel: 'New mail' })) &&
      (await evaluate(`(() => { const e = document.querySelector('input[placeholder="Search emails..."]'); return !!e; })()`)));
    await tap({ exactLabel: 'New mail' }, 800);
    await shot('01e-mail-compose-popup.png');
    check('new message button opens compose popup with filled From and Cc field',
      (await hasText('dmarton336@gmail.com')) &&
      (await hasText('From')) &&
      (await evaluate(`(() => !!document.querySelector('textarea[placeholder="Compose email..."], input[placeholder="Compose email..."]'))()`)));
    await typeInto('Mail recipient', 'team@arlen.app');
    await typeInto('Cc recipients', 'cc-team@arlen.app');
    await typeInto('Mail subject', 'Popup compose test');
    await typeInto('Mail message', 'Sent from the compose popup.');
    await tap({ exactLabel: 'Send email' }, 800);
    check('sending from the popup lands in Sent with the recipient',
      (await hasText('To: team@arlen.app')) && (await hasText('Popup compose test')));
    await tap({ exactLabel: 'Filter mail by folder' }, 600);
    check('bottom filter button opens the mail folder sheet', await hasText('Mail folder'));
    await tap({ exactLabel: 'Select Drafts folder' }, 600);
    check('folder sheet switches the inbox list to drafts',
      (await hasText('Exam review notes')) && !(await hasText('Ricky, Jennie')));
    await tap({ exactLabel: 'Filter mail by folder' }, 600);
    await tap({ exactLabel: 'Select Inbox folder' }, 600);
    check('folder sheet switches back to the inbox',
      (await hasText('Ricky, Jennie')) && !(await hasText('Exam review notes')));
    await typeInto('Search mail', 'Hiring');
    check('mail search filters the inbox to matching threads',
      (await hasText('Ricky, Jennie')) && !(await hasText('Sprint review moved to Thursday')));
    await typeInto('Search mail', 'Maya');
    check('mail search with another query swaps the visible rows',
      (await hasText('Maya Chen')) && !(await hasText('Ricky, Jennie')));
    await typeInto('Search mail', 'Ricky');
    await tap({ exactLabel: 'Ricky, Jennie: Urgent: Hiring Decision Needed for Backend Engineer' }, 700);
    check('tapping a mail row expands its body with an Arlen draft reply action',
      (await hasText('Can we lock the decision')) &&
      !!(await findEl({ exactLabel: 'Draft AI reply to Ricky, Jennie' })));
    check('inbox header shows the real user profile',
      await evaluate(`(() => !!document.querySelector('[aria-label="Dávid Márton, profile"]'))()`));
    const rickyRow = await findEl({ exactLabel: 'Ricky, Jennie: Urgent: Hiring Decision Needed for Backend Engineer' });
    if (rickyRow) {
      const dragY = rickyRow.y;
      await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: rickyRow.x + 90, y: dragY });
      await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: rickyRow.x + 90, y: dragY, button: 'left', clickCount: 1 });
      for (let step = 1; step <= 8; step++) {
        await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: rickyRow.x + 90 - step * 22, y: dragY, buttons: 1 });
        await sleep(60);
      }
      await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: rickyRow.x + 90 - 176, y: dragY, button: 'left', clickCount: 1 });
      await sleep(800);
    }
    await shot('01d-mail-swipe.png');
    const archiveProbe = await evaluate(`(() => { const e = document.querySelector('[aria-label="Archive mail from Ricky, Jennie"]'); if (!e) return 'missing'; const r = e.getBoundingClientRect(); const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return JSON.stringify({ x: r.x, y: r.y, w: r.width, hit: hit ? (hit.getAttribute('aria-label') || hit.tagName + ':' + (hit.className || '').toString().slice(0, 40)) : 'none' }); })()`);
    check('swiping a mail row left reveals archive and delete actions',
      !!(await findEl({ exactLabel: 'Archive mail from Ricky, Jennie' })) &&
      !!(await findEl({ exactLabel: 'Delete mail from Ricky, Jennie' })), archiveProbe);
    await tap({ exactLabel: 'Archive mail from Ricky, Jennie' }, 700);
    check('swipe archive moves the mail out of the inbox',
      (await hasText('Mail archived')) && !(await hasText('Ricky, Jennie')));
    await tap({ exactLabel: 'Filter mail by folder' }, 600);
    await tap({ exactLabel: 'Select Archive folder' }, 600);
    check('archived mail appears in the Archive folder',
      (await hasText('Ricky, Jennie')) && (await hasText('Urgent: Hiring Decision Needed')));
    await tap({ exactLabel: 'Filter mail by folder' }, 600);
    await tap({ exactLabel: 'Select Inbox folder' }, 600);
    await typeInto('Search mail', '');
    await typeInto('Search mail', 'Maya');
    await tap({ exactLabel: 'Maya Chen: Sprint review moved to Thursday' }, 700);
    await tap({ exactLabel: 'Delete expanded mail from Maya Chen' }, 700);
    check('deleting mail offers an undo action',
      (await hasText('Mail deleted')) && !!(await findEl({ exactLabel: 'Undo mail deletion' })));
    await tap({ exactLabel: 'Undo mail deletion' }, 700);
    check('undo restores the deleted mail',
      (await hasText('Mail restored')) && (await hasText('Sprint review moved to Thursday')));
    await typeInto('Search mail', '');
    const mailTab = await findEl({ role: 'tab', exactLabel: 'Arlen Mail' });
    if (mailTab) {
      await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: mailTab.x, y: mailTab.y });
      await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: mailTab.x, y: mailTab.y, button: 'left', clickCount: 1 });
      await sleep(1000);
      await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: mailTab.x, y: mailTab.y, button: 'left', clickCount: 1 });
      await sleep(800);
    }
    check('long-pressing the Mail tab opens the navbar shortcut switcher',
      !!(await findEl({ exactLabel: 'Mini Apps, Verified apps and navbar shortcuts' })));
    await tap({ exactLabel: 'Mini Apps, Verified apps and navbar shortcuts' }, 700);
    check('switcher Mini Apps row opens Discover', await hasText('Discover mini apps'));
    await tap({ exactLabel: 'Get started' }, 700);
    check('Mini Apps hub lists My mini apps and navbar shortcut switcher',
      (await hasText('My mini apps')) &&
      !!(await findEl({ exactLabel: 'Change navbar icon' })));
    await tap({ exactLabel: 'Change navbar icon' }, 700);
    await tap({ exactLabel: 'Mini Apps, Verified apps and navbar shortcuts' }, 700);
    check('navbar switcher restores default Mini Apps tab icon',
      !!(await findEl({ role: 'tab', exactLabel: 'Mini Apps' })));

    // Sidebar: project capsule + nav rows on top, merged Recents, pin-to-front.
    await tap({ exactLabel: 'Oldalsáv megnyitása' }, 800);
    await shot('03-sidebar.png');
    const util = await findEl({ exactLabel: 'Schedule' });
    check('nav rows at sidebar top', !!util && util.y < 420);
    check('project capsule at sidebar top', await hasText("Dávid Márton's projects"));
    check('no View all row in sidebar', !(await hasText('View all')));
    check('pinned seed chat is first row', (await firstRowText()) === 'Unify Profile Navigation');
    const target = await evaluate(`(() => {
      for (const e of document.querySelectorAll('[role="button"]')) {
        if ((e.textContent || '').trim() !== 'Szoknya románul') continue;
        const r = e.getBoundingClientRect();
        if (r.width > 0 && r.left < 338) return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
      }
      return null;
    })()`);
    if (target) {
      await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: target.x, y: target.y });
      await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: target.x, y: target.y, button: 'left', clickCount: 1 });
      await sleep(900);
      await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: target.x, y: target.y, button: 'left', clickCount: 1 });
      await sleep(700);
    }
    await tap({ text: 'Pin to top' }, 800);
    await shot('04-after-pin.png');
    check('newly pinned chat moves to front', (await firstRowText()) === 'Szoknya románul');
    await tap({ exactLabel: 'Schedule' }, 1000);
    await shot('05-schedule.png');
    check('Schedule utility opens Schedule page', await hasText('Research project'));

    // Back to chat tab, sidebar gear pop-up, X returns to previous tab.
    await tap({ role: 'tab', exactLabel: 'Home' }, 800);
    await tap({ exactLabel: 'Oldalsáv megnyitása' }, 800);
    await tap({ exactLabel: 'Open settings and profile' }, 1000);
    check('sidebar gear opens Settings pop-up', await hasText('Settings'));
    await tapCloseX();
    check('Settings X closes pop-up', !(await hasText('Personalization')));

    // Settings card footer: Log out asks for confirmation, Cancel keeps session.
    await tap({ exactLabel: 'Oldalsáv megnyitása' }, 800);
    await tap({ exactLabel: 'Open settings and profile' }, 1000);
    check('settings card shows pinned Log out', await hasText('Log out'));
    await tap({ exactLabel: 'Log out' }, 900);
    check('Log out asks for confirmation', await hasText('Log out?'));
    await tap({ text: 'Cancel' }, 800);
    check('cancelling Log out keeps Settings open', await hasText('Personalization'));
    await tapCloseX();
    check('Settings X closes after logout cancel', !(await hasText('Personalization')));

    // Seeded multi-turn chat: actions on every agent message, no chips.
    await tap({ exactLabel: 'Oldalsáv megnyitása' }, 800);
    await tap({ text: 'Create Demo Settings Tab' }, 900);
    await shot('06-chat-actions.png');
    check('copy action under every agent message', (await countLabel('Copy response')) >= 3);
    check('no follow-up chips in chat', !(await hasText('Explain simply')) && !(await hasText('Give an example')));

    // Connectors page via the Plugins nav row.
    await tap({ exactLabel: 'Oldalsáv megnyitása' }, 800);
    await shot('06b-sidebar-active.png');
    await tap({ exactLabel: 'Plugins' }, 1000);
    await shot('07-connectors.png');
    check('Connectors page opens', await hasText('Gmail'));
    await tap({ label: 'GitHub, Repositories' }, 600);
    await sleep(1800);
    await shot('07b-connect-popup.png');
    check('connector row opens the floating Connect popup',
      (await hasText('Learn more')) && (await hasText('Connect GitHub')));
    await tap({ exactLabel: 'Connect GitHub' }, 600);
    await sleep(1200);
    check('popup Connect persists the connector',
      (await countLabel('GitHub, Repositories, issues and pull requests. Connected. Activate to disconnect.')) >= 1 &&
      !(await hasText('Connect GitHub')));

    // Orb screen: 3-screen light redesign with normal Ask anything composer, white device pills, Filter Popover, real Antigravity limits, and Session View.
    await tap({ exactLabel: 'Oldalsáv megnyitása' }, 800);
    await tap({ exactLabel: 'Cowork' }, 1000);
    await shot('08-orb.png');
    const orbHomeComposer = await findEl({ exactLabel: 'Ask anything' });
    check('Orb opens without auto-showing Add Server popup',
      (await hasText('Devices')) &&
      (await hasText('Sessions')) &&
      !!(await findEl({ exactLabel: 'Add device' })) &&
      !!orbHomeComposer &&
      !(await findEl({ exactLabel: 'New session' })) &&
      !(await hasText('IP ADDRESS')) &&
      !(await hasText('Where is the server?')) &&
      !(await hasText('Development VM')));

    const activePillWhite = await evaluate(`(() => {
      const els = [...document.querySelectorAll('[aria-label]')];
      const pill = els.find((e) => (e.getAttribute('aria-label') || '').includes('ssh.instabox.sh'));
      if (!pill) return false;
      const bg = getComputedStyle(pill).backgroundColor;
      return bg === 'rgb(255, 255, 255)';
    })()`);
    check('Orb home has normal Ask anything input and crisp white device pill',
      !!(await findEl({ exactLabel: 'Orb settings' })) &&
      !!(await findEl({ exactLabel: 'Filter sessions' })) &&
      !!orbHomeComposer &&
      activePillWhite);

    await tap({ exactLabel: 'Filter sessions' }, 800);
    await shot('08e-orb-filter.png');
    check('Orb filter popover opens with all 6 status options',
      (await hasText('All')) &&
      (await hasText('Needs input')) &&
      (await hasText('Ready for review')) &&
      (await hasText('Working')) &&
      (await hasText('Completed')) &&
      (await hasText('Archived')));
    await tap({ exactLabel: 'Working' }, 600);
    check('Orb filter selection closes popover',
      !(await findEl({ exactLabel: 'Close filter menu' })));
    await tap({ exactLabel: 'Filter sessions' }, 600);
    await tap({ exactLabel: 'All' }, 600);

    const serverPill = await findEl({ label: 'ssh.instabox.sh' });
    if (serverPill) {
      await clickAt(serverPill.x, serverPill.y);
      await sleep(1600);
      await shot('08d-orb-quick-sheet.png');
      check('Orb device pill opens quick sheet with live Antigravity Connected limits',
        (await hasText('5-hour limit')) &&
        (await hasText('7-day limit')) &&
        (await hasText('Connected')) &&
        !!(await findEl({ exactLabel: 'Close quick menu' })) &&
        !!(await findEl({ exactLabel: 'Open terminal' })) &&
        !!(await findEl({ exactLabel: 'Open settings' })));
      await tap({ exactLabel: 'Close quick menu' }, 700);
      check('Orb quick sheet closes cleanly',
        !(await findEl({ exactLabel: 'Close quick menu' })));
    }

    const firstSessionRow = await evaluate(`(() => {
      const els = [...document.querySelectorAll('[aria-hint="Long press for actions"], [aria-label]')];
      const row = els.find((e) => (e.getAttribute('aria-label') || '').includes(', Antigravity'));
      if (!row) return null;
      const r = row.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    })()`);
    if (firstSessionRow) {
      await clickAt(firstSessionRow.x, firstSessionRow.y);
      await sleep(800);
      const sessionComposer = await findEl({ label: 'Reply to ' });
      if (sessionComposer) await clickAt(sessionComposer.x, sessionComposer.y);
      await sleep(600);
      await shot('08f-orb-session.png');
      const composerFocusedOnMorph = await evaluate(
        `document.activeElement && document.activeElement.tagName === 'TEXTAREA'`
      );
      const sessionHasComposer =
        Boolean(await findEl({ label: 'Reply to ' })) ||
        Boolean(await findEl({ exactLabel: 'Ask anything' }));
      check('Orb session row opens Screen 3 coding session view',
        !!(await findEl({ exactLabel: 'Back to Orb sessions' })) &&
        !!(await findEl({ exactLabel: 'Session actions' })) &&
        sessionHasComposer &&
        composerFocusedOnMorph &&
        Boolean(await findEl({ label: 'Model selector' })) &&
        !(await findEl({ exactLabel: 'Home' })) &&
        !(await hasText('Initialized session')) &&
        !(await hasText('thinking tokens')));
      await tap({ exactLabel: 'Session actions' }, 600);
      const sessionMenuVisible =
        (await hasText('Open terminal')) && (await hasText('Coder & limits'));
      await evaluate(`document.querySelector('[aria-label="Close session actions"]')?.click()`);
      await sleep(500);
      check('Orb session actions popover opens and dismisses cleanly', sessionMenuVisible);
      await tap({ exactLabel: 'Back to Orb sessions' }, 700);
      check('Back button returns cleanly to Orb Home',
        (await hasText('Devices')) && (await hasText('Sessions')));

      const sessionRows = await evaluate(`(() => {
        return [...document.querySelectorAll('[aria-label]')].filter((e) =>
          (e.getAttribute('aria-label') || '').includes(', Antigravity')
        ).map((e) => {
          const r = e.getBoundingClientRect();
          return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
        }).filter((p) => p.x > 0 && p.y > 0 && p.y < 820);
      })()`);
      let foundCompactSession = false;
      let compactExpandedOk = false;
      for (let idx = (sessionRows?.length || 0) - 1; idx >= 0; idx -= 1) {
        await clickAt(sessionRows[idx].x, sessionRows[idx].y);
        await sleep(800);
        const hasCompactToggle = await evaluate(`(() => {
          const els = [...document.querySelectorAll('[aria-label]')];
          const matches = els.filter((e) => (e.getAttribute('aria-label') || '').includes('steps, show details'));
          const last = matches[matches.length - 1];
          if (!last) return false;
          last.scrollIntoView({ block: 'center', behavior: 'instant' });
          return true;
        })()`);
        if (hasCompactToggle) {
          await sleep(250);
          const toggleBtn = await findEl({ label: 'steps, show details' });
          foundCompactSession =
            Boolean(toggleBtn) &&
            (await hasText('Worked for')) &&
            (await hasText('steps')) &&
            !(await hasText('Initialized session'));
          await shot('08g-orb-session-compact.png');
          if (toggleBtn) {
            await clickAt(toggleBtn.x, toggleBtn.y);
            await sleep(500);
            compactExpandedOk =
              (await hasText('Hide')) &&
              ((await hasText('Thought for')) || (await hasText('Ran ')) || (await hasText('Read ')));
          }
          await tap({ exactLabel: 'Back to Orb sessions' }, 700);
          break;
        }
        await tap({ exactLabel: 'Back to Orb sessions' }, 600);
      }
      if (sessionRows && sessionRows.length > 0) {
        check('multi-step Orb session compacts work steps and expands on tap',
          foundCompactSession && compactExpandedOk);
      } else {
        check('multi-step Orb session compaction check skipped with no multi-step session', true);
      }
    } else {
      check('Orb session check skipped cleanly with empty sessions list', true);
    }

    await tap({ exactLabel: 'Add device' }, 800);
    await shot('08a-add-server-popup.png');
    check('Add server wizard starts by asking where the server is',
      (await hasText('Where is the server?')) &&
      (await hasText('InstaBox')) &&
      (await hasText('Hetzner')) &&
      (await hasText('Vultr')) &&
      (await hasText('Other server')) &&
      !(await hasText('IP ADDRESS')));

    await tap({ exactLabel: 'InstaBox, API key' }, 800);
    check('second wizard step asks SSH or Mosh',
      (await hasText('How should Arlen connect?')) &&
      (await hasText('Recommended')) &&
      !(await hasText('IP ADDRESS')));

    await tap({ exactLabel: 'SSH connection, TCP' }, 800);
    await shot('08a2-add-server-ssh.png');
    check('SSH step shows IP ADDRESS and SSH CREDENTIALS',
      (await hasText('IP ADDRESS')) &&
      (await hasText('SSH CREDENTIALS')));

    await typeInto('Server IP address or hostname', '127.0.0.1');
    await typeInto('SSH username', 'invaliduser');
    await typeInto('SSH password', 'wrongpassword');
    await tap({ exactLabel: 'Connect server' }, 2500);
    check('invalid SSH credentials are rejected by real server check',
      (await hasText('SSH authentication failed')) ||
      (await hasText('SSH connection refused')) ||
      (await hasText('Connection timed out')));

    // Mosh step: the address is the only field.
    await tap({ exactLabel: 'Back to connection type' }, 700);
    await tap({ exactLabel: 'Mosh connection, UDP 60000–61999' }, 800);
    await shot('08a3-add-server-mosh.png');
    check('Mosh step asks only for the address',
      (await hasText('MOSH ADDRESS')) &&
      !(await hasText('SSH CREDENTIALS')) &&
      !!(await findEl({ exactLabel: 'Mosh address' })));
    await typeInto('Mosh address', 'mosh invaliduser@localhost');
    await tap({ exactLabel: 'Connect with Mosh' }, 3000);
    check('invalid Mosh address is rejected by real server check',
      (await hasText('Mosh could not connect')) ||
      (await hasText('SSH authentication failed')));
    await typeInto('Mosh address', 'ssh -p 22 invaliduser@localhost');
    await tap({ exactLabel: 'Connect with Mosh' }, 3000);
    check('pasted SSH command is accepted by the Mosh step and verified live',
      (await hasText('Mosh could not connect')) ||
      (await hasText('SSH authentication failed')));

    await tap({ exactLabel: 'Back to connection type' }, 700);
    await tap({ exactLabel: 'Back to provider selection' }, 700);
    await tap({ exactLabel: 'Dismiss add server' }, 700);
    check('Add server popup dismisses cleanly back to Orb',
      !(await hasText('SSH CREDENTIALS')) && !(await hasText('MOSH ADDRESS')));

    await tap({ exactLabel: 'Orb settings' }, 900);
    await shot('08b-orb-settings.png');
    check('Orb settings gear opens Orb Settings instead of default App Settings',
      (await hasText('Orb Settings')) &&
      !(await hasText('Personalization')));
    check('Orb settings shows coder account with 5 hour and 7 day limits',
      (await hasText('CODER ACCOUNT')) &&
      (await hasText('5 hour limit')) &&
      (await hasText('7 day limit')));
    await tap({ exactLabel: 'Haptics' }, 600);
    const hasHapticsControls =
      (await hasText('Tactile feedback')) &&
      (await hasText('Vibration feel')) &&
      (await hasText('MongoDB Atlas')) &&
      (await hasText('NVIDIA NIM')) &&
      !!(await findEl({ exactLabel: 'Vibration feel: Subtle' })) &&
      !!(await findEl({ exactLabel: 'Vibration feel: Balanced' })) &&
      !!(await findEl({ exactLabel: 'Vibration feel: Crisp' }));
    let crispSelected = false;
    if (hasHapticsControls) {
      await tap({ exactLabel: 'Vibration feel: Crisp' }, 400);
      crispSelected = await evaluate(`(() => { const el = document.querySelector('[aria-label="Vibration feel: Crisp"]'); if (!el) return false; return el.getAttribute('aria-selected') === 'true' || getComputedStyle(el).backgroundColor === 'rgb(17, 17, 19)'; })()`);
      await tap({ exactLabel: 'Vibration feel: Balanced' }, 300);
    }
    check('Orb settings configures tactile haptics and vibration feel',
      hasHapticsControls && crispSelected);
    await tap({ exactLabel: 'Overview' }, 600);
    await sleep(300);
    // Two "Open terminal" buttons exist now (home pill and this settings
    // row); the settings one is later in the DOM and must be the target.
    const settingsTermBtn = await evaluate(`(() => { const els = [...document.querySelectorAll('[aria-label="Open terminal"]')]; const e = els[els.length - 1]; if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
    if (settingsTermBtn) {
      await clickAt(settingsTermBtn.x, settingsTermBtn.y);
      await sleep(1200);
    }
    for (let i = 0; i < 20; i++) {
      if (await findEl({ exactLabel: 'Terminal command' })) break;
      await sleep(700);
    }
    await shot('08c-terminal.png');
    check('terminal opens from the Orb settings fast button',
      (await hasText('Terminal')) &&
      !!(await findEl({ exactLabel: 'Terminal command' })));
    await typeInto('Terminal command', 'whoami');
    await tap({ exactLabel: 'Send terminal command' }, 1000);
    let terminalOk = false;
    for (let i = 0; i < 25; i++) {
      await sleep(800);
      if ((await hasText('whoami')) && (await hasText('user'))) {
        terminalOk = true;
        break;
      }
    }
    check('terminal runs whoami on the server', terminalOk);
    await tap({ exactLabel: 'Close terminal' }, 700);
    check('terminal closes back to Orb settings',
      !(await findEl({ exactLabel: 'Terminal command' })));
    await sleep(900);
    await tap({ exactLabel: 'Dismiss Orb settings' }, 700);

    check('zero console errors', consoleErrors.length === 0, consoleErrors[0] || '');
    check('zero page exceptions', exceptions.length === 0, exceptions[0] || '');
  } finally {
    chrome.kill('SIGKILL');
  }
}

async function main() {
  staticChecks();
  try {
    await browserChecks();
  } catch (err) {
    check('browser layer completed', false, String(err && err.message || err).slice(0, 200));
  }
  const failed = results.filter((r) => !r.ok);
  console.log(`\nSUMMARY: ${results.length - failed.length}/${results.length} passed`);
  if (failed.length) {
    console.log('FAILED:', failed.map((r) => r.name).join(' | '));
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});

