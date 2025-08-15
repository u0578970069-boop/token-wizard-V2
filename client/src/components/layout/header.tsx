import { formatCurrency } from "@/lib/utils";
import type { User } from "@/lib/types";

interface HeaderProps {
  user: User;
  sessionCost: number;
}

export default function Header({ user, sessionCost }: HeaderProps) {
  return (
    <header className="bg-white border-b border-slate-200 px-6 py-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <h1 className="text-xl font-semibold text-slate-900">AI Chat</h1>
          <div className="flex items-center space-x-2 text-sm text-slate-500">
            <i className="fas fa-robot"></i>
            <span>GPT-4o</span>
            <span>•</span>
            <span>Temp: 0.7</span>
          </div>
        </div>
        
        {/* Model & Settings Controls */}
        <div className="flex items-center space-x-3">
          {/* Session Cost */}
          <div className="bg-slate-100 px-3 py-1 rounded-full">
            <span className="text-sm font-medium text-slate-700">Session: </span>
            <span className="text-sm font-bold text-slate-900">
              {formatCurrency(sessionCost)}
            </span>
          </div>
          
          {/* Balance Display */}
          <div className="bg-primary/10 px-3 py-1 rounded-full">
            <span className="text-sm font-medium text-primary">Balance: </span>
            <span className="text-sm font-bold text-primary">
              {formatCurrency(user.wallet?.balanceMinor || 0)}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}
