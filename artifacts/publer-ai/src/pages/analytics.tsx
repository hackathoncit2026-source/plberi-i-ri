import { useGetAnalyticsSummary, useGetUsageStats } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line } from "recharts";
import { MessageSquare, Bot, Wrench, TrendingUp, Loader2 } from "lucide-react";

export default function AnalyticsPage() {
  const { data: summary, isLoading: loadingSummary } = useGetAnalyticsSummary();
  const { data: usage, isLoading: loadingUsage } = useGetUsageStats();

  const statCards = [
    { label: "Total Conversations", value: summary?.totalConversations ?? 0, icon: MessageSquare, color: "text-cyan-400" },
    { label: "Total Messages", value: summary?.totalMessages ?? 0, icon: Bot, color: "text-purple-400" },
    { label: "Tool Calls", value: summary?.totalToolCalls ?? 0, icon: Wrench, color: "text-green-400" },
    { label: "Active Provider", value: summary?.activeProvider ?? "—", icon: TrendingUp, color: "text-orange-400" },
  ];

  return (
    <div className="h-full overflow-y-auto p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Analytics</h1>
        <p className="text-muted-foreground text-sm mt-1">Usage overview and statistics</p>
      </div>

      {loadingSummary ? (
        <div className="flex justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : (
        <>
          {/* Stats */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {statCards.map(({ label, value, icon: Icon, color }) => (
              <Card key={label} className="bg-card border-border/50">
                <CardContent className="p-5">
                  <div className="flex items-center justify-between mb-3">
                    <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">{label}</p>
                    <Icon className={`w-4 h-4 ${color}`} />
                  </div>
                  <p className="text-2xl font-bold">{value}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Quick stats */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card className="bg-card border-border/50">
              <CardContent className="p-5">
                <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide mb-2">Today</p>
                <p className="text-3xl font-bold text-primary">{summary?.todayMessages ?? 0}</p>
                <p className="text-sm text-muted-foreground mt-1">messages sent</p>
              </CardContent>
            </Card>
            <Card className="bg-card border-border/50">
              <CardContent className="p-5">
                <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide mb-2">This Week</p>
                <p className="text-3xl font-bold text-accent">{summary?.weekMessages ?? 0}</p>
                <p className="text-sm text-muted-foreground mt-1">messages sent</p>
              </CardContent>
            </Card>
          </div>

          {/* Charts */}
          {!loadingUsage && usage && usage.length > 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <Card className="bg-card border-border/50">
                <CardHeader>
                  <CardTitle className="text-sm font-semibold">Messages by Provider</CardTitle>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={200}>
                    <BarChart data={usage}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                      <XAxis dataKey="provider" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
                      <YAxis tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
                      <Tooltip
                        contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: "8px" }}
                        labelStyle={{ color: "var(--foreground)" }}
                      />
                      <Bar dataKey="messageCount" fill="var(--primary)" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              <Card className="bg-card border-border/50">
                <CardHeader>
                  <CardTitle className="text-sm font-semibold">Tool Calls by Provider</CardTitle>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={200}>
                    <LineChart data={usage}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                      <XAxis dataKey="provider" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
                      <YAxis tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
                      <Tooltip
                        contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: "8px" }}
                        labelStyle={{ color: "var(--foreground)" }}
                      />
                      <Line type="monotone" dataKey="toolCallCount" stroke="var(--accent)" strokeWidth={2} dot={{ fill: "var(--accent)" }} />
                    </LineChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </div>
          )}

          {!loadingUsage && (!usage || usage.length === 0) && (
            <Card className="bg-card border-border/50">
              <CardContent className="py-12 text-center text-muted-foreground">
                <Bot className="w-10 h-10 mx-auto mb-3 opacity-30" />
                <p>No usage data yet. Start chatting to see statistics.</p>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
