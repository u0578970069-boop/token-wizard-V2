import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { loadStripe } from '@stripe/stripe-js';
import { Elements, PaymentElement, useStripe, useElements } from '@stripe/react-stripe-js';
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { formatCurrency } from "@/lib/utils";
import type { User } from "@/lib/types";

if (!import.meta.env.VITE_STRIPE_PUBLIC_KEY) {
  console.warn('Missing VITE_STRIPE_PUBLIC_KEY - payment functionality will be disabled');
}

const stripePromise = import.meta.env.VITE_STRIPE_PUBLIC_KEY 
  ? loadStripe(import.meta.env.VITE_STRIPE_PUBLIC_KEY)
  : null;

interface TopUpModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user: User;
}

interface CheckoutFormProps {
  amount: number;
  onSuccess: () => void;
  onError: (error: string) => void;
}

function CheckoutForm({ amount, onSuccess, onError }: CheckoutFormProps) {
  const stripe = useStripe();
  const elements = useElements();
  const [isProcessing, setIsProcessing] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!stripe || !elements) {
      return;
    }

    setIsProcessing(true);

    const { error } = await stripe.confirmPayment({
      elements,
      confirmParams: {
        return_url: window.location.origin,
      },
      redirect: 'if_required',
    });

    setIsProcessing(false);

    if (error) {
      onError(error.message || 'Payment failed');
    } else {
      onSuccess();
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <PaymentElement />
      <Button 
        type="submit" 
        disabled={!stripe || isProcessing}
        className="w-full bg-primary hover:bg-primary/90"
      >
        {isProcessing ? (
          <>
            <div className="animate-spin w-4 h-4 border-2 border-white border-t-transparent rounded-full mr-2" />
            Processing...
          </>
        ) : (
          `Add ${formatCurrency(amount)}`
        )}
      </Button>
    </form>
  );
}

