export type PaymentStatus = "paid" | "pending" | "overdue" | "partial";
export type PaymentMode = "Cash" | "UPI" | "Card" | "Net Banking";

export const formatINR = (n: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);

export const kpis = [
  { label: "Total Students", value: 2840, delta: "+12% term", positive: true, tone: "primary" as const, sub: "Across 14 courses" },
  { label: "Fee Collected", value: 14280000, delta: "+8.4% mo", positive: true, tone: "success" as const, sub: "FY 2025-26", money: true },
  { label: "Pending Dues", value: 1480000, delta: "142 students", positive: false, tone: "warning" as const, sub: "Outstanding", money: true },
  { label: "Monthly Revenue", value: 2120000, delta: "+5.1%", positive: true, tone: "brand" as const, sub: "May 2026", money: true },
];

export const revenueSeries = [
  { month: "Dec", collected: 9.2, target: 10.5 },
  { month: "Jan", collected: 10.8, target: 11.0 },
  { month: "Feb", collected: 12.1, target: 11.5 },
  { month: "Mar", collected: 11.5, target: 12.0 },
  { month: "Apr", collected: 13.4, target: 12.5 },
  { month: "May", collected: 14.28, target: 13.0 },
];

export const breakdown = [
  { name: "Tuition", value: 56 },
  { name: "Hostel", value: 18 },
  { name: "Transport", value: 14 },
  { name: "Exam", value: 12 },
];

export const courses = [
  "B.Tech CSE", "B.Tech ECE", "M.Tech Robotics", "MBA Finance", "MBA Marketing",
  "B.Com Hons", "BBA", "NEET Coaching", "JEE Advanced", "UPSC Foundation",
];

const firstNames = ["Aarav","Sanya","Rohan","Ishan","Priya","Manish","Aditi","Kabir","Riya","Vihaan","Meera","Ayaan","Tanvi","Dev","Anika","Arjun","Isha","Piyush","Diya","Karan"];
const lastNames = ["Rathore","Kapoor","Verma","Sharma","Das","Malhotra","Mehta","Desai","Iyer","Nair","Bose","Singh","Patel","Gupta","Reddy","Joshi","Khanna","Sen"];

export type Student = {
  id: string;
  name: string;
  email: string;
  phone: string;
  parent: string;
  course: string;
  semester: string;
  status: PaymentStatus;
  totalFee: number;
  paid: number;
  joined: string;
};

function seedRand(seed: number) {
  let s = seed;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

const rand = seedRand(7);

export const students: Student[] = Array.from({ length: 48 }, (_, i) => {
  const fn = firstNames[Math.floor(rand() * firstNames.length)];
  const ln = lastNames[Math.floor(rand() * lastNames.length)];
  const course = courses[Math.floor(rand() * courses.length)];
  const total = [85000, 120000, 145000, 75000, 220000][Math.floor(rand() * 5)];
  const paid = Math.floor(total * (0.4 + rand() * 0.6));
  const status: PaymentStatus =
    paid >= total ? "paid" : paid < total * 0.5 ? "overdue" : rand() > 0.6 ? "partial" : "pending";
  return {
    id: `STU-${String(2400 + i).padStart(5, "0")}`,
    name: `${fn} ${ln}`,
    email: `${fn.toLowerCase()}.${ln.toLowerCase()}@institute.edu`,
    phone: `+91 9${Math.floor(100000000 + rand() * 899999999)}`.slice(0, 14),
    parent: `${lastNames[Math.floor(rand() * lastNames.length)]} Family`,
    course,
    semester: `Sem ${1 + Math.floor(rand() * 8)}`,
    status,
    totalFee: total,
    paid,
    joined: `${2022 + Math.floor(rand() * 3)}-0${1 + Math.floor(rand() * 9)}-15`,
  };
});

export type Transaction = {
  id: string;
  student: string;
  studentId: string;
  course: string;
  category: "Tuition" | "Hostel" | "Transport" | "Exam";
  mode: PaymentMode;
  amount: number;
  date: string;
  status: "Completed" | "Pending" | "Failed";
};

const cats: Transaction["category"][] = ["Tuition", "Hostel", "Transport", "Exam"];
const modes: PaymentMode[] = ["Cash", "UPI", "Card", "Net Banking"];

export const transactions: Transaction[] = Array.from({ length: 24 }, (_, i) => {
  const s = students[i % students.length];
  return {
    id: `TRX-${String(88000 + i).padStart(6, "0")}`,
    student: s.name,
    studentId: s.id,
    course: s.course,
    category: cats[Math.floor(rand() * cats.length)],
    mode: modes[Math.floor(rand() * modes.length)],
    amount: [12500, 45000, 92000, 28000, 120000][Math.floor(rand() * 5)],
    date: `2026-05-${String(28 - (i % 27)).padStart(2, "0")}`,
    status: rand() > 0.85 ? "Pending" : "Completed",
  };
});

export const upcomingDues = students
  .filter((s) => s.status !== "paid")
  .slice(0, 6)
  .map((s, i) => ({
    id: s.id,
    name: s.name,
    course: s.course,
    amount: s.totalFee - s.paid,
    due: ["Today", "Tomorrow", "May 30", "Jun 02", "Jun 05", "Jun 08"][i],
    urgent: i < 2,
  }));

export const feeCategories = [
  { key: "tuition", name: "Tuition Fee", icon: "GraduationCap", color: "primary", monthly: 12500, semester: 75000, yearly: 145000, students: 2480 },
  { key: "hostel", name: "Hostel Fee", icon: "Building2", color: "brand-2", monthly: 8500, semester: 51000, yearly: 96000, students: 980 },
  { key: "transport", name: "Transport Fee", icon: "Bus", color: "success", monthly: 2400, semester: 14400, yearly: 27000, students: 1420 },
  { key: "exam", name: "Exam Fee", icon: "FileText", color: "warning", monthly: 0, semester: 6500, yearly: 12000, students: 2840 },
];

export const notifications = [
  { id: 1, title: "Payment received", body: "Sanya Kapoor paid ₹1,20,000 via UPI", time: "2m ago", type: "success" },
  { id: 2, title: "142 fees overdue", body: "Run reminder batch for outstanding dues", time: "1h ago", type: "warning" },
  { id: 3, title: "New student registered", body: "Aarav Rathore — B.Tech CSE", time: "3h ago", type: "info" },
  { id: 4, title: "Receipt generated", body: "REC-2026-0824 for Manish Malhotra", time: "Yesterday", type: "info" },
];

export const currentStudent = {
  id: "STU-02418",
  name: "Aarav Rathore",
  email: "aarav.rathore@institute.edu",
  phone: "+91 98201 47280",
  course: "B.Tech Computer Science",
  semester: "Sem IV",
  rollNo: "CSE/24/0418",
  totalFee: 145000,
  paid: 105000,
  joined: "2024-08-01",
};
