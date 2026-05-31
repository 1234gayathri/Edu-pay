import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const data = [
  { week: "W1", collected: 18, dues: 6 },
  { week: "W2", collected: 24, dues: 4 },
  { week: "W3", collected: 32, dues: 9 },
  { week: "W4", collected: 28, dues: 5 },
  { week: "W5", collected: 36, dues: 7 },
  { week: "W6", collected: 41, dues: 3 },
];

export function CollectionBarChart() {
  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
        <XAxis dataKey="week" stroke="var(--muted-foreground)" fontSize={11} tickLine={false} axisLine={false} />
        <YAxis stroke="var(--muted-foreground)" fontSize={11} tickLine={false} axisLine={false} />
        <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid var(--border)", fontSize: 12 }} />
        <Bar dataKey="collected" fill="var(--primary)" radius={[6, 6, 0, 0]} />
        <Bar dataKey="dues" fill="var(--brand-2)" radius={[6, 6, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}
