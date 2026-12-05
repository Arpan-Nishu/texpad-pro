import React, { useState, useEffect, useCallback } from 'react';
import {
  Github,
  GitBranch,
  Key,
  RefreshCw,
  UploadCloud,
  DownloadCloud,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Eye,
  EyeOff,
  Plus,
  FolderGit2,
  Sparkles,
  Check,
  Lock,
  Globe,
  History,
  Layers,
  Sliders,
  LogOut,
  ChevronDown,
  Tag,
} from 'lucide-react';
import { Project, ProjectFile, VersionSnapshot } from '../types';
import {
  GitHubConfig,
  GitHubUser,
  GitHubRepoSummary,
  getStoredGitHubConfig,
  saveStoredGitHubConfig,
  loadGitHubConfigWithSecureToken,
  saveGitHubConfigWithSecureToken,
  getGitHubAuthUrl,
  exchangeOAuthCode,
  verifyGitHubToken,
  verifyGitHubRepo,
  getUserRepositories,
  createGitHubRepository,
  pushProjectToGitHub,
  pullProjectFromGitHub,
  commitSnapshotToGitHub,
  parseGitHubRepoUrl,
} from '../utils/githubSync';

interface GitHubSyncPanelProps {
  project?: Project | null;
  snapshots?: VersionSnapshot[];
  onUpdateProjectFiles?: (files: ProjectFile[]) => void;
  compact?: boolean;
}

