import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Brain,
  Check,
  Cpu,
  LogOut,
  Palette,
  Plug,
  RotateCcw,
  Shield,
  Trash2,
  User,
} from 'lucide-react';
import { TopBar } from '@/components/layout/TopBar';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { useApp } from '@/context/AppContext';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/hooks/useToast';
import { AGENTS, MODELS } from '@/data/mockData';
import { cn } from '@/components/ui/cn';
import type { AgentId, ModelId } from '@/types';

type TabKey = 'profile' | 'appearance' | 'model' | 'preferences' | 'memory' | 'integrations' | 'privacy';

const TABS: { key: TabKey; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { key: 'profile', label: 'Profile', icon: User },
  { key: 'appearance', label: 'Appearance', icon: Palette },
  { key: 'model', label: 'Models', icon: Cpu },
  { key: 'preferences', label: 'AI Preferences', icon: Brain },
  { key: 'memory', label: 'Memory', icon: Brain },
  { key: 'integrations', label: 'Integrations', icon: Plug },
  { key: 'privacy', label: 'Privacy', icon: Shield },
];

function Toggle({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (val: boolean) => void;
  label: string;
  description: string;
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-3 border-b border-white/[0.06] last:border-none">
      <div>
        <p className="text-xs font-medium text-zinc-100">{label}</p>
        <p className="mt-0.5 text-[11.5px] text-zinc-500">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn(
          'relative mt-0.5 h-5 w-9 shrink-0 rounded-full border transition-colors cursor-pointer',
          checked
            ? 'border-[#EBB43B]/45 bg-[#F4F3EE]'
            : 'border-white/[0.12] bg-zinc-800'
        )}
      >
        <span
          className={cn(
            'absolute top-0.5 h-3.5 w-3.5 rounded-full bg-white transition-transform',
            checked ? 'left-[18px]' : 'left-0.5'
          )}
        />
      </button>
    </div>
  );
}

