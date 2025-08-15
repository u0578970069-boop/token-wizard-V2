import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function Landing() {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 px-6 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
              <i className="fas fa-comments text-white text-sm"></i>
            </div>
            <span className="font-semibold text-lg text-slate-900">TokenChat</span>
          </div>
          <Button 
            onClick={() => window.location.href = '/api/login'}
            className="bg-primary hover:bg-primary/90"
          >
            Sign In
          </Button>
        </div>
      </header>

      {/* Hero Section */}
      <div className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="max-w-4xl mx-auto text-center">
          <h1 className="text-4xl md:text-6xl font-bold text-slate-900 mb-6">
            Pay-as-you-go
            <span className="text-primary block">AI Chat</span>
          </h1>
          <p className="text-xl text-slate-600 mb-8 max-w-2xl mx-auto">
            Chat with AI models and pay only for what you use. Transparent token-based pricing with real-time cost tracking and optional compression to save money.
          </p>
          
          <div className="flex flex-col sm:flex-row gap-4 justify-center mb-12">
            <Button 
              size="lg"
              onClick={() => window.location.href = '/api/login'}
              className="bg-primary hover:bg-primary/90 text-white px-8 py-3"
            >
              Get Started Free
            </Button>
            <Button 
              size="lg"
              variant="outline"
              className="border-slate-300 text-slate-700 px-8 py-3"
            >
              Learn More
            </Button>
          </div>

          {/* Feature Cards */}
          <div className="grid md:grid-cols-3 gap-6 max-w-5xl mx-auto">
            <Card>
              <CardHeader className="text-center">
                <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center mx-auto mb-4">
                  <i className="fas fa-dollar-sign text-primary text-xl"></i>
                </div>
                <CardTitle className="text-lg">Transparent Pricing</CardTitle>
              </CardHeader>
              <CardContent>
                <CardDescription>
                  See exactly how much each conversation costs with real-time token counting and cost calculation.
                </CardDescription>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="text-center">
                <div className="w-12 h-12 bg-success-500/10 rounded-lg flex items-center justify-center mx-auto mb-4">
                  <i className="fas fa-compress-alt text-success-600 text-xl"></i>
                </div>
                <CardTitle className="text-lg">Smart Compression</CardTitle>
              </CardHeader>
              <CardContent>
                <CardDescription>
                  Save up to 35% on costs with our intelligent message compression that preserves meaning.
                </CardDescription>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="text-center">
                <div className="w-12 h-12 bg-warning-500/10 rounded-lg flex items-center justify-center mx-auto mb-4">
                  <i className="fas fa-wallet text-warning-600 text-xl"></i>
                </div>
                <CardTitle className="text-lg">Prepaid Wallet</CardTitle>
              </CardHeader>
              <CardContent>
                <CardDescription>
                  Top up your balance and track usage with detailed transaction history and auto-recharge options.
                </CardDescription>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 px-6 py-8">
        <div className="max-w-7xl mx-auto text-center text-slate-500">
          <p>&copy; 2024 TokenChat. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
