import {
  useListPublerWorkspaces,
  useListPublerAccounts,
  useListPublerPosts,
  getListPublerAccountsQueryKey,
  getListPublerPostsQueryKey,
} from "@workspace/api-client-react";
import { useState, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, Share2, Users, FileText, Globe, KeyRound, CheckCircle2, XCircle, Eye, EyeOff, Trash2 } from "lucide-react";
import { toast } from "sonner";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

async function fetchSettings(): Promise<{ publerConnected: boolean; publerApiKey: string | null }> {
  const r = await fetch(`${BASE}/api/settings`);
  if (!r.ok) throw new Error("Failed to fetch settings");
  return r.json();
}

async function savePublerKey(key: string): Promise<void> {
  const r = await fetch(`${BASE}/api/settings`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ publerApiKey: key }),
  });
  if (!r.ok) throw new Error("Failed to save key");
}

async function deletePublerKey(): Promise<void> {
  const r = await fetch(`${BASE}/api/settings/publer`, { method: "DELETE" });
  if (!r.ok) throw new Error("Failed to disconnect");
}

export default function PublerPage() {
  const qc = useQueryClient();
  const [selectedWorkspace, setSelectedWorkspace] = useState<string>("");
  const [postState, setPostState] = useState<string>("scheduled");

  const [connected, setConnected] = useState<boolean | null>(null);
  const [maskedKey, setMaskedKey] = useState<string | null>(null);
  const [newKey, setNewKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    fetchSettings()
      .then((s) => { setConnected(s.publerConnected); setMaskedKey(s.publerApiKey); })
      .catch(() => setConnected(false));
  }, []);

  const handleSave = async () => {
    if (!newKey.trim()) { toast.error("Please enter your Publer API key"); return; }
    setSaving(true);
    try {
      await savePublerKey(newKey.trim());
      setConnected(true);
      setMaskedKey("***" + newKey.trim().slice(-4));
      setNewKey("");
      toast.success("Publer connected!", { description: "Your API key has been saved." });
      qc.invalidateQueries();
    } catch {
      toast.error("Failed to save key");
    } finally {
      setSaving(false);
    }
  };

  const handleDisconnect = async () => {
    setDeleting(true);
    try {
      await deletePublerKey();
      setConnected(false);
      setMaskedKey(null);
      setSelectedWorkspace("");
      toast.success("Publer disconnected");
      qc.invalidateQueries();
    } catch {
      toast.error("Failed to disconnect");
    } finally {
      setDeleting(false);
    }
  };

  const { data: workspaces, isLoading: loadingWorkspaces, error: wsError } = useListPublerWorkspaces(
    { query: { enabled: connected === true } }
  );
  const { data: accounts, isLoading: loadingAccounts } = useListPublerAccounts(
    selectedWorkspace ? { workspace_id: selectedWorkspace } : {},
    { query: { enabled: !!selectedWorkspace && connected === true, queryKey: getListPublerAccountsQueryKey({ workspace_id: selectedWorkspace }) } }
  );
  const { data: postsData, isLoading: loadingPosts } = useListPublerPosts(
    selectedWorkspace ? { workspace_id: selectedWorkspace, state: postState } : {},
    { query: { enabled: !!selectedWorkspace && connected === true, queryKey: getListPublerPostsQueryKey({ workspace_id: selectedWorkspace, state: postState }) } }
  );

  return (
    <div className="h-full overflow-y-auto p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Publer Integration</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Connect your Publer account to manage social media with AI
        </p>
      </div>

      {/* Connection card */}
      <Card className="bg-card border-border/50">
        <CardHeader>
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-primary" />
            Publer API Key
            {connected === true && (
              <Badge className="bg-green-500/20 text-green-400 border-green-500/30 ml-auto">
                <CheckCircle2 className="w-3 h-3 mr-1" /> Connected
              </Badge>
            )}
            {connected === false && (
              <Badge variant="outline" className="text-muted-foreground ml-auto">
                <XCircle className="w-3 h-3 mr-1" /> Not connected
              </Badge>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {connected === null && (
            <div className="flex items-center gap-2 text-muted-foreground text-sm">
              <Loader2 className="w-4 h-4 animate-spin" /> Loading…
            </div>
          )}

          {connected === true && (
            <div className="flex items-center justify-between gap-4 p-3 rounded-lg bg-green-500/10 border border-green-500/20">
              <div>
                <p className="text-sm font-medium text-green-400">Active key: <span className="font-mono text-xs">{maskedKey}</span></p>
                <p className="text-xs text-muted-foreground mt-0.5">The AI chat can now fully control your Publer account</p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                className="text-destructive hover:text-destructive shrink-0"
                onClick={handleDisconnect}
                disabled={deleting}
              >
                {deleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                Disconnect
              </Button>
            </div>
          )}

          {connected === false && (
            <div className="space-y-3">
              <p className="text-xs text-muted-foreground">
                Get your API key from{" "}
                <a href="https://app.publer.com/settings/api" target="_blank" rel="noreferrer" className="text-primary hover:underline">
                  app.publer.com/settings/api
                </a>
              </p>
              <div className="flex gap-2">
                <div className="flex-1 relative">
                  <Label htmlFor="publer-key" className="sr-only">Publer API Key</Label>
                  <Input
                    id="publer-key"
                    type={showKey ? "text" : "password"}
                    placeholder="Paste your Publer API key…"
                    value={newKey}
                    onChange={(e) => setNewKey(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleSave()}
                    className="pr-10 bg-background/50 font-mono text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <Button
                  onClick={handleSave}
                  disabled={saving || !newKey.trim()}
                  className="bg-gradient-to-r from-cyan-500 to-purple-600 hover:from-cyan-600 hover:to-purple-700 text-white shrink-0"
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : "Connect"}
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {connected === true && (
        <>
          {/* Workspace selector */}
          <Card className="bg-card border-border/50">
            <CardHeader>
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <Globe className="w-4 h-4 text-primary" />
                Workspace
              </CardTitle>
            </CardHeader>
            <CardContent>
              {loadingWorkspaces ? (
                <div className="flex items-center gap-2 text-muted-foreground text-sm">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Loading workspaces…
                </div>
              ) : wsError ? (
                <div className="text-sm text-destructive bg-destructive/10 rounded-lg p-4 border border-destructive/20">
                  Failed to load workspaces. Check your API key is valid.
                </div>
              ) : !workspaces || workspaces.length === 0 ? (
                <div className="text-sm text-muted-foreground bg-secondary/30 rounded-lg p-4 border border-border/50">
                  <p className="font-medium text-foreground mb-1">No workspaces found</p>
                  <p>Make sure your API key has access to at least one workspace.</p>
                </div>
              ) : (
                <Select value={selectedWorkspace} onValueChange={setSelectedWorkspace}>
                  <SelectTrigger className="w-full max-w-sm">
                    <SelectValue placeholder="Select a workspace" />
                  </SelectTrigger>
                  <SelectContent>
                    {workspaces.map((ws) => (
                      <SelectItem key={ws.id} value={ws.id}>
                        {ws.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </CardContent>
          </Card>

          {selectedWorkspace && (
            <>
              {/* Accounts */}
              <Card className="bg-card border-border/50">
                <CardHeader>
                  <CardTitle className="text-sm font-semibold flex items-center gap-2">
                    <Users className="w-4 h-4 text-cyan-400" />
                    Social Accounts
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {loadingAccounts ? (
                    <div className="flex items-center gap-2 text-muted-foreground text-sm">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Loading accounts…
                    </div>
                  ) : !accounts || accounts.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No accounts found in this workspace.</p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {accounts.map((acc) => (
                        <div key={acc.id} className="flex items-center gap-3 p-3 rounded-lg bg-secondary/30 border border-border/30">
                          {acc.avatar ? (
                            <img src={acc.avatar} alt={acc.name} className="w-9 h-9 rounded-full object-cover" />
                          ) : (
                            <div className="w-9 h-9 rounded-full bg-primary/20 flex items-center justify-center">
                              <Share2 className="w-4 h-4 text-primary" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="text-sm font-medium truncate">{acc.name}</p>
                            <Badge variant="outline" className="text-[10px] mt-0.5">{acc.provider}</Badge>
                            {acc.followersCount !== null && (
                              <p className="text-[10px] text-muted-foreground mt-0.5">{acc.followersCount?.toLocaleString()} followers</p>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Posts */}
              <Card className="bg-card border-border/50">
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle className="text-sm font-semibold flex items-center gap-2">
                    <FileText className="w-4 h-4 text-purple-400" />
                    Posts
                  </CardTitle>
                  <Select value={postState} onValueChange={setPostState}>
                    <SelectTrigger className="w-32 h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {["scheduled", "published", "draft", "failed"].map((s) => (
                        <SelectItem key={s} value={s} className="text-xs capitalize">{s}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </CardHeader>
                <CardContent>
                  {loadingPosts ? (
                    <div className="flex items-center gap-2 text-muted-foreground text-sm">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Loading posts…
                    </div>
                  ) : !postsData?.posts || postsData.posts.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No {postState} posts found.</p>
                  ) : (
                    <div className="space-y-3">
                      {postsData.posts.slice(0, 20).map((post) => (
                        <div key={post.id} className="p-3 rounded-lg bg-secondary/20 border border-border/30">
                          <div className="flex items-start justify-between gap-2 mb-1.5">
                            <Badge
                              variant="outline"
                              className={
                                post.state === "published" ? "text-green-400 border-green-400/30" :
                                post.state === "scheduled" ? "text-cyan-400 border-cyan-400/30" :
                                post.state === "failed" ? "text-destructive border-destructive/30" :
                                "text-muted-foreground"
                              }
                            >
                              {post.state}
                            </Badge>
                            {post.scheduledAt && (
                              <span className="text-[10px] text-muted-foreground">
                                {new Date(post.scheduledAt).toLocaleDateString()}
                              </span>
                            )}
                          </div>
                          <p className="text-sm text-foreground/90 line-clamp-2">{post.text}</p>
                          {post.provider && (
                            <p className="text-[10px] text-muted-foreground mt-1">{post.provider}</p>
                          )}
                        </div>
                      ))}
                      {postsData.total > 20 && (
                        <p className="text-xs text-muted-foreground text-center">Showing 20 of {postsData.total} posts</p>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            </>
          )}
        </>
      )}
    </div>
  );
}