export function SettingsPage() {
  const navigate = useNavigate();
  const { settings, updateSettings, resetDemoData } = useApp();
  const { user, signOut } = useAuth();
  const { pushToast } = useToast();

  const [tab, setTab] = useState<TabKey>('profile');
  const [newFact, setNewFact] = useState('');

  const handleSignOut = async () => {
    const result = await signOut();
    if (result.error) {
      pushToast({ title: 'Sign out failed', description: result.error, tone: 'error' });
      return;
    }
    pushToast({ title: 'Signed out', tone: 'info' });
    navigate('/login', { replace: true });
  };

  const notifySaved = (label: string) => {
    pushToast({ title: `${label} saved locally`, tone: 'success' });
  };

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <TopBar
        title="Settings"
        subtitle="Customize your AI workspace, memory, models, and local preferences"
        rightSlot={
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              resetDemoData();
              pushToast({ title: 'Demo data reset to defaults', tone: 'info' });
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Demo
          </Button>
        }
      />

      <div className="flex-1 overflow-y-auto px-5 py-6 sm:px-8">
        <div className="mx-auto max-w-4xl space-y-6 animate-fade-in-up">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-zinc-50">
              Settings
            </h2>
            <p className="mt-1 text-sm text-zinc-400">
              Preferences persist in your browser&apos;s local storage for this frontend demo.
            </p>
          </div>

          {/* Horizontal underline tab nav */}
          <div className="flex gap-1 overflow-x-auto no-scrollbar border-b border-white/[0.08] pb-px">
            {TABS.map((t) => {
              const active = tab === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setTab(t.key)}
                  className={cn(
                    'relative shrink-0 px-3.5 py-2.5 text-xs font-medium transition-colors cursor-pointer',
                    active ? 'text-[#F4F3EE]' : 'text-zinc-500 hover:text-zinc-200'
                  )}
                >
                  {t.label}
                  {active && (
                    <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-[#EBB43B]" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Tab panels */}
          <div className="rounded-xl border border-white/[0.08] bg-[#101016]/90 p-6">
            {tab === 'profile' && (
              <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
                <div className="md:col-span-4 flex flex-col items-center justify-center rounded-xl border border-white/[0.07] bg-white/[0.02] p-6 text-center">
                  <div className="flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-zinc-700 to-zinc-900 text-2xl font-bold text-white ring-2 ring-white/[0.14]">
                    {settings.profile.avatarInitials}
                  </div>
                  <p className="mt-4 font-display text-sm font-semibold text-zinc-100">
                    {settings.profile.name}
                  </p>
                  <p className="mt-0.5 text-[11px] text-zinc-500">
                    {user?.email ?? settings.profile.email}
                  </p>
                  <Badge variant="violet" className="mt-3">
                    {settings.profile.workspace}
                  </Badge>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => void handleSignOut()}
                    className="mt-4"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign Out
                  </Button>
                </div>

                <div className="md:col-span-8 space-y-4">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="text-xs font-medium text-zinc-400">Display Name</label>
                      <input
                        type="text"
                        value={settings.profile.name}
                        onChange={(e) => {
                          const name = e.target.value;
                          const initials = name
                            .split(' ')
                            .filter(Boolean)
                            .slice(0, 2)
                            .map((w) => w[0]?.toUpperCase())
                            .join('') || 'N';
                          updateSettings((prev) => ({
                            ...prev,
                            profile: { ...prev.profile, name, avatarInitials: initials },
                          }));
                        }}
                        className="mt-1.5 h-9 w-full rounded-lg border border-white/[0.1] bg-[#0a0a0f] px-3 text-xs text-zinc-100 focus:border-white/[0.24] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-zinc-400">Role</label>
                      <input
                        type="text"
                        value={settings.profile.role}
                        onChange={(e) =>
                          updateSettings((prev) => ({
                            ...prev,
                            profile: { ...prev.profile, role: e.target.value },
                          }))
                        }
                        className="mt-1.5 h-9 w-full rounded-lg border border-white/[0.1] bg-[#0a0a0f] px-3 text-xs text-zinc-100 focus:border-white/[0.24] focus:outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-medium text-zinc-400">Email</label>
                    <input
                      type="email"
                      value={settings.profile.email}
                      onChange={(e) =>
                        updateSettings((prev) => ({
                          ...prev,
                          profile: { ...prev.profile, email: e.target.value },
                        }))
                      }
                      className="mt-1.5 h-9 w-full rounded-lg border border-white/[0.1] bg-[#0a0a0f] px-3 text-xs text-zinc-100 focus:border-white/[0.24] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-zinc-400">Bio</label>
                    <textarea
                      rows={2}
                      value={settings.profile.bio}
                      onChange={(e) =>
                        updateSettings((prev) => ({
                          ...prev,
                          profile: { ...prev.profile, bio: e.target.value },
                        }))
                      }
                      className="mt-1.5 w-full rounded-lg border border-white/[0.1] bg-[#0a0a0f] p-3 text-xs text-zinc-100 focus:border-white/[0.24] focus:outline-none"
                    />
                  </div>
                  <div className="flex justify-end">
                    <Button variant="primary" size="sm" onClick={() => notifySaved('Profile')}>
                      <Check className="h-3.5 w-3.5" />
                      Save Changes
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {tab === 'appearance' && (
              <div className="space-y-5">
                <div>
                  <p className="text-xs font-medium text-zinc-200">Interface Theme</p>
                  <div className="mt-2.5 grid grid-cols-3 gap-3">
                    {(['dark', 'midnight', 'light'] as const).map((theme) => (
                      <button
                        key={theme}
                        type="button"
                        onClick={() =>
                          updateSettings((prev) => ({
                            ...prev,
                            appearance: { ...prev.appearance, theme },
                          }))
                        }
                        className={cn(
                          'rounded-lg border p-3 text-left capitalize transition-colors cursor-pointer',
                          settings.appearance.theme === theme
                            ? 'border-white/[0.24] bg-white/[0.06] text-[#F4F3EE]'
                            : 'border-white/[0.08] bg-white/[0.02] text-zinc-400 hover:border-white/[0.16]'
                        )}
                      >
                        <p className="text-xs font-semibold">{theme}</p>
                        <p className="mt-0.5 text-[10.5px] text-zinc-500">
                          {theme === 'dark'
                            ? 'Obsidian #09090B'
                            : theme === 'midnight'
                            ? 'Deep violet tint'
                            : 'Soft neutral light'}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <Toggle
                    checked={settings.appearance.showActivityByDefault}
                    onChange={(val) =>
                      updateSettings((prev) => ({
                        ...prev,
                        appearance: { ...prev.appearance, showActivityByDefault: val },
                      }))
                    }
                    label="Show Agent Monitor by default"
                    description="Keep the right-side execution trace panel open on wide screens."
                  />
                  <Toggle
                    checked={settings.appearance.reducedMotion}
                    onChange={(val) =>
                      updateSettings((prev) => ({
                        ...prev,
                        appearance: { ...prev.appearance, reducedMotion: val },
                      }))
                    }
                    label="Reduce ambient motion"
                    description="Tone down orbital animations and transition distances."
                  />
                </div>
              </div>
            )}

            {tab === 'model' && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="text-xs font-medium text-zinc-400">Default Model</label>
                    <select
                      value={settings.model.defaultModel}
                      onChange={(e) =>
                        updateSettings((prev) => ({
                          ...prev,
                          model: { ...prev.model, defaultModel: e.target.value as ModelId },
                        }))
                      }
                      className="mt-1.5 h-9 w-full rounded-lg border border-white/[0.1] bg-[#0a0a0f] px-3 text-xs text-zinc-100 focus:border-white/[0.24] focus:outline-none"
                    >
                      {MODELS.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} ({m.provider})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-medium text-zinc-400">Default Agent</label>
                    <select
                      value={settings.model.defaultAgent}
                      onChange={(e) =>
                        updateSettings((prev) => ({
                          ...prev,
                          model: { ...prev.model, defaultAgent: e.target.value as AgentId },
                        }))
                      }
                      className="mt-1.5 h-9 w-full rounded-lg border border-white/[0.1] bg-[#0a0a0f] px-3 text-xs text-zinc-100 focus:border-white/[0.24] focus:outline-none"
                    >
                      {AGENTS.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-zinc-300">Temperature</span>
                    <span className="font-mono text-zinc-200">{settings.model.temperature}</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.1"
                    value={settings.model.temperature}
                    onChange={(e) =>
                      updateSettings((prev) => ({
                        ...prev,
                        model: { ...prev.model, temperature: Number(e.target.value) },
                      }))
                    }
                    className="mt-2 w-full accent-[#EBB43B]"
                  />
                </div>

                <Toggle
                  checked={settings.model.streamResponses}
                  onChange={(val) =>
                    updateSettings((prev) => ({
                      ...prev,
                      model: { ...prev.model, streamResponses: val },
                    }))
                  }
                  label="Stream responses token by token"
                  description="Display typing animation and progressive step updates during generation."
                />
              </div>
            )}

            {tab === 'preferences' && (
              <div className="space-y-4">
                <div>
                  <p className="text-xs font-medium text-zinc-300">Response Tone</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {(['concise', 'balanced', 'detailed', 'technical'] as const).map((tone) => (
                      <button
                        key={tone}
                        type="button"
                        onClick={() =>
                          updateSettings((prev) => ({
                            ...prev,
                            aiPreferences: { ...prev.aiPreferences, tone },
                          }))
                        }
                        className={cn(
                          'rounded-lg border px-3.5 py-1.5 text-xs font-medium capitalize transition-colors cursor-pointer',
                          settings.aiPreferences.tone === tone
                            ? 'border-white/[0.22] bg-white/[0.08] text-[#F4F3EE]'
                            : 'border-white/[0.08] bg-white/[0.02] text-zinc-400'
                        )}
                      >
                        {tone}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-xs font-medium text-zinc-400">Custom Instructions</label>
                  <textarea
                    rows={3}
                    value={settings.aiPreferences.customInstructions}
                    onChange={(e) =>
                      updateSettings((prev) => ({
                        ...prev,
                        aiPreferences: { ...prev.aiPreferences, customInstructions: e.target.value },
                      }))
                    }
                    className="mt-1.5 w-full rounded-lg border border-white/[0.1] bg-[#0a0a0f] p-3 text-xs leading-relaxed text-zinc-100 focus:border-white/[0.24] focus:outline-none"
                  />
                </div>

                <div>
                  <Toggle
                    checked={settings.aiPreferences.citations}
                    onChange={(val) =>
                      updateSettings((prev) => ({
                        ...prev,
                        aiPreferences: { ...prev.aiPreferences, citations: val },
                      }))
                    }
                    label="Always include source citations"
                    description="Attach reference tags inside Research and Document Q&A outputs."
                  />
                  <Toggle
                    checked={settings.aiPreferences.codeComments}
                    onChange={(val) =>
                      updateSettings((prev) => ({
                        ...prev,
                        aiPreferences: { ...prev.aiPreferences, codeComments: val },
                      }))
                    }
                    label="Annotate generated code blocks"
                    description="Include concise comments for non-obvious architecture choices."
                  />
                </div>
              </div>
            )}

            {tab === 'memory' && (
              <div className="space-y-4">
                <div>
                  <Toggle
                    checked={settings.memory.enabled}
                    onChange={(val) =>
                      updateSettings((prev) => ({
                        ...prev,
                        memory: { ...prev.memory, enabled: val },
                      }))
                    }
                    label="Workspace Memory"
                    description="Remember stable preferences and project conventions across sessions."
                  />
                  <Toggle
                    checked={settings.memory.crossConversation}
                    onChange={(val) =>
                      updateSettings((prev) => ({
                        ...prev,
                        memory: { ...prev.memory, crossConversation: val },
                      }))
                    }
                    label="Cross-conversation context"
                    description="Allow specialized agents to reference relevant past decisions."
                  />
                </div>

                <div className="space-y-2 pt-2">
                  <p className="text-xs font-medium text-zinc-300">Saved Memory Facts (Local)</p>
                  {settings.memory.savedFacts.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-start justify-between gap-3 rounded-lg border border-white/[0.07] bg-white/[0.02] px-3.5 py-2.5"
                    >
                      <div>
                        <p className="text-xs text-zinc-200">{item.fact}</p>
                        <p className="mt-0.5 font-mono text-[10px] text-zinc-500">
                          Updated {item.updatedAt}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          updateSettings((prev) => ({
                            ...prev,
                            memory: {
                              ...prev.memory,
                              savedFacts: prev.memory.savedFacts.filter((f) => f.id !== item.id),
                            },
                          }))
                        }
                        className="text-zinc-500 hover:text-red-400 cursor-pointer"
                        title="Remove memory fact"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                  <div className="flex gap-2 pt-1">
                    <input
                      type="text"
                      value={newFact}
                      onChange={(e) => setNewFact(e.target.value)}
                      placeholder="Add a preference for yippie to remember…"
                      className="h-9 flex-1 rounded-lg border border-white/[0.1] bg-[#0a0a0f] px-3 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-white/[0.24] focus:outline-none"
                    />
                    <Button
                      variant="secondary"
                      size="sm"
                      className="h-9"
                      onClick={() => {
                        if (!newFact.trim()) return;
                        updateSettings((prev) => ({
                          ...prev,
                          memory: {
                            ...prev.memory,
                            savedFacts: [
                              {
                                id: `mem-${Date.now()}`,
                                fact: newFact.trim(),
                                updatedAt: 'Just now',
                              },
                              ...prev.memory.savedFacts,
                            ],
                          },
                        }));
                        setNewFact('');
                      }}
                    >
                      Add
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {tab === 'integrations' && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {settings.integrations.map((intg) => (
                  <div
                    key={intg.id}
                    className="flex flex-col justify-between rounded-xl border border-white/[0.08] bg-white/[0.02] p-4"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="font-display text-sm font-semibold text-zinc-100">
                          {intg.name}
                        </span>
                        <Badge variant={intg.connected ? 'emerald' : 'default'} dot>
                          {intg.connected ? 'Connected' : 'Available'}
                        </Badge>
                      </div>
                      <p className="mt-1.5 text-xs text-zinc-400">{intg.description}</p>
                    </div>
                    <div className="mt-4 flex items-center justify-between border-t border-white/[0.06] pt-3">
                      <span className="text-[10.5px] text-zinc-500">
                        {intg.connected ? `Synced ${intg.lastSynced ?? 'recently'}` : intg.category}
                      </span>
                      <Button
                        variant={intg.connected ? 'secondary' : 'outline'}
                        size="sm"
                        onClick={() => {
                          updateSettings((prev) => ({
                            ...prev,
                            integrations: prev.integrations.map((i) =>
                              i.id === intg.id
                                ? { ...i, connected: !i.connected, lastSynced: 'Just now' }
                                : i
                            ),
                          }));
                          pushToast({
                            title: `${intg.name} ${intg.connected ? 'disconnected' : 'connected'} (Mock)`,
                            tone: 'info',
                          });
                        }}
                      >
                        {intg.connected ? 'Disconnect' : 'Connect'}
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {tab === 'privacy' && (
              <div>
                <Toggle
                  checked={settings.privacy.localHistoryOnly}
                  onChange={(val) =>
                    updateSettings((prev) => ({
                      ...prev,
                      privacy: { ...prev.privacy, localHistoryOnly: val },
                    }))
                  }
                  label="Store demo history locally only"
                  description="All chats, uploaded file metadata, and settings remain inside browser storage."
                />
                <Toggle
                  checked={settings.privacy.maskPII}
                  onChange={(val) =>
                    updateSettings((prev) => ({
                      ...prev,
                      privacy: { ...prev.privacy, maskPII: val },
                    }))
                  }
                  label="Mask sensitive PII in previews"
                  description="Automatically redact emails and keys before outbound FastAPI calls."
                />
                <Toggle
                  checked={settings.privacy.anonymousTelemetry}
                  onChange={(val) =>
                    updateSettings((prev) => ({
                      ...prev,
                      privacy: { ...prev.privacy, anonymousTelemetry: val },
                    }))
                  }
                  label="Anonymous product telemetry"
                  description="Share opt-in latency diagnostics (disabled in local demo)."
                />
                <Toggle
                  checked={settings.privacy.autoDeleteDrafts}
                  onChange={(val) =>
                    updateSettings((prev) => ({
                      ...prev,
                      privacy: { ...prev.privacy, autoDeleteDrafts: val },
                    }))
                  }
                  label="Auto-clear unsent drafts"
                  description="Remove temporary prompt text when switching workspaces."
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
