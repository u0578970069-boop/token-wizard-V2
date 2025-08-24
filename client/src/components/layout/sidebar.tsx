import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/utils";
import type { User, Conversation } from "@/lib/types";

interface SidebarProps {
  user: User;
  conversations: Conversation[];
  currentConversationId?: string | null;
  onConversationSelect?: (id: string) => void;
  onTopUpClick: () => void;
}

export default function Sidebar({ 
  user, 
  conversations, 
  currentConversationId,
  onConversationSelect,
  onTopUpClick 
}: SidebarProps) {
  const [location] = useLocation();
  const balance = (user.wallet?.balanceMinor || 0) / 100;
  const isLowBalance = (user.wallet?.balanceMinor || 0) < 500; // Less than $5

  const navigationItems = [
    { path: "/", icon: "fas fa-comment-dots", label: "Chat" },
    { path: "/wallet", icon: "fas fa-wallet", label: "Wallet" },
    { path: "/settings", icon: "fas fa-cog", label: "Settings" },
    { path: "/admin", icon: "fas fa-shield-alt", label: "Admin" },
  ];

  return (
    <div className="w-64 bg-white shadow-sm border-r border-slate-200 flex flex-col">
      {/* Logo */}
      <div className="p-6 border-b border-slate-200">
        <div className="flex items-center space-x-3">
          <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
            <i className="fas fa-comments text-white text-sm"></i>
          </div>
          <span className="font-semibold text-lg text-slate-900">TokenChat</span>
        </div>
      </div>

      {/* Wallet Summary */}
      <div className="p-4 border-b border-slate-200">
        <div className={`rounded-lg p-4 ${isLowBalance ? 'bg-warning-50 border border-warning-200' : 'bg-slate-50'}`}>
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-slate-600">Balance</span>
            <i className={`fas fa-wallet text-sm ${isLowBalance ? 'text-warning-600' : 'text-slate-400'}`}></i>
          </div>
          <div className={`text-2xl font-bold mb-1 ${isLowBalance ? 'text-warning-900' : 'text-slate-900'}`}>
            {formatCurrency(user.wallet?.balanceMinor || 0)}
          </div>
          <div className="text-xs text-slate-500 mb-3">
            ~{Math.floor(balance * 5000)} tokens remaining
          </div>
          <Button 
            onClick={onTopUpClick}
            size="sm"
            className={`w-full text-sm font-medium py-2 px-3 transition-colors ${
              isLowBalance 
                ? 'bg-warning-600 hover:bg-warning-700 text-white' 
                : 'bg-primary hover:bg-primary/90 text-white'
            }`}
          >
            <i className="fas fa-plus mr-2"></i>
            {isLowBalance ? 'Add Funds Now' : 'Add Funds'}
          </Button>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-4">
        <ul className="space-y-2">
          {navigationItems.map((item) => {
            const isActive = location === item.path;
            return (
              <li key={item.path}>
                <Link 
                  href={item.path}
                  className={`flex items-center space-x-3 px-3 py-2 rounded-md transition-colors ${
                    isActive
                      ? "bg-primary/10 text-primary font-medium"
                      : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                  }`}
                >
                  <i className={`${item.icon} w-4`}></i>
                  <span>{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>

        {/* Conversations List (only show on chat page) */}
        {location === "/" && conversations.length > 0 && (
          <div className="mt-6">
            <h3 className="text-xs font-medium text-slate-500 uppercase tracking-wider mb-2 px-3">
              Recent Conversations
            </h3>
            <ul className="space-y-1">
              {conversations.slice(0, 5).map((conversation) => (
                <li key={conversation.id}>
                  <button
                    onClick={() => onConversationSelect?.(conversation.id)}
                    className={`w-full text-left px-3 py-2 rounded-md text-sm transition-colors truncate ${
                      currentConversationId === conversation.id
                        ? "bg-slate-100 text-slate-900"
                        : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                    }`}
                  >
                    {conversation.title || "New conversation"}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </nav>

      {/* User Profile */}
      <div className="p-4 border-t border-slate-200">
        <div className="flex items-center space-x-3">
          {user.profileImageUrl ? (
            <img 
              src={user.profileImageUrl} 
              alt="User profile" 
              className="w-8 h-8 rounded-full object-cover"
            />
          ) : (
            <div className="w-8 h-8 bg-slate-200 rounded-full flex items-center justify-center">
              <i className="fas fa-user text-slate-500 text-sm"></i>
            </div>
          )}
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-slate-900 truncate">
              {user.firstName && user.lastName 
                ? `${user.firstName} ${user.lastName}`
                : user.email?.split('@')[0] || 'User'
              }
            </p>
            <p className="text-xs text-slate-500 truncate">
              {user.email}
            </p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={async () => {
              try {
                await fetch('/api/auth/logout', { 
                  method: 'POST',
                  credentials: 'include'
                });
                window.location.href = '/auth';
              } catch (error) {
                console.error('Logout failed:', error);
                window.location.href = '/auth';
              }
            }}
            className="text-slate-400 hover:text-slate-600 p-2"
          >
            <i className="fas fa-sign-out-alt text-sm"></i>
          </Button>
        </div>
      </div>
    </div>
  );
}
