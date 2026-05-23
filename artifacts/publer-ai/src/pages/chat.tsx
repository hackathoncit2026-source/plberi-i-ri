import { useState, useRef, useEffect, useCallback } from "react";
import { useParams, useLocation } from "wouter";
import {
  useListConversations,
  useCreateConversation,
  useDeleteConversation,
  useListMessages,
  useSendMessage,
  useListProviders,
  useSetActiveProvider,
  getListConversationsQueryKey,
  getListMessagesQueryKey,
  getListProvidersQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { useLanguage } from "@/lib/language-context";
import { useVoiceInput, useVoiceOutput } from "@/hooks/use-voice";
import {
  Plus,
  Trash2,
  Bot,
  Send,
  Loader2,
  Wrench,
  CheckCircle2,
  AlertCircle,
  ChevronDown,
  ImagePlus,
  X,
  MessageSquare,
  Zap,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
} from "lucide-react";

interface AttachedImage {
  base64: string;
  mediaType: string;
  preview: string;
}

export default function ChatPage() {
  const params = useParams<{ id?: string }>();
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const { t } = useLanguage();

  const conversationId = params?.id ?? null;

  const [inputContent, setInputContent] = useState("");
  const [attachedImage, setAttachedImage] = useState<AttachedImage | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const { data: conversations, isLoading: loadingConversations } = useListConversations();
  const { data: messages, isLoading: isLoadingMessages } = useListMessages(
    conversationId ?? "",
    { query: { enabled: !!conversationId, queryKey: getListMessagesQueryKey(conversationId ?? "") } }
  );
  const { data: providers } = useListProviders();

  const activeProvider = providers?.find((p) => p.isActive);
  const activeModel = activeProvider?.activeModel ?? null;
  const visionSupported = activeProvider
    ? ((activeProvider as unknown as { visionModels?: string[] }).visionModels ?? []).includes(activeModel ?? "")
    : false;

  // Voice: input appends transcript to the textarea
  const handleVoiceResult = useCallback((text: string) => {
    setInputContent((prev) => (prev ? prev + " " + text : text));
    textareaRef.current?.focus();
  }, []);

  const { isListening, toggleListening, supported: micSupported } = useVoiceInput(handleVoiceResult);
  const { speak, stop: stopSpeaking, isSpeaking, supported: ttsSupported } = useVoiceOutput();

  const createConversation = useCreateConversation({
    mutation: {
      onSuccess: (data) => {
        queryClient.invalidateQueries({ queryKey: getListConversationsQueryKey() });
        setLocation(`/chat/${data.id}`);
      },
      onError: () => toast.error("Failed to create conversation"),
    },
  });

  const deleteConversation = useDeleteConversation({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListConversationsQueryKey() });
        setLocation("/chat");
      },
      onError: () => toast.error("Failed to delete conversation"),
    },
  });

  const sendMessage = useSendMessage({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListMessagesQueryKey(conversationId ?? "") });
        queryClient.invalidateQueries({ queryKey: getListConversationsQueryKey() });
        setInputContent("");
        setAttachedImage(null);
      },
      onError: (err) => {
        toast.error("Failed to send message", { description: String(err) });
      },
    },
  });

  const setActiveProvider = useSetActiveProvider({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListProvidersQueryKey() });
        toast.success("Provider updated");
      },
    },
  });

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sendMessage.isPending]);

  const handleNewChat = () => {
    const title = `Chat ${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;
    createConversation.mutate({
      data: {
        title,
        provider: activeProvider?.id ?? "openrouter",
        model: activeProvider?.activeModel ?? "meta-llama/llama-3.3-70b-instruct",
      },
    });
  };

  const handleSendMessage = () => {
    if ((!inputContent.trim() && !attachedImage) || sendMessage.isPending) return;
    if (!conversationId) return;
    sendMessage.mutate({
      id: conversationId,
      data: {
        content: inputContent.trim(),
        imageBase64: attachedImage?.base64 ?? null,
        imageMediaType: attachedImage?.mediaType ?? null,
      },
    });
  };

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target?.result as string;
      const base64 = dataUrl.split(",")[1];
      const mediaType = file.type;
      setAttachedImage({ base64, mediaType, preview: dataUrl });
    };
    reader.readAsDataURL(file);
  };

  const toolCalls = (msg: typeof messages extends Array<infer T> | undefined ? T : never) => {
    if (!msg) return [];
    const raw = (msg as { toolCalls?: unknown }).toolCalls;
    if (!Array.isArray(raw)) return [];
    return raw as Array<{ name: string; status: string; result?: string | null }>;
  };

  return (
    <div className="flex h-full">
      {/* Conversation sidebar */}
      <div className="w-72 shrink-0 border-r border-border/50 flex flex-col bg-sidebar/50 overflow-hidden hidden md:flex">
        <div className="p-3 border-b border-border/50">
          <Button
            onClick={handleNewChat}
            disabled={createConversation.isPending}
            className="w-full gap-2 bg-gradient-to-r from-cyan-500/15 to-purple-600/10 border border-primary/20 text-primary hover:from-cyan-500/25 hover:to-purple-600/20 text-sm font-medium"
            variant="ghost"
          >
            {createConversation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            {t("New Chat")}
          </Button>
        </div>

        {/* Provider + Model selector */}
        {providers && providers.length > 0 && (
          <div className="p-3 border-b border-border/50 space-y-2">
            <div>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wide mb-1.5 font-semibold">{t("Select AI Provider")}</p>
              <Select
                value={activeProvider?.id ?? ""}
                onValueChange={(id) => {
                  setActiveProvider.mutate({ data: { providerId: id, model: null } });
                }}
              >
                <SelectTrigger className="h-8 text-xs bg-background/50">
                  <SelectValue placeholder="Select provider" />
                </SelectTrigger>
                <SelectContent>
                  {providers.map((p) => (
                    <SelectItem key={p.id} value={p.id} className="text-xs">
                      <div className="flex items-center gap-2">
                        <div className={cn("w-1.5 h-1.5 rounded-full", p.available ? "bg-green-400" : "bg-red-400")} />
                        {p.name}
                        {!p.available && <span className="text-muted-foreground ml-1">(no key)</span>}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {activeProvider && activeProvider.models && activeProvider.models.length > 1 && (
              <div>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wide mb-1.5 font-semibold">{t("Select Model")}</p>
                <Select
                  value={activeProvider.activeModel ?? activeProvider.models[0]}
                  onValueChange={(model) => {
                    setActiveProvider.mutate({ data: { providerId: activeProvider.id, model } });
                  }}
                >
                  <SelectTrigger className="h-8 text-xs bg-background/50">
                    <SelectValue placeholder="Select model" />
                  </SelectTrigger>
                  <SelectContent>
                    {activeProvider.models.map((m: string) => (
                      <SelectItem key={m} value={m} className="text-xs font-mono">
                        {m.includes("/") ? m.split("/").pop() : m}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>
        )}

        {/* Conversations list */}
        <div className="flex-1 overflow-y-auto py-2">
          {loadingConversations ? (
            <div className="flex justify-center p-4">
              <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
            </div>
          ) : !conversations || conversations.length === 0 ? (
            <div className="p-4 text-center text-muted-foreground text-xs">
              <MessageSquare className="w-8 h-8 mx-auto mb-2 opacity-30" />
              {t("No conversations yet")}
            </div>
          ) : (
            conversations.map((conv) => (
              <div
                key={conv.id}
                className={cn(
                  "group flex items-center gap-2 px-3 py-2.5 mx-2 rounded-lg cursor-pointer transition-all",
                  conv.id === conversationId
                    ? "bg-primary/10 border border-primary/20 text-primary"
                    : "hover:bg-secondary/50 text-foreground/70 hover:text-foreground"
                )}
                onClick={() => setLocation(`/chat/${conv.id}`)}
              >
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium truncate">{conv.title}</p>
                  {conv.lastMessage && (
                    <p className="text-[10px] text-muted-foreground truncate mt-0.5">{conv.lastMessage}</p>
                  )}
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    deleteConversation.mutate({ id: conv.id });
                  }}
                  className="opacity-0 group-hover:opacity-100 p-1 rounded hover:text-destructive transition-all"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Main chat area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {!conversationId ? (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center space-y-4 max-w-md px-6">
              <div className="w-16 h-16 bg-gradient-to-br from-cyan-500 to-purple-600 rounded-2xl flex items-center justify-center mx-auto shadow-2xl shadow-cyan-500/30">
                <Bot className="w-8 h-8 text-white" />
              </div>
              <h2 className="text-xl font-bold">Publer AI Agent</h2>
              <p className="text-muted-foreground text-sm leading-relaxed">
                Your intelligent social media manager. Manage posts, schedule content, analyze follower growth, and control Publer — all through natural conversation or voice.
              </p>
              <div className="flex flex-wrap gap-2 justify-center mt-2">
                {["List my workspaces", "Show scheduled posts", "Get follower stats"].map((hint) => (
                  <button
                    key={hint}
                    onClick={() => {
                      createConversation.mutate({
                        data: {
                          title: hint,
                          provider: activeProvider?.id ?? "openrouter",
                          model: activeProvider?.activeModel ?? "meta-llama/llama-3.3-70b-instruct",
                        },
                      });
                    }}
                    className="text-xs px-3 py-1.5 rounded-full border border-border/60 hover:border-primary/50 hover:text-primary hover:bg-primary/5 transition-all text-muted-foreground"
                  >
                    {hint}
                  </button>
                ))}
              </div>
              <Button
                onClick={handleNewChat}
                disabled={createConversation.isPending}
                className="bg-gradient-to-r from-cyan-500 to-purple-600 hover:from-cyan-600 hover:to-purple-700 text-white shadow-lg shadow-cyan-500/20 gap-2"
              >
                {createConversation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                {t("New Chat")}
              </Button>
            </div>
          </div>
        ) : (
          <>
            {/* Messages */}
            <div className="flex-1 overflow-y-auto">
              <div className="max-w-3xl mx-auto px-4 py-6 space-y-6">
                {isLoadingMessages ? (
                  <div className="flex justify-center p-8">
                    <Loader2 className="w-6 h-6 text-primary animate-spin" />
                  </div>
                ) : !messages || messages.length === 0 ? (
                  <div className="text-center text-muted-foreground text-sm py-12">
                    <Zap className="w-8 h-8 mx-auto mb-3 opacity-30" />
                    <p>Send a message to start the conversation</p>
                    {micSupported && (
                      <p className="text-xs mt-1 opacity-60">Or press the mic button to speak</p>
                    )}
                  </div>
                ) : (
                  messages.map((msg, i) => {
                    const calls = toolCalls(msg);
                    const isAI = msg.role === "assistant";
                    return (
                      <div
                        key={msg.id || i}
                        className={cn("flex gap-3", !isAI ? "flex-row-reverse" : "flex-row")}
                      >
                        <div className={cn(
                          "w-7 h-7 rounded-md flex items-center justify-center shrink-0 mt-1 text-xs font-bold",
                          !isAI
                            ? "bg-gradient-to-br from-cyan-500 to-purple-600 text-white"
                            : "bg-secondary text-secondary-foreground"
                        )}>
                          {!isAI ? "U" : <Bot className="w-4 h-4" />}
                        </div>

                        <div className={cn("flex flex-col gap-2 max-w-[80%]", !isAI ? "items-end" : "items-start")}>
                          <div className={cn(
                            "px-4 py-3 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap shadow-sm",
                            !isAI
                              ? "bg-gradient-to-br from-cyan-500 to-purple-600 text-white rounded-tr-sm"
                              : "bg-card border border-border/50 text-card-foreground rounded-tl-sm"
                          )}>
                            {msg.content}
                          </div>

                          {/* TTS button for AI messages */}
                          {isAI && ttsSupported && msg.content && (
                            <button
                              onClick={() => isSpeaking ? stopSpeaking() : speak(msg.content)}
                              className="flex items-center gap-1 text-[10px] text-muted-foreground/60 hover:text-primary transition-colors px-1"
                              title={isSpeaking ? t("Stop") : t("Speak")}
                            >
                              {isSpeaking ? (
                                <VolumeX className="w-3 h-3" />
                              ) : (
                                <Volume2 className="w-3 h-3" />
                              )}
                              {isSpeaking ? t("Stop") : t("Speak")}
                            </button>
                          )}

                          {calls.length > 0 && (
                            <div className="flex flex-col gap-1.5 w-full">
                              {calls.map((tool, idx) => (
                                <Collapsible key={idx} className="w-full border border-border/50 rounded-lg overflow-hidden bg-secondary/20">
                                  <CollapsibleTrigger className="flex items-center justify-between w-full px-3 py-2 text-xs font-mono text-muted-foreground hover:bg-secondary/40 transition-colors">
                                    <div className="flex items-center gap-2">
                                      <Wrench className="w-3 h-3" />
                                      <span>{tool.name}</span>
                                      {tool.status === "done" && <CheckCircle2 className="w-3 h-3 text-green-500" />}
                                      {tool.status === "running" && <Loader2 className="w-3 h-3 text-primary animate-spin" />}
                                      {tool.status === "error" && <AlertCircle className="w-3 h-3 text-destructive" />}
                                    </div>
                                    <ChevronDown className="w-3 h-3" />
                                  </CollapsibleTrigger>
                                  <CollapsibleContent>
                                    {tool.result && (
                                      <div className="px-3 py-2 text-xs font-mono bg-black/40 text-muted-foreground border-t border-border/50 whitespace-pre-wrap max-h-40 overflow-y-auto">
                                        {tool.result}
                                      </div>
                                    )}
                                  </CollapsibleContent>
                                </Collapsible>
                              ))}
                            </div>
                          )}

                          {msg.tokensUsed && (
                            <span className="text-[10px] text-muted-foreground/50 font-mono">{msg.tokensUsed} tokens</span>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}

                {sendMessage.isPending && (
                  <div className="flex gap-3 flex-row">
                    <div className="w-7 h-7 rounded-md flex items-center justify-center shrink-0 mt-1 bg-secondary text-secondary-foreground">
                      <Bot className="w-4 h-4 animate-pulse" />
                    </div>
                    <div className="px-4 py-3 rounded-2xl bg-card border border-border/50 text-card-foreground rounded-tl-sm flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-primary/70 animate-bounce" style={{ animationDelay: "0ms" }} />
                      <span className="w-1.5 h-1.5 rounded-full bg-primary/70 animate-bounce" style={{ animationDelay: "150ms" }} />
                      <span className="w-1.5 h-1.5 rounded-full bg-primary/70 animate-bounce" style={{ animationDelay: "300ms" }} />
                    </div>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>
            </div>

            {/* Input */}
            <div className="p-4 border-t border-border/50 bg-background/80 backdrop-blur-sm">
              <div className="max-w-3xl mx-auto">
                {attachedImage && (
                  <div className="mb-2 inline-flex relative">
                    <img src={attachedImage.preview} alt="Attachment" className="h-16 w-auto rounded-lg border border-border/80 object-cover" />
                    <button
                      onClick={() => setAttachedImage(null)}
                      className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-destructive text-white rounded-full flex items-center justify-center hover:bg-destructive/90"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                )}

                {/* Listening indicator */}
                {isListening && (
                  <div className="mb-2 flex items-center gap-2 text-xs text-red-400 font-medium px-1">
                    <span className="w-2 h-2 rounded-full bg-red-400 animate-pulse" />
                    Listening… speak now
                  </div>
                )}

                <form
                  onSubmit={(e) => { e.preventDefault(); handleSendMessage(); }}
                  className="flex items-end gap-2 bg-card border border-border/60 rounded-xl p-2 shadow-lg shadow-black/20 focus-within:border-primary/40 transition-all"
                >
                  <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleImageSelect} />

                  {/* Image attach */}
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className={cn(
                      "h-9 w-9 shrink-0 rounded-lg",
                      visionSupported
                        ? "text-muted-foreground hover:text-cyan-400"
                        : "text-muted-foreground/30 cursor-not-allowed"
                    )}
                    onClick={() => visionSupported && fileInputRef.current?.click()}
                    disabled={sendMessage.isPending || !visionSupported}
                    title={visionSupported ? "Attach image" : "Image input not supported by this model"}
                  >
                    <ImagePlus className="w-4 h-4" />
                  </Button>

                  {/* Mic button */}
                  {micSupported && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className={cn(
                        "h-9 w-9 shrink-0 rounded-lg transition-colors",
                        isListening
                          ? "text-red-400 hover:text-red-300 bg-red-500/10"
                          : "text-muted-foreground hover:text-cyan-400"
                      )}
                      onClick={toggleListening}
                      disabled={sendMessage.isPending}
                      title={isListening ? "Stop listening" : t("Voice Input")}
                    >
                      {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                    </Button>
                  )}

                  <textarea
                    ref={textareaRef}
                    className="flex-1 max-h-36 min-h-[40px] bg-transparent resize-none border-0 focus:ring-0 p-2 text-sm placeholder:text-muted-foreground"
                    placeholder={t("Message Publer Agent...")}
                    value={inputContent}
                    onChange={(e) => setInputContent(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        handleSendMessage();
                      }
                    }}
                    disabled={sendMessage.isPending}
                    rows={1}
                  />

                  <Button
                    type="submit"
                    size="icon"
                    className="h-10 w-10 shrink-0 rounded-lg bg-gradient-to-r from-cyan-500 to-purple-600 hover:from-cyan-600 hover:to-purple-700 text-white shadow-md"
                    disabled={(!inputContent.trim() && !attachedImage) || sendMessage.isPending}
                  >
                    {sendMessage.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  </Button>
                </form>

                <p className="text-center mt-2 text-[10px] text-muted-foreground/50 uppercase tracking-widest font-mono">
                  ✦ Publer AI Platform
                </p>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
