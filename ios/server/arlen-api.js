const { execFile, spawn } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const { URL } = require('url');

let MongoClient;
try {
  ({ MongoClient } = require('mongodb'));
} catch {
  ({ MongoClient } = require('/data/workspace/evolingo/node_modules/mongodb'));
}

const MONGO_URI =
  process.env.MONGO_URI ||
  'mongodb+srv://davismarton9_db_user:Cebelian12@cluster0.taxdczz.mongodb.net/?appName=Cluster0';
const MONGO_DB = process.env.MONGO_DB_NAME || 'arlen_orb';
const NVIDIA_API_KEY =
  process.env.NVIDIA_API_KEY ||
  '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';
const NVIDIA_CHAT_URL = 'https://integrate.api.nvidia.com/v1/chat/completions';
const PRIMARY_MODEL = 'minimaxai/minimax-m3.1-flash';
const FALLBACK_MODEL = 'nvidia/nemotron-3.5-bolt-e4b';

const SERVER_PROVIDER_NAMES = {
  instabox: 'InstaBox',
  hetzner: 'Hetzner',
  vultr: 'Vultr',
  other: 'Other server',
};

const CODER_DEFS = {
  antigravity: {
    id: 'antigravity',
    name: 'Antigravity',
    // agy installs to ~/.local/bin, which non-login SSH shells do not
    // have on PATH, so extend PATH before checking. The npm package
    // @antigravity/cli does not exist; the official installer is used.
    installCmd:
      'export PATH="$HOME/.local/bin:$HOME/.npm-global/bin:$PATH"; command -v antigravity >/dev/null 2>&1 || command -v agy >/dev/null 2>&1 || curl -fsSL https://antigravity.google/cli/install.sh | bash',
    verifyCmd:
      'export PATH="/usr/local/bin:/root/.local/bin:/root/.gemini/antigravity-cli/bin:$HOME/.local/bin:$HOME/.npm-global/bin:$PATH"; command -v antigravity || command -v agy || ls /root/.local/bin/agy /root/.gemini/antigravity-cli/bin/agy "$HOME/.local/bin/antigravity" "$HOME/.local/bin/agy" 2>/dev/null',
  },
  'claude-code': {
    id: 'claude-code',
    name: 'Claude Code',
    installCmd: 'command -v claude >/dev/null 2>&1 || npm install -g @anthropic-ai/claude-code',
    verifyCmd: 'which claude && claude --version 2>/dev/null || which claude',
  },
  codex: {
    id: 'codex',
    name: 'OpenAI Codex',
    installCmd: 'command -v codex >/dev/null 2>&1 || npm install -g @openai/codex',
    verifyCmd: 'which codex && codex --version 2>/dev/null || which codex',
  },
  cursor: {
    id: 'cursor',
    name: 'Cursor',
    installCmd: 'command -v cursor-agent >/dev/null 2>&1 || curl -fsSL https://cursor.com/install | bash',
    verifyCmd: 'which cursor-agent || ls "$HOME/.local/bin/cursor-agent"',
  },
  commandcode: {
    id: 'commandcode',
    name: 'CommandCode',
    installCmd:
      'export PATH="/usr/local/bin:/root/.local/bin:$HOME/.local/bin:$HOME/.npm-global/bin:$PATH"; command -v command-code >/dev/null 2>&1 || command -v commandcode >/dev/null 2>&1 || command -v cmd >/dev/null 2>&1 || curl -fsSL https://commandcode.ai/install.sh | bash',
    verifyCmd:
      'export PATH="/usr/local/bin:/root/.local/bin:$HOME/.local/bin:$HOME/.npm-global/bin:$PATH"; command -v command-code || command -v commandcode || command -v cmd || ls /usr/local/bin/command-code /usr/local/bin/commandcode /usr/local/bin/cmd "$HOME/.local/bin/command-code" "$HOME/.local/bin/commandcode" 2>/dev/null',
  },
};

let cachedClient = null;
let clientPromise = null;
const installJobs = new Map();
const activeCoderRuns = new Map();

async function getDb() {
  if (!cachedClient) {
    if (!clientPromise) {
      clientPromise = new MongoClient(MONGO_URI, {
        maxPoolSize: 8,
        serverSelectionTimeoutMS: 8000,
      })
        .connect()
        .catch((err) => {
          clientPromise = null;
          throw err;
        });
    }
    cachedClient = await clientPromise;
  }
  return cachedClient.db(MONGO_DB);
}

function isValidHost(value) {
  const h = String(value || '').trim();
  if (!h || h.length > 253 || h.startsWith('-')) return false;
  if (h.toLowerCase() === 'localhost') return true;
  if (/^m_[a-z0-9]+$/i.test(h)) return true;
  // Single-label aliases from provider SSH commands (for example an
  // InstaBox `ibssh_…` host or username-style alias) carry underscores
  // and no dots; they are resolved by SSH config or the relay, not DNS.
  if (/^[a-z0-9_][a-z0-9_-]*$/i.test(h)) return true;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(h)) {
    return h.split('.').every((octet) => {
      const n = Number(octet);
      return Number.isInteger(n) && n >= 0 && n <= 255;
    });
  }
  return /^[a-z0-9_]([a-z0-9_-]*[a-z0-9_])?(\.[a-z0-9_]([a-z0-9_-]*[a-z0-9_])?)+$/i.test(h);
}

function isValidUsername(value) {
  const u = String(value || '').trim();
  return /^[a-zA-Z0-9._-]{1,64}$/.test(u);
}

function normalizeSshError(err, stderr, host, port) {
  const raw = `${stderr || ''}\n${err?.message || ''}`.trim();
  if (/Permission denied|Authentication failed|publickey,password/i.test(raw)) {
    return 'SSH authentication failed: incorrect username or password.';
  }
  if (/Connection refused/i.test(raw)) {
    return `SSH connection refused on ${host}:${port}.`;
  }
  if (/Connection timed out|Operation timed out|ETIMEDOUT|killed/i.test(raw) || err?.killed) {
    return `Connection timed out reaching ${host}:${port}.`;
  }
  if (/Could not resolve hostname|Name or service not known/i.test(raw)) {
    return `Could not resolve hostname ${host}.`;
  }
  if (/No route to host|Network is unreachable/i.test(raw)) {
    return `Server ${host} is unreachable on port ${port}.`;
  }
  const cleanLine = raw
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('Warning: Permanently added'))
    .pop();
  return cleanLine || `SSH command failed on ${host}:${port}.`;
}

function runSsh({ host, port, username, password, command, timeoutMs = 10000 }) {
  return new Promise((resolve, reject) => {
    if (!isValidHost(host)) {
      return reject(new Error('Enter a valid IP address or hostname.'));
    }
    if (!isValidUsername(username)) {
      return reject(new Error('Enter a valid SSH username.'));
    }
    const parsedPort = Number(port);
    if (!Number.isInteger(parsedPort) || parsedPort < 1 || parsedPort > 65535) {
      return reject(new Error('Enter a valid SSH port (1–65535).'));
    }
    if (!password || typeof password !== 'string') {
      return reject(new Error('SSH password is required.'));
    }

    const args = [
      '-e',
      '/usr/bin/ssh',
      '-o',
      'StrictHostKeyChecking=no',
      '-o',
      'UserKnownHostsFile=/dev/null',
      '-o',
      'ConnectTimeout=6',
      '-o',
      'NumberOfPasswordPrompts=1',
      '-o',
      'PubkeyAuthentication=no',
      '-p',
      String(parsedPort),
      `${username}@${host}`,
      command,
    ];

    execFile(
      '/usr/bin/sshpass',
      args,
      {
        env: { ...process.env, SSHPASS: password },
        timeout: timeoutMs,
        maxBuffer: 1024 * 1024,
      },
      (err, stdout, stderr) => {
        if (err) {
          return reject(new Error(normalizeSshError(err, stderr, host, parsedPort)));
        }
        resolve((stdout || '').trim());
      }
    );
  });
}

const MOSH_DEFAULT_PORT = 60000;
const MOSH_MIN_PORT = 60000;
const MOSH_MAX_PORT = 61999;

/**
 * Parse a pasted address into validated parts. Accepts a mosh command
 * (`mosh user@host`, `mosh -p 60001 user@host`), a plain SSH command copied
 * from a provider dashboard (`ssh -p 2222 user@host`, as InstaBox shows),
 * or a bare `user@host`. For ssh commands `-p` is the SSH port and is
 * reused as the Mosh SSH bootstrap port. Only the target and ports are
 * taken from the command; flags are rebuilt server-side, never executed
 * as pasted.
 */
const SSH_VALUE_FLAGS = new Set(['-i', '-o', '-l', '-F', '-J', '-b', '-c', '-m', '-S', '-W', '-w', '-D', '-L', '-R', '-E', '-I', '-X']);

