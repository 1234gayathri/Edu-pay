import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { revenueSeries } from "@/lib/mockData";

export function RevenueAreaChart({ data }: { data?: any[] }) {
  const chartData = data || revenueSeries;
  return (
    <ResponsiveContainer width="100%" height={280}>
      <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
        <defs>
          <linearGradient id="gradPrimary" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.35} />
            <stop offset="100%" stopColor="var(--primary)" stopOpacity={0} />
          </linearGradient>
          <linearGradient id="gradBrand2" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--brand-2)" stopOpacity={0.25} />
            <stop offset="100%" stopColor="var(--brand-2)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
        <XAxis dataKey="month" stroke="var(--muted-foreground)" fontSize={11} tickLine={false} axisLine={false} />
        <YAxis stroke="var(--muted-foreground)" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => `${v}L`} />
        <Tooltip
          contentStyle={{ borderRadius: 12, border: "1px solid var(--border)", background: "var(--popover)", fontSize: 12 }}
          formatter={(v: number) => `₹${v} L`}
        />
        <Area type="monotone" dataKey="target" stroke="var(--brand-2)" strokeWidth={2} fill="url(#gradBrand2)" strokeDasharray="4 4" />
        <Area type="monotone" dataKey="collected" stroke="var(--primary)" strokeWidth={2.5} fill="url(#gradPrimary)" />
      </AreaChart>
    </ResponsiveContainer>
  );
}
