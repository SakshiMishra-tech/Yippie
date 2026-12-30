import { useMemo, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  Bot,
  Check,
  FileText,
  Globe,
  LogOut,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Pin,
  Plus,
  Search,
  Settings,
  Trash2,
  Workflow,
  X,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/hooks/useToast';
import { YippieLogo } from '@/components/brand/YippieLogo';
import { cn } from '@/components/ui/cn';
import type { ConversationGroup } from '@/types';

const NAV_ITEMS = [
  { path: '/agents', label: 'AI Agents', icon: Bot },
  { path: '/research', label: 'Research', icon: Globe },
  { path: '/documents', label: 'Documents', icon: FileText },
  { path: '/automations', label: 'Automations', icon: Workflow },
  { path: '/activity', label: 'Activity History', icon: Activity },
  { path: '/settings', label: 'Settings', icon: Settings },
];

const GROUPS: ConversationGroup[] = ['Today', 'Yesterday', 'Previous'];

export function Sidebar() {
  const navigate = useNavigate();
  const location = useLocation();
  const { pushToast } = useToast();
  const { user, signOut } = useAuth();
  const {
    conversations,
    isLoadingConversations,
    activeConversationId,
    setActiveConversationId,
    createNewChat,
    deleteConversation,
    renameConversation,
    togglePinConversation,
    sidebarCollapsed,
    setSidebarCollapsed,
    mobileSidebarOpen,
    setMobileSidebarOpen,
    settings,
  } = useApp();

  const [query, setQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');

  const filteredConversations = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? conversations.filter((c) => c.title.toLowerCase().includes(q))
      : conversations;
    return [...list].sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));
  }, [conversations, query]);

  const handleNewChat = () => {
    createNewChat();
    navigate('/');
  };

  const handleOpenChat = (id: string) => {
    if (editingId === id) return;
    setActiveConversationId(id);
    setMobileSidebarOpen(false);
    navigate(`/chat/${id}`);
  };

  const startRename = (id: string, currentTitle: string) => {
    setEditingId(id);
    setEditTitle(currentTitle);
  };

  const commitRename = () => {
    if (!editingId) return;
    const id = editingId;
    const title = editTitle.trim();
    setEditingId(null);
    setEditTitle('');
    if (title) {
      void renameConversation(id, title);
    }
  };

  const handleDelete = (id: string, title: string) => {
    void deleteConversation(id);
    pushToast({ title: 'Conversation deleted', description: title, tone: 'info' });
    if (activeConversationId === id) {
      navigate('/');
    }
  };

  const authDisplayName =
    (typeof user?.user_metadata?.full_name === 'string' && user.user_metadata.full_name.trim()) ||
    user?.email?.split('@')[0] ||
    settings.profile.name;
  const authEmail = user?.email ?? settings.profile.email;
  const authInitials =
    authDisplayName
      .split(/[\s._-]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join('') || settings.profile.avatarInitials;

  const handleSignOut = async () => {
    const result = await signOut();
    if (result.error) {
      pushToast({ title: 'Sign out failed', description: result.error, tone: 'error' });
      return;
    }
    setMobileSidebarOpen(false);
    pushToast({ title: 'Signed out', tone: 'info' });
    navigate('/login', { replace: true });
  };

  const isChatRoute = location.pathname === '/' || location.pathname.startsWith('/chat/');

  const sidebarContent = (
    <aside
      aria-label="Primary navigation"
      className={cn(
        'flex h-full flex-col border-r border-white/[0.07] bg-[#0d0d0f] transition-[width] duration-200 ease-out select-none max-w-[85vw]',
        sidebarCollapsed ? 'w-[68px]' : 'w-[256px]'
      )}
    >
      {/* Brand header */}
      <div
        className={cn(
          'flex h-14 shrink-0 items-center border-b border-white/[0.06] px-3.5',
          sidebarCollapsed ? 'justify-center' : 'justify-between'
        )}
      >
        <button
          type="button"
          onClick={handleNewChat}
          className="flex items-center gap-2 cursor-pointer group"
          title="yippie Home"
        >
          {sidebarCollapsed ? (
            <YippieLogo variant="mark" />
          ) : (
            <div className="flex flex-col text-left leading-none">
              <YippieLogo variant="full" />
              <span className="mt-0.5 pl-0.5 text-[9.5px] font-medium tracking-[0.08em] uppercase text-zinc-500">
                Agentic Workspace
              </span>
            </div>
          )}
        </button>

        {!sidebarCollapsed && (
          <button
            type="button"
            onClick={() => setSidebarCollapsed(true)}
            className="hidden lg:flex h-7 w-7 items-center justify-center rounded-md text-zinc-500 hover:bg-white/[0.06] hover:text-zinc-200 transition-colors cursor-pointer"
            title="Collapse sidebar"
            aria-label="Collapse sidebar"
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>
        )}

        <button
          type="button"
          onClick={() => setMobileSidebarOpen(false)}
          className="flex lg:hidden h-7 w-7 items-center justify-center rounded-md text-zinc-500 hover:bg-white/[0.06] hover:text-zinc-200 cursor-pointer"
          aria-label="Close navigation"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Expand button when collapsed */}
      {sidebarCollapsed && (
        <div className="hidden lg:flex justify-center pt-2.5">
          <button
            type="button"
            onClick={() => setSidebarCollapsed(false)}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-white/[0.06] hover:text-zinc-200 transition-colors cursor-pointer"
            title="Expand sidebar"
            aria-label="Expand sidebar"
          >
            <PanelLeftOpen className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* New Chat & Search */}
      <div className="px-3 pt-3 pb-2 space-y-2 shrink-0">
        <button
          type="button"
          onClick={handleNewChat}
          title="Start a new chat"
          className={cn(
            'flex w-full items-center justify-center gap-2 rounded-lg bg-[#F4F3EE] hover:bg-white active:bg-[#E5E3DC] text-[#0A0A0B] text-xs font-semibold transition-colors cursor-pointer border border-[#F4F3EE]',
            sidebarCollapsed ? 'h-9 px-0' : 'h-9 px-3'
          )}
        >
          <Plus className="h-4 w-4 shrink-0" />
          {!sidebarCollapsed && <span>New Chat</span>}
        </button>

        {!sidebarCollapsed && (
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search conversations..."
              aria-label="Search conversations"
              className="h-8 w-full rounded-lg border border-white/[0.07] bg-white/[0.025] pl-8 pr-7 text-xs text-zinc-200 placeholder:text-zinc-500 focus:border-white/[0.2] focus:bg-white/[0.04] focus:outline-none transition-colors"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-200 cursor-pointer"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Scrollable Middle: Conversations + Workspaces */}
      <div className="flex-1 overflow-y-auto px-2.5 py-2 space-y-5">
        {!sidebarCollapsed ? (
          <div className="space-y-3.5">
            {isLoadingConversations && conversations.length === 0 ? (
              <div className="space-y-2 px-2 py-2" aria-label="Loading conversations">
                <div className="h-3 w-16 rounded bg-white/[0.06] animate-pulse" />
                <div className="h-7 w-full rounded-lg bg-white/[0.04] animate-pulse" />
                <div className="h-7 w-5/6 rounded-lg bg-white/[0.04] animate-pulse" />
                <div className="h-7 w-4/6 rounded-lg bg-white/[0.03] animate-pulse" />
              </div>
            ) : (
              GROUPS.map((group) => {
              const items = filteredConversations.filter((c) => c.group === group);
              if (items.length === 0) return null;
              return (
                <div key={group} className="space-y-0.5">
                  <p className="px-2 pb-1 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-zinc-500">
                    {group}
                  </p>
                  {items.map((conv) => {
                    const active = isChatRoute && activeConversationId === conv.id;
                    const isEditing = editingId === conv.id;
                    return (
                      <div
                        key={conv.id}
                        className={cn(
                          'group relative flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs transition-colors cursor-pointer',
                          active
                            ? 'bg-white/[0.08] text-[#F4F3EE] border border-white/[0.08]'
                            : 'text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-100 border border-transparent'
                        )}
                        onClick={() => handleOpenChat(conv.id)}
                      >
                        <MessageSquare
                          className={cn(
                            'h-3.5 w-3.5 shrink-0',
                            active ? 'text-[#EBB43B]' : 'text-zinc-500 group-hover:text-zinc-400'
                          )}
                        />

                        {isEditing ? (
                          <div
                            className="flex flex-1 items-center gap-1 min-w-0"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <input
                              type="text"
                              autoFocus
                              value={editTitle}
                              onChange={(e) => setEditTitle(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') commitRename();
                                if (e.key === 'Escape') {
                                  setEditingId(null);
                                  setEditTitle('');
                                }
                              }}
                              onBlur={commitRename}
                              aria-label="Conversation title"
                              className="h-5 flex-1 min-w-0 rounded border border-white/[0.24] bg-[#09090d] px-1.5 text-[11.5px] text-zinc-100 focus:outline-none"
                            />
                            <button
                              type="button"
                              onMouseDown={(e) => {
                                e.preventDefault();
                                commitRename();
                              }}
                              className="text-emerald-400 hover:text-emerald-300 cursor-pointer"
                              aria-label="Save title"
                            >
                              <Check className="h-3 w-3" />
                            </button>
                          </div>
                        ) : (
                          <>
                            <span className="truncate flex-1 pr-12">{conv.title}</span>
                            {conv.pinned && (
                              <Pin className="h-2.5 w-2.5 shrink-0 text-[#EBB43B]/80 group-hover:hidden" />
                            )}
                            <div
                              className={cn(
                                'absolute right-1 items-center gap-0.5 rounded bg-[#14141c]/95 px-0.5 py-0.5 border border-white/[0.06]',
                                active ? 'flex sm:hidden sm:group-hover:flex' : 'hidden sm:group-hover:flex'
                              )}
                            >
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  togglePinConversation(conv.id);
                                }}
                                title={conv.pinned ? 'Unpin' : 'Pin conversation'}
                                aria-label={conv.pinned ? 'Unpin conversation' : 'Pin conversation'}
                                className={cn(
                                  'flex h-5 w-5 items-center justify-center rounded hover:bg-white/[0.08] cursor-pointer',
                                  conv.pinned ? 'text-[#EBB43B]' : 'text-zinc-500 hover:text-zinc-200'
                                )}
                              >
                                <Pin className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  startRename(conv.id, conv.title);
                                }}
                                title="Rename conversation"
                                aria-label="Rename conversation"
                                className="flex h-5 w-5 items-center justify-center rounded text-zinc-500 hover:bg-white/[0.08] hover:text-zinc-200 cursor-pointer"
                              >
                                <Pencil className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDelete(conv.id, conv.title);
                                }}
                                title="Delete conversation"
                                aria-label="Delete conversation"
                                className="flex h-5 w-5 items-center justify-center rounded text-zinc-500 hover:bg-white/[0.08] hover:text-red-400 cursor-pointer"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            })
            )}
            {!isLoadingConversations && filteredConversations.length === 0 && (
              <p className="px-2 py-3 text-center text-[11px] text-zinc-500">
                {query ? `No conversations match "${query}"` : 'No conversations yet. Start a new chat above.'}
              </p>
            )}
          </div>
        ) : (
          <div className="flex flex-col items-center gap-1">
            <button
              type="button"
              onClick={handleNewChat}
              title="Conversations"
              aria-label="Conversations"
              className={cn(
                'flex h-9 w-9 items-center justify-center rounded-lg transition-colors cursor-pointer',
                isChatRoute
                  ? 'bg-white/[0.08] text-[#F4F3EE] border border-white/[0.08]'
                  : 'text-zinc-500 hover:bg-white/[0.05] hover:text-zinc-200'
              )}
            >
              <MessageSquare className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Workspace Navigation */}
        <nav aria-label="Workspaces" className="space-y-0.5 pt-2 border-t border-white/[0.06]">
          {!sidebarCollapsed && (
            <p className="px-2 pb-1 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-zinc-500">
              Workspaces
            </p>
          )}
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={() => setMobileSidebarOpen(false)}
                title={sidebarCollapsed ? item.label : undefined}
                className={({ isActive }) =>
                  cn(
                    'flex items-center rounded-lg text-xs font-medium transition-colors',
                    sidebarCollapsed ? 'h-9 w-9 mx-auto justify-center' : 'gap-2.5 px-2.5 py-2',
                    isActive
                      ? 'bg-white/[0.08] text-[#F4F3EE] border border-white/[0.08]'
                      : 'text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-100 border border-transparent'
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon
                      className={cn(
                        'h-4 w-4 shrink-0',
                        isActive ? 'text-[#EBB43B]' : 'text-zinc-500'
                      )}
                    />
                    {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* Bottom Profile Card + Sign Out */}
      <div className="shrink-0 border-t border-white/[0.06] p-2.5 space-y-1">
        <button
          type="button"
          onClick={() => {
            setMobileSidebarOpen(false);
            navigate('/settings');
          }}
          className={cn(
            'flex w-full items-center rounded-lg p-1.5 text-left transition-colors hover:bg-white/[0.05] cursor-pointer',
            sidebarCollapsed ? 'justify-center' : 'gap-2.5'
          )}
          title={authEmail}
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/[0.12] bg-[#18181b] text-xs font-medium text-[#F4F3EE]">
            {authInitials}
          </div>
          {!sidebarCollapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium text-zinc-100">{authDisplayName}</p>
              <p className="truncate text-[10.5px] text-zinc-500">{authEmail}</p>
            </div>
          )}
        </button>

        <button
          type="button"
          onClick={() => void handleSignOut()}
          title="Sign out"
          aria-label="Sign out"
          className={cn(
            'flex w-full items-center rounded-lg text-xs font-medium text-zinc-400 transition-colors hover:bg-white/[0.05] hover:text-red-300 cursor-pointer',
            sidebarCollapsed ? 'h-8 justify-center' : 'gap-2.5 px-2.5 py-1.5'
          )}
        >
          <LogOut className="h-3.5 w-3.5 shrink-0" />
          {!sidebarCollapsed && <span>Sign Out</span>}
        </button>
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden lg:block h-full shrink-0">{sidebarContent}</div>

      {mobileSidebarOpen && (
        <div
          className="fixed inset-0 z-40 flex lg:hidden bg-black/70 backdrop-blur-xs"
          onClick={() => setMobileSidebarOpen(false)}
        >
          <div className="h-full" onClick={(e) => e.stopPropagation()}>
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
}
