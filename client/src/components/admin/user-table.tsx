import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatCurrency, formatDate } from "@/lib/utils";
import type { User, Wallet } from "@/lib/types";

interface UserWithWallet extends User {
  wallet?: Wallet;
}

interface UserTableProps {
  users: UserWithWallet[];
  searchQuery: string;
}

interface AddCreditModalProps {
  user: UserWithWallet;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function AddCreditModal({ user, open, onOpenChange }: AddCreditModalProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");

  const addCreditMutation = useMutation({
    mutationFn: async () => {
      const amountMinor = Math.round(parseFloat(amount) * 100);
      if (amountMinor <= 0) throw new Error("Amount must be positive");
      
      await apiRequest("POST", `/api/admin/users/${user.id}/credit`, {
        amountMinor,
        reason
      });
    },
    onSuccess: () => {
      toast({
        title: "Credit Added",
        description: `$${amount} has been added to ${user.firstName || user.email}'s account.`,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/users"] });
      onOpenChange(false);
      setAmount("");
      setReason("");
    },
    onError: (error: any) => {
      toast({
        title: "Failed to Add Credit",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add Credit to User</DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4">
          <div className="bg-slate-50 p-3 rounded-lg">
            <p className="font-medium">{user.firstName && user.lastName ? `${user.firstName} ${user.lastName}` : 'User'}</p>
            <p className="text-sm text-slate-600">{user.email}</p>
            <p className="text-sm text-slate-600">
              Current Balance: {formatCurrency(user.wallet?.balanceMinor || 0)}
            </p>
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="amount">Amount ($)</Label>
            <Input
              id="amount"
              type="number"
              placeholder="0.00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              step="0.01"
              min="0.01"
            />
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="reason">Reason</Label>
            <Textarea
              id="reason"
              placeholder="Reason for adding credit..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>
          
          <div className="flex justify-end space-x-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button 
              onClick={() => addCreditMutation.mutate()}
              disabled={!amount || !reason || addCreditMutation.isPending}
              className="bg-primary hover:bg-primary/90"
            >
              {addCreditMutation.isPending ? "Adding..." : "Add Credit"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function UserTable({ users, searchQuery }: UserTableProps) {
  const [selectedUser, setSelectedUser] = useState<UserWithWallet | null>(null);
  const [showAddCreditModal, setShowAddCreditModal] = useState(false);

  const filteredUsers = users.filter(user => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      user.email?.toLowerCase().includes(query) ||
      user.firstName?.toLowerCase().includes(query) ||
      user.lastName?.toLowerCase().includes(query)
    );
  });

  const handleAddCredit = (user: UserWithWallet) => {
    setSelectedUser(user);
    setShowAddCreditModal(true);
  };

  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-slate-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                User
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                Balance
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                Auto-recharge
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                Last Active
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-slate-200">
            {filteredUsers.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-6 py-8 text-center text-slate-500">
                  {searchQuery ? "No users found matching your search." : "No users found."}
                </td>
              </tr>
            ) : (
              filteredUsers.map((user) => (
                <tr key={user.id}>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center">
                      {user.profileImageUrl ? (
                        <img 
                          src={user.profileImageUrl} 
                          alt="User avatar" 
                          className="w-10 h-10 rounded-full object-cover mr-4"
                        />
                      ) : (
                        <div className="w-10 h-10 bg-slate-200 rounded-full flex items-center justify-center mr-4">
                          <i className="fas fa-user text-slate-500"></i>
                        </div>
                      )}
                      <div>
                        <p className="text-sm font-medium text-slate-900">
                          {user.firstName && user.lastName 
                            ? `${user.firstName} ${user.lastName}`
                            : user.email?.split('@')[0] || 'User'
                          }
                        </p>
                        <p className="text-sm text-slate-500">{user.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm font-medium text-slate-900">
                      {formatCurrency(user.wallet?.balanceMinor || 0)}
                    </div>
                    {(user.wallet?.balanceMinor || 0) < 500 && (
                      <Badge variant="destructive" className="text-xs">
                        Low Balance
                      </Badge>
                    )}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <Badge variant={user.wallet?.autoRechargeEnabled ? "default" : "secondary"}>
                      {user.wallet?.autoRechargeEnabled ? "Enabled" : "Disabled"}
                    </Badge>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">
                    {user.lastLoginAt ? formatDate(user.lastLoginAt) : "Never"}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm space-x-2">
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={() => handleAddCredit(user)}
                    >
                      Add Credit
                    </Button>
                    <Button variant="ghost" size="sm" className="text-slate-600">
                      View Details
                    </Button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {selectedUser && (
        <AddCreditModal
          user={selectedUser}
          open={showAddCreditModal}
          onOpenChange={setShowAddCreditModal}
        />
      )}
    </>
  );
}
