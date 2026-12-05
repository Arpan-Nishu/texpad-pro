import { Project, ProjectFile, VersionSnapshot } from '../types';
import { storeEncryptedToken, getEncryptedToken, clearEncryptedToken } from './tokenStorage';

export interface GitHubConfig {
  token: string;
  repo: string; // e.g. "username/repository"
  branch: string; // e.g. "main"
  authMethod?: 'oauth' | 'pat';
  clientId?: string;
  clientSecret?: string;
  autoCommitSnapshots?: boolean;
  lastCommitUrl?: string;
  lastSyncTime?: number;
}

export interface GitHubUser {
  login: string;
  avatar_url: string;
  name: string;
}

export interface GitHubRepoSummary {
  full_name: string;
  name: string;
  default_branch: string;
  private: boolean;
  description?: string;
  html_url?: string;
}

const GITHUB_STORAGE_KEY = 'texpad_pro_github_config';

export function parseGitHubRepoUrl(input: string): string {
  if (!input) return '';
  let clean = input.trim();
  if (clean.endsWith('.git')) {
    clean = clean.slice(0, -4);
  }
  if (clean.includes('github.com/')) {
    const parts = clean.split('github.com/');
    if (parts[1]) {
      clean = parts[1].replace(/^\/+/, '');
    }
  }
  return clean.replace(/^\/+|\/+$/g, '');
}


