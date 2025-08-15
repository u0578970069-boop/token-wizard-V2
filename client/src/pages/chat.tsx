import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { isUnauthorizedError } from "@/lib/authUtils";
import Sidebar from "@/components/layout/sidebar";
import Header from "@/components/layout/header";
import Message from "@/components/chat/message";
import MessageInput from "@/components/chat/message-input";
import TopUpModal from "@/components/wallet/top-up-modal";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import type { Message as MessageType, Conversation } from "@/lib/types";

export default function Chat() {
  const { user, isLoading, isAuthenticated } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [currentConversationId, setCurrentConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<MessageType[]>([]);
  const [showTopUpModal, setShowTopUpModal] = useState(false);
  const [sessionCost, setSessionCost] = useState(0);

  // Redirect to login if not authenticated
  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      toast({
        title: "Unauthorized",
        description: "You are logged out. Logging in again...",
        variant: "destructive",
      });
      setTimeout(() => {
        window.location.href = "/api/login";
      }, 500);
      return;
    }
  }, [isAuthenticated, isLoading, toast]);

  // Fetch conversations
  const { data: conversations } = useQuery({
    queryKey: ["/api/conversations"],
    enabled: !!user,
  });

  // Fetch current conversation messages
  const { data: conversationMessages } = useQuery({
    queryKey: ["/api/conversations", currentConversationId, "messages"],
    enabled: !!currentConversationId,
  });

  useEffect(() => {
    if (conversationMessages) {
      setMessages(conversationMessages);
    }
  }, [conversationMessages]);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Send message mutation
  const sendMessageMutation = useMutation({
    mutationFn: async (data: {
      messages: Array<{ role: string; content: string }>;
      conversationId?: string;
      model?: string;
      temperature?: number;
      compressionMode?: string;
    }) => {
      const response = await apiRequest("POST", "/api/chat/send", data);
      return response.json();
    },
    onSuccess: (data) => {
      // Add the new message to the current conversation
      const newMessage: MessageType = {
        id: data.message.id,
        conversationId: data.conversationId,
        role: "assistant",
        content: data.message.content,
        createdAt: data.message.createdAt,
        tokens: data.usage.promptTokens + data.usage.completionTokens,
        cost: data.usage.costMinor,
        compressionSavings: data.compressionStats?.ratio || 0,
      };

      setMessages(prev => [...prev, newMessage]);
      setCurrentConversationId(data.conversationId);
      setSessionCost(prev => prev + data.usage.costMinor);

      // Invalidate queries to refresh balance and conversations
      queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
      queryClient.invalidateQueries({ queryKey: ["/api/conversations"] });
      queryClient.invalidateQueries({ queryKey: ["/api/wallet"] });
    },
    onError: (error) => {
      if (isUnauthorizedError(error)) {
        toast({
          title: "Unauthorized",
          description: "You are logged out. Logging in again...",
          variant: "destructive",
        });
        setTimeout(() => {
          window.location.href = "/api/login";
        }, 500);
        return;
      }

      // Check if it's an insufficient balance error
      if (error.message.includes("402") || error.message.includes("Insufficient balance")) {
        setShowTopUpModal(true);
        toast({
          title: "Insufficient Balance",
          description: "Please add funds to continue chatting.",
          variant: "destructive",
        });
        return;
      }

      toast({
        title: "Error",
        description: error.message || "Failed to send message",
        variant: "destructive",
      });
    },
  });

  const handleSendMessage = (content: string, options: any = {}) => {
    if (!content.trim()) return;

    // Add user message to UI immediately
    const userMessage: MessageType = {
      id: `temp-${Date.now()}`,
      conversationId: currentConversationId || "new",
      role: "user",
      content,
      createdAt: new Date().toISOString(),
      tokens: Math.ceil(content.length / 4), // Rough estimate
      cost: 0,
    };

    setMessages(prev => [...prev, userMessage]);

    // Prepare messages for API
    const messagesToSend = [
      ...messages.filter(m => m.role !== "user" || m.content !== content),
      { role: "user", content }
    ];

    sendMessageMutation.mutate({
      messages: messagesToSend,
      conversationId: currentConversationId || undefined,
      ...options,
    });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return null;
  }

  const showLowBalanceWarning = user.wallet && user.wallet.balanceMinor < 500; // Less than $5

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50">
      <Sidebar 
        user={user} 
        conversations={conversations || []}
        currentConversationId={currentConversationId}
        onConversationSelect={setCurrentConversationId}
        onTopUpClick={() => setShowTopUpModal(true)}
      />

      <div className="flex-1 flex flex-col overflow-hidden">
        <Header 
          user={user}
          sessionCost={sessionCost}
        />

        {/* Chat Container */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Messages Area */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {messages.length === 0 ? (
              <div className="flex items-center justify-center h-full">
                <div className="text-center max-w-md">
                  <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
                    <i className="fas fa-comments text-primary text-2xl"></i>
                  </div>
                  <h3 className="text-lg font-semibold text-slate-900 mb-2">Start a conversation</h3>
                  <p className="text-slate-600">Ask me anything! I'll help you while tracking costs transparently.</p>
                </div>
              </div>
            ) : (
              messages.map((message, index) => (
                <Message key={message.id || index} message={message} />
              ))
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Low Balance Warning */}
          {showLowBalanceWarning && (
            <div className="bg-warning-50 border-t border-warning-200 px-6 py-3">
              <Alert className="border-warning-200">
                <i className="fas fa-exclamation-triangle text-warning-600 mr-2"></i>
                <AlertDescription className="flex items-center justify-between">
                  <div>
                    <p className="font-medium text-warning-800">Low Balance Warning</p>
                    <p className="text-warning-700">
                      You have ${((user.wallet?.balanceMinor || 0) / 100).toFixed(2)} remaining. Add funds to continue chatting.
                    </p>
                  </div>
                  <Button 
                    onClick={() => setShowTopUpModal(true)}
                    className="bg-warning-600 hover:bg-warning-700 text-white ml-4"
                  >
                    Add Funds
                  </Button>
                </AlertDescription>
              </Alert>
            </div>
          )}

          {/* Message Input */}
          <MessageInput 
            onSendMessage={handleSendMessage}
            disabled={sendMessageMutation.isPending}
            user={user}
          />
        </div>
      </div>

      {/* Top-up Modal */}
      <TopUpModal 
        open={showTopUpModal}
        onOpenChange={setShowTopUpModal}
        user={user}
      />
    </div>
  );
}