export const GitHubSyncPanel: React.FC<GitHubSyncPanelProps> = ({
  project,
  snapshots = [],
  onUpdateProjectFiles,
  compact = false,
}) => {
  const [config, setConfig] = useState<GitHubConfig>(getStoredGitHubConfig);
  const [ghUser, setGhUser] = useState<GitHubUser | null>(null);
  const [userRepos, setUserRepos] = useState<GitHubRepoSummary[]>([]);
  const [showToken, setShowToken] = useState<boolean>(false);
  const [authMode, setAuthMode] = useState<'oauth' | 'pat'>(config.authMethod || 'oauth');

  // OAuth client state
  const [oauthLoading, setOauthLoading] = useState<boolean>(false);
  const [oauthError, setOauthError] = useState<string | null>(null);
  const [customClientId, setCustomClientId] = useState<string>(config.clientId || '');
  const [customClientSecret, setCustomClientSecret] = useState<string>(config.clientSecret || '');
  const [showOauthConfig, setShowOauthConfig] = useState<boolean>(false);
  const [serverOAuthInfo, setServerOAuthInfo] = useState<{
    configured: boolean;
    redirectUri: string;
    clientId: string | null;
  } | null>(null);

  // Sync operations state
  const [commitMsg, setCommitMsg] = useState<string>('Update LaTeX project from TeXPad Pro');
  const [isVerifying, setIsVerifying] = useState<boolean>(false);
  const [isPushing, setIsPushing] = useState<boolean>(false);
  const [isPulling, setIsPulling] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [statusType, setStatusType] = useState<'success' | 'error' | 'info' | null>(null);
  const [commitUrl, setCommitUrl] = useState<string | null>(config.lastCommitUrl || null);

  // Repo creation modal state
  const [isCreatingRepo, setIsCreatingRepo] = useState<boolean>(false);
  const [newRepoName, setNewRepoName] = useState<string>(
    project ? project.name.toLowerCase().replace(/[^a-z0-9_-]/g, '-') : 'my-latex-paper'
  );
  const [newRepoPrivate, setNewRepoPrivate] = useState<boolean>(true);
  const [isSubmittingRepo, setIsSubmittingRepo] = useState<boolean>(false);

  // Load server OAuth status and secure IndexedDB token on mount
  useEffect(() => {
    fetch('/api/auth/github/status')
      .then((res) => res.json())
      .then((data) => {
        setServerOAuthInfo(data);
        if (data.clientId && !customClientId) {
          setCustomClientId(data.clientId);
        }
      })
      .catch(() => {});

    // Retrieve encrypted token from IndexedDB if stored
    loadGitHubConfigWithSecureToken()
      .then((secureConfig) => {
        if (secureConfig.token) {
          setConfig(secureConfig);
        }
      })
      .catch((err) => console.error('Failed to load secure token from IndexedDB:', err));
  }, []);

  // Verify token on mount if present
  useEffect(() => {
    if (config.token) {
      verifyGitHubToken(config.token)
        .then((user) => {
          setGhUser(user);
          loadUserRepos(config.token);
        })
        .catch(() => {
          setGhUser(null);
        });
    }
  }, [config.token]);

  const loadUserRepos = async (token: string) => {
    try {
      const repos = await getUserRepositories(token);
      setUserRepos(repos);
    } catch (e) {}
  };

  // Listen for OAuth postMessage callback from popup window
  useEffect(() => {
    const handleMessage = async (event: MessageEvent) => {
      // Validate origin is from preview or localhost
      const origin = event.origin;
      if (!origin.endsWith('.run.app') && !origin.includes('localhost') && !origin.includes('127.0.0.1')) {
        return;
      }

      if (event.data?.type === 'OAUTH_AUTH_SUCCESS' && event.data?.provider === 'github') {
        setOauthLoading(true);
        setOauthError(null);

        try {
          let accessToken = event.data.token;

          // If token wasn't exchanged on server (e.g. user provided custom client_id/secret in browser)
          if (!accessToken && event.data.code) {
            accessToken = await exchangeOAuthCode(event.data.code, customClientId, customClientSecret);
          }

          if (accessToken) {
            const user = await verifyGitHubToken(accessToken);
            const newConfig: GitHubConfig = {
              ...config,
              token: accessToken,
              authMethod: 'oauth',
              clientId: customClientId || config.clientId,
              clientSecret: customClientSecret || config.clientSecret,
            };
            setConfig(newConfig);
            saveStoredGitHubConfig(newConfig);
            setGhUser(user);
            await loadUserRepos(accessToken);
            setStatusMessage(`Successfully authenticated as @${user.login} via GitHub OAuth!`);
            setStatusType('success');
          }
        } catch (err: any) {
          setOauthError(err.message || 'Failed to complete OAuth authentication.');
        } finally {
          setOauthLoading(false);
        }
      } else if (event.data?.type === 'OAUTH_AUTH_ERROR') {
        setOauthLoading(false);
        setOauthError(event.data.error || 'GitHub OAuth failed.');
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [config, customClientId, customClientSecret]);

  // Initiate OAuth Popup flow opening provider URL directly
  const handleConnectOAuth = async () => {
    setOauthLoading(true);
    setOauthError(null);

    try {
      const authInfo = await getGitHubAuthUrl(customClientId);

      if (!authInfo.url) {
        setShowOauthConfig(true);
        throw new Error(
          'GitHub OAuth Client ID is not configured. Please enter your Client ID & Secret below or use a Personal Access Token.'
        );
      }

      // Open OAuth provider URL directly in popup
      const width = 600;
      const height = 750;
      const left = window.screen.width / 2 - width / 2;
      const top = window.screen.height / 2 - height / 2;

      const authWindow = window.open(
        authInfo.url,
        'github_oauth_popup',
        `width=${width},height=${height},top=${top},left=${left},scrollbars=yes,status=yes`
      );

      if (!authWindow) {
        throw new Error('Popup was blocked by your browser. Please allow popups for this site.');
      }
    } catch (err: any) {
      setOauthError(err.message);
      setOauthLoading(false);
    }
  };

  const handleDisconnect = () => {
    const newConfig: GitHubConfig = {
      ...config,
      token: '',
    };
    setConfig(newConfig);
    saveStoredGitHubConfig(newConfig);
    setGhUser(null);
    setUserRepos([]);
    setStatusMessage('Disconnected from GitHub.');
    setStatusType('info');
  };

  const handleVerifyPAT = async () => {
    if (!config.token.trim()) {
      setStatusMessage('Please enter a GitHub Personal Access Token.');
      setStatusType('error');
      return;
    }

    setIsVerifying(true);
    setStatusMessage(null);

    try {
      const user = await verifyGitHubToken(config.token);
      setGhUser(user);
      saveStoredGitHubConfig(config);
      await loadUserRepos(config.token);

      if (config.repo.trim()) {
        const repoInfo = await verifyGitHubRepo(config);
        setStatusMessage(`Connected as @${user.login}. Repository "${config.repo}" is verified (${repoInfo.defaultBranch}).`);
      } else {
        setStatusMessage(`Connected as @${user.login}! Please choose or create a repository.`);
      }
      setStatusType('success');
    } catch (err: any) {
      setStatusMessage(err.message || 'Failed to verify GitHub token.');
      setStatusType('error');
    } finally {
      setIsVerifying(false);
    }
  };

  const handlePush = async () => {
    if (!project) {
      setStatusMessage('No active project found.');
      setStatusType('error');
      return;
    }
    if (!config.token || !config.repo) {
      setStatusMessage('Please connect your GitHub account and specify a repository first.');
      setStatusType('error');
      return;
    }

    setIsPushing(true);
    setStatusMessage('Initiating push to GitHub...');
    setStatusType('info');

    try {
      const res = await pushProjectToGitHub(config, project, commitMsg, (msg) => setStatusMessage(msg));
      setCommitUrl(res.commitUrl);
      setStatusMessage(`Successfully pushed ${res.totalPushed} file(s) to ${config.repo} (${config.branch})!`);
      setStatusType('success');
    } catch (err: any) {
      setStatusMessage(`Push failed: ${err.message}`);
      setStatusType('error');
    } finally {
      setIsPushing(false);
    }
  };

  const handlePull = async () => {
    if (!config.token || !config.repo) {
      setStatusMessage('Please configure your GitHub account and repository first.');
      setStatusType('error');
      return;
    }

    if (!confirm('Pulling will update your project files with the latest versions from GitHub. Continue?')) {
      return;
    }

    setIsPulling(true);
    setStatusMessage('Pulling repository tree...');
    setStatusType('info');

    try {
      const files = await pullProjectFromGitHub(config, (msg) => setStatusMessage(msg));
      if (onUpdateProjectFiles) {
        onUpdateProjectFiles(files);
      }
      setStatusMessage(`Successfully pulled ${files.length} file(s) from ${config.repo}!`);
      setStatusType('success');
    } catch (err: any) {
      setStatusMessage(`Pull failed: ${err.message}`);
      setStatusType('error');
    } finally {
      setIsPulling(false);
    }
  };

  const handleCommitSingleSnapshot = async (snapshot: VersionSnapshot) => {
    if (!project || !config.token || !config.repo) {
      setStatusMessage('Please connect to GitHub and select a repository first.');
      setStatusType('error');
      return;
    }

    setIsPushing(true);
    setStatusMessage(`Committing snapshot "${snapshot.label}" to GitHub...`);
    setStatusType('info');

    try {
      const res = await commitSnapshotToGitHub(config, project, snapshot, (msg) => setStatusMessage(msg));
      setCommitUrl(res.commitUrl);
      setStatusMessage(`Snapshot "${snapshot.label}" committed directly to GitHub!`);
      setStatusType('success');
    } catch (err: any) {
      setStatusMessage(`Commit failed: ${err.message}`);
      setStatusType('error');
    } finally {
      setIsPushing(false);
    }
  };

  const handleCreateNewRepo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!config.token) return;

    setIsSubmittingRepo(true);
    try {
      const newRepo = await createGitHubRepository(
        config.token,
        newRepoName,
        newRepoPrivate,
        `LaTeX project: ${project?.name || 'Document'}`
      );
      const updatedConfig: GitHubConfig = {
        ...config,
        repo: newRepo.full_name,
        branch: newRepo.default_branch || 'main',
      };
      setConfig(updatedConfig);
      saveStoredGitHubConfig(updatedConfig);
      setUserRepos((prev) => [newRepo, ...prev]);
      setIsCreatingRepo(false);
      setStatusMessage(`Created repository ${newRepo.full_name}! Ready to push.`);
      setStatusType('success');
    } catch (err: any) {
      alert(`Failed to create repository: ${err.message}`);
    } finally {
      setIsSubmittingRepo(false);
    }
  };

  const updateConfigField = (field: keyof GitHubConfig, value: any) => {
    const updated = { ...config, [field]: value };
    setConfig(updated);
    saveStoredGitHubConfig(updated);
  };

  return (
    <div className={`space-y-4 text-xs text-slate-200 ${compact ? 'p-1' : ''}`}>
      {/* 1. Account / Connection Status Card */}
      <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3 shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
              <Github className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-slate-100 flex items-center gap-1.5">
                <span>GitHub Sync</span>
                <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
                  OAuth 2.0
                </span>
              </h3>
              <p className="text-[10px] text-slate-500">Push, pull & automatic version commits</p>
            </div>
          </div>

          {ghUser ? (
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 text-[10px] font-mono">
                {ghUser.avatar_url && (
                  <img src={ghUser.avatar_url} alt="" className="w-3.5 h-3.5 rounded-full" />
                )}
                <span className="font-bold">@{ghUser.login}</span>
              </div>
              <button
                onClick={handleDisconnect}
                className="p-1 text-slate-500 hover:text-rose-400 rounded transition"
                title="Disconnect GitHub account"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <span className="text-[10px] font-mono text-slate-500 bg-slate-900 px-2 py-0.5 rounded border border-slate-800">
              Not Connected
            </span>
          )}
        </div>

        {/* Authentication Options */}
        {!ghUser ? (
          <div className="space-y-3 pt-1">
            {/* Toggle OAuth vs PAT */}
            <div className="flex rounded-xl bg-slate-900 p-1 border border-slate-800">
              <button
                type="button"
                onClick={() => setAuthMode('oauth')}
                className={`flex-1 py-1.5 px-2 rounded-lg text-[11px] font-medium transition flex items-center justify-center gap-1.5 ${
                  authMode === 'oauth'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Sparkles className="w-3 h-3 text-amber-300" />
                <span>OAuth Login</span>
              </button>
              <button
                type="button"
                onClick={() => setAuthMode('pat')}
                className={`flex-1 py-1.5 px-2 rounded-lg text-[11px] font-medium transition flex items-center justify-center gap-1.5 ${
                  authMode === 'pat'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Key className="w-3 h-3 text-indigo-300" />
                <span>Personal Access Token</span>
              </button>
            </div>

            {authMode === 'oauth' ? (
              <div className="space-y-3">
                {/* Form Fields: OAuth Client ID, Client Secret, and Repository URL */}
                <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-2.5">
                  <div className="text-[10px] text-slate-400 flex items-center justify-between">
                    <span>OAuth Credentials & Target Repository</span>
                    <span className="font-mono text-indigo-400">
                      Redirect: {serverOAuthInfo?.redirectUri || `${window.location.origin}/auth/callback`}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] font-semibold text-slate-300 block mb-1">
                        OAuth Client ID
                      </label>
                      <input
                        type="text"
                        value={customClientId}
                        onChange={(e) => {
                          const val = e.target.value;
                          setCustomClientId(val);
                          updateConfigField('clientId', val);
                        }}
                        placeholder="e.g. Iv1.xxxxxxxxxxxx or Client ID"
                        className="w-full bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-xs text-white font-mono focus:border-indigo-500 outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-semibold text-slate-300 block mb-1">
                        OAuth Client Secret
                      </label>
                      <input
                        type="password"
                        value={customClientSecret}
                        onChange={(e) => {
                          const val = e.target.value;
                          setCustomClientSecret(val);
                          updateConfigField('clientSecret', val);
                        }}
                        placeholder="••••••••••••••••"
                        className="w-full bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-xs text-white font-mono focus:border-indigo-500 outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[10px] font-semibold text-slate-300 block mb-1">
                      Repository URL or Path
                    </label>
                    <input
                      type="text"
                      value={config.repo}
                      onChange={(e) => updateConfigField('repo', e.target.value)}
                      onBlur={(e) => {
                        const parsed = parseGitHubRepoUrl(e.target.value);
                        if (parsed !== config.repo) {
                          updateConfigField('repo', parsed);
                        }
                      }}
                      placeholder="e.g. https://github.com/username/latex-paper or username/latex-paper"
                      className="w-full bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-xs text-white font-mono focus:border-indigo-500 outline-none"
                    />
                  </div>
                </div>

                {/* Connect to GitHub Button */}
                <button
                  type="button"
                  onClick={handleConnectOAuth}
                  disabled={oauthLoading}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#24292e] hover:bg-[#2f363d] text-white font-semibold text-xs shadow-md transition flex items-center justify-center gap-2 disabled:opacity-50 border border-slate-700/60 cursor-pointer"
                >
                  {oauthLoading ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin text-indigo-400" />
                      <span>Authorizing with GitHub...</span>
                    </>
                  ) : (
                    <>
                      <Github className="w-4 h-4 text-white" />
                      <span>Connect to GitHub</span>
                    </>
                  )}
                </button>

                {oauthError && (
                  <div className="p-2.5 rounded-xl bg-rose-950/40 border border-rose-800/80 text-rose-300 text-[11px] flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <div>{oauthError}</div>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                <label className="text-[11px] font-semibold text-slate-400 block">Personal Access Token (classic or fine-grained)</label>
                <div className="relative">
                  <input
                    type={showToken ? 'text' : 'password'}
                    value={config.token}
                    onChange={(e) => updateConfigField('token', e.target.value)}
                    placeholder="ghp_xxxxxxxxxxxxxxxxxxxx"
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl pr-9 pl-3 py-2 font-mono text-xs text-slate-200 focus:border-indigo-500 outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowToken(!showToken)}
                    className="absolute right-3 top-2.5 text-slate-500 hover:text-slate-300"
                  >
                    {showToken ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={handleVerifyPAT}
                  disabled={isVerifying || !config.token}
                  className="w-full py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs shadow-xs transition flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  {isVerifying ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Verifying Token...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Connect with Token</span>
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        ) : (
          /* Connected repository configuration */
          <div className="space-y-3 pt-1">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-semibold text-slate-400">Target Repository</label>
                <button
                  type="button"
                  onClick={() => setIsCreatingRepo(!isCreatingRepo)}
                  className="text-[10px] text-indigo-400 hover:text-indigo-300 flex items-center gap-1 font-medium"
                >
                  <Plus className="w-3 h-3" />
                  <span>Create New Repo</span>
                </button>
              </div>

              {/* Repo Selector or Input */}
              {userRepos.length > 0 ? (
                <div className="space-y-1.5">
                  <select
                    value={config.repo}
                    onChange={(e) => updateConfigField('repo', e.target.value)}
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono focus:border-indigo-500 outline-none"
                  >
                    <option value="">-- Select a repository --</option>
                    {userRepos.map((r) => (
                      <option key={r.full_name} value={r.full_name}>
                        {r.private ? '🔒 ' : '🌐 '}
                        {r.full_name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={config.repo}
                    onChange={(e) => updateConfigField('repo', e.target.value)}
                    placeholder="or type custom owner/repo..."
                    className="w-full bg-slate-900/60 border border-slate-800 rounded-lg px-2.5 py-1 text-[11px] text-slate-300 font-mono focus:border-indigo-500 outline-none"
                  />
                </div>
              ) : (
                <input
                  type="text"
                  value={config.repo}
                  onChange={(e) => updateConfigField('repo', e.target.value)}
                  placeholder="e.g. username/latex-paper"
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono focus:border-indigo-500 outline-none"
                />
              )}

              {/* Branch */}
              <div className="flex items-center gap-2 pt-1">
                <GitBranch className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                <span className="text-[11px] text-slate-400">Branch:</span>
                <input
                  type="text"
                  value={config.branch}
                  onChange={(e) => updateConfigField('branch', e.target.value)}
                  placeholder="main"
                  className="w-28 bg-slate-900 border border-slate-800 rounded-lg px-2 py-1 text-xs text-white font-mono focus:border-indigo-500 outline-none"
                />
              </div>
            </div>

            {/* Create Repo Form */}
            {isCreatingRepo && (
              <form onSubmit={handleCreateNewRepo} className="p-3 rounded-xl bg-slate-900 border border-indigo-500/40 space-y-2 animate-in fade-in duration-200">
                <div className="font-semibold text-indigo-300 flex items-center gap-1.5 text-xs">
                  <FolderGit2 className="w-3.5 h-3.5" />
                  <span>Create GitHub Repository for this Project</span>
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 block mb-0.5">Repository Name</label>
                  <input
                    type="text"
                    value={newRepoName}
                    onChange={(e) => setNewRepoName(e.target.value)}
                    required
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white font-mono focus:border-indigo-500 outline-none"
                  />
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <label className="flex items-center gap-1.5 cursor-pointer text-[11px] text-slate-300">
                    <input
                      type="checkbox"
                      checked={newRepoPrivate}
                      onChange={(e) => setNewRepoPrivate(e.target.checked)}
                      className="rounded text-indigo-600"
                    />
                    <span>Private Repository</span>
                  </label>
                </div>
                <div className="flex justify-end gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setIsCreatingRepo(false)}
                    className="px-2.5 py-1 rounded-lg text-slate-400 hover:text-white text-[11px]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmittingRepo || !newRepoName}
                    className="px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-[11px] shadow-xs flex items-center gap-1"
                  >
                    {isSubmittingRepo ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Plus className="w-3 h-3" />}
                    <span>Create & Link</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>

      {/* 2. Push & Pull Operations Card */}
      {config.token && config.repo && (
        <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3 shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <h4 className="font-bold text-slate-200 flex items-center gap-1.5">
              <UploadCloud className="w-4 h-4 text-indigo-400" />
              <span>Project Synchronization</span>
            </h4>
            {config.lastSyncTime && (
              <span className="text-[10px] text-slate-500 font-mono">
                Last sync: {new Date(config.lastSyncTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            )}
          </div>

          <div>
            <label className="text-[11px] font-semibold text-slate-400 block mb-1">Commit Message</label>
            <input
              type="text"
              value={commitMsg}
              onChange={(e) => setCommitMsg(e.target.value)}
              placeholder="Describe your changes..."
              className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:border-indigo-500 outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              onClick={handlePush}
              disabled={isPushing || isPulling}
              className="py-2.5 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs shadow-xs transition flex items-center justify-center gap-1.5 disabled:opacity-50"
              title="Push current LaTeX project files to GitHub"
            >
              {isPushing ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <UploadCloud className="w-3.5 h-3.5" />
              )}
              <span>Push to GitHub</span>
            </button>

            <button
              onClick={handlePull}
              disabled={isPushing || isPulling}
              className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs shadow-xs transition flex items-center justify-center gap-1.5 disabled:opacity-50"
              title="Pull latest LaTeX project files from GitHub"
            >
              {isPulling ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <DownloadCloud className="w-3.5 h-3.5" />
              )}
              <span>Pull from GitHub</span>
            </button>
          </div>

          {statusMessage && (
            <div
              className={`p-2.5 rounded-xl border text-[11px] flex items-start gap-2 ${
                statusType === 'success'
                  ? 'bg-emerald-950/40 border-emerald-800 text-emerald-300'
                  : statusType === 'error'
                  ? 'bg-rose-950/40 border-rose-800 text-rose-300'
                  : 'bg-slate-900 border-slate-800 text-slate-300'
              }`}
            >
              {statusType === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400 mt-0.5" />
              ) : statusType === 'error' ? (
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" />
              ) : (
                <RefreshCw className="w-4 h-4 shrink-0 animate-spin text-indigo-400 mt-0.5" />
              )}
              <div className="flex-1 space-y-1">
                <div>{statusMessage}</div>
                {commitUrl && (
                  <a
                    href={commitUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-indigo-400 hover:underline text-[10px]"
                  >
                    <span>View commit on GitHub</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 3. Automatic Version Snapshot Commit Management */}
      <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3 shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-800 pb-2">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-purple-400" />
            <div>
              <h4 className="font-bold text-slate-200">Version Commit Management</h4>
              <p className="text-[10px] text-slate-500">Automate version snapshots directly to GitHub commits</p>
            </div>
          </div>
        </div>

        {/* Auto-commit Toggle */}
        <label className="flex items-start justify-between gap-3 p-3 rounded-xl bg-slate-900 border border-slate-800 cursor-pointer hover:border-slate-700 transition">
          <div className="flex-1">
            <div className="font-semibold text-slate-200 text-xs flex items-center gap-1.5">
              <span>Auto-commit snapshots to GitHub</span>
              <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-purple-500/15 text-purple-300 border border-purple-500/25">
                Automated
              </span>
            </div>
            <p className="text-[10px] text-slate-400 mt-0.5 leading-relaxed">
              When a version snapshot is saved (or via Ctrl+S / labeled checkpoints), automatically push a commit to GitHub with the version label.
            </p>
          </div>
          <input
            type="checkbox"
            checked={!!config.autoCommitSnapshots}
            onChange={(e) => updateConfigField('autoCommitSnapshots', e.target.checked)}
            className="mt-1 h-4 w-4 rounded border-slate-700 text-indigo-600 focus:ring-indigo-500"
          />
        </label>

        {/* Recent Snapshots commit actions */}
        {snapshots.length > 0 && config.token && config.repo && (
          <div className="space-y-1.5 pt-1">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
              Recent Project Snapshots ({snapshots.length})
            </span>
            <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
              {snapshots.slice(0, 5).map((snap) => (
                <div
                  key={snap.id}
                  className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800/80 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-slate-200 truncate flex items-center gap-1">
                      <Tag className="w-3 h-3 text-indigo-400 shrink-0" />
                      <span className="truncate">{snap.label || 'Checkpoint'}</span>
                    </div>
                    <div className="text-[10px] text-slate-500 font-mono">
                      {new Date(snap.timestamp).toLocaleString([], {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </div>
                  </div>
                  <button
                    onClick={() => handleCommitSingleSnapshot(snap)}
                    disabled={isPushing}
                    className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-indigo-600 text-slate-300 hover:text-white transition text-[10px] font-medium flex items-center gap-1 shrink-0"
                    title="Commit this specific snapshot version to GitHub"
                  >
                    <UploadCloud className="w-3 h-3" />
                    <span>Commit</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