export function getStoredGitHubConfig(): GitHubConfig {
  try {
    const raw = localStorage.getItem(GITHUB_STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {}
  return {
    token: '',
    repo: '',
    branch: 'main',
    authMethod: 'oauth',
    autoCommitSnapshots: true,
  };
}

export function saveStoredGitHubConfig(config: GitHubConfig): void {
  try {
    localStorage.setItem(GITHUB_STORAGE_KEY, JSON.stringify(config));
    // Asynchronously update encrypted token in IndexedDB
    if (config.token) {
      storeEncryptedToken(config.token).catch((err) =>
        console.error('Failed to store encrypted token in IndexedDB:', err)
      );
    } else {
      clearEncryptedToken().catch((err) =>
        console.error('Failed to clear encrypted token from IndexedDB:', err)
      );
    }
  } catch (e) {}
}

/**
 * Loads stored GitHub config and retrieves the access token securely decrypted from IndexedDB
 */
export async function loadGitHubConfigWithSecureToken(): Promise<GitHubConfig> {
  const baseConfig = getStoredGitHubConfig();
  try {
    const secureToken = await getEncryptedToken();
    if (secureToken) {
      return {
        ...baseConfig,
        token: secureToken,
      };
    }
  } catch (e) {
    console.error('Error reading encrypted token from IndexedDB:', e);
  }
  return baseConfig;
}

/**
 * Saves GitHub config and encrypts the access token into IndexedDB
 */
export async function saveGitHubConfigWithSecureToken(config: GitHubConfig): Promise<void> {
  saveStoredGitHubConfig(config);
  if (config.token) {
    await storeEncryptedToken(config.token);
  } else {
    await clearEncryptedToken();
  }
}

/**
 * Check server OAuth status and construct authorization URL
 */
export async function getGitHubAuthUrl(customClientId?: string): Promise<{
  url: string | null;
  configured: boolean;
  redirectUri: string;
  clientId: string | null;
}> {
  const params = new URLSearchParams();
  if (customClientId) params.set('clientId', customClientId);
  const redirectUri = `${window.location.origin}/auth/callback`;
  params.set('redirectUri', redirectUri);

  const res = await fetch(`/api/auth/github/url?${params.toString()}`);
  if (!res.ok) {
    throw new Error('Failed to retrieve GitHub OAuth authorization URL from server.');
  }
  return await res.json();
}

/**
 * Exchange OAuth authorization code for an access token via backend proxy
 */
export async function exchangeOAuthCode(
  code: string,
  clientId?: string,
  clientSecret?: string
): Promise<string> {
  const redirectUri = `${window.location.origin}/auth/callback`;
  const res = await fetch('/api/auth/github/exchange', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code, clientId, clientSecret, redirectUri }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to exchange OAuth code for access token.');
  }

  const data = await res.json();
  if (!data.access_token) {
    throw new Error(data.error_description || 'No access token returned from GitHub.');
  }
  return data.access_token;
}

/**
 * Handles the OAuth callback logic by parsing the 'code' parameter from a URL (or location.search),
 * exchanging the authorization code for an access token via server-side proxy, and saving
 * the token securely encrypted in IndexedDB.
 */
export async function handleOAuthCallbackFromUrl(
  urlOrSearch?: string,
  clientId?: string,
  clientSecret?: string
): Promise<{ token: string; user?: GitHubUser }> {
  let searchParams: URLSearchParams;
  if (urlOrSearch) {
    if (urlOrSearch.includes('?')) {
      searchParams = new URLSearchParams(urlOrSearch.split('?')[1]);
    } else {
      searchParams = new URLSearchParams(urlOrSearch);
    }
  } else {
    searchParams = new URLSearchParams(window.location.search);
  }

  const code = searchParams.get('code');
  if (!code) {
    const error = searchParams.get('error_description') || searchParams.get('error') || 'No authorization code found in callback URL.';
    throw new Error(error);
  }

  // 1. Exchange code for access token via backend proxy (keeps secrets off frontend)
  const token = await exchangeOAuthCode(code, clientId, clientSecret);

  // 2. Encrypt & persist token to IndexedDB and update GitHub config
  const currentConfig = getStoredGitHubConfig();
  const updatedConfig: GitHubConfig = {
    ...currentConfig,
    token,
    authMethod: 'oauth',
  };
  await saveGitHubConfigWithSecureToken(updatedConfig);

  // 3. Optional user verification
  let user: GitHubUser | undefined;
  try {
    user = await verifyGitHubToken(token);
  } catch (e) {
    console.warn('Fetched token but user validation failed:', e);
  }

  return { token, user };
}

/**
 * Validates token and fetches user info from GitHub API
 */
export async function verifyGitHubToken(token: string): Promise<GitHubUser> {
  const res = await fetch('https://api.github.com/user', {
    headers: {
      Authorization: `token ${token}`,
      Accept: 'application/vnd.github.v3+json',
      'User-Agent': 'TeXPad-Pro-LaTeX',
    },
  });

  if (!res.ok) {
    if (res.status === 401) throw new Error('Invalid or expired GitHub access token / OAuth session.');
    throw new Error(`GitHub API error: ${res.statusText}`);
  }

  return await res.json();
}

/**
 * Fetch all repositories accessible to the user for quick selection
 */
export async function getUserRepositories(token: string): Promise<GitHubRepoSummary[]> {
  const res = await fetch('https://api.github.com/user/repos?per_page=100&sort=updated', {
    headers: {
      Authorization: `token ${token}`,
      Accept: 'application/vnd.github.v3+json',
      'User-Agent': 'TeXPad-Pro-LaTeX',
    },
  });

  if (!res.ok) {
    throw new Error(`Failed to list repositories: ${res.statusText}`);
  }

  const data = await res.json();
  return data.map((r: any) => ({
    full_name: r.full_name,
    name: r.name,
    default_branch: r.default_branch || 'main',
    private: r.private,
    description: r.description,
    html_url: r.html_url,
  }));
}

/**
 * Create a new repository on GitHub on behalf of the user
 */
export async function createGitHubRepository(
  token: string,
  name: string,
  isPrivate: boolean = true,
  description: string = 'LaTeX Project created with TeXPad Pro'
): Promise<GitHubRepoSummary> {
  const res = await fetch('https://api.github.com/user/repos', {
    method: 'POST',
    headers: {
      Authorization: `token ${token}`,
      Accept: 'application/vnd.github.v3+json',
      'Content-Type': 'application/json',
      'User-Agent': 'TeXPad-Pro-LaTeX',
    },
    body: JSON.stringify({
      name,
      private: isPrivate,
      description,
      auto_init: true,
    }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || `Failed to create repository: ${res.statusText}`);
  }

  const r = await res.json();
  return {
    full_name: r.full_name,
    name: r.name,
    default_branch: r.default_branch || 'main',
    private: r.private,
    description: r.description,
    html_url: r.html_url,
  };
}

/**
 * Checks if the specified repository exists and is accessible
 */
export async function verifyGitHubRepo(config: GitHubConfig): Promise<{ defaultBranch: string; isPrivate: boolean }> {
  const [owner, repo] = config.repo.split('/');
  if (!owner || !repo) throw new Error('Repository format must be "owner/repo" (e.g. username/latex-paper)');

  const res = await fetch(`https://api.github.com/repos/${owner}/${repo}`, {
    headers: {
      Authorization: `token ${config.token}`,
      Accept: 'application/vnd.github.v3+json',
      'User-Agent': 'TeXPad-Pro-LaTeX',
    },
  });

  if (!res.ok) {
    if (res.status === 404) throw new Error(`Repository "${config.repo}" not found or account lacks permissions.`);
    throw new Error(`Failed to access repo: ${res.statusText}`);
  }

  const data = await res.json();
  return { defaultBranch: data.default_branch || 'main', isPrivate: data.private };
}

/**
 * Get SHA of an existing file in GitHub repository if it exists
 */
async function getFileSha(config: GitHubConfig, path: string): Promise<string | null> {
  const [owner, repo] = config.repo.split('/');
  try {
    const res = await fetch(`https://api.github.com/repos/${owner}/${repo}/contents/${path}?ref=${config.branch}`, {
      headers: {
        Authorization: `token ${config.token}`,
        Accept: 'application/vnd.github.v3+json',
        'User-Agent': 'TeXPad-Pro-LaTeX',
      },
    });
    if (res.ok) {
      const data = await res.json();
      return data.sha || null;
    }
  } catch (e) {}
  return null;
}

/**
 * Push active project files to GitHub repository
 */
export async function pushProjectToGitHub(
  config: GitHubConfig,
  project: Project,
  commitMessage: string,
  onProgress?: (msg: string) => void
): Promise<{ totalPushed: number; commitUrl: string }> {
  const [owner, repo] = config.repo.split('/');
  if (!owner || !repo) throw new Error('Invalid repository name format. Use owner/repo (e.g. username/latex-paper)');

  let pushedCount = 0;
  for (const file of project.files) {
    const cleanPath = file.name.replace(/^\/+/, '');
    if (onProgress) onProgress(`Pushing ${cleanPath}...`);

    const existingSha = await getFileSha(config, cleanPath);

    // Convert string content to Base64 (UTF-8 safe)
    const base64Content = btoa(
      encodeURIComponent(file.content).replace(/%([0-9A-F]{2})/g, (_, p1) =>
        String.fromCharCode(parseInt(p1, 16))
      )
    );

    const body: any = {
      message: commitMessage || `Update ${cleanPath} from TeXPad Pro`,
      content: base64Content,
      branch: config.branch,
    };
    if (existingSha) body.sha = existingSha;

    const res = await fetch(`https://api.github.com/repos/${owner}/${repo}/contents/${cleanPath}`, {
      method: 'PUT',
      headers: {
        Authorization: `token ${config.token}`,
        Accept: 'application/vnd.github.v3+json',
        'Content-Type': 'application/json',
        'User-Agent': 'TeXPad-Pro-LaTeX',
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(`Failed to push ${cleanPath}: ${err.message || res.statusText}`);
    }

    pushedCount++;
  }

  const commitUrl = `https://github.com/${owner}/${repo}/commits/${config.branch}`;
  saveStoredGitHubConfig({
    ...config,
    lastCommitUrl: commitUrl,
    lastSyncTime: Date.now(),
  });

  return {
    totalPushed: pushedCount,
    commitUrl,
  };
}

/**
 * Push a labeled version snapshot directly to GitHub as a tagged/labeled commit
 */
export async function commitSnapshotToGitHub(
  config: GitHubConfig,
  project: Project,
  snapshot: VersionSnapshot,
  onProgress?: (msg: string) => void
): Promise<{ totalPushed: number; commitUrl: string }> {
  const dateStr = new Date(snapshot.timestamp).toLocaleString();
  const commitMsg = `[Version Snapshot] ${snapshot.label || 'Checkpoint'} (${dateStr})\n\nFile: ${snapshot.fileName}\nProject: ${project.name}`;
  return await pushProjectToGitHub(config, project, commitMsg, onProgress);
}

/**
 * Pull project files from GitHub repository
 */
export async function pullProjectFromGitHub(
  config: GitHubConfig,
  onProgress?: (msg: string) => void
): Promise<ProjectFile[]> {
  const [owner, repo] = config.repo.split('/');
  if (!owner || !repo) throw new Error('Invalid repository name format');

  if (onProgress) onProgress('Fetching repository structure...');

  const treeRes = await fetch(
    `https://api.github.com/repos/${owner}/${repo}/git/trees/${config.branch}?recursive=1`,
    {
      headers: {
        Authorization: `token ${config.token}`,
        Accept: 'application/vnd.github.v3+json',
        'User-Agent': 'TeXPad-Pro-LaTeX',
      },
    }
  );

  if (!treeRes.ok) {
    throw new Error(`Failed to fetch repo files: ${treeRes.statusText}`);
  }

  const treeData = await treeRes.json();
  const files: ProjectFile[] = [];

  const textFileExts = ['.tex', '.bib', '.cls', '.sty', '.txt', '.md', '.json', '.yaml', '.yml'];

  for (const item of treeData.tree || []) {
    if (item.type === 'blob') {
      const path = item.path;
      const isText = textFileExts.some((ext) => path.toLowerCase().endsWith(ext));
      if (!isText) continue;

      if (onProgress) onProgress(`Downloading ${path}...`);

      const fileRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/contents/${path}?ref=${config.branch}`, {
        headers: {
          Authorization: `token ${config.token}`,
          Accept: 'application/vnd.github.v3+json',
          'User-Agent': 'TeXPad-Pro-LaTeX',
        },
      });

      if (fileRes.ok) {
        const fileData = await fileRes.json();
        if (fileData.content) {
          // Decode Base64 (UTF-8 safe)
          const rawBase64 = fileData.content.replace(/\s/g, '');
          const decodedString = decodeURIComponent(
            Array.prototype.map
              .call(atob(rawBase64), (c: string) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
              .join('')
          );

          files.push({
            id: `file_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
            name: path,
            content: decodedString,
            type: path.endsWith('.bib') ? 'bib' : 'tex',
            updatedAt: Date.now(),
          });
        }
      }
    }
  }

  if (files.length === 0) {
    throw new Error('No .tex, .bib, or configuration files found in the repository.');
  }

  saveStoredGitHubConfig({
    ...config,
    lastSyncTime: Date.now(),
  });

  return files;
}
