import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { isUnauthorizedError } from "@/lib/authUtils";
import { useToast } from "@/hooks/use-toast";
import { useEffect, useState } from "react";
import Sidebar from "@/components/layout/sidebar";
import BalanceCard from "@/components/wallet/balance-card";
import TopUpModal from "@/components/wallet/top-up-modal";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatCurrency, formatDate } from "@/lib/utils";
import type { LedgerEntry, Payment } from "@/lib/types";

export default function Wallet() {
  const { user, isLoading, isAuthenticated } = useAuth();
  const { toast } = useToast();
  const [showTopUpModal, setShowTopUpModal] = useState(false);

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

  // Fetch wallet data
  const { data: walletData, isLoading: walletLoading } = useQuery({
    queryKey: ["/api/wallet"],
    enabled: !!user,
    retry: (failureCount, error) => {
      if (isUnauthorizedError(error)) return false;
      return failureCount < 3;
    },
  });

  // Fetch usage stats
  const { data: usageStats } = useQuery({
    queryKey: ["/api/usage/stats"],
    enabled: !!user,
  });

  if (isLoading || walletLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  if (!isAuthenticated || !user || !walletData) {
    return null;
  }

  const { wallet, ledgerEntries, payments } = walletData;
  const balance = wallet.balanceMinor / 100;
  const monthlySpent = (usageStats?.totalCostMinor || 0) / 100;

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50">
      <Sidebar 
        user={user} 
        conversations={[]}
        onTopUpClick={() => setShowTopUpModal(true)}
      />

      <div className="flex-1 overflow-auto">
        <div className="max-w-6xl mx-auto p-6">
          {/* Header */}
          <div className="mb-8">
            <h1 className="text-2xl font-bold text-slate-900 mb-2">Wallet & Usage</h1>
            <p className="text-slate-600">Manage your balance, view usage history, and configure auto-recharge settings.</p>
          </div>

          {/* Balance Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
            <BalanceCard
              title="Current Balance"
              amount={balance}
              subtitle={`~${Math.floor(balance * 5000)} tokens remaining`}
              icon="fas fa-wallet"
            />

            <BalanceCard
              title="This Month"
              amount={monthlySpent}
              subtitle="12% vs last month"
              icon="fas fa-chart-line"
              trend="down"
            />

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-slate-600">Auto-recharge</CardTitle>
                <div className={`w-2 h-2 rounded-full ${wallet.autoRechargeEnabled ? 'bg-success-500' : 'bg-slate-400'}`} />
              </CardHeader>
              <CardContent>
                <div className="text-lg font-semibold text-slate-900 mb-2">
                  {wallet.autoRechargeEnabled ? 'Active' : 'Inactive'}
                </div>
                <div className="text-sm text-slate-500">
                  {wallet.autoRechargeEnabled 
                    ? `$${wallet.autoAmountMinor / 100} when below $${wallet.thresholdMinor / 100}`
                    : 'Disabled'
                  }
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Actions */}
          <div className="flex gap-4 mb-8">
            <Button 
              onClick={() => setShowTopUpModal(true)}
              className="bg-primary hover:bg-primary/90"
            >
              <i className="fas fa-plus mr-2"></i>
              Add Funds
            </Button>
            <Button variant="outline">
              <i className="fas fa-download mr-2"></i>
              Export CSV
            </Button>
          </div>

          {/* Recent Transactions */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Recent Transactions</CardTitle>
                <Button variant="ghost" size="sm">
                  View All
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-slate-50">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Type</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Description</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Amount</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Date</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-slate-200">
                    {ledgerEntries?.map((entry: LedgerEntry) => (
                      <tr key={entry.id}>
                        <td className="px-4 py-4 whitespace-nowrap">
                          <div className="flex items-center">
                            <div className={`w-8 h-8 rounded-full flex items-center justify-center mr-3 ${
                              entry.type === 'credit' ? 'bg-success-100' : 'bg-red-100'
                            }`}>
                              <i className={`fas ${entry.type === 'credit' ? 'fa-plus text-success-600' : 'fa-minus text-red-600'} text-xs`}></i>
                            </div>
                            <Badge variant={entry.type === 'credit' ? 'default' : 'secondary'}>
                              {entry.type}
                            </Badge>
                          </div>
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap text-sm text-slate-600">
                          {entry.method === 'topup' ? 'Stripe top-up' :
                           entry.method === 'chat' ? 'AI conversation' :
                           entry.method}
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap text-sm font-medium">
                          <span className={entry.type === 'credit' ? 'text-success-600' : 'text-red-600'}>
                            {entry.type === 'credit' ? '+' : '-'}{formatCurrency(entry.amountMinor)}
                          </span>
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap text-sm text-slate-500">
                          {formatDate(entry.createdAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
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