export default function TopUpModal({ open, onOpenChange, user }: TopUpModalProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [selectedAmount, setSelectedAmount] = useState(2500); // $25.00 in cents
  const [customAmount, setCustomAmount] = useState("");
  const [autoRecharge, setAutoRecharge] = useState(false);
  const [clientSecret, setClientSecret] = useState("");
  const [showPayment, setShowPayment] = useState(false);

  const currentBalance = (user.wallet?.balanceMinor || 0) / 100;
  const projectedBalance = currentBalance + selectedAmount / 100;

  const createPaymentIntentMutation = useMutation({
    mutationFn: async () => {
      const amount = customAmount ? Math.round(parseFloat(customAmount) * 100) : selectedAmount;
      if (amount < 100) throw new Error("Minimum amount is $1.00");
      
      const response = await apiRequest("POST", "/api/create-payment-intent", {
        amountMinor: amount
      });
      return response.json();
    },
    onSuccess: (data) => {
      setClientSecret(data.clientSecret);
      setShowPayment(true);
    },
    onError: (error: any) => {
      toast({
        title: "Payment Setup Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleAmountSelect = (amount: number) => {
    setSelectedAmount(amount);
    setCustomAmount("");
  };

  const handleCustomAmountChange = (value: string) => {
    setCustomAmount(value);
    if (value) {
      const amount = parseFloat(value);
      if (!isNaN(amount)) {
        setSelectedAmount(Math.round(amount * 100));
      }
    }
  };

  const handlePaymentSuccess = () => {
    toast({
      title: "Payment Successful",
      description: `${formatCurrency(selectedAmount)} has been added to your wallet.`,
    });
    
    // Refresh user data and wallet
    queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
    queryClient.invalidateQueries({ queryKey: ["/api/wallet"] });
    
    // Reset form and close modal
    setShowPayment(false);
    setClientSecret("");
    setCustomAmount("");
    setSelectedAmount(2500);
    onOpenChange(false);
  };

  const handlePaymentError = (error: string) => {
    toast({
      title: "Payment Failed",
      description: error,
      variant: "destructive",
    });
    setShowPayment(false);
  };

  const handleProceedToPayment = () => {
    if (!stripePromise) {
      toast({
        title: "Payment Unavailable",
        description: "Payment processing is not configured.",
        variant: "destructive",
      });
      return;
    }
    createPaymentIntentMutation.mutate();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between">
            Add Funds
            <i className="fas fa-wallet text-slate-400"></i>
          </DialogTitle>
        </DialogHeader>

        {!showPayment ? (
          <div className="space-y-6">
            {/* Current Balance */}
            <div className="bg-slate-50 rounded-lg p-4 text-center">
              <p className="text-sm text-slate-600 mb-1">Current Balance</p>
              <p className="text-2xl font-bold text-slate-900">
                {formatCurrency((user.wallet?.balanceMinor || 0))}
              </p>
            </div>

            {/* Amount Selection */}
            <div>
              <Label className="text-sm font-medium text-slate-700 mb-3 block">
                Select Amount
              </Label>
              <div className="grid grid-cols-3 gap-3 mb-4">
                <button
                  type="button"
                  onClick={() => handleAmountSelect(1000)}
                  className={`border-2 text-center py-3 rounded-lg transition-colors ${
                    selectedAmount === 1000 && !customAmount
                      ? "border-primary bg-primary/5 text-primary"
                      : "border-slate-300 hover:border-primary/50 hover:bg-primary/5"
                  }`}
                >
                  <div className="text-lg font-semibold">$10</div>
                  <div className="text-xs text-slate-500">~50K tokens</div>
                </button>
                <button
                  type="button"
                  onClick={() => handleAmountSelect(2500)}
                  className={`border-2 text-center py-3 rounded-lg transition-colors ${
                    selectedAmount === 2500 && !customAmount
                      ? "border-primary bg-primary/5 text-primary"
                      : "border-slate-300 hover:border-primary/50 hover:bg-primary/5"
                  }`}
                >
                  <div className="text-lg font-semibold">$25</div>
                  <div className="text-xs text-slate-500">~125K tokens</div>
                </button>
                <button
                  type="button"
                  onClick={() => handleAmountSelect(5000)}
                  className={`border-2 text-center py-3 rounded-lg transition-colors ${
                    selectedAmount === 5000 && !customAmount
                      ? "border-primary bg-primary/5 text-primary"
                      : "border-slate-300 hover:border-primary/50 hover:bg-primary/5"
                  }`}
                >
                  <div className="text-lg font-semibold">$50</div>
                  <div className="text-xs text-slate-500">~250K tokens</div>
                </button>
              </div>

              {/* Custom Amount */}
              <div className="relative">
                <span className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-500">$</span>
                <Input
                  type="number"
                  placeholder="Custom amount"
                  value={customAmount}
                  onChange={(e) => handleCustomAmountChange(e.target.value)}
                  className="pl-8"
                  min="1"
                  step="0.01"
                />
              </div>
            </div>

            {/* Payment Method */}
            <div>
              <Label className="text-sm font-medium text-slate-700 mb-3 block">
                Payment Method
              </Label>
              <div className="border border-slate-300 rounded-lg p-4 bg-slate-50">
                <div className="flex items-center space-x-3">
                  <i className="fab fa-cc-stripe text-primary text-xl"></i>
                  <div>
                    <p className="text-sm font-medium text-slate-900">Credit/Debit Card</p>
                    <p className="text-xs text-slate-500">Secure payment via Stripe</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Auto-recharge Option */}
            <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
              <div className="flex items-start space-x-3">
                <Checkbox
                  id="auto-recharge"
                  checked={autoRecharge}
                  onCheckedChange={(checked) => setAutoRecharge(!!checked)}
                  className="mt-1"
                />
                <div>
                  <Label htmlFor="auto-recharge" className="text-sm font-medium text-blue-900">
                    Enable Auto-recharge
                  </Label>
                  <p className="text-xs text-blue-700 mt-1">
                    Automatically add $25 when balance drops below $5
                  </p>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="flex justify-between items-center pt-4 border-t">
              <p className="text-sm text-slate-600">
                New balance: <span className="font-medium text-slate-900">{formatCurrency(Math.round(projectedBalance * 100))}</span>
              </p>
              <Button 
                onClick={handleProceedToPayment}
                disabled={createPaymentIntentMutation.isPending || selectedAmount < 100}
                className="bg-primary hover:bg-primary/90"
              >
                {createPaymentIntentMutation.isPending ? (
                  <>
                    <div className="animate-spin w-4 h-4 border-2 border-white border-t-transparent rounded-full mr-2" />
                    Setting up...
                  </>
                ) : (
                  `Add ${formatCurrency(selectedAmount)}`
                )}
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {stripePromise && clientSecret ? (
              <Elements stripe={stripePromise} options={{ clientSecret }}>
                <CheckoutForm 
                  amount={selectedAmount}
                  onSuccess={handlePaymentSuccess}
                  onError={handlePaymentError}
                />
              </Elements>
            ) : (
              <div className="text-center py-8">
                <div className="animate-spin w-6 h-6 border-2 border-primary border-t-transparent rounded-full mx-auto mb-2" />
                <p className="text-sm text-slate-600">Setting up payment...</p>
              </div>
            )}
            
            <Button 
              variant="outline" 
              onClick={() => setShowPayment(false)}
              className="w-full"
            >
              Back to Amount Selection
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
