import { formatCurrency, formatDate } from "@/lib/utils";
import type { Message as MessageType } from "@/lib/types";

interface MessageProps {
  message: MessageType;
}

export default function Message({ message }: MessageProps) {
  const isUser = message.role === "user";
  const isAssistant = message.role === "assistant";

  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div className="max-w-2xl">
        <div
          className={`rounded-2xl px-4 py-3 ${
            isUser
              ? "bg-primary text-white rounded-br-md"
              : "bg-white border border-slate-200 rounded-bl-md shadow-sm"
          }`}
        >
          {isAssistant && (
            <div className="flex items-start space-x-3">
              <div className="w-6 h-6 bg-gradient-to-br from-purple-500 to-pink-500 rounded-full flex items-center justify-center flex-shrink-0 mt-1">
                <i className="fas fa-robot text-white text-xs"></i>
              </div>
              <div className="flex-1">
                <p className="text-sm text-slate-800 leading-relaxed whitespace-pre-wrap">
                  {message.content}
                </p>
              </div>
            </div>
          )}
          
          {isUser && (
            <p className="text-sm whitespace-pre-wrap">
              {message.content}
            </p>
          )}
        </div>
        
        <div className={`flex items-center mt-2 text-xs text-slate-500 space-x-3 ${
          isUser ? "justify-end" : "justify-between"
        }`}>
          <div className="flex items-center space-x-3">
            {message.tokens && (
              <span>
                <i className="fas fa-coins mr-1"></i>
                {message.tokens} tokens
              </span>
            )}
            {message.cost !== undefined && (
              <span>
                <i className="fas fa-dollar-sign mr-1"></i>
                {formatCurrency(message.cost)}
              </span>
            )}
            {message.compressionSavings && message.compressionSavings > 0 && (
              <span className="text-success-600">
                <i className="fas fa-compress-alt mr-1"></i>
                {(message.compressionSavings * 100).toFixed(0)}% saved
              </span>
            )}
          </div>
          {!isUser && (
            <span>{formatDate(message.createdAt)}</span>
          )}
          {isUser && (
            <span>{formatDate(message.createdAt)}</span>
          )}
        </div>
      </div>
    </div>
  );
}
