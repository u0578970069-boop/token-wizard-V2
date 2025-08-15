import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/utils";

interface BalanceCardProps {
  title: string;
  amount: number;
  subtitle?: string;
  icon?: string;
  trend?: "up" | "down";
}

export default function BalanceCard({ title, amount, subtitle, icon, trend }: BalanceCardProps) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-slate-600">{title}</CardTitle>
        {icon && <i className={`${icon} text-slate-400`}></i>}
      </CardHeader>
      <CardContent>
        <div className="text-3xl font-bold text-slate-900 mb-2">
          {formatCurrency(Math.round(amount * 100))}
        </div>
        {subtitle && (
          <div className={`text-sm ${
            trend === "down" ? "text-success-600" : 
            trend === "up" ? "text-red-600" : 
            "text-slate-500"
          }`}>
            {trend === "down" && <i className="fas fa-arrow-down mr-1"></i>}
            {trend === "up" && <i className="fas fa-arrow-up mr-1"></i>}
            {subtitle}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