function parseMoshCommand(raw) {
  const text = String(raw || '').trim();
  if (!text) return null;
  const tokens = (text.match(/"([^"]*)"|'([^']*)'|\S+/g) || []).map((t) =>
    t.replace(/^["']|["']$/g, '')
  );
  let command = null;
  let rest = tokens;
  if (tokens[0] === 'mosh' || tokens[0] === 'ssh') {
    command = tokens[0];
    rest = tokens.slice(1);
  }
  let moshPort = MOSH_DEFAULT_PORT;
  let sshPort = null;
  const targetTokens = [];
  for (let i = 0; i < rest.length; i += 1) {
    const token = rest[i];
    if (token === '-p' || token === '--port') {
      const value = Number(rest[i + 1]);
      if (!Number.isInteger(value)) {
        return {
          error:
            command === 'mosh'
              ? 'Enter a valid mosh UDP port (60000–61999).'
              : 'Enter a valid SSH port in the command (1–65535).',
        };
      }
      if (command === 'mosh') moshPort = value;
      else sshPort = value;
      i += 1;
    } else if (token.startsWith('--port=')) {
      const value = Number(token.slice('--port='.length));
      if (!Number.isInteger(value)) {
        return { error: 'Enter a valid port in the command.' };
      }
      if (command === 'mosh') moshPort = value;
      else sshPort = value;
    } else if (token.startsWith('--ssh=')) {
      const innerPort = token.slice('--ssh='.length).match(/-p\s*"?(\d{1,5})/)?.[1];
      if (innerPort) sshPort = Number(innerPort);
    } else if (token === '--ssh') {
      const innerPort = (rest[i + 1] || '').match(/-p\s*"?(\d{1,5})/)?.[1];
      if (innerPort) sshPort = Number(innerPort);
      i += 1;
    } else if (token.startsWith('-')) {
      if (SSH_VALUE_FLAGS.has(token)) i += 1;
      continue;
    } else {
      targetTokens.push(token);
    }
  }
  const target = targetTokens[0];
  if (!target) {
    return { error: 'Paste a mosh address or an SSH command such as: ssh -p 2222 user@host' };
  }
  const at = target.lastIndexOf('@');
  const username = at > 0 ? target.slice(0, at) : '';
  const host = at > 0 ? target.slice(at + 1) : target;
  if (!isValidHost(host)) {
    return { error: 'Enter a valid IP address or hostname in the address.' };
  }
  if (username && !isValidUsername(username)) {
    return { error: 'Enter a valid SSH username in the address.' };
  }
  if (sshPort !== null && (!Number.isInteger(sshPort) || sshPort < 1 || sshPort > 65535)) {
    return { error: 'Enter a valid SSH port in the command (1–65535).' };
  }
  if (!Number.isInteger(moshPort) || moshPort < MOSH_MIN_PORT || moshPort > MOSH_MAX_PORT) {
    return { error: 'Enter a valid mosh UDP port (60000–61999).' };
  }
  return { host, username: username || null, moshPort, sshPort };
}

function workspaceSshKeyPath() {
  const home = process.env.HOME || '/data/home';
  const candidates = [
    process.env.ARLEN_SSH_KEY,
    `${home}/.ssh/sycord-vps`,
    `${home}/.ssh/id_ed25519`,
    `${home}/.ssh/id_rsa`,
  ].filter(Boolean);
  return (
    candidates.find((candidate) => {
      try {
        return fs.existsSync(candidate);
      } catch {
        return false;
      }
    }) || null
  );
}

/** Key/config-based SSH (no password), for the Mosh-only fallback path. */
function runSshKey({ host, port, username, command, timeoutMs = 10000 }) {
  return new Promise((resolve, reject) => {
    if (!isValidHost(host) || !isValidUsername(username)) {
      return reject(new Error('Enter a valid server address.'));
    }
    const parsedPort = Number(port);
    if (!Number.isInteger(parsedPort) || parsedPort < 1 || parsedPort > 65535) {
      return reject(new Error('Enter a valid SSH port (1–65535).'));
    }
    const keyPath = workspaceSshKeyPath();
    const args = [
      '-o',
      'BatchMode=yes',
      '-o',
      'StrictHostKeyChecking=accept-new',
      '-o',
      'UserKnownHostsFile=/dev/null',
      '-o',
      'ConnectTimeout=6',
      ...(keyPath ? ['-i', keyPath] : []),
      '-p',
      String(parsedPort),
      `${username}@${host}`,
      command,
    ];
    execFile('/usr/bin/ssh', args, { timeout: timeoutMs, maxBuffer: 1024 * 1024 }, (err, stdout, stderr) => {
      if (err) {
        return reject(new Error(normalizeSshError(err, stderr, host, parsedPort)));
      }
      resolve((stdout || '').trim());
    });
  });
}

/**
 * Run a command on a saved server. Servers added from an SSH command or a
 * Mosh address have no password (InstaBox gives none): the SSH command
 * itself is the login, so those run key/config-based SSH. Servers added
 * with a password keep using sshpass.
 */
function runServerCommand(serverDoc, command, timeoutMs = 10000) {
  const base = {
    host: serverDoc.host,
    port: serverDoc.port,
    username: serverDoc.username,
  };
  return serverDoc.password
    ? runSsh({ ...base, password: serverDoc.password, command, timeoutMs })
    : runSshKey({ ...base, command, timeoutMs });
}

function spawnServerCommand(serverDoc, command) {
  if (!isValidHost(serverDoc.host)) {
    throw new Error('Enter a valid IP address or hostname.');
  }
  if (!isValidUsername(serverDoc.username)) {
    throw new Error('Enter a valid SSH username.');
  }
  const parsedPort = Number(serverDoc.port);
  if (!Number.isInteger(parsedPort) || parsedPort < 1 || parsedPort > 65535) {
    throw new Error('Enter a valid SSH port (1–65535).');
  }
  if (serverDoc.password) {
    const args = [
      '-e',
      '/usr/bin/ssh',
      '-o',
      'StrictHostKeyChecking=no',
      '-o',
      'UserKnownHostsFile=/dev/null',
      '-o',
      'ConnectTimeout=8',
      '-o',
      'ServerAliveInterval=15',
      '-o',
      'ServerAliveCountMax=4',
      '-o',
      'NumberOfPasswordPrompts=1',
      '-o',
      'PubkeyAuthentication=no',
      '-p',
      String(parsedPort),
      `${serverDoc.username}@${serverDoc.host}`,
      command,
    ];
    return spawn('/usr/bin/sshpass', args, {
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, SSHPASS: serverDoc.password },
    });
  }
  const keyPath = workspaceSshKeyPath();
  const args = [
    '-o',
    'BatchMode=yes',
    '-o',
    'StrictHostKeyChecking=accept-new',
    '-o',
    'UserKnownHostsFile=/dev/null',
    '-o',
    'ConnectTimeout=8',
    '-o',
    'ServerAliveInterval=15',
    '-o',
    'ServerAliveCountMax=4',
    ...(keyPath ? ['-i', keyPath] : []),
    '-p',
    String(parsedPort),
    `${serverDoc.username}@${serverDoc.host}`,
    command,
  ];
  return spawn('/usr/bin/ssh', args, {
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

const CODER_PATH_PREFIX = 'export PATH="$HOME/.local/bin:$HOME/.npm-global/bin:$PATH"; ';
const CODER_ENV_PREFIX =
  'unset SSH_CLIENT SSH_CONNECTION SSH_TTY; export PATH="$HOME/.local/bin:$HOME/.npm-global/bin:$PATH" http_proxy="" https_proxy="" HTTP_PROXY="" HTTPS_PROXY=""; ';
const COMMANDCODE_PATH_PREFIX =
  'export PATH="/usr/local/bin:$HOME/.local/bin:$HOME/.npm-global/bin:$PATH"; ';
const COMMANDCODE_BIN =
  'CC_BIN="$(command -v command-code || command -v commandcode || command -v cmd || echo command-code)"; ';

function normalizeLimitWindows(rawWindows) {
  const windows = [];
  for (const w of rawWindows) {
    if (!w) continue;
    const used = typeof w.usedPercent === 'number' ? w.usedPercent : null;
    let resetsAt = null;
    if (typeof w.resetsAt === 'number') {
      const d = new Date(w.resetsAt * 1000);
      if (!Number.isNaN(d.getTime())) resetsAt = d.toISOString();
    } else if (typeof w.resetsAt === 'string' && w.resetsAt) {
      resetsAt = w.resetsAt;
    }
    windows.push({
      key: w.key,
      label: w.label,
      usedPercent: used,
      resetsAt,
    });
  }
  return windows;
}

async function getCoderAccount(serverDoc, coderId) {
  const base = {
    coderId,
    name: CODER_DEFS[coderId]?.name || coderId,
    signedIn: false,
    user: null,
    plan: null,
    windows: [],
    note: null,
  };
  try {
    if (coderId === 'claude-code') {
      try {
        const out = await runServerCommand(serverDoc, `${CODER_PATH_PREFIX}claude auth status 2>&1 || true`, 12000);
        const jsonStart = out.indexOf('{');
        const j = JSON.parse(out.slice(jsonStart));
        base.signedIn = Boolean(j.loggedIn);
        base.user =
          j.emailAddress || j.email || j.account?.emailAddress || j.user?.emailAddress || null;
        base.plan = j.account?.plan || j.plan || null;
      } catch {
        base.note = 'Claude Code auth status is not available on this server.';
        return base;
      }
      if (!base.signedIn) {
        base.note = 'Not signed in on this server.';
        return base;
      }
      try {
        const usageRaw = await runServerCommand(
          serverDoc,
          `${CODER_PATH_PREFIX}node -e "const fs=require('fs');let tok=null;try{tok=JSON.parse(fs.readFileSync(process.env.HOME+'/.claude/.credentials.json','utf8'))?.claudeAiOauth?.accessToken}catch{};if(!tok){console.log('NO_TOKEN');process.exit(0)};fetch('https://api.anthropic.com/api/oauth/usage',{headers:{Authorization:'Bearer '+tok,'anthropic-beta':'oauth-2025-04-20'}}).then(async r=>{console.log(JSON.stringify(await r.json()))}).catch(()=>console.log('ERR'))"`,
          20000
        );
        const usage = JSON.parse(usageRaw.slice(usageRaw.indexOf('{')));
        const five = usage.five_hour || usage.fiveHour;
        const seven = usage.seven_day || usage.sevenDay;
        base.windows = normalizeLimitWindows([
          five && {
            key: '5h',
            label: '5 hour limit',
            usedPercent: five.utilization ?? five.used_percent ?? null,
            resetsAt: five.resets_at || five.resetsAt || null,
          },
          seven && {
            key: '7d',
            label: '7 day limit',
            usedPercent: seven.utilization ?? seven.used_percent ?? null,
            resetsAt: seven.resets_at || seven.resetsAt || null,
          },
        ]);
        if (!base.windows.length) {
          base.note = 'Claude usage limits could not be read from this server.';
        }
      } catch {
        base.note = 'Claude usage limits could not be read from this server.';
      }
      return base;
    }

    if (coderId === 'codex') {
      try {
        const status = await runServerCommand(serverDoc, `${CODER_PATH_PREFIX}codex login status 2>&1 || true`, 12000);
        base.signedIn = /logged in/i.test(status);
      } catch {}
      if (!base.signedIn) {
        base.note = 'Not signed in on this server.';
        return base;
      }
      try {
        const userRaw = await runServerCommand(
          serverDoc,
          `${CODER_PATH_PREFIX}node -e "const fs=require('fs');try{const j=JSON.parse(fs.readFileSync(process.env.HOME+'/.codex/auth.json','utf8'));const p=((j.tokens&&j.tokens.id_token)||'').split('.')[1];if(!p){console.log('{}')}else{const c=JSON.parse(Buffer.from(p,'base64url').toString('utf8'));const a=c['https://api.openai.com/auth']||{};console.log(JSON.stringify({email:c.email||null,name:c.name||null,plan:a.chatgpt_plan_type||null}))}}catch{console.log('{}')}"`,
          12000
        );
        const u = JSON.parse(userRaw.slice(userRaw.indexOf('{')));
        base.user = u.email || u.name || null;
        base.plan = u.plan || null;
      } catch {}
      try {
        const limitsRaw = await runServerCommand(
          serverDoc,
          `${CODER_PATH_PREFIX}node -e "const fs=require('fs'),os=require('os'),path=require('path');const baseDir=path.join(os.homedir(),'.codex','sessions');let files=[];const walk=d=>{try{for(const e of fs.readdirSync(d,{withFileTypes:true})){const p=path.join(d,e.name);if(e.isDirectory())walk(p);else if(e.name.endsWith('.jsonl'))files.push(p)}}catch{}};walk(baseDir);files.sort((a,b)=>fs.statSync(b).mtimeMs-fs.statSync(a).mtimeMs);let best=null;for(const f of files.slice(0,25)){try{for(const l of fs.readFileSync(f,'utf8').split('\\n')){try{const j=JSON.parse(l);const rl=j.payload&&j.payload.rate_limits;if(rl&&(rl.primary||rl.secondary))best=rl}catch{}}}catch{}if(best)break}console.log(JSON.stringify(best))"`,
          20000
        );
        const rl = JSON.parse(limitsRaw.slice(limitsRaw.indexOf('{')));
        const slots = [rl?.primary, rl?.secondary]
          .filter(Boolean)
          .sort((a, b) => (a.window_minutes || 0) - (b.window_minutes || 0));
        base.windows = normalizeLimitWindows(
          slots.map((w, idx) => ({
            key: idx === 0 ? '5h' : '7d',
            label: idx === 0 ? '5 hour limit' : '7 day limit',
            usedPercent: typeof w.used_percent === 'number' ? w.used_percent : null,
            resetsAt: typeof w.resets_at === 'number' ? w.resets_at : null,
          }))
        );
        if (!base.plan && rl?.plan_type) base.plan = rl.plan_type;
        if (!base.windows.length) {
          base.note = 'No Codex session usage found on this server yet.';
        }
      } catch {
        base.note = 'Codex usage limits could not be read from this server.';
      }
      return base;
    }

    if (coderId === 'antigravity') {
      try {
        const statusOut = await runServerCommand(
          serverDoc,
          `${CODER_ENV_PREFIX}AGY_BIN="$(command -v agy || command -v antigravity || echo "$HOME/.local/bin/agy")"; "$AGY_BIN" login --status 2>&1 || true`,
          12000
        );
        const signedMatch = statusOut.match(/Signed in as\s+([^\s(]+)/i);
        if (signedMatch) {
          base.signedIn = true;
          base.user = signedMatch[1];
        }
      } catch {}

      if (!base.signedIn) {
        try {
          const out = await runServerCommand(
            serverDoc,
            `${CODER_PATH_PREFIX}node -e "const fs=require('fs');for(const name of ['antigravity-oauth-token-unified','antigravity-oauth-token']){try{const j=JSON.parse(fs.readFileSync(process.env.HOME+'/.gemini/antigravity-cli/'+name,'utf8'));console.log(JSON.stringify({signedIn:Boolean(j.token||j.access_token||j.refresh_token),email:j.id_token_email||j.email||null}));process.exit(0)}catch{}}console.log(JSON.stringify({signedIn:false,email:null}))"`,
            10000
          );
          const j = JSON.parse(out.slice(out.indexOf('{')));
          base.signedIn = Boolean(j.signedIn);
          if (!base.user) base.user = j.email || null;
        } catch {}
      }

      if (!base.signedIn) {
        base.note = 'Not signed in on this server.';
        return base;
      }

      try {
        const usageOut = await runServerCommand(
          serverDoc,
          `${CODER_ENV_PREFIX}AGY_BIN="$(command -v agy || command -v antigravity || echo "$HOME/.local/bin/agy")"; "$AGY_BIN" usage --json 2>&1 || true`,
          15000
        );
        const jsonStart = usageOut.indexOf('{');
        if (jsonStart >= 0) {
          const usageJson = JSON.parse(usageOut.slice(jsonStart));
          const groups = usageJson?.command?.data?.groups;
          if (Array.isArray(groups) && groups.length > 0) {
            const primaryGroup =
              groups.find((g) => /gemini/i.test(String(g?.name || ''))) || groups[0];
            const buckets = Array.isArray(primaryGroup?.buckets) ? primaryGroup.buckets : [];
            const fiveBucket = buckets.find((b) => b?.window === '5h');
            const weekBucket = buckets.find((b) => b?.window === 'weekly');
            base.windows = normalizeLimitWindows([
              fiveBucket && {
                key: '5h',
                label: '5 hour limit',
                usedPercent:
                  typeof fiveBucket.remaining_fraction === 'number'
                    ? Math.min(100, Math.max(0, Math.round((1 - fiveBucket.remaining_fraction) * 100)))
                    : null,
                resetsAt: fiveBucket.reset_time || null,
              },
              weekBucket && {
                key: '7d',
                label: '7 day limit',
                usedPercent:
                  typeof weekBucket.remaining_fraction === 'number'
                    ? Math.min(100, Math.max(0, Math.round((1 - weekBucket.remaining_fraction) * 100)))
                    : null,
                resetsAt: weekBucket.reset_time || null,
              },
            ]);
            const extraGroups = groups.filter((g) => g !== primaryGroup);
            const claudeGroup = extraGroups.find((g) => /claude|gpt/i.test(String(g?.name || '')));
            if (claudeGroup && Array.isArray(claudeGroup.buckets)) {
              const c5 = claudeGroup.buckets.find((b) => b?.window === '5h');
              if (typeof c5?.remaining_fraction === 'number') {
                const usedClaude = Math.min(100, Math.max(0, Math.round((1 - c5.remaining_fraction) * 100)));
                base.note = `${primaryGroup.name} shown · ${claudeGroup.name}: ${usedClaude}% 5h used`;
              }
            }
          }
        }
      } catch {
        // Leave windows empty if usage call fails transiently.
      }
      if (!base.windows.length && !base.note) {
        base.note = 'Usage quota could not be read from Antigravity CLI.';
      }
      return base;
    }

    if (coderId === 'commandcode') {
      const stripAnsi = (s) => String(s || '').replace(/\x1b\[[0-9;]*m/g, '');
      try {
        const statusRaw = stripAnsi(
          await runServerCommand(
            serverDoc,
            `${COMMANDCODE_PATH_PREFIX}${COMMANDCODE_BIN}"$CC_BIN" status --json 2>&1 || true`,
            12000
          )
        );
        let status = null;
        const jsonStart = statusRaw.indexOf('{');
        if (jsonStart >= 0) {
          try {
            status = JSON.parse(statusRaw.slice(jsonStart));
          } catch {}
        }
        if (status && typeof status.authenticated === 'boolean') {
          base.signedIn = status.authenticated;
          if (status.user) base.user = status.user;
        } else {
          const userMatch = statusRaw.match(/Authenticated as\s+([^\s]+)/i);
          base.signedIn = Boolean(userMatch) && !/Not authenticated/i.test(statusRaw);
          if (userMatch) base.user = userMatch[1];
        }
        if (!base.signedIn) {
          base.note = 'Not signed in on this server.';
          return base;
        }
        try {
          const whoRaw = stripAnsi(
            await runServerCommand(
              serverDoc,
              `${COMMANDCODE_PATH_PREFIX}${COMMANDCODE_BIN}"$CC_BIN" whoami 2>&1 || true`,
              12000
            )
          );
          const email = whoRaw.match(/Email:[ \t]*([^\s]+@[^\s]+)/i)?.[1] || null;
          const plan =
            whoRaw
              .match(/Plan:[ \t]*([^\r\n]+)/i)?.[1]
              ?.trim()
              .replace(/^[^A-Za-z0-9]+/, '') || null;
          if (email) base.user = email;
          if (plan) base.plan = plan;
        } catch {}
        base.note = 'CommandCode does not report 5-hour or 7-day limits through its CLI.';
      } catch {
        base.note = 'CommandCode status could not be read from this server.';
      }
      return base;
    }

    if (coderId === 'cursor') {
      try {
        const out = await runServerCommand(
          serverDoc,
          `${CODER_PATH_PREFIX}command -v cursor-agent >/dev/null 2>&1 && cursor-agent status 2>&1 | head -20 || echo NO_CURSOR_CLI`,
          15000
        );
        if (out.includes('NO_CURSOR_CLI')) {
          base.note = 'Cursor CLI is not installed on this server.';
          return base;
        }
        const email = out.match(/[\w.+-]+@[\w-]+\.[\w.]+/)?.[0] || null;
        base.user = email;
        base.signedIn = /logged in|signed in/i.test(out) && !/not logged|not signed/i.test(out);
        base.note = 'Cursor does not report 5-hour or 7-day limits through its CLI.';
      } catch {
        base.note = 'Cursor status could not be read from this server.';
      }
      return base;
    }
  } catch {
    base.note = 'Coder status could not be read from this server.';
  }
  return base;
}

const CODER_SETTINGS_ALLOWLIST = {
  'claude-code': {
    modes: ['default', 'acceptEdits', 'plan', 'bypassPermissions', 'dontAsk', 'auto'],
  },
  codex: {
    modes: ['untrusted', 'on-request', 'never'],
    sandboxes: ['read-only', 'workspace-write', 'danger-full-access'],
  },
  antigravity: {
    modes: ['ask', 'always-proceed'],
  },
  commandcode: {
    modes: ['ask', 'auto'],
  },
  cursor: null,
};

function validateCoderSettings(coderId, body) {
  const allow = CODER_SETTINGS_ALLOWLIST[coderId];
  if (!allow) return { error: 'Settings for this coder are managed by its CLI on the server.' };
  const modelRaw = typeof body.model === 'string' ? body.model.trim() : '';
  let model = null;
  if (modelRaw) {
    if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,79}$/.test(modelRaw)) {
      return { error: 'Enter a valid model name, or leave it empty.' };
    }
    model = modelRaw;
  }
  const pick = (value, allowed) => {
    const v = typeof value === 'string' ? value.trim() : '';
    if (!v) return null;
    return allowed.includes(v) ? v : undefined;
  };
  const permissionMode = pick(body.permissionMode, allow.modes);
  if (permissionMode === undefined) return { error: 'Choose a valid permission mode.' };
  const values = { model, permissionMode };
  if (coderId === 'codex') {
    const sandboxMode = pick(body.sandboxMode, allow.sandboxes);
    if (sandboxMode === undefined) return { error: 'Choose a valid sandbox mode.' };
    values.sandboxMode = sandboxMode;
    if (permissionMode) values.approvalPolicy = permissionMode;
  }
  if (coderId === 'antigravity') {
    const artifact = pick(body.artifactReviewPolicy, allow.modes);
    if (artifact === undefined) return { error: 'Choose a valid artifact review mode.' };
    values.artifactReviewPolicy = artifact;
    if (permissionMode) values.toolPermission = permissionMode;
  }
  return { values };
}

async function getCoderSettings(serverDoc, coderId) {
  const result = {
    coderId,
    file: '',
    exists: false,
    model: null,
    permissionMode: null,
    approvalPolicy: null,
    sandboxMode: null,
    toolPermission: null,
    artifactReviewPolicy: null,
  };
  try {
    if (coderId === 'claude-code') {
      result.file = '~/.claude/settings.json';
      const out = await runServerCommand(
        serverDoc,
        `${CODER_PATH_PREFIX}node -e "const fs=require('fs');const p=process.env.HOME+'/.claude/settings.json';if(!fs.existsSync(p)){console.log(JSON.stringify({exists:false}))}else{const j=JSON.parse(fs.readFileSync(p,'utf8'));console.log(JSON.stringify({exists:true,model:j.model||null,permissionMode:(j.permissions&&j.permissions.defaultMode)||null}))}"`,
        12000
      );
      const j = JSON.parse(out.slice(out.indexOf('{')));
      result.exists = Boolean(j.exists);
      result.model = j.model || null;
      result.permissionMode = j.permissionMode || null;
    } else if (coderId === 'codex') {
      result.file = '~/.codex/config.toml';
      const out = await runServerCommand(
        serverDoc,
        `test -f "$HOME/.codex/config.toml" && grep -E '^(model|approval_policy|sandbox_mode) =' "$HOME/.codex/config.toml" || true`,
        12000
      );
      result.exists = out.length > 0;
      for (const line of out.split('\n')) {
        const m = line.match(/^(model|approval_policy|sandbox_mode)\s*=\s*"([^"]*)"/);
        if (!m) continue;
        if (m[1] === 'model') result.model = m[2];
        if (m[1] === 'approval_policy') {
          result.approvalPolicy = m[2];
          result.permissionMode = m[2];
        }
        if (m[1] === 'sandbox_mode') result.sandboxMode = m[2];
      }
    } else if (coderId === 'antigravity') {
      result.file = '~/.gemini/antigravity-cli/settings.json';
      const out = await runServerCommand(
        serverDoc,
        `${CODER_PATH_PREFIX}node -e "const fs=require('fs');const p=process.env.HOME+'/.gemini/antigravity-cli/settings.json';if(!fs.existsSync(p)){console.log(JSON.stringify({exists:false}))}else{const j=JSON.parse(fs.readFileSync(p,'utf8'));console.log(JSON.stringify({exists:true,model:typeof j.model==='string'?j.model:null,toolPermission:j.toolPermission||null,artifactReviewPolicy:j.artifactReviewPolicy||null}))}"`,
        12000
      );
      const j = JSON.parse(out.slice(out.indexOf('{')));
      result.exists = Boolean(j.exists);
      result.model = j.model || null;
      result.toolPermission = j.toolPermission || null;
      result.artifactReviewPolicy = j.artifactReviewPolicy || null;
      result.permissionMode = result.toolPermission;
    } else if (coderId === 'commandcode') {
      result.file = '~/.commandcode/settings.json';
      const out = await runServerCommand(
        serverDoc,
        `${CODER_PATH_PREFIX}node -e "const fs=require('fs');const p=process.env.HOME+'/.commandcode/settings.json';if(!fs.existsSync(p)){console.log(JSON.stringify({exists:false}))}else{const j=JSON.parse(fs.readFileSync(p,'utf8'));console.log(JSON.stringify({exists:true,model:typeof j.model==='string'?j.model:null,permissionMode:(j.permissions&&j.permissions.defaultMode)||null}))}"`,
        12000
      );
      const j = JSON.parse(out.slice(out.indexOf('{')));
      result.exists = Boolean(j.exists);
      result.model = j.model || null;
      const cliMode = j.permissionMode || null;
      result.permissionMode = !cliMode
        ? null
        : /auto-accept|dont-ask|bypass|yolo/i.test(cliMode)
          ? 'auto'
          : 'ask';
    } else if (coderId === 'cursor') {
      result.file = '~/.cursor/cli-config.json';
      const out = await runServerCommand(
        serverDoc,
        `${CODER_PATH_PREFIX}node -e "const fs=require('fs');const p=process.env.HOME+'/.cursor/cli-config.json';if(!fs.existsSync(p)){console.log(JSON.stringify({exists:false}))}else{const j=JSON.parse(fs.readFileSync(p,'utf8'));console.log(JSON.stringify({exists:true,model:typeof j.model==='string'?j.model:null,permissionMode:typeof j.permissionMode==='string'?j.permissionMode:null}))}"`,
        12000
      );
      const j = JSON.parse(out.slice(out.indexOf('{')));
      result.exists = Boolean(j.exists);
      result.model = j.model || null;
      result.permissionMode = j.permissionMode || null;
    }
  } catch {
    // Leave exists=false; the UI shows the values it could not read.
  }
  return result;
}

async function saveCoderSettings(serverDoc, coderId, values) {
  // Base64 keeps the JSON safe inside the shell-quoted node script.
  const embedded = Buffer.from(JSON.stringify(values), 'utf8').toString('base64');
  if (coderId === 'claude-code') {
    await runServerCommand(
      serverDoc,
      `${CODER_PATH_PREFIX}node -e "const fs=require('fs'),path=require('path');const V=JSON.parse(Buffer.from('${embedded}','base64').toString('utf8'));const p=path.join(process.env.HOME,'.claude','settings.json');fs.mkdirSync(path.dirname(p),{recursive:true});let j={};try{j=JSON.parse(fs.readFileSync(p,'utf8'))}catch{}try{fs.copyFileSync(p,p+'.bak-arlen')}catch{}if(V.model)j.model=V.model;else delete j.model;if(V.permissionMode){j.permissions=j.permissions||{};j.permissions.defaultMode=V.permissionMode}fs.writeFileSync(p,JSON.stringify(j,null,2)+'\\n');console.log('saved')"`,
      15000
    );
    return;
  }
  if (coderId === 'codex') {
    await runServerCommand(
      serverDoc,
      `${CODER_PATH_PREFIX}node -e "const fs=require('fs'),path=require('path');const V=JSON.parse(Buffer.from('${embedded}','base64').toString('utf8'));const p=path.join(process.env.HOME,'.codex','config.toml');fs.mkdirSync(path.dirname(p),{recursive:true});let text='';try{text=fs.readFileSync(p,'utf8')}catch{}try{fs.copyFileSync(p,p+'.bak-arlen')}catch{}const set=(k,v)=>{if(!v)return;const line=k+' = \\\"'+v+'\\\"';const re=new RegExp('^'+k+'\\\\s*=.*$','m');text=re.test(text)?text.replace(re,line):text+(text&&!text.endsWith('\\n')?'\\n':'')+line+'\\n'};set('model',V.model);set('approval_policy',V.approvalPolicy);set('sandbox_mode',V.sandboxMode);fs.writeFileSync(p,text);console.log('saved')"`,
      15000
    );
    return;
  }
  if (coderId === 'antigravity') {
    await runServerCommand(
      serverDoc,
      `${CODER_PATH_PREFIX}node -e "const fs=require('fs'),path=require('path');const V=JSON.parse(Buffer.from('${embedded}','base64').toString('utf8'));const p=path.join(process.env.HOME,'.gemini','antigravity-cli','settings.json');fs.mkdirSync(path.dirname(p),{recursive:true});let j={};try{j=JSON.parse(fs.readFileSync(p,'utf8'))}catch{}try{fs.copyFileSync(p,p+'.bak-arlen')}catch{}if(V.model)j.model=V.model;if(V.toolPermission)j.toolPermission=V.toolPermission;if(V.artifactReviewPolicy)j.artifactReviewPolicy=V.artifactReviewPolicy;fs.writeFileSync(p,JSON.stringify(j,null,2)+'\\n');console.log('saved')"`,
      15000
    );
    return;
  }
  if (coderId === 'commandcode') {
    const cliMode =
      values.permissionMode === 'auto'
        ? 'auto-accept'
        : values.permissionMode === 'ask'
          ? 'default'
          : null;
    const ccEmbedded = Buffer.from(
      JSON.stringify({ ...values, cliMode }),
      'utf8'
    ).toString('base64');
    await runServerCommand(
      serverDoc,
      `${CODER_PATH_PREFIX}node -e "const fs=require('fs'),path=require('path');const V=JSON.parse(Buffer.from('${ccEmbedded}','base64').toString('utf8'));const p=path.join(process.env.HOME,'.commandcode','settings.json');fs.mkdirSync(path.dirname(p),{recursive:true});let j={};try{j=JSON.parse(fs.readFileSync(p,'utf8'))}catch{}try{fs.copyFileSync(p,p+'.bak-arlen')}catch{}if(V.model)j.model=V.model;else delete j.model;if(V.cliMode){j.permissions={...(j.permissions||{}),defaultMode:V.cliMode}}fs.writeFileSync(p,JSON.stringify(j,null,2)+'\\n');console.log('saved')"`,
      15000
    );
    return;
  }
  throw new Error('Settings for this coder are managed by its CLI on the server.');
}

async function runTerminalCommand(serverDoc, command) {
  const session = 'arlen-orb';
  const shellQuote = (s) => `'${String(s).replace(/'/g, `'\\''`)}'`;
  const sendPart = command
    ? `tmux send-keys -t ${session} -- ${shellQuote(command)} Enter; sleep 0.4; `
    : 'sleep 0.3; ';
  const tmuxCmd = `command -v tmux >/dev/null 2>&1 && { tmux new-session -d -s ${session} 2>/dev/null || true; ${sendPart}tmux capture-pane -p -t ${session} -S -100; }`;
  try {
    const out = await runServerCommand(serverDoc, tmuxCmd, 15000);
    return { mode: 'tmux', output: out };
  } catch {
    // No tmux on the server: fall back to one-shot SSH commands.
  }
  if (!command) return { mode: 'exec', output: '' };
  const out = await runServerCommand(serverDoc, command, 20000);
  return { mode: 'exec', output: out };
}

/**
 * Verify a mosh connection end to end: SSH bootstraps the session, then
 * `mosh -- <command>` must run over UDP on the chosen port. Runs under a
 * pty (`script`) because the mosh client refuses to start without a
 * terminal. Host, user and ports are validated before they reach the
 * shell string, so no user input is interpolated unescaped.
 */
function runMoshVerify({ host, port, username, password, moshPort, timeoutMs = 15000 }) {
  return new Promise((resolve, reject) => {
    if (!isValidHost(host) || !isValidUsername(username)) {
      return reject(new Error('Enter a valid mosh target such as user@host.'));
    }
    const sshPort = Number(port);
    const udpPort = Number(moshPort);
    if (!Number.isInteger(sshPort) || sshPort < 1 || sshPort > 65535) {
      return reject(new Error('Enter a valid SSH port (1–65535).'));
    }
    if (!Number.isInteger(udpPort) || udpPort < MOSH_MIN_PORT || udpPort > MOSH_MAX_PORT) {
      return reject(new Error('Enter a valid mosh UDP port (60000–61999).'));
    }
    // The mosh-only flow sends no password: bootstrap with this workspace
    // SSH key and ~/.ssh/config (which also resolves instabox aliases).
    // A password, when an API client sends one, still wins via sshpass.
    const hasPassword = Boolean(password && typeof password === 'string');
    const keyPath = workspaceSshKeyPath();
    const sshInvite = hasPassword
      ? [
          'sshpass -e ssh',
          '-o StrictHostKeyChecking=no',
          '-o UserKnownHostsFile=/dev/null',
          '-o ConnectTimeout=6',
          '-o NumberOfPasswordPrompts=1',
          `-p ${sshPort}`,
        ].join(' ')
      : [
          'ssh',
          '-o BatchMode=yes',
          '-o StrictHostKeyChecking=accept-new',
          '-o UserKnownHostsFile=/dev/null',
          '-o ConnectTimeout=6',
          ...(keyPath ? [`-i ${keyPath}`] : []),
          `-p ${sshPort}`,
        ].join(' ');
    // A failed attempt can leave a mosh-server bound to its UDP port, so
    // retry on fresh ports before giving up. Auth and DNS failures are
    // final: another port would fail the same way.
    const attempt = (candidatePort) =>
      new Promise((attemptResolve, attemptReject) => {
        const inner = `stty rows 40 cols 100; mosh --port=${candidatePort} --ssh="${sshInvite}" ${username}@${host} -- sh -c 'echo MOSH_OK; uname -srm; whoami'`;
        // spawn (not execFile): script must keep its stdin open or it hits
        // EOF and kills the mosh client before the UDP session starts.
        const child = spawn('/usr/bin/script', ['-qec', inner, '/dev/null'], {
          env: { ...process.env, SSHPASS: password || '', TERM: 'xterm-256color' },
        });
        let out = '';
        let timedOut = false;
        let finished = false;
        child.stdout.on('data', (chunk) => {
          out += chunk.toString();
          if (out.length > 1024 * 1024) out = out.slice(-1024 * 1024);
        });
        child.stderr.on('data', (chunk) => {
          out += chunk.toString();
        });
        child.stdin.on('error', () => {});
        const timer = setTimeout(() => {
          timedOut = true;
          child.kill('SIGKILL');
        }, Math.min(timeoutMs, 10000));
        const finish = (code, spawnErr) => {
          if (finished) return;
          finished = true;
          clearTimeout(timer);
          const err = spawnErr || timedOut || code !== 0 ? new Error(spawnErr?.message || 'mosh client failed') : null;
          {
            const stdout = out;
            const stderr = '';
            if (!err && out.includes('MOSH_OK')) {
              const cleaned = out
                .replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '')
                .replace(/\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)/g, '')
                .replace(/\r/g, '');
              const markerIdx = cleaned.indexOf('MOSH_OK');
              const payload = (
                markerIdx >= 0 ? cleaned.slice(markerIdx + 'MOSH_OK'.length) : cleaned
              ).split('[mosh is exiting]')[0];
              const lines = payload
                .split('\n')
                .map((l) => l.trim())
                .filter((l) => l && !l.startsWith('Warning: Permanently added'));
              return attemptResolve({
                osInfo: lines.join('\n') || 'mosh verified',
                moshPort: candidatePort,
              });
            }
            if (/Permission denied|Authentication failed/i.test(out)) {
              const authError = new Error('SSH authentication failed: incorrect username or password.');
              authError.moshFatal = true;
              return attemptReject(authError);
            }
            if (/Could not resolve hostname|Name or service not known/i.test(out)) {
              const dnsError = new Error(`Could not resolve hostname ${host}.`);
              dnsError.moshFatal = true;
              return attemptReject(dnsError);
            }
            return attemptReject(
              new Error(
                `Mosh could not connect to ${username}@${host} on UDP ${candidatePort}. ` +
                  'Check that mosh-server is installed there and UDP 60000–61999 is reachable.' +
                  (hasPassword
                    ? ''
                    : ' No password was entered, so Mosh tried the SSH key and config of this workspace.')
              )
            );
          }
        };
        child.on('error', (spawnErr) => finish(1, spawnErr));
        child.on('close', (code) => finish(code, null));
      });
    const randomPort = () =>
      MOSH_MIN_PORT + Math.floor(Math.random() * (MOSH_MAX_PORT - MOSH_MIN_PORT + 1));
    const candidates = [...new Set([udpPort, randomPort(), randomPort()])];
    (async () => {
      let lastError = null;
      for (const candidate of candidates) {
        try {
          return resolve(await attempt(candidate));
        } catch (err) {
          lastError = err;
          if (err?.moshFatal) break;
        }
      }
      reject(lastError || new Error('Mosh verification failed.'));
    })();
  });
}

async function verifyProviderApiKey(providerId, apiKey) {
  const token = String(apiKey || '').trim();
  if (!token) return;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    if (providerId === 'hetzner') {
      const res = await fetch('https://api.hetzner.cloud/v1/servers', {
        headers: { Authorization: `Bearer ${token}` },
        signal: controller.signal,
      });
      if (!res.ok) {
        throw new Error(`Hetzner API token rejected (HTTP ${res.status}).`);
      }
    } else if (providerId === 'vultr') {
      const res = await fetch('https://api.vultr.com/v2/instances', {
        headers: { Authorization: `Bearer ${token}` },
        signal: controller.signal,
      });
      if (!res.ok) {
        throw new Error(`Vultr API key rejected (HTTP ${res.status}).`);
      }
    }
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new Error(`Timed out verifying ${SERVER_PROVIDER_NAMES[providerId] || providerId} API key.`);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

function sanitizeServer(doc) {
  if (!doc) return null;
  return {
    id: doc.id,
    providerId: doc.providerId,
    providerName: doc.providerName,
    host: doc.host,
    port: doc.port,
    username: doc.username,
    connection: doc.connection || 'ssh',
    moshPort: typeof doc.moshPort === 'number' ? doc.moshPort : null,
    verified: Boolean(doc.verified),
    active: Boolean(doc.active),
    osInfo: doc.osInfo || '',
    hasApiKey: Boolean(doc.apiKey),
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

function sanitizeCoder(doc) {
  if (!doc) return null;
  return {
    serverId: doc.serverId,
    coderId: doc.coderId,
    name: doc.name,
    status: doc.status,
    active: Boolean(doc.active),
    output: doc.output || '',
    error: doc.error || null,
    installedAt: doc.installedAt || null,
    updatedAt: doc.updatedAt,
  };
}

function sanitizeSession(doc) {
  if (!doc) return null;
  return {
    id: doc.id,
    serverId: doc.serverId,
    coderId: doc.coderId,
    coderName: doc.coderName,
    coderConversationId: doc.coderConversationId || null,
    title: doc.title,
    status: doc.status || 'done',
    updatedAt: doc.updatedAt,
    createdAt: doc.createdAt,
    messages: Array.isArray(doc.messages) ? doc.messages : [],
  };
}

async function getOrbState(db) {
  const serverDocs = await db
    .collection('servers')
    .find({})
    .sort({ active: -1, updatedAt: -1 })
    .toArray();
  const servers = serverDocs.map(sanitizeServer);
  const activeServer = servers.find((s) => s.active) || servers[0] || null;

  let coders = [];
  let activeCoder = null;
  let sessions = [];

  if (activeServer) {
    const coderDocs = await db
      .collection('coders')
      .find({ serverId: activeServer.id })
      .sort({ active: -1, updatedAt: -1 })
      .toArray();
    coders = coderDocs.map(sanitizeCoder);
    activeCoder =
      coders.find((c) => c.active && c.status === 'installed') ||
      coders.find((c) => c.status === 'installed') ||
      null;

    const sessionDocs = await db
      .collection('sessions')
      .find({ serverId: activeServer.id })
      .sort({ updatedAt: -1 })
      .limit(50)
      .toArray();
    sessions = sessionDocs.map((doc) => {
      const sanitized = sanitizeSession(doc);
      let activeRunId = null;
      for (const run of activeCoderRuns.values()) {
        if (run && run.status === 'running' && run.sessionId === sanitized.id) {
          activeRunId = run.runId;
          break;
        }
      }
      return activeRunId ? { ...sanitized, activeRunId } : sanitized;
    });
  }

  return { servers, activeServer, coders, activeCoder, sessions };
}

async function callNvidiaChat(messages, modelOverride) {
  const modelsToTry = modelOverride
    ? [modelOverride, PRIMARY_MODEL, FALLBACK_MODEL]
    : [PRIMARY_MODEL, FALLBACK_MODEL];
  const uniqueModels = [...new Set(modelsToTry)];
  let lastError = 'NVIDIA NIM did not return a response.';

  for (const model of uniqueModels) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 25000);
    try {
      const res = await fetch(NVIDIA_CHAT_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${NVIDIA_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model,
          messages,
          max_tokens: 1400,
          temperature: 0.5,
        }),
        signal: controller.signal,
      });

      const raw = await res.text();
      if (!res.ok) {
        lastError = `NVIDIA NIM ${model} failed (HTTP ${res.status})`;
        continue;
      }
      const parsed = JSON.parse(raw);
      const msg = parsed?.choices?.[0]?.message;
      const content =
        (typeof msg?.content === 'string' && msg.content.trim()) ||
        (typeof msg?.reasoning_content === 'string' && msg.reasoning_content.trim()) ||
        '';
      if (content) {
        return { reply: content, model };
      }
      lastError = `Empty response from ${model}`;
    } catch (err) {
      lastError = err?.name === 'AbortError' ? 'AI request timed out.' : err?.message || lastError;
    } finally {
      clearTimeout(timer);
    }
  }

  throw new Error(lastError);
}

async function runCoderInstallJob(jobId, serverDoc, coderDef) {
  const job = installJobs.get(jobId);
  if (!job) return;

  const updateJob = (patch) => {
    Object.assign(job, patch, { updatedAt: Date.now() });
  };

  try {
    updateJob({
      progress: 15,
      step: `Connecting to ${serverDoc.host} over SSH…`,
      logs: [`Connecting to ${serverDoc.username}@${serverDoc.host}:${serverDoc.port}…`],
    });
    await runServerCommand(serverDoc, 'echo ready', 10000);

    updateJob({
      progress: 40,
      step: `Checking environment on ${serverDoc.host}…`,
      logs: [...job.logs, 'SSH connection established. Checking node/npm/curl…'],
    });
    const envOut = await runServerCommand(
      serverDoc,
      'node -v 2>/dev/null || echo "no-node"; npm -v 2>/dev/null || echo "no-npm"; which curl 2>/dev/null || true',
      12000
    );

    updateJob({
      progress: 75,
      step: `Installing ${coderDef.name}…`,
      logs: [...job.logs, envOut.replace(/\n+/g, ' · '), `Running installer for ${coderDef.name}…`],
    });
    const installOut = await runServerCommand(serverDoc, coderDef.installCmd, 120000);

    updateJob({
      progress: 92,
      step: `Verifying ${coderDef.name}…`,
      logs: [...job.logs, installOut ? installOut.slice(-240) : 'Install command finished. Verifying binary…'],
    });
    const verifyOut = await runServerCommand(serverDoc, coderDef.verifyCmd, 15000);

    const db = await getDb();
    const now = new Date().toISOString();
    await db
      .collection('coders')
      .updateMany({ serverId: serverDoc.id }, { $set: { active: false, updatedAt: now } });
    await db.collection('coders').updateOne(
      { serverId: serverDoc.id, coderId: coderDef.id },
      {
        $set: {
          serverId: serverDoc.id,
          coderId: coderDef.id,
          name: coderDef.name,
          status: 'installed',
          active: true,
          output: verifyOut || 'Verified',
          error: null,
          installedAt: now,
          updatedAt: now,
        },
      },
      { upsert: true }
    );

    const state = await getOrbState(db);
    updateJob({
      status: 'installed',
      progress: 100,
      step: `${coderDef.name} installed on ${serverDoc.host}.`,
      output: verifyOut,
      logs: [...job.logs, `Verified: ${verifyOut || coderDef.name}`],
      state,
    });
  } catch (err) {
    const errMsg = err?.message || `Failed to install ${coderDef.name}.`;
    try {
      const db = await getDb();
      const now = new Date().toISOString();
      await db.collection('coders').updateOne(
        { serverId: serverDoc.id, coderId: coderDef.id },
        {
          $set: {
            serverId: serverDoc.id,
            coderId: coderDef.id,
            name: coderDef.name,
            status: 'failed',
            active: false,
            error: errMsg,
            updatedAt: now,
          },
        },
        { upsert: true }
      );
    } catch {}

    updateJob({
      status: 'failed',
      progress: job.progress || 15,
      step: errMsg,
      error: errMsg,
      logs: [...job.logs, `Error: ${errMsg}`],
    });
  }
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1024 * 1024) {
        reject(new Error('Request payload too large.'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!raw.trim()) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Invalid JSON body.'));
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Last-Event-ID');
  res.end(JSON.stringify(payload));
}

const SUBAGENT_PALETTE = ['#6366F1', '#0EA5E9', '#10B981', '#F59E0B', '#EC4899'];

function pickSubagentColor(name) {
  const key = String(name || 'subagent');
  let hash = 0;
  for (let i = 0; i < key.length; i += 1) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return SUBAGENT_PALETTE[hash % SUBAGENT_PALETTE.length];
}

function extractSkillName(toolName, parameters) {
  const name = String(toolName || '').trim();
  const params = parameters && typeof parameters === 'object' ? parameters : {};
  if (/^skill$/i.test(name)) {
    const picked = params.skill || params.name || params.skillName;
    return typeof picked === 'string' && picked.trim() ? picked.trim() : 'skill';
  }
  if (/^(read_file|view_file|read)$/i.test(name)) {
    const rawPath = String(params.Path || params.file_path || params.AbsolutePath || params.path || '');
    const match = rawPath.match(/skills\/([^/]+)\/SKILL\.md$/i);
    if (match && match[1]) return match[1];
  }
  return null;
}

function classifyStepKind(toolName, parameters) {
  if (extractSkillName(toolName, parameters)) return 'skill';
  const name = String(toolName || '').trim();
  if (/^(invoke_subagent|agent|task|swarm)$/i.test(name)) return 'subagent';
  if (
    /^(edit_file|replace_file_content|multi_replace_file_content|write_file|write_to_file|edit|write|multiedit|file_change)$/i.test(
      name
    )
  ) {
    return 'edit';
  }
  if (
    /^(grep_search|find_by_name|search_web|search_marketplace|grep|glob|websearch|web_search)$/i.test(
      name
    )
  ) {
    return 'search';
  }
  return 'tool';
}

function parseUnifiedDiffLines(rawDiff, maxLines = 60) {
  const diff = [];
  let additions = 0;
  let deletions = 0;
  let lineNum = 1;
  for (const line of String(rawDiff || '').split('\n')) {
    if (line.startsWith('diff ') || line.startsWith('index ') || line.startsWith('--- ') || line.startsWith('+++ ')) {
      continue;
    }
    const hunk = line.match(/^@@ -\d+(?:,\d+)? \+(\d+)/);
    if (hunk) {
      lineNum = Number(hunk[1]) || 1;
      continue;
    }
    if (line.startsWith('+')) {
      additions += 1;
      if (diff.length < maxLines) diff.push({ type: 'add', lineNumber: lineNum, content: line.slice(1) });
      lineNum += 1;
    } else if (line.startsWith('-')) {
      deletions += 1;
      if (diff.length < maxLines) diff.push({ type: 'del', lineNumber: lineNum, content: line.slice(1) });
    } else if (line.startsWith(' ')) {
      if (diff.length < maxLines) diff.push({ type: 'context', lineNumber: lineNum, content: line.slice(1) });
      lineNum += 1;
    }
  }
  return { additions, deletions, diff };
}

function buildDiffFromPair(oldText, newText, maxLines = 60) {
  const oldLines = typeof oldText === 'string' && oldText.length > 0 ? oldText.split('\n') : [];
  const newLines = typeof newText === 'string' && newText.length > 0 ? newText.split('\n') : [];
  const diff = [];
  for (const line of oldLines) {
    if (diff.length >= maxLines) break;
    diff.push({ type: 'del', content: line });
  }
  newLines.forEach((line, idx) => {
    if (diff.length >= maxLines) return;
    diff.push({ type: 'add', lineNumber: idx + 1, content: line });
  });
  return { additions: newLines.length, deletions: oldLines.length, diff };
}

function buildDiffFromStep(toolName, parameters, output) {
  const params = parameters && typeof parameters === 'object' ? parameters : {};
  const firstChangePath = Array.isArray(params.changes) ? params.changes[0]?.path : null;
  const rawPath = String(
    params.TargetFile ||
      params.Path ||
      params.file_path ||
      params.path ||
      params.AbsolutePath ||
      firstChangePath ||
      ''
  );
  const fileName = rawPath.split('/').filter(Boolean).pop() || 'file';

  if (typeof params.Target === 'string' || typeof params.Replacement === 'string') {
    const res = buildDiffFromPair(params.Target || '', params.Replacement || '');
    return { fileName, ...res };
  }
  if (Array.isArray(params.Edits) && params.Edits.length > 0) {
    let additions = 0;
    let deletions = 0;
    const diff = [];
    for (const ed of params.Edits) {
      const part = buildDiffFromPair(ed?.Target || '', ed?.Replacement || '', 60 - diff.length);
      additions += part.additions;
      deletions += part.deletions;
      diff.push(...part.diff);
    }
    return { fileName, additions, deletions, diff: diff.slice(0, 60) };
  }
  if (typeof params.old_string === 'string' || typeof params.new_string === 'string') {
    const res = buildDiffFromPair(params.old_string || '', params.new_string || '');
    return { fileName, ...res };
  }
  if (typeof params.TargetContent === 'string' || typeof params.ReplacementContent === 'string') {
    const res = buildDiffFromPair(params.TargetContent || '', params.ReplacementContent || '');
    return { fileName, ...res };
  }
  if (Array.isArray(params.ReplacementChunks) && params.ReplacementChunks.length > 0) {
    let additions = 0;
    let deletions = 0;
    const diff = [];
    for (const chunk of params.ReplacementChunks) {
      const part = buildDiffFromPair(
        chunk?.TargetContent || '',
        chunk?.ReplacementContent || '',
        60 - diff.length
      );
      additions += part.additions;
      deletions += part.deletions;
      diff.push(...part.diff);
    }
    return { fileName, additions, deletions, diff: diff.slice(0, 60) };
  }
  const written =
    typeof params.Content === 'string'
      ? params.Content
      : typeof params.CodeContent === 'string'
        ? params.CodeContent
        : typeof params.content === 'string'
          ? params.content
          : null;
  if (written !== null) {
    const lines = written.split('\n');
    const diff = lines.slice(0, 60).map((line, idx) => ({
      type: 'add',
      lineNumber: idx + 1,
      content: line,
    }));
    return { fileName, additions: lines.length, deletions: 0, diff };
  }
  if (output && /(^|\n)[+-](?!\+\+|---)/.test(output)) {
    const parsed = parseUnifiedDiffLines(output, 60);
    if (parsed.diff.length > 0) {
      return { fileName, ...parsed };
    }
  }
  return { fileName, additions: 0, deletions: 0, diff: [] };
}

function computeTurnDurationSeconds(startedAt, reportedSec) {
  const elapsed = Math.max(0.1, Number(((Date.now() - startedAt) / 1000).toFixed(2)));
  if (
    typeof reportedSec === 'number' &&
    Number.isFinite(reportedSec) &&
    reportedSec > 0 &&
    reportedSec <= elapsed + 5
  ) {
    return Number(reportedSec.toFixed(2));
  }
  return elapsed;
}

async function startCoderRun({ db, serverDoc, coderDoc, existingSession, text }) {
  const now = new Date().toISOString();
  const userMsg = {
    id: `u-${Date.now()}`,
    role: 'user',
    content: text,
    createdAt: now,
  };
  const history = existingSession?.messages ? [...existingSession.messages, userMsg] : [userMsg];
  const sessionId = existingSession?.id || `orb-${crypto.randomUUID()}`;
  const sessionTitle =
    existingSession?.title || text.split(/\s+/).slice(0, 6).join(' ').slice(0, 48);

  const initialSessionDoc = {
    id: sessionId,
    serverId: serverDoc.id,
    coderId: coderDoc.coderId,
    coderName: coderDoc.name,
    coderConversationId: existingSession?.coderConversationId || null,
    title: sessionTitle,
    status: 'working',
    createdAt: existingSession?.createdAt || now,
    updatedAt: now,
    messages: history,
  };

  await db.collection('sessions').updateOne(
    { id: sessionId },
    { $set: initialSessionDoc },
    { upsert: true }
  );

  const runId = `run-${crypto.randomUUID()}`;
  const run = {
    runId,
    sessionId,
    serverId: serverDoc.id,
    coderId: coderDoc.coderId,
    coderName: coderDoc.name,
    status: 'running',
    seq: 1,
    startedAt: Date.now(),
    init: {
      conversationId: existingSession?.coderConversationId || null,
      cwd: null,
      permissionMode: null,
      model: null,
      toolsCount: 0,
    },
    steps: [],
    content: '',
    lastTextStepIndex: null,
    usage: null,
    durationSeconds: null,
    numTurns: null,
    error: null,
    sawStructuredJson: false,
    stderrRaw: '',
    eventLog: [],
    listeners: new Set(),
    child: null,
    finalSession: null,
    finalState: null,
    completionPromise: null,
    _resolveCompletion: null,
  };
  run.completionPromise = new Promise((resolve) => {
    run._resolveCompletion = resolve;
  });
  activeCoderRuns.set(runId, run);

  const serializeStep = (s) => {
    const { _startedAt, toolUseId, ...rest } = s;
    return {
      ...rest,
      diff: Array.isArray(rest.diff) ? rest.diff.map((d) => ({ ...d })) : rest.diff ?? null,
    };
  };

  const snapshotRun = () => ({
    runId: run.runId,
    sessionId: run.sessionId,
    serverId: run.serverId,
    coderId: run.coderId,
    coderName: run.coderName,
    status: run.status,
    seq: run.seq,
    startedAt: run.startedAt,
    init: { ...run.init },
    steps: run.steps.map(serializeStep),
    content: run.content,
    usage: run.usage ? { ...run.usage } : null,
    durationSeconds: run.durationSeconds,
    numTurns: run.numTurns,
    error: run.error,
  });
  run.snapshot = snapshotRun;

  let pendingTextDelta = '';
  const pendingThinkingDeltas = new Map();
  let deltaFlushTimer = null;

  const emitFrame = (event, payload, isEnd = false) => {
    run.seq += 1;
    const frame = {
      seq: run.seq,
      event,
      data: {
        ok: true,
        seq: run.seq,
        ...payload,
      },
    };
    run.eventLog.push(frame);
    if (run.eventLog.length > 400) {
      run.eventLog.splice(0, run.eventLog.length - 400);
    }
    for (const listener of Array.from(run.listeners)) {
      try {
        listener(frame, isEnd);
      } catch {}
    }
  };

  const flushPendingDeltas = () => {
    if (deltaFlushTimer) {
      clearTimeout(deltaFlushTimer);
      deltaFlushTimer = null;
    }
    if (pendingThinkingDeltas.size > 0) {
      for (const [stepId, delta] of pendingThinkingDeltas.entries()) {
        if (delta) {
          emitFrame('thinking_delta', { stepId, delta });
        }
      }
      pendingThinkingDeltas.clear();
    }
    if (pendingTextDelta.length > 0) {
      const delta = pendingTextDelta;
      pendingTextDelta = '';
      emitFrame('text_delta', { delta });
    }
  };
  run.flushPending = flushPendingDeltas;

  const scheduleDeltaFlush = () => {
    if (deltaFlushTimer) return;
    deltaFlushTimer = setTimeout(() => {
      deltaFlushTimer = null;
      flushPendingDeltas();
    }, 24);
    deltaFlushTimer.unref?.();
  };

  const queueTextDelta = (delta) => {
    if (typeof delta !== 'string' || delta.length === 0) return;
    run.content += delta;
    pendingTextDelta += delta;
    scheduleDeltaFlush();
  };

  const queueThinkingDelta = (step, delta) => {
    if (!step || typeof delta !== 'string' || delta.length === 0) return;
    step.content = `${step.content || ''}${delta}`;
    pendingThinkingDeltas.set(step.id, `${pendingThinkingDeltas.get(step.id) || ''}${delta}`);
    scheduleDeltaFlush();
  };

  const emitStep = (step) => {
    if (!step) return;
    flushPendingDeltas();
    emitFrame('step', { step: serializeStep(step) });
  };

  const emitMeta = () => {
    flushPendingDeltas();
    emitFrame('meta', {
      init: { ...run.init },
      usage: run.usage ? { ...run.usage } : null,
      durationSeconds: run.durationSeconds,
      numTurns: run.numTurns,
      error: run.error,
    });
  };

  const normalizeUsage = (u) => {
    if (!u || typeof u !== 'object') return null;
    const inputTokens = Number(u.input_tokens ?? u.inputTokens ?? 0);
    const outputTokens = Number(u.output_tokens ?? u.outputTokens ?? 0);
    const thinkingTokens = Number(u.thinking_tokens ?? u.thinkingTokens ?? 0);
    const cacheReadTokens = Number(
      u.cache_read_tokens ?? u.cache_read_input_tokens ?? u.cacheReadTokens ?? 0
    );
    const totalTokens = Number(u.total_tokens ?? u.totalTokens ?? inputTokens + outputTokens);
    return { inputTokens, outputTokens, thinkingTokens, cacheReadTokens, totalTokens };
  };

  const findStep = (stepIndex, matchToolUseId) =>
    matchToolUseId
      ? run.steps.find((s) => s.toolUseId === matchToolUseId)
      : run.steps.find((s) => s.stepIndex === stepIndex);

  const upsertStep = (stepIndex, patch, matchToolUseId) => {
    let existing = findStep(stepIndex, matchToolUseId);
    const isNew = !existing;
    if (!existing) {
      existing = {
        id: `step-${stepIndex}-${run.steps.length}`,
        stepIndex,
        toolUseId: matchToolUseId || undefined,
        kind: 'tool',
        state: 'ACTIVE',
        toolName: null,
        parameters: null,
        output: null,
        error: null,
        content: null,
        label: null,
        attribution: null,
        badge: null,
        durationSeconds: null,
        subagents: null,
        fileName: null,
        additions: null,
        deletions: null,
        diff: null,
        skillName: null,
        subagentName: null,
        subagentDetail: null,
        subagentColor: null,
      };
      run.steps.push(existing);
    }
    const prevState = existing.state;
    Object.assign(existing, patch);
    return { step: existing, isNew, stateChanged: prevState !== existing.state };
  };

  const enrichToolPatch = (tName, parameters, output, stepState) => {
    const kind = classifyStepKind(tName, parameters);
    const params = parameters && typeof parameters === 'object' ? parameters : {};
    const patch = { kind, toolName: tName };
    if (kind === 'skill') {
      patch.skillName = extractSkillName(tName, params);
    } else if (kind === 'subagent') {
      const sName =
        params.Role ||
        params.role ||
        params.TypeName ||
        params.subagent_type ||
        params.name ||
        'Subagent';
      const rawPrompt =
        typeof params.Prompt === 'string'
          ? params.Prompt
          : typeof params.description === 'string'
            ? params.description
            : typeof params.prompt === 'string'
              ? params.prompt
              : '';
      const firstLine = rawPrompt.split('\n')[0].trim().slice(0, 80);
      patch.subagentName = String(sName);
      patch.subagentDetail = firstLine || (stepState === 'ACTIVE' ? 'Working...' : 'Completed');
      patch.subagentColor = pickSubagentColor(sName);
    } else if (kind === 'edit') {
      const diffMeta = buildDiffFromStep(tName, params, output);
      patch.fileName = diffMeta.fileName;
      patch.additions = diffMeta.additions;
      patch.deletions = diffMeta.deletions;
      patch.diff = diffMeta.diff;
    }
    return patch;
  };

  const finishActiveThinking = () => {
    for (const s of run.steps) {
      if (s.kind === 'thinking' && s.state === 'ACTIVE') {
        s.state = 'DONE';
        if (!s.durationSeconds && s._startedAt) {
          s.durationSeconds = Math.max(0.1, Number(((Date.now() - s._startedAt) / 1000).toFixed(1)));
        }
        emitStep(s);
      }
    }
  };

  const claudeBlocks = new Map();

  const handleJsonEvent = (ev) => {
    if (!ev || typeof ev !== 'object') return;
    run.sawStructuredJson = true;

    // CommandCode CLI (`command-code -p ... --output-format json`)
    if (ev.type === 'event' && ev.event && typeof ev.event === 'object') {
      const ce = ev.event;
      const blocksText = (value) =>
        Array.isArray(value)
          ? value.map((c) => (typeof c === 'string' ? c : c?.text || '')).join('')
          : typeof value === 'string'
            ? value
            : '';
      const activeThinking = () =>
        [...run.steps].reverse().find((s) => s.kind === 'thinking' && s.state === 'ACTIVE');

      if (ce.type === 'run_start') {
        if (ce.sessionId) run.init.conversationId = ce.sessionId;
        emitMeta();
        return;
      }
      if (ce.type === 'model_request_start') {
        if (ce.model && !run.init.model) {
          run.init.model = ce.model;
          emitMeta();
        }
        return;
      }
      if (ce.type === 'turn_start') {
        finishActiveThinking();
        if (
          typeof ce.turnNumber === 'number' &&
          ce.turnNumber > 1 &&
          run.content.trim() &&
          !run.content.endsWith('\n\n')
        ) {
          queueTextDelta('\n\n');
        }
        return;
      }
      if (ce.type === 'thinking_start') {
        if (!activeThinking()) {
          const { step } = upsertStep(
            run.steps.length,
            {
              kind: 'thinking',
              state: 'ACTIVE',
              label: 'Thinking...',
              _startedAt: Date.now(),
            },
            `cc-thinking-${run.steps.length}`
          );
          emitStep(step);
        }
        return;
      }
      if (ce.type === 'thinking_delta') {
        if (typeof ce.delta !== 'string' || !ce.delta) return;
        let step = activeThinking();
        if (!step) {
          step = upsertStep(
            run.steps.length,
            {
              kind: 'thinking',
              state: 'ACTIVE',
              label: 'Thinking...',
              _startedAt: Date.now(),
            },
            `cc-thinking-${run.steps.length}`
          ).step;
          emitStep(step);
        }
        queueThinkingDelta(step, ce.delta);
        return;
      }
      if (ce.type === 'thinking_end') {
        const step = activeThinking();
        const text = typeof ce.text === 'string' ? ce.text : '';
        if (!step) {
          const created = upsertStep(
            run.steps.length,
            {
              kind: 'thinking',
              state: 'DONE',
              label: 'Thinking...',
              content: text || null,
            },
            `cc-thinking-${run.steps.length}`
          );
          emitStep(created.step);
          return;
        }
        const { step: done } = upsertStep(
          step.stepIndex,
          {
            state: 'DONE',
            content: text || step.content || null,
            durationSeconds: step._startedAt
              ? Math.max(0.1, Number(((Date.now() - step._startedAt) / 1000).toFixed(1)))
              : step.durationSeconds ?? null,
          },
          step.toolUseId
        );
        emitStep(done);
        return;
      }
      if (ce.type === 'text_delta') {
        if (typeof ce.delta === 'string' && ce.delta) {
          finishActiveThinking();
          queueTextDelta(ce.delta);
        }
        return;
      }
      if (ce.type === 'tool_queued') {
        finishActiveThinking();
        const key = ce.toolCallId || `cc-tool-${run.steps.length}`;
        const tName = ce.toolName || 'tool';
        const prev = findStep(run.steps.length, key);
        const { step } = upsertStep(
          prev?.stepIndex ?? run.steps.length,
          {
            ...enrichToolPatch(tName, ce.input ?? null, prev?.output ?? null, 'ACTIVE'),
            state: 'ACTIVE',
            parameters: ce.input ?? null,
            _startedAt: prev?._startedAt ?? Date.now(),
          },
          key
        );
        emitStep(step);
        return;
      }
      if (ce.type === 'tool_running') {
        const key = ce.toolCallId;
        const prev = key ? findStep(run.steps.length, key) : null;
        if (!prev) return;
        const { step, stateChanged } = upsertStep(prev.stepIndex, { state: 'ACTIVE' }, key);
        if (stateChanged) emitStep(step);
        return;
      }
      if (ce.type === 'tool_update') {
        const key = ce.toolCallId;
        const prev = key ? findStep(run.steps.length, key) : null;
        if (!prev) return;
        const outText = blocksText(ce.partial);
        if (outText) {
          const { step } = upsertStep(prev.stepIndex, { output: outText.slice(0, 6000) }, key);
          emitStep(step);
        }
        return;
      }
      if (ce.type === 'tool_completed') {
        const key = ce.toolCallId || `cc-tool-${run.steps.length}`;
        const prev = findStep(run.steps.length, key);
        const tName = ce.toolName || prev?.toolName || 'tool';
        const outText = blocksText(ce.result);
        const dur = prev?._startedAt
          ? Math.max(0.1, Number(((Date.now() - prev._startedAt) / 1000).toFixed(1)))
          : prev?.durationSeconds ?? null;
        const { step } = upsertStep(
          prev?.stepIndex ?? run.steps.length,
          {
            ...enrichToolPatch(tName, prev?.parameters ?? null, outText, 'DONE'),
            state: 'DONE',
            output: outText.slice(0, 6000),
            error: null,
            durationSeconds: dur,
          },
          key
        );
        emitStep(step);
        return;
      }
      if (
        ce.type === 'tool_errored' ||
        ce.type === 'tool_denied' ||
        ce.type === 'tool_hook_blocked'
      ) {
        const key = ce.toolCallId || `cc-tool-${run.steps.length}`;
        const prev = findStep(run.steps.length, key);
        const tName = ce.toolName || prev?.toolName || 'tool';
        const errText =
          (typeof ce.error === 'string' && ce.error) ||
          (typeof ce.hookOutput === 'string' && ce.hookOutput) ||
          (typeof ce.message === 'string' && ce.message) ||
          (typeof ce.reason === 'string' && ce.reason) ||
          (ce.type === 'tool_denied' ? 'Tool permission denied.' : 'Tool failed.');
        const dur = prev?._startedAt
          ? Math.max(0.1, Number(((Date.now() - prev._startedAt) / 1000).toFixed(1)))
          : prev?.durationSeconds ?? null;
        const { step } = upsertStep(
          prev?.stepIndex ?? run.steps.length,
          {
            ...enrichToolPatch(tName, prev?.parameters ?? null, null, 'ERROR'),
            state: 'ERROR',
            error: String(errText).slice(0, 2000),
            durationSeconds: dur,
          },
          key
        );
        emitStep(step);
        return;
      }
      if (ce.type === 'model_request_end' || ce.type === 'turn_end') {
        if (ce.usage) {
          run.usage = normalizeUsage(ce.usage);
          emitMeta();
        }
        return;
      }
      if (ce.type === 'run_end') {
        const r = ce.result || {};
        if (r.usage) run.usage = normalizeUsage(r.usage);
        if (typeof r.turnCount === 'number') run.numTurns = r.turnCount;
        if (r.nextState?.sessionId) run.init.conversationId = r.nextState.sessionId;
        if (typeof r.finalText === 'string' && r.finalText.trim() && !run.content.trim()) {
          queueTextDelta(r.finalText.trimEnd());
        }
        emitMeta();
        return;
      }
      if (ce.type === 'run_error') {
        const err = ce.error;
        run.error =
          (typeof err === 'string' && err) ||
          err?.message ||
          err?.value?.message ||
          `${coderDoc.name} failed.`;
        emitMeta();
        return;
      }
      return;
    }

    // 1. Antigravity CLI (`agy -p ... --output-format stream-json`)
    if (ev.event === 'init') {
      const initPayload = ev.init || {};
      run.init = {
        conversationId: ev.conversation_id || run.init.conversationId || null,
        cwd: initPayload.cwd || null,
        permissionMode: initPayload.permission_mode || null,
        model: initPayload.model || null,
        toolsCount: Array.isArray(initPayload.tools) ? initPayload.tools.length : 0,
      };
      emitMeta();
      return;
    }

    if (ev.event === 'step_update' && ev.step_update) {
      const su = ev.step_update;
      if (su.conversation_id && !run.init.conversationId) {
        run.init.conversationId = su.conversation_id;
      }
      if (
        su.step_type === 'thinking' ||
        su.step_type === 'thought' ||
        typeof su.thinking_delta === 'string' ||
        typeof su.thought_delta === 'string'
      ) {
        const idx = su.step_index ?? run.steps.length;
        const matchKey = `thinking-${idx}`;
        const prev = findStep(idx, matchKey);
        let delta = '';
        if (typeof su.thinking_delta === 'string') {
          delta = su.thinking_delta;
        } else if (typeof su.thought_delta === 'string') {
          delta = su.thought_delta;
        } else if (typeof su.text_delta === 'string') {
          delta = su.text_delta;
        } else if (typeof su.thinking === 'string' || typeof su.thought === 'string') {
          const full = typeof su.thinking === 'string' ? su.thinking : su.thought;
          const prevText = prev?.content || '';
          delta = full.startsWith(prevText) ? full.slice(prevText.length) : full;
        }
        const tTok = Number(su.usage?.thinking_tokens ?? su.usage?.thinkingTokens ?? 0);
        const nextState = su.state === 'DONE' ? 'DONE' : 'ACTIVE';
        const dur =
          typeof su.duration_seconds === 'number'
            ? su.duration_seconds
            : nextState === 'DONE' && prev?._startedAt
              ? Math.max(0.1, Number(((Date.now() - prev._startedAt) / 1000).toFixed(1)))
              : prev?.durationSeconds ?? null;

        const { step, isNew, stateChanged } = upsertStep(
          idx,
          {
            kind: 'thinking',
            state: nextState,
            label: 'Thinking...',
            attribution: tTok > 0 ? `${tTok} thinking tokens` : prev?.attribution ?? null,
            durationSeconds: dur,
            _startedAt: prev?._startedAt ?? Date.now(),
          },
          matchKey
        );

        if (nextState === 'DONE') {
          if (delta) {
            step.content = `${step.content || ''}${delta}`;
          }
          emitStep(step);
        } else {
          if (isNew || stateChanged) {
            emitStep(step);
          }
          if (delta) {
            queueThinkingDelta(step, delta);
          }
        }
        return;
      }

      if (su.step_type === 'agent_response') {
        const thinkingTokens = Number(
          su.usage?.thinking_tokens ?? su.usage?.thinkingTokens ?? 0
        );
        if (su.state === 'DONE' && thinkingTokens > 0) {
          const idx = su.step_index ?? run.steps.length;
          const matchKey = `thinking-${idx}`;
          if (!run.steps.some((s) => s.kind === 'thinking')) {
            const { step } = upsertStep(
              idx,
              {
                kind: 'thinking',
                state: 'DONE',
                label: 'Thinking...',
                content: null,
                attribution: `${thinkingTokens} thinking tokens`,
                durationSeconds:
                  typeof su.duration_seconds === 'number' ? su.duration_seconds : null,
              },
              matchKey
            );
            emitStep(step);
          }
        }
        if (typeof su.text_delta === 'string' && su.text_delta.length > 0) {
          finishActiveThinking();
          if (
            run.lastTextStepIndex !== null &&
            run.lastTextStepIndex !== su.step_index &&
            run.content.trim().length > 0 &&
            !run.content.endsWith('\n\n')
          ) {
            queueTextDelta('\n\n');
          }
          run.lastTextStepIndex = su.step_index;
          queueTextDelta(su.text_delta);
        }
        let metaChanged = false;
        if (su.usage) {
          run.usage = normalizeUsage(su.usage);
          metaChanged = true;
        }
        if (typeof su.duration_seconds === 'number') {
          run.durationSeconds = computeTurnDurationSeconds(run.startedAt, su.duration_seconds);
          metaChanged = true;
        }
        if (metaChanged && su.state === 'DONE') {
          emitMeta();
        }
        return;
      }

      if (su.step_type === 'tool') {
        finishActiveThinking();
        const ti = su.tool_info || {};
        const errText = ti.error
          ? ti.error.message || JSON.stringify(ti.error)
          : null;
        const stepState = su.state === 'DONE' ? (errText ? 'ERROR' : 'DONE') : 'ACTIVE';
        const tName = su.tool_name || ti.name || 'tool';
        const idx = su.step_index ?? run.steps.length;
        const prev = findStep(idx, su.tool_use_id || undefined);
        const startedAt = prev?._startedAt ?? Date.now();
        const params = ti.parameters ?? prev?.parameters ?? null;
        const output =
          typeof ti.output === 'string' ? ti.output.slice(0, 6000) : prev?.output ?? null;
        const dur =
          typeof su.duration_seconds === 'number'
            ? su.duration_seconds
            : stepState !== 'ACTIVE' && prev?._startedAt
              ? Math.max(0.1, Number(((Date.now() - prev._startedAt) / 1000).toFixed(1)))
              : prev?.durationSeconds ?? null;

        const { step } = upsertStep(
          idx,
          {
            ...enrichToolPatch(tName, params, output, stepState),
            state: stepState,
            parameters: params,
            output,
            error: errText,
            durationSeconds: dur,
            _startedAt: startedAt,
          },
          su.tool_use_id || undefined
        );
        emitStep(step);
        return;
      }

      if (su.subagent_info) {
        finishActiveThinking();
        const subs = Array.isArray(su.subagent_info.subagents) ? su.subagent_info.subagents : [];
        const first = subs[0] || {};
        const subName = first.role || first.type_name || 'Subagent';
        const stepState = su.state === 'DONE' ? 'DONE' : 'ACTIVE';
        const idx = su.step_index ?? run.steps.length;
        const prev = findStep(idx);
        const { step } = upsertStep(idx, {
          kind: 'subagent',
          state: stepState,
          toolName: 'subagent',
          subagents: subs,
          subagentName: String(subName),
          subagentDetail:
            typeof first.detail === 'string' && first.detail.trim()
              ? first.detail.trim()
              : stepState === 'ACTIVE'
                ? 'Running task...'
                : 'Completed',
          subagentColor: pickSubagentColor(subName),
          durationSeconds:
            typeof su.duration_seconds === 'number'
              ? su.duration_seconds
              : stepState === 'DONE' && prev?._startedAt
                ? Math.max(0.1, Number(((Date.now() - prev._startedAt) / 1000).toFixed(1)))
                : prev?.durationSeconds ?? null,
          _startedAt: prev?._startedAt ?? Date.now(),
        });
        emitStep(step);
        return;
      }

      if (
        su.step_type === 'checkpoint' ||
        su.step_type === 'compacting' ||
        su.step_type === 'compact'
      ) {
        finishActiveThinking();
        const idx = su.step_index ?? run.steps.length;
        const prev = findStep(idx);
        const stepState = su.state === 'DONE' ? 'DONE' : 'ACTIVE';
        const { step } = upsertStep(idx, {
          kind: 'compacting',
          state: stepState,
          label: stepState === 'DONE' ? 'Compacted context' : 'Compacting context...',
          attribution: typeof su.attribution === 'string' ? su.attribution : null,
          badge: typeof su.badge === 'string' ? su.badge : null,
          durationSeconds:
            typeof su.duration_seconds === 'number'
              ? su.duration_seconds
              : stepState === 'DONE' && prev?._startedAt
                ? Math.max(0.1, Number(((Date.now() - prev._startedAt) / 1000).toFixed(1)))
                : prev?.durationSeconds ?? null,
          _startedAt: prev?._startedAt ?? Date.now(),
        });
        emitStep(step);
        return;
      }
      return;
    }

    if (ev.event === 'result' && ev.result) {
      finishActiveThinking();
      const r = ev.result;
      if (r.conversation_id) run.init.conversationId = r.conversation_id;
      run.durationSeconds = computeTurnDurationSeconds(run.startedAt, r.duration_seconds);
      if (typeof r.num_turns === 'number') run.numTurns = r.num_turns;
      if (r.usage) run.usage = normalizeUsage(r.usage);
      if (r.status === 'ERROR' || r.error) {
        run.error = r.error || `${coderDoc.name} failed (${r.status}).`;
      }
      if (typeof r.response === 'string' && r.response.trim()) {
        const finalText = r.response.trimEnd();
        if (!run.content.trim()) {
          queueTextDelta(finalText);
        } else if (finalText.startsWith(run.content) && finalText.length > run.content.length) {
          queueTextDelta(finalText.slice(run.content.length));
        } else if (finalText.length > run.content.length) {
          run.content = finalText;
          flushPendingDeltas();
          emitFrame('snapshot', {
            run: run.snapshot(),
            session: run.finalSession || null,
            state: run.finalState || null,
          });
        }
      }
      emitMeta();
      return;
    }

    // 2. Claude Code / Cursor CLI (`--output-format stream-json`)
    if (ev.type === 'system' && ev.subtype === 'init') {
      run.init = {
        conversationId: ev.session_id || run.init.conversationId || null,
        cwd: ev.cwd || null,
        permissionMode: ev.permissionMode || null,
        model: ev.model || null,
        toolsCount: Array.isArray(ev.tools) ? ev.tools.length : 0,
      };
      emitMeta();
      return;
    }
    if (ev.type === 'system' && (ev.subtype === 'compact_boundary' || ev.status === 'compacting')) {
      finishActiveThinking();
      const preTok = ev.compact_metadata?.pre_tokens;
      const { step } = upsertStep(
        run.steps.length,
        {
          kind: 'compacting',
          state: ev.subtype === 'compact_boundary' ? 'DONE' : 'ACTIVE',
          label: ev.subtype === 'compact_boundary' ? 'Compacted context' : 'Compacting context...',
          attribution: preTok ? `${preTok} tokens` : null,
        },
        'compacting-active'
      );
      emitStep(step);
      return;
    }
    if (ev.type === 'stream_event' && ev.event) {
      const se = ev.event;
      const idx = typeof se.index === 'number' ? se.index : 0;

      if (se.type === 'content_block_start' && se.content_block) {
        const block = se.content_block;
        if (block.type === 'thinking') {
          const prev = findStep(run.steps.length, 'claude-thinking-active');
          const { step, isNew, stateChanged } = upsertStep(
            prev?.stepIndex ?? run.steps.length,
            {
              kind: 'thinking',
              state: 'ACTIVE',
              label: 'Thinking...',
              _startedAt: prev?._startedAt ?? Date.now(),
            },
            'claude-thinking-active'
          );
          claudeBlocks.set(idx, { type: 'thinking', key: 'claude-thinking-active' });
          if (isNew || stateChanged) emitStep(step);
          return;
        }
        if (block.type === 'tool_use') {
          finishActiveThinking();
          const tName = block.name || 'tool';
          const toolKey = block.id || `claude-tool-${idx}-${run.steps.length}`;
          const params = block.input && Object.keys(block.input).length > 0 ? block.input : null;
          const { step } = upsertStep(
            run.steps.length,
            {
              ...enrichToolPatch(tName, params, null, 'ACTIVE'),
              state: 'ACTIVE',
              parameters: params,
              _startedAt: Date.now(),
            },
            toolKey
          );
          claudeBlocks.set(idx, {
            type: 'tool_use',
            key: toolKey,
            toolName: tName,
            inputJson: '',
          });
          emitStep(step);
          return;
        }
        if (block.type === 'text') {
          finishActiveThinking();
          claudeBlocks.set(idx, { type: 'text' });
          return;
        }
      }

      if (se.type === 'content_block_delta' && se.delta) {
        if (se.delta.type === 'thinking_delta' && typeof se.delta.thinking === 'string') {
          const prev = findStep(run.steps.length, 'claude-thinking-active');
          const { step, isNew } = upsertStep(
            prev?.stepIndex ?? run.steps.length,
            {
              kind: 'thinking',
              state: 'ACTIVE',
              label: 'Thinking...',
              _startedAt: prev?._startedAt ?? Date.now(),
            },
            'claude-thinking-active'
          );
          if (isNew) emitStep(step);
          queueThinkingDelta(step, se.delta.thinking);
          return;
        }
        if (se.delta.type === 'text_delta' && typeof se.delta.text === 'string') {
          finishActiveThinking();
          queueTextDelta(se.delta.text);
          return;
        }
        if (se.delta.type === 'input_json_delta' && typeof se.delta.partial_json === 'string') {
          const entry = claudeBlocks.get(idx);
          if (entry && entry.type === 'tool_use') {
            entry.inputJson += se.delta.partial_json;
          }
          return;
        }
      }

      if (se.type === 'content_block_stop') {
        const entry = claudeBlocks.get(idx);
        claudeBlocks.delete(idx);
        if (entry?.type === 'thinking') {
          finishActiveThinking();
        } else if (entry?.type === 'tool_use' && entry.inputJson) {
          try {
            const parsedParams = JSON.parse(entry.inputJson);
            const prev = findStep(run.steps.length, entry.key);
            if (prev) {
              const { step } = upsertStep(
                prev.stepIndex,
                {
                  ...enrichToolPatch(entry.toolName, parsedParams, prev.output, prev.state),
                  parameters: parsedParams,
                },
                entry.key
              );
              emitStep(step);
            }
          } catch {}
        }
        return;
      }
      return;
    }

    if (ev.type === 'assistant' && Array.isArray(ev.message?.content)) {
      let metaChanged = false;
      if (ev.message?.model && !run.init.model) {
        run.init.model = ev.message.model;
        metaChanged = true;
      }
      for (const block of ev.message.content) {
        if (block?.type === 'thinking' && typeof block.thinking === 'string') {
          const prev = findStep(run.steps.length, 'claude-thinking-active');
          const key = prev ? 'claude-thinking-active' : `claude-thinking-${run.steps.length}`;
          const { step } = upsertStep(
            prev?.stepIndex ?? run.steps.length,
            {
              kind: 'thinking',
              state: 'DONE',
              label: 'Thinking...',
              content: block.thinking,
              durationSeconds:
                prev?.durationSeconds ??
                (prev?._startedAt
                  ? Math.max(0.1, Number(((Date.now() - prev._startedAt) / 1000).toFixed(1)))
                  : null),
            },
            key
          );
          if (prev) prev.toolUseId = `claude-thinking-done-${prev.stepIndex}`;
          emitStep(step);
        } else if (block?.type === 'tool_use') {
          finishActiveThinking();
          const tName = block.name || 'tool';
          const prev = findStep(run.steps.length, block.id);
          const { step } = upsertStep(
            prev?.stepIndex ?? run.steps.length,
            {
              ...enrichToolPatch(tName, block.input ?? null, prev?.output ?? null, 'ACTIVE'),
              state: 'ACTIVE',
              parameters: block.input ?? null,
              _startedAt: prev?._startedAt ?? Date.now(),
            },
            block.id
          );
          emitStep(step);
        } else if (block?.type === 'text' && typeof block.text === 'string' && block.text) {
          finishActiveThinking();
          if (!run.content) {
            queueTextDelta(block.text);
          } else if (block.text.startsWith(run.content) && block.text.length > run.content.length) {
            queueTextDelta(block.text.slice(run.content.length));
          } else if (block.text.length > run.content.length) {
            run.content = block.text;
            flushPendingDeltas();
            emitFrame('snapshot', {
              run: run.snapshot(),
              session: run.finalSession || null,
              state: run.finalState || null,
            });
          }
        }
      }
      if (metaChanged) emitMeta();
      return;
    }

    if (ev.type === 'user' && Array.isArray(ev.message?.content)) {
      for (const block of ev.message.content) {
        if (block?.type === 'tool_result' && block.tool_use_id) {
          const outText = Array.isArray(block.content)
            ? block.content.map((c) => c?.text || '').join('\n')
            : typeof block.content === 'string'
              ? block.content
              : '';
          const prev = findStep(run.steps.length, block.tool_use_id);
          const nextState = block.is_error ? 'ERROR' : 'DONE';
          const dur =
            prev?._startedAt
              ? Math.max(0.1, Number(((Date.now() - prev._startedAt) / 1000).toFixed(1)))
              : prev?.durationSeconds ?? null;
          const extraPatch =
            prev?.kind === 'edit' && !block.is_error
              ? enrichToolPatch(prev.toolName || 'edit_file', prev.parameters, outText, nextState)
              : {};
          const { step } = upsertStep(
            prev?.stepIndex ?? run.steps.length,
            {
              ...extraPatch,
              state: nextState,
              output: block.is_error ? null : outText.slice(0, 6000),
              error: block.is_error ? outText.slice(0, 2000) || 'Tool failed' : null,
              durationSeconds: dur,
            },
            block.tool_use_id
          );
          emitStep(step);
        }
      }
      return;
    }

    if (ev.type === 'result') {
      finishActiveThinking();
      const resultSessionId = ev.session_id || ev.sessionId;
      if (resultSessionId) run.init.conversationId = resultSessionId;
      run.durationSeconds = computeTurnDurationSeconds(
        run.startedAt,
        typeof ev.duration_ms === 'number'
          ? ev.duration_ms / 1000
          : typeof ev.durationMs === 'number'
            ? ev.durationMs / 1000
            : null
      );
      if (typeof ev.num_turns === 'number') run.numTurns = ev.num_turns;
      else if (typeof ev.turnCount === 'number') run.numTurns = ev.turnCount;
      if (ev.usage) run.usage = normalizeUsage(ev.usage);
      const resultText =
        typeof ev.result === 'string'
          ? ev.result
          : typeof ev.finalText === 'string'
            ? ev.finalText
            : '';
      const isError = Boolean(ev.is_error) || ev.subtype === 'error' || Boolean(ev.error);
      if (isError) run.error = resultText || ev.error?.message || `${coderDoc.name} failed.`;
      else if (resultText.trim() && !run.content.trim()) {
        queueTextDelta(resultText.trimEnd());
      }
      emitMeta();
      return;
    }

    // 3. Codex CLI (`codex exec --json`)
    if (ev.type === 'thread.started' && ev.thread_id) {
      run.init.conversationId = ev.thread_id;
      emitMeta();
      return;
    }
    if (
      (ev.type === 'item.started' ||
        ev.type === 'item.updated' ||
        ev.type === 'item.completed') &&
      ev.item
    ) {
      const item = ev.item;
      const done = ev.type === 'item.completed';
      if (item.type === 'reasoning') {
        const key = item.id || `codex-reasoning-${run.steps.length}`;
        const prev = findStep(run.steps.length, key);
        const text =
          typeof item.text === 'string'
            ? item.text
            : Array.isArray(item.summary)
              ? item.summary.map((s) => s?.text || '').join('\n')
              : '';
        const prevText = prev?.content || '';
        const delta = text
          ? text.startsWith(prevText)
            ? text.slice(prevText.length)
            : !prevText
              ? text
              : ''
          : '';
        const { step, isNew, stateChanged } = upsertStep(
          prev?.stepIndex ?? run.steps.length,
          {
            kind: 'thinking',
            state: done ? 'DONE' : 'ACTIVE',
            label: 'Thinking...',
            durationSeconds:
              done && prev?._startedAt
                ? Math.max(0.1, Number(((Date.now() - prev._startedAt) / 1000).toFixed(1)))
                : prev?.durationSeconds ?? null,
            _startedAt: prev?._startedAt ?? Date.now(),
          },
          key
        );
        if (done) {
          if (text) step.content = text;
          emitStep(step);
        } else {
          if (isNew || stateChanged) emitStep(step);
          if (delta) queueThinkingDelta(step, delta);
        }
      } else if (item.type === 'web_search') {
        const prev = findStep(run.steps.length, item.id);
        const { step } = upsertStep(
          prev?.stepIndex ?? run.steps.length,
          {
            kind: 'search',
            state: done ? 'DONE' : 'ACTIVE',
            toolName: 'search_web',
            parameters: { Query: item.query || '' },
            durationSeconds:
              done && prev?._startedAt
                ? Math.max(0.1, Number(((Date.now() - prev._startedAt) / 1000).toFixed(1)))
                : prev?.durationSeconds ?? null,
            _startedAt: prev?._startedAt ?? Date.now(),
          },
          item.id
        );
        emitStep(step);
      } else if (item.type === 'file_change') {
        const prev = findStep(run.steps.length, item.id);
        const changes = Array.isArray(item.changes) ? item.changes : [];
        const rawPath = changes[0]?.path || item.path || item.file_path || '';
        const diffText =
          changes.map((c) => c?.diff || '').filter(Boolean).join('\n') || item.diff || '';
        const diffMeta = buildDiffFromStep(
          'file_change',
          { Path: rawPath, changes },
          diffText
        );
        const { step } = upsertStep(
          prev?.stepIndex ?? run.steps.length,
          {
            kind: 'edit',
            state: done ? 'DONE' : 'ACTIVE',
            toolName: 'edit_file',
            fileName: diffMeta.fileName,
            additions: diffMeta.additions,
            deletions: diffMeta.deletions,
            diff: diffMeta.diff,
            durationSeconds:
              done && prev?._startedAt
                ? Math.max(0.1, Number(((Date.now() - prev._startedAt) / 1000).toFixed(1)))
                : prev?.durationSeconds ?? null,
            _startedAt: prev?._startedAt ?? Date.now(),
          },
          item.id
        );
        emitStep(step);
      } else if (item.type === 'command_execution') {
        const prev = findStep(run.steps.length, item.id);
        const failed = done && typeof item.exit_code === 'number' && item.exit_code !== 0;
        const { step } = upsertStep(
          prev?.stepIndex ?? run.steps.length,
          {
            kind: 'tool',
            state: done ? (failed ? 'ERROR' : 'DONE') : 'ACTIVE',
            toolName: 'run_command',
            parameters: { CommandLine: item.command || '' },
            output: typeof item.aggregated_output === 'string' ? item.aggregated_output.slice(0, 6000) : null,
            error: failed ? `Exited with code ${item.exit_code}` : null,
            durationSeconds:
              done && prev?._startedAt
                ? Math.max(0.1, Number(((Date.now() - prev._startedAt) / 1000).toFixed(1)))
                : prev?.durationSeconds ?? null,
            _startedAt: prev?._startedAt ?? Date.now(),
          },
          item.id
        );
        emitStep(step);
      } else if (item.type === 'mcp_tool_call') {
        const prev = findStep(run.steps.length, item.id);
        const tName = item.tool || item.server || 'mcp_tool';
        const params = item.arguments ?? item.input ?? null;
        const failed = done && (item.status === 'failed' || Boolean(item.error));
        const nextState = done ? (failed ? 'ERROR' : 'DONE') : 'ACTIVE';
        const outStr = typeof item.result === 'string' ? item.result.slice(0, 6000) : null;
        const { step } = upsertStep(
          prev?.stepIndex ?? run.steps.length,
          {
            ...enrichToolPatch(tName, params, outStr, nextState),
            state: nextState,
            parameters: params,
            output: outStr,
            error: failed ? item.error?.message || String(item.error || 'Tool failed') : null,
            durationSeconds:
              done && prev?._startedAt
                ? Math.max(0.1, Number(((Date.now() - prev._startedAt) / 1000).toFixed(1)))
                : prev?.durationSeconds ?? null,
            _startedAt: prev?._startedAt ?? Date.now(),
          },
          item.id
        );
        emitStep(step);
      } else if (item.type === 'agent_message' && typeof item.text === 'string' && item.text) {
        finishActiveThinking();
        if (!run.content) {
          queueTextDelta(item.text);
        } else if (item.text.startsWith(run.content) && item.text.length > run.content.length) {
          queueTextDelta(item.text.slice(run.content.length));
        } else if (item.text.length > run.content.length) {
          run.content = item.text;
          flushPendingDeltas();
          emitFrame('snapshot', {
            run: run.snapshot(),
            session: run.finalSession || null,
            state: run.finalState || null,
          });
        }
      }
      return;
    }
    if (ev.type === 'turn.completed') {
      finishActiveThinking();
      if (ev.usage) run.usage = normalizeUsage(ev.usage);
      run.durationSeconds = computeTurnDurationSeconds(run.startedAt, run.durationSeconds);
      emitMeta();
      return;
    }
    if (ev.type === 'turn.failed' || ev.type === 'error') {
      finishActiveThinking();
      run.error = ev.error?.message || ev.message || `${coderDoc.name} turn failed.`;
      emitMeta();
    }
  };

  const promptB64 = Buffer.from(text, 'utf8').toString('base64');
  const safeConvId =
    existingSession?.coderConversationId &&
    /^[a-zA-Z0-9_-]{4,128}$/.test(existingSession.coderConversationId)
      ? existingSession.coderConversationId
      : '';

  let cmd;
  if (coderDoc.coderId === 'antigravity') {
    const convFlag = safeConvId ? ` --conversation '${safeConvId}'` : '';
    cmd = `${CODER_ENV_PREFIX}AGY_BIN="$(command -v agy || command -v antigravity || echo "$HOME/.local/bin/agy")"; ARLEN_PROMPT="$(printf '%s' '${promptB64}' | base64 -d)"; "$AGY_BIN" -p "$ARLEN_PROMPT" --output-format stream-json${convFlag}`;
  } else if (coderDoc.coderId === 'claude-code') {
    const resumeFlag = safeConvId ? ` --resume '${safeConvId}'` : '';
    cmd = `${CODER_ENV_PREFIX}ARLEN_PROMPT="$(printf '%s' '${promptB64}' | base64 -d)"; claude -p "$ARLEN_PROMPT" --output-format stream-json --verbose --include-partial-messages${resumeFlag}`;
  } else if (coderDoc.coderId === 'codex') {
    cmd = `${CODER_ENV_PREFIX}ARLEN_PROMPT="$(printf '%s' '${promptB64}' | base64 -d)"; codex exec --json --skip-git-repo-check "$ARLEN_PROMPT"`;
  } else if (coderDoc.coderId === 'commandcode') {
    let permissionMode = null;
    try {
      const settings = await getCoderSettings(serverDoc, 'commandcode');
      permissionMode = settings.permissionMode;
    } catch {}
    const resumeFlag = safeConvId ? ` --resume '${safeConvId}'` : '';
    const yoloFlag = permissionMode === 'ask' ? '' : ' --yolo';
    cmd = `${CODER_ENV_PREFIX}export PATH="/usr/local/bin:$PATH"; ARLEN_PROMPT="$(printf '%s' '${promptB64}' | base64 -d)"; CC_BIN="$(command -v command-code || command -v commandcode || command -v cmd || echo command-code)"; "$CC_BIN" -p "$ARLEN_PROMPT" --output-format json --skip-onboarding${yoloFlag}${resumeFlag}`;
  } else {
    cmd = `${CODER_ENV_PREFIX}ARLEN_PROMPT="$(printf '%s' '${promptB64}' | base64 -d)"; cursor-agent -p "$ARLEN_PROMPT" --output-format stream-json`;
  }

  let finalized = false;
  let timeoutHandle = null;
  const finalizeRun = async (exitCode) => {
    if (finalized) return;
    finalized = true;
    if (timeoutHandle) {
      clearTimeout(timeoutHandle);
      timeoutHandle = null;
    }

    const cleanedStderr = run.stderrRaw
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l && !/^[WI]\d{4}\s/.test(l) && !/^Warning: Permanently added/i.test(l))
      .join('\n')
      .trim();

    flushPendingDeltas();
    if (run.status === 'cancelled') {
      for (const s of run.steps) {
        if (s.state === 'ACTIVE') {
          s.state = 'DONE';
          if (!s.durationSeconds && s._startedAt) {
            s.durationSeconds = Math.max(0.1, Number(((Date.now() - s._startedAt) / 1000).toFixed(1)));
          }
        }
      }
    } else if (run.error) {
      run.status = 'error';
      for (const s of run.steps) {
        if (s.state === 'ACTIVE') {
          s.state = 'DONE';
          if (!s.durationSeconds && s._startedAt) {
            s.durationSeconds = Math.max(0.1, Number(((Date.now() - s._startedAt) / 1000).toFixed(1)));
          }
        }
      }
    } else if (exitCode !== 0 && !run.content.trim() && run.steps.length === 0) {
      run.status = 'error';
      run.error = cleanedStderr || `${coderDoc.name} exited with code ${exitCode}.`;
    } else {
      for (const s of run.steps) {
        if (s.state === 'ACTIVE') {
          s.state = 'DONE';
          if (!s.durationSeconds && s._startedAt) {
            s.durationSeconds = Math.max(0.1, Number(((Date.now() - s._startedAt) / 1000).toFixed(1)));
          }
        }
      }
      if (!run.content.trim() && cleanedStderr && !run.sawStructuredJson) {
        run.content = cleanedStderr;
      } else if (!run.content.trim() && run.steps.length === 0) {
        run.status = 'error';
        run.error = cleanedStderr || `${coderDoc.name} returned an empty response.`;
      }
    }

    run.durationSeconds = computeTurnDurationSeconds(run.startedAt, run.durationSeconds);

    const finishedAt = new Date().toISOString();
    let finalMessages = history;
    if (run.content.trim() || run.steps.length > 0 || run.error) {
      const assistantMsg = {
        id: `a-${Date.now() + 1}`,
        role: 'assistant',
        content: run.content.trimEnd() || (run.error ? '' : '(No text output)'),
        model: run.init.model || coderDoc.name,
        createdAt: finishedAt,
        meta: {
          conversationId: run.init.conversationId || null,
          cwd: run.init.cwd || null,
          permissionMode: run.init.permissionMode || null,
          durationSeconds: run.durationSeconds,
          numTurns: run.numTurns,
          usage: run.usage,
          steps: run.steps.map(serializeStep),
          error: run.error || null,
        },
      };
      finalMessages = [...history, assistantMsg];
    }

    const finalSessionDoc = {
      ...initialSessionDoc,
      coderConversationId: run.init.conversationId || initialSessionDoc.coderConversationId || null,
      status: run.status === 'error' ? 'needs_input' : 'ready_for_review',
      updatedAt: finishedAt,
      messages: finalMessages,
    };

    try {
      await db.collection('sessions').updateOne(
        { id: sessionId },
        { $set: finalSessionDoc },
        { upsert: true }
      );
      run.finalSession = sanitizeSession(finalSessionDoc);
      run.finalState = await getOrbState(db);
    } catch {
      run.finalSession = sanitizeSession(finalSessionDoc);
    }

    if (run.status === 'running') {
      run.status = run.error ? 'error' : 'done';
    }
    emitFrame(
      'done',
      {
        run: run.snapshot(),
        session: run.finalSession || null,
        state: run.finalState || null,
      },
      true
    );
    run.listeners.clear();
    run._resolveCompletion(run);
    setTimeout(() => activeCoderRuns.delete(runId), 5 * 60 * 1000).unref?.();
  };

  let child;
  try {
    child = spawnServerCommand(serverDoc, cmd);
  } catch (err) {
    run.error = err?.message || 'Failed to launch remote coder.';
    await finalizeRun(1);
    return { run, session: run.finalSession || sanitizeSession(initialSessionDoc) };
  }
  run.child = child;

  timeoutHandle = setTimeout(() => {
    if (run.status !== 'running') return;
    run.error = `${coderDoc.name} timed out on ${serverDoc.host}.`;
    try {
      child.kill('SIGTERM');
      setTimeout(() => {
        try {
          child.kill('SIGKILL');
        } catch {}
      }, 1000).unref?.();
    } catch {}
  }, 180000);

  let stdoutBuf = '';
  const processLine = (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    if (trimmed.startsWith('{')) {
      try {
        const parsed = JSON.parse(trimmed);
        handleJsonEvent(parsed);
        return;
      } catch {
        // Fall through if partial/non-JSON.
      }
    }
    if (!/^[WI]\d{4}\s/.test(trimmed) && !run.sawStructuredJson) {
      queueTextDelta((run.content ? '\n' : '') + trimmed);
    }
  };

  child.stdout.on('data', (chunk) => {
    stdoutBuf += chunk.toString('utf8');
    let nlIdx;
    while ((nlIdx = stdoutBuf.indexOf('\n')) >= 0) {
      const line = stdoutBuf.slice(0, nlIdx);
      stdoutBuf = stdoutBuf.slice(nlIdx + 1);
      processLine(line);
    }
  });

  child.stderr.on('data', (chunk) => {
    run.stderrRaw += chunk.toString('utf8');
    if (run.stderrRaw.length > 32768) {
      run.stderrRaw = run.stderrRaw.slice(-32768);
    }
  });

  child.on('error', (err) => {
    run.error = err?.message || `Failed to run ${coderDoc.name}.`;
    void finalizeRun(1);
  });

  child.on('close', (code) => {
    if (stdoutBuf.trim()) {
      processLine(stdoutBuf);
      stdoutBuf = '';
    }
    void finalizeRun(typeof code === 'number' ? code : 0);
  });

  return { run, session: sanitizeSession(initialSessionDoc) };
}

function createArlenApiMiddleware() {
  return async function arlenApiMiddleware(req, res, next) {
    const rawUrl = req.url || '/';
    if (!rawUrl.startsWith('/api/arlen')) {
      return next();
    }

    if (req.method === 'OPTIONS') {
      res.statusCode = 204;
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Last-Event-ID');
      return res.end();
    }

    const parsedUrl = new URL(rawUrl, 'http://localhost');
    const pathname = parsedUrl.pathname;

    try {
      if (req.method === 'GET' && pathname === '/api/arlen/health') {
        let mongoOk = false;
        let mongoError = null;
        try {
          const db = await getDb();
          await db.command({ ping: 1 });
          mongoOk = true;
        } catch (err) {
          mongoError = err?.message || 'MongoDB unavailable';
        }
        return sendJson(res, 200, {
          ok: mongoOk && Boolean(NVIDIA_API_KEY),
          mongo: mongoOk,
          mongoError,
          nvidia: Boolean(NVIDIA_API_KEY),
          model: PRIMARY_MODEL,
        });
      }

      if (req.method === 'POST' && pathname === '/api/arlen/chat') {
        const body = await readJsonBody(req);
        const inputMessages = Array.isArray(body.messages) ? body.messages : [];
        if (inputMessages.length === 0) {
          return sendJson(res, 400, { ok: false, error: 'Messages array is required.' });
        }
        const cleaned = inputMessages
          .filter((m) => m && typeof m.content === 'string' && m.content.trim())
          .map((m) => ({
            role: m.role === 'assistant' ? 'assistant' : 'user',
            content: m.content.trim(),
          }));
        const system =
          typeof body.systemPrompt === 'string' && body.systemPrompt.trim()
            ? [{ role: 'system', content: body.systemPrompt.trim() }]
            : [];
        const { reply, model } = await callNvidiaChat([...system, ...cleaned], body.model);
        return sendJson(res, 200, { ok: true, reply, model });
      }

      if (req.method === 'GET' && pathname === '/api/arlen/orb/state') {
        const db = await getDb();
        const state = await getOrbState(db);
        return sendJson(res, 200, { ok: true, ...state });
      }

      if (req.method === 'POST' && pathname === '/api/arlen/orb/servers/verify') {
        const body = await readJsonBody(req);
        const providerId = SERVER_PROVIDER_NAMES[body.providerId] ? body.providerId : 'instabox';
        const providerName = SERVER_PROVIDER_NAMES[providerId];
        let host = String(body.host || '').trim();
        let port = body.port ? Number(body.port) : 22;
        let username = String(body.username || '').trim();
        const password = typeof body.password === 'string' ? body.password : '';
        const apiKey = typeof body.apiKey === 'string' ? body.apiKey.trim() : '';
        let connection = body.connection === 'mosh' ? 'mosh' : 'ssh';
        let moshPort = body.moshPort ? Number(body.moshPort) : MOSH_DEFAULT_PORT;

        // A pasted mosh command wins over the separate fields.
        const parsedMosh = connection === 'mosh' ? parseMoshCommand(body.moshCommand) : null;
        if (parsedMosh?.error) {
          return sendJson(res, 422, { ok: false, error: parsedMosh.error });
        }
        if (parsedMosh) {
          host = parsedMosh.host;
          if (parsedMosh.username) username = parsedMosh.username;
          if (parsedMosh.sshPort) port = parsedMosh.sshPort;
          moshPort = parsedMosh.moshPort;
        }
        if (connection === 'mosh' && (!Number.isInteger(moshPort) || moshPort < MOSH_MIN_PORT || moshPort > MOSH_MAX_PORT)) {
          return sendJson(res, 422, { ok: false, error: 'Enter a valid mosh UDP port (60000–61999).' });
        }

        if (!isValidHost(host)) {
          return sendJson(res, 422, { ok: false, error: 'Enter a valid IP address or hostname.' });
        }
        // Mosh-only flow: the address is the whole form, so fall back to
        // the workspace user when the address carries no user@ part.
        if (connection === 'mosh' && !username) {
          username = 'user';
        }
        if (!isValidUsername(username)) {
          return sendJson(res, 422, { ok: false, error: 'Enter a valid SSH username.' });
        }
        if (!password && connection !== 'mosh') {
          return sendJson(res, 422, { ok: false, error: 'SSH password is required.' });
        }
        if (!Number.isInteger(port) || port < 1 || port > 65535) {
          return sendJson(res, 422, { ok: false, error: 'Enter a valid SSH port (1–65535).' });
        }

        try {
          if (apiKey) {
            await verifyProviderApiKey(providerId, apiKey);
          }
          let osInfo;
          if (connection === 'mosh') {
            try {
              const moshResult = await runMoshVerify({ host, port, username, password, moshPort });
              osInfo = moshResult.osInfo;
              moshPort = moshResult.moshPort;
            } catch (moshError) {
              if (moshError?.moshFatal) throw moshError;
              // Mosh UDP did not come up (for example through a TCP-only
              // SSH relay such as InstaBox SSH): verify over SSH instead
              // so the server is still added and coders can run on it.
              osInfo = password
                ? await runSsh({ host, port, username, password, command: 'uname -srm && whoami', timeoutMs: 10000 })
                : await runSshKey({ host, port, username, command: 'uname -srm && whoami', timeoutMs: 10000 });
              osInfo = `${osInfo}\nSSH verified (Mosh UDP unreachable)`;
              connection = 'ssh';
              moshPort = null;
            }
          } else {
            osInfo = await runSsh({
                  host,
                  port,
                  username,
                  password,
                  command: 'uname -srm && whoami',
                  timeoutMs: 10000,
                });
          }

          const db = await getDb();
          const now = new Date().toISOString();
          await db.collection('servers').updateMany({}, { $set: { active: false, updatedAt: now } });

          const existing = await db.collection('servers').findOne({ host, port, username });
          const serverId = existing?.id || `srv-${crypto.randomUUID()}`;
          const doc = {
            id: serverId,
            providerId,
            providerName,
            host,
            port,
            username,
            password,
            connection,
            moshPort: connection === 'mosh' ? moshPort : null,
            apiKey,
            verified: true,
            active: true,
            osInfo: osInfo.replace(/\n+/g, ' · '),
            createdAt: existing?.createdAt || now,
            updatedAt: now,
          };

          await db.collection('servers').updateOne(
            { id: serverId },
            { $set: doc },
            { upsert: true }
          );

          const state = await getOrbState(db);
          return sendJson(res, 200, { ok: true, server: sanitizeServer(doc), state });
        } catch (err) {
          return sendJson(res, 422, {
            ok: false,
            error: err?.message || 'Could not verify server connection.',
          });
        }
      }

      const activateMatch = pathname.match(/^\/api\/arlen\/orb\/servers\/([^/]+)\/activate$/);
      if (req.method === 'POST' && activateMatch) {
        const serverId = decodeURIComponent(activateMatch[1]);
        const db = await getDb();
        const target = await db.collection('servers').findOne({ id: serverId });
        if (!target) {
          return sendJson(res, 404, { ok: false, error: 'Server not found.' });
        }
        const now = new Date().toISOString();
        await db.collection('servers').updateMany({}, { $set: { active: false, updatedAt: now } });
        await db.collection('servers').updateOne(
          { id: serverId },
          { $set: { active: true, updatedAt: now } }
        );
        const state = await getOrbState(db);
        return sendJson(res, 200, { ok: true, state });
      }

      const deleteServerMatch = pathname.match(/^\/api\/arlen\/orb\/servers\/([^/]+)$/);
      if (req.method === 'DELETE' && deleteServerMatch) {
        const serverId = decodeURIComponent(deleteServerMatch[1]);
        const db = await getDb();
        await db.collection('servers').deleteOne({ id: serverId });
        await db.collection('coders').deleteMany({ serverId });
        await db.collection('sessions').deleteMany({ serverId });
        const nextServer = await db
          .collection('servers')
          .findOne({}, { sort: { updatedAt: -1 } });
        if (nextServer) {
          await db
            .collection('servers')
            .updateOne({ id: nextServer.id }, { $set: { active: true } });
        }
        const state = await getOrbState(db);
        return sendJson(res, 200, { ok: true, state });
      }

      if (req.method === 'POST' && pathname === '/api/arlen/orb/coders/install') {
        const body = await readJsonBody(req);
        const serverId = String(body.serverId || '').trim();
        const coderId = String(body.coderId || '').trim();
        const coderDef = CODER_DEFS[coderId];
        if (!coderDef) {
          return sendJson(res, 400, { ok: false, error: 'Unknown coder selected.' });
        }
        const db = await getDb();
        const serverDoc = await db.collection('servers').findOne({ id: serverId });
        if (!serverDoc || !serverDoc.verified) {
          return sendJson(res, 404, { ok: false, error: 'Verified server not found.' });
        }

        const jobId = `job-${crypto.randomUUID()}`;
        const job = {
          jobId,
          serverId,
          coderId,
          coderName: coderDef.name,
          status: 'installing',
          progress: 10,
          step: `Starting install of ${coderDef.name} on ${serverDoc.host}…`,
          logs: [],
          error: null,
          state: null,
          updatedAt: Date.now(),
        };
        installJobs.set(jobId, job);
        void runCoderInstallJob(jobId, serverDoc, coderDef);

        return sendJson(res, 200, {
          ok: true,
          jobId,
          status: job.status,
          progress: job.progress,
          step: job.step,
        });
      }

      const jobMatch = pathname.match(/^\/api\/arlen\/orb\/coders\/install\/([^/]+)$/);
      if (req.method === 'GET' && jobMatch) {
        const jobId = decodeURIComponent(jobMatch[1]);
        const job = installJobs.get(jobId);
        if (!job) {
          return sendJson(res, 404, { ok: false, error: 'Install job not found.' });
        }
        return sendJson(res, 200, { ok: true, job });
      }

      if (req.method === 'POST' && pathname === '/api/arlen/orb/coders/select') {
        const body = await readJsonBody(req);
        const serverId = String(body.serverId || '').trim();
        const coderId = String(body.coderId || '').trim();
        const db = await getDb();
        const coderDoc = await db
          .collection('coders')
          .findOne({ serverId, coderId, status: 'installed' });
        if (!coderDoc) {
          return sendJson(res, 404, { ok: false, error: 'Coder is not installed on this server.' });
        }
        const now = new Date().toISOString();
        await db
          .collection('coders')
          .updateMany({ serverId }, { $set: { active: false, updatedAt: now } });
        await db
          .collection('coders')
          .updateOne({ serverId, coderId }, { $set: { active: true, updatedAt: now } });
        const state = await getOrbState(db);
        return sendJson(res, 200, { ok: true, state });
      }

      if (req.method === 'GET' && pathname === '/api/arlen/orb/coders/status') {
        const serverId = String(parsedUrl.searchParams.get('serverId') || '').trim();
        const db = await getDb();
        const serverDoc = await db.collection('servers').findOne({ id: serverId });
        if (!serverDoc) {
          return sendJson(res, 404, { ok: false, error: 'Server not found.' });
        }
        const installed = await db
          .collection('coders')
          .find({ serverId, status: 'installed' })
          .toArray();
        const accounts = [];
        for (const coder of installed) {
          accounts.push(await getCoderAccount(serverDoc, coder.coderId));
        }
        return sendJson(res, 200, { ok: true, serverId, accounts });
      }

      if (req.method === 'GET' && pathname === '/api/arlen/orb/coders/settings') {
        const serverId = String(parsedUrl.searchParams.get('serverId') || '').trim();
        const coderId = String(parsedUrl.searchParams.get('coderId') || '').trim();
        if (!CODER_DEFS[coderId]) {
          return sendJson(res, 400, { ok: false, error: 'Unknown coder.' });
        }
        const db = await getDb();
        const serverDoc = await db.collection('servers').findOne({ id: serverId });
        if (!serverDoc) {
          return sendJson(res, 404, { ok: false, error: 'Server not found.' });
        }
        const settings = await getCoderSettings(serverDoc, coderId);
        return sendJson(res, 200, { ok: true, settings });
      }

      if (req.method === 'POST' && pathname === '/api/arlen/orb/coders/settings') {
        const body = await readJsonBody(req);
        const serverId = String(body.serverId || '').trim();
        const coderId = String(body.coderId || '').trim();
        if (!CODER_DEFS[coderId]) {
          return sendJson(res, 400, { ok: false, error: 'Unknown coder.' });
        }
        const validation = validateCoderSettings(coderId, body);
        if (validation.error) {
          return sendJson(res, 422, { ok: false, error: validation.error });
        }
        const db = await getDb();
        const serverDoc = await db.collection('servers').findOne({ id: serverId });
        if (!serverDoc) {
          return sendJson(res, 404, { ok: false, error: 'Server not found.' });
        }
        await saveCoderSettings(serverDoc, coderId, validation.values);
        const settings = await getCoderSettings(serverDoc, coderId);
        return sendJson(res, 200, { ok: true, settings });
      }

      if (req.method === 'POST' && pathname === '/api/arlen/orb/terminal') {
        const body = await readJsonBody(req);
        const serverId = String(body.serverId || '').trim();
        const command = typeof body.command === 'string' ? body.command.slice(0, 1000) : '';
        const db = await getDb();
        const serverDoc = await db.collection('servers').findOne({ id: serverId });
        if (!serverDoc) {
          return sendJson(res, 404, { ok: false, error: 'Server not found.' });
        }
        const result = await runTerminalCommand(serverDoc, command.trim());
        return sendJson(res, 200, { ok: true, serverId, mode: result.mode, output: result.output });
      }

      if (req.method === 'POST' && pathname === '/api/arlen/orb/sessions/run') {
        const body = await readJsonBody(req);
        const serverId = String(body.serverId || '').trim();
        const coderId = String(body.coderId || '').trim();
        const sessionId = body.sessionId ? String(body.sessionId).trim() : '';
        const text = String(body.message || '').trim();
        if (!text) {
          return sendJson(res, 400, { ok: false, error: 'Message text is required.' });
        }

        const db = await getDb();
        const serverDoc = await db.collection('servers').findOne({ id: serverId });
        if (!serverDoc || !serverDoc.verified) {
          return sendJson(res, 422, { ok: false, error: 'No verified server is connected.' });
        }
        const coderDoc = await db
          .collection('coders')
          .findOne({ serverId, coderId, status: 'installed' });
        if (!coderDoc) {
          return sendJson(res, 422, {
            ok: false,
            error: 'Install a coder on this server before sending messages.',
          });
        }

        const existingSession = sessionId
          ? await db.collection('sessions').findOne({ id: sessionId, serverId })
          : null;
        const { run, session } = await startCoderRun({
          db,
          serverDoc,
          coderDoc,
          existingSession,
          text,
        });
        return sendJson(res, 200, {
          ok: true,
          runId: run.runId,
          sessionId: run.sessionId,
          run: run.snapshot(),
          session,
        });
      }

      const runStopMatch = pathname.match(/^\/api\/arlen\/orb\/sessions\/run\/([^/]+)\/stop$/);
      if (req.method === 'POST' && runStopMatch) {
        const runId = decodeURIComponent(runStopMatch[1]);
        const run = activeCoderRuns.get(runId);
        if (!run) {
          return sendJson(res, 404, { ok: false, error: 'Run not found.' });
        }
        if (run.status === 'running') {
          run.status = 'cancelled';
          try {
            run.child?.kill('SIGTERM');
            setTimeout(() => {
              try {
                run.child?.kill('SIGKILL');
              } catch {}
            }, 900).unref?.();
          } catch {}
        }
        await run.completionPromise;
        return sendJson(res, 200, {
          ok: true,
          run: run.snapshot(),
          session: run.finalSession || null,
          state: run.finalState || null,
        });
      }

      const runGetMatch = pathname.match(/^\/api\/arlen\/orb\/sessions\/run\/([^/]+)$/);
      if (req.method === 'GET' && runGetMatch) {
        const runId = decodeURIComponent(runGetMatch[1]);
        const run = activeCoderRuns.get(runId);
        if (!run) {
          return sendJson(res, 404, { ok: false, error: 'Run not found.' });
        }
        const wantsStream =
          parsedUrl.searchParams.get('stream') === '1' ||
          String(req.headers.accept || '').includes('text/event-stream');

        if (!wantsStream) {
          return sendJson(res, 200, {
            ok: true,
            run: run.snapshot(),
            session: run.finalSession || null,
            state: run.finalState || null,
          });
        }

        res.statusCode = 200;
        res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache, no-transform');
        res.setHeader('Connection', 'keep-alive');
        res.setHeader('X-Accel-Buffering', 'no');
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.flushHeaders?.();
        res.write('retry: 1500\n\n');

        run.flushPending?.();

        const sinceParam = parsedUrl.searchParams.get('since') || req.headers['last-event-id'] || '0';
        const sinceSeq = Number(sinceParam) || 0;

        const writeSse = (event, id, data) => {
          res.write(`id: ${id}\nevent: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
        };

        let sentDone = false;
        const canReplay =
          sinceSeq > 0 &&
          Array.isArray(run.eventLog) &&
          run.eventLog.length > 0 &&
          sinceSeq >= run.eventLog[0].seq - 1;

        if (canReplay) {
          for (const frame of run.eventLog) {
            if (frame.seq > sinceSeq) {
              writeSse(frame.event, frame.seq, frame.data);
              if (frame.event === 'done') sentDone = true;
            }
          }
        } else {
          writeSse('snapshot', run.seq, {
            ok: true,
            seq: run.seq,
            run: run.snapshot(),
            session: run.finalSession || null,
            state: run.finalState || null,
          });
        }

        if (run.status !== 'running') {
          if (!sentDone) {
            writeSse('done', run.seq, {
              ok: true,
              seq: run.seq,
              run: run.snapshot(),
              session: run.finalSession || null,
              state: run.finalState || null,
            });
          }
          res.end();
          return;
        }

        const heartbeatTimer = setInterval(() => {
          if (res.writableEnded) return;
          try {
            res.write(': ping\n\n');
          } catch {}
        }, 12000);
        heartbeatTimer.unref?.();

        let cleanedUp = false;
        const cleanupStream = () => {
          if (cleanedUp) return;
          cleanedUp = true;
          clearInterval(heartbeatTimer);
          run.listeners.delete(listener);
        };

        const listener = (frame, isEnd) => {
          if (res.writableEnded) {
            cleanupStream();
            return;
          }
          writeSse(frame.event, frame.seq, frame.data);
          if (isEnd || run.status !== 'running') {
            cleanupStream();
            res.end();
          }
        };

        run.listeners.add(listener);
        req.on('close', cleanupStream);
        res.on('close', cleanupStream);
        return;
      }

      if (req.method === 'POST' && pathname === '/api/arlen/orb/sessions/message') {
        const body = await readJsonBody(req);
        const serverId = String(body.serverId || '').trim();
        const coderId = String(body.coderId || '').trim();
        const sessionId = body.sessionId ? String(body.sessionId).trim() : '';
        const text = String(body.message || '').trim();
        if (!text) {
          return sendJson(res, 400, { ok: false, error: 'Message text is required.' });
        }

        const db = await getDb();
        const serverDoc = await db.collection('servers').findOne({ id: serverId });
        if (!serverDoc || !serverDoc.verified) {
          return sendJson(res, 422, { ok: false, error: 'No verified server is connected.' });
        }
        const coderDoc = await db
          .collection('coders')
          .findOne({ serverId, coderId, status: 'installed' });
        if (!coderDoc) {
          return sendJson(res, 422, {
            ok: false,
            error: 'Install a coder on this server before sending messages.',
          });
        }

        const existingSession = sessionId
          ? await db.collection('sessions').findOne({ id: sessionId, serverId })
          : null;
        const { run } = await startCoderRun({
          db,
          serverDoc,
          coderDoc,
          existingSession,
          text,
        });
        await run.completionPromise;
        if (run.status === 'error') {
          return sendJson(res, 502, {
            ok: false,
            error: run.error || `${coderDoc.name} failed to respond.`,
            session: run.finalSession || null,
            state: run.finalState || null,
          });
        }
        return sendJson(res, 200, {
          ok: true,
          session: run.finalSession,
          state: run.finalState,
        });
      }

      const deleteSessionMatch = pathname.match(/^\/api\/arlen\/orb\/sessions\/([^/]+)$/);
      if (req.method === 'DELETE' && deleteSessionMatch) {
        const sessionId = decodeURIComponent(deleteSessionMatch[1]);
        const db = await getDb();
        await db.collection('sessions').deleteOne({ id: sessionId });
        const state = await getOrbState(db);
        return sendJson(res, 200, { ok: true, state });
      }

      if (req.method === 'DELETE' && pathname === '/api/arlen/orb/sessions') {
        const serverId = parsedUrl.searchParams.get('serverId');
        const db = await getDb();
        await db.collection('sessions').deleteMany(serverId ? { serverId } : {});
        const state = await getOrbState(db);
        return sendJson(res, 200, { ok: true, state });
      }

      return sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${pathname}` });
    } catch (err) {
      return sendJson(res, 500, {
        ok: false,
        error: err?.message || 'Internal server error.',
      });
    }
  };
}

module.exports = {
  createArlenApiMiddleware,
  _streamHelpers: {
    pickSubagentColor,
    extractSkillName,
    classifyStepKind,
    buildDiffFromStep,
    computeTurnDurationSeconds,
  },
};
