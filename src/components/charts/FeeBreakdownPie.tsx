import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { breakdown } from "@/lib/mockData";

const COLORS = ["var(--primary)", "var(--brand-2)", "var(--success)", "var(--warning)"];

export function FeeBreakdownPie({ data }: { data?: any[] }) {
  const chartData = data || breakdown;
  return (
    <ResponsiveContainer width="100%" height={240}>
      <PieChart>
        <Pie data={chartData} dataKey="value" innerRadius={60} outerRadius={90} paddingAngle={3} strokeWidth={0}>
          {chartData.map((_, i) => (
            <Cell key={i} fill={COLORS[i % COLORS.length]} />
          ))}
        </Pie>
        <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid var(--border)", fontSize: 12 }} />
      </PieChart>
    </ResponsiveContainer>
  );
}
