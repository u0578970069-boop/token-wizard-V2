import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { formatCurrency } from "@/lib/utils";
import type { User } from "@/lib/types";

interface MessageInputProps {
  onSendMessage: (content: string, options?: any) => void;
  disabled?: boolean;
  user: User;
}

interface EstimateResponse {
  promptTokens: number;
  estimatedCompletionTokens: number;
  totalTokens: number;
  costMinor: number;
}

export default function MessageInput({ onSendMessage, disabled, user }: MessageInputProps) {
  const [message, setMessage] = useState("");
  const [compressionMode, setCompressionMode] = useState("balanced");
  const [model, setModel] = useState("gpt-4o");
  const [showEstimate, setShowEstimate] = useState(false);
  const [estimate, setEstimate] = useState<EstimateResponse | null>(null);

  const estimateMutation = useMutation({
    mutationFn: async () => {
      if (!message.trim()) return null;
      
      const response = await apiRequest("POST", "/api/chat/estimate", {
        messages: [{ role: "user", content: message }],
        model,
        compressionMode
      });
      return response.json();
    },
    onSuccess: (data) => {
      if (data) {
        setEstimate(data);
        setShowEstimate(true);
      }
    }
  });

  const handleSend = () => {
    if (!message.trim() || disabled) return;
    
    onSendMessage(message, {
      model,
      compressionMode,
      temperature: 0.7
    });
    
    setMessage("");
    setShowEstimate(false);
    setEstimate(null);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const canAfford = estimate ? (user.wallet?.balanceMinor || 0) >= estimate.costMinor : true;

  return (
    <div className="bg-white border-t border-slate-200 p-4">
      <div className="max-w-4xl mx-auto">
        {/* Model and Compression Controls */}
        <div className="flex items-center space-x-4 mb-4">
          <div className="flex items-center space-x-2">
            <label className="text-sm font-medium text-slate-700">Model:</label>
            <Select value={model} onValueChange={setModel}>
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="gpt-4o">GPT-4o</SelectItem>
                <SelectItem value="gpt-4">GPT-4</SelectItem>
                <SelectItem value="gpt-3.5-turbo">GPT-3.5 Turbo</SelectItem>
              </SelectContent>
            </Select>
          </div>
          
          <div className="flex items-center space-x-2">
            <label className="text-sm font-medium text-slate-700">Compression:</label>
            <Select value={compressionMode} onValueChange={setCompressionMode}>
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="aggressive">Aggressive</SelectItem>
                <SelectItem value="balanced">Balanced</SelectItem>
                <SelectItem value="lossless">Lossless</SelectItem>
                <SelectItem value="off">Off</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Message Input */}
        <div className="relative">
          <Textarea
            placeholder="Ask me anything..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={handleKeyDown}
            className="min-h-[80px] resize-none pr-24 focus:ring-2 focus:ring-primary focus:border-primary"
            disabled={disabled}
          />
          
          {/* Action Buttons */}
          <div className="absolute bottom-3 right-3 flex items-center space-x-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => estimateMutation.mutate()}
              disabled={!message.trim() || estimateMutation.isPending}
            >
              <i className="fas fa-calculator mr-1"></i>
              Estimate
            </Button>
            <Button
              size="sm"
              onClick={handleSend}
              disabled={!message.trim() || disabled || !canAfford}
              className="bg-primary hover:bg-primary/90"
            >
              <i className="fas fa-paper-plane mr-1"></i>
              Send
            </Button>
          </div>
        </div>
        
        {/* Cost Estimate Display */}
        {showEstimate && estimate && (
          <Card className="mt-2">
            <CardContent className="pt-3">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-600">Estimated cost:</span>
                <div className="flex items-center space-x-3">
                  <span className="text-slate-700">~{estimate.totalTokens} tokens</span>
                  <span className={`font-medium ${canAfford ? 'text-slate-900' : 'text-red-600'}`}>
                    {formatCurrency(estimate.costMinor)}
                  </span>
                </div>
              </div>
              {!canAfford && (
                <div className="text-xs text-red-600 mt-1">
                  Insufficient balance. Please add funds to continue.
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
