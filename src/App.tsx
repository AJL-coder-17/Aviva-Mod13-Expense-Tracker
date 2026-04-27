import { useEffect, useState } from "react";
import { Line, Pie } from "react-chartjs-2";
import {
  ArcElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LineElement,
  LinearScale,
  PointElement,
  Tooltip,
} from "chart.js";
import "./App.css";
import { supabase } from "./supabaseClient";

ChartJS.register(
  ArcElement,
  Tooltip,
  Legend,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement
);

type Expense = {
  id: number;
  title: string;
  amount: number;
  category: string;
  created_at?: string;
};

function App() {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("Food");
  const [expenseDate, setExpenseDate] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [editingExpenseId, setEditingExpenseId] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editAmount, setEditAmount] = useState("");
  const [editCategory, setEditCategory] = useState("Food");
  const [editDate, setEditDate] = useState("");
  const totalExpenses = expenses
    .reduce((sum, expense) => sum + expense.amount, 0)
    .toFixed(2);
  const categoryTotals = expenses.reduce<Record<string, number>>((totals, exp) => {
    totals[exp.category] = (totals[exp.category] || 0) + exp.amount;
    return totals;
  }, {});

  const pieData = {
    labels: Object.keys(categoryTotals),
    datasets: [
      {
        label: "Spending by Category",
        data: Object.values(categoryTotals),
        backgroundColor: [
          "#36A2EB",
          "#FF6384",
          "#FFCE56",
          "#4BC0C0",
          "#9966FF",
          "#FF9F40",
        ],
        borderWidth: 1,
      },
    ],
  };
  const monthlyTotals = expenses.reduce<Record<string, number>>((totals, expense) => {
    if (!expense.created_at) return totals;

    const expenseDate = new Date(expense.created_at);
    if (Number.isNaN(expenseDate.getTime())) return totals;

    const monthKey = `${expenseDate.getFullYear()}-${String(
      expenseDate.getMonth() + 1
    ).padStart(2, "0")}`;

    totals[monthKey] = (totals[monthKey] || 0) + expense.amount;
    return totals;
  }, {});
  const sortedMonthlyEntries = Object.entries(monthlyTotals).sort(([a], [b]) =>
    a.localeCompare(b)
  );

  const lineData = {
    labels: sortedMonthlyEntries.map(([monthKey]) => {
      const [year, month] = monthKey.split("-");
      const date = new Date(Number(year), Number(month) - 1, 1);
      return date.toLocaleString("en-US", { month: "short", year: "numeric" });
    }),
    datasets: [
      {
        label: "Monthly Spending Trend",
        data: sortedMonthlyEntries.map(([, total]) => total),
        borderColor: "#36A2EB",
        backgroundColor: "rgba(54, 162, 235, 0.2)",
        tension: 0.3,
      },
    ],
  };
  const pieChartOptions = {
    maintainAspectRatio: false,
    plugins: {
      legend: {
        labels: {
          color: "#000",
          font: {
            size: 18,
          },
        },
      },
      tooltip: {
        titleColor: "#000",
        bodyColor: "#000",
        titleFont: {
          size: 18,
        },
        bodyFont: {
          size: 18,
        },
      },
    },
  };
  const lineChartOptions = {
    maintainAspectRatio: false,
    plugins: {
      legend: {
        labels: {
          color: "#000",
          font: {
            size: 18,
          },
        },
      },
      tooltip: {
        titleColor: "#000",
        bodyColor: "#000",
        titleFont: {
          size: 18,
        },
        bodyFont: {
          size: 18,
        },
      },
    },
    scales: {
      x: {
        ticks: {
          color: "#000",
          font: {
            size: 18,
          },
        },
      },
      y: {
        ticks: {
          color: "#000",
          font: {
            size: 18,
          },
          callback: (value: string | number) => `$${value}`,
        },
      },
    },
  };
  const filteredExpenses = expenses.filter((expense) =>
    expense.title.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Fetch expenses from Supabase
  const fetchExpenses = async () => {
    const { data, error } = await supabase.from("expenses").select("*");

    if (error) {
      console.log("Error fetching data:", error);
    } else {
      setExpenses(data || []);
    }
  };

  useEffect(() => {
    fetchExpenses();
  }, []);

  // Add Expense
  const addExpense = async (): Promise<void> => {
    if (!title || !amount || !expenseDate) return;

    const { error } = await supabase.from("expenses").insert([
      {
        title,
        amount: Number(amount),
        category,
        created_at: expenseDate,
      },
    ]);

    if (error) {
      console.log("Error adding expense:", error);
    } else {
      setTitle("");
      setAmount("");
      setCategory("Food");
      setExpenseDate("");
      fetchExpenses();
    }
  };

  // Delete Expense
  const deleteExpense = async (id: number): Promise<void> => {
    const { error } = await supabase.from("expenses").delete().eq("id", id);

    if (error) {
      console.log("Error deleting expense:", error);
    } else {
      fetchExpenses();
    }
  };

  // Start inline update for selected expense
  const startUpdateExpense = (expense: Expense): void => {
    setEditingExpenseId(expense.id);
    setEditTitle(expense.title);
    setEditAmount(String(expense.amount));
    setEditCategory(expense.category);
    setEditDate(
      expense.created_at
        ? expense.created_at.slice(0, 10)
        : new Date().toISOString().slice(0, 10)
    );
  };

  // Save inline update
  const saveUpdatedExpense = async (id: number): Promise<void> => {
    if (!editTitle.trim() || !editAmount.trim() || !editDate.trim()) return;

    const parsedAmount = Number(editAmount);
    if (Number.isNaN(parsedAmount)) return;

    const { error } = await supabase
      .from("expenses")
      .update({
        title: editTitle.trim(),
        amount: parsedAmount,
        category: editCategory.trim(),
        created_at: editDate.trim(),
      })
      .eq("id", id);

    if (error) {
      console.log("Error updating expense:", error);
    } else {
      setEditingExpenseId(null);
      fetchExpenses();
    }
  };

  return (
    <div className="container">
      <h2>Expense Tracker</h2>

      {/* FORM ROW */}
      <div className="formRow">
        {/* Title */}
        <input
          type="text"
          placeholder="Title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />

        {/* Amount */}
        <input
          type="number"
          placeholder="Amount"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
        />

        {/* Category Dropdown */}
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          <option value="Food">Food</option>
          <option value="Transport">Transport</option>
          <option value="Shopping">Shopping</option>
          <option value="Bills">Bills</option>
          <option value="Other">Other</option>
        </select>

        {/* Expense Date */}
        <input
          type="date"
          value={expenseDate}
          onChange={(e) => setExpenseDate(e.target.value)}
        />

        {/* Button */}
        <button onClick={addExpense}>Add Expense</button>
      </div>

      {/* EXPENSE LIST */}
      <h3>Total Spending: ${totalExpenses}</h3>
      {expenses.length > 0 && (
        <div style={{ height: "300px" }}>
          <Pie data={pieData} options={pieChartOptions} />
        </div>
      )}
      {sortedMonthlyEntries.length > 0 && (
        <div style={{ height: "300px" }}>
          <Line data={lineData} options={lineChartOptions} />
        </div>
      )}
      <input
        type="text"
        placeholder="Search by title"
        value={searchTerm}
        onChange={(e) => setSearchTerm(e.target.value)}
      />
      <ul>
        {filteredExpenses.map((exp) => (
          <li key={exp.id}>
            {editingExpenseId === exp.id ? (
              <>
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                />
                {" "}
                <input
                  type="number"
                  value={editAmount}
                  onChange={(e) => setEditAmount(e.target.value)}
                />
                {" "}
                <select
                  value={editCategory}
                  onChange={(e) => setEditCategory(e.target.value)}
                >
                  <option value="Food">Food</option>
                  <option value="Transport">Transport</option>
                  <option value="Shopping">Shopping</option>
                  <option value="Bills">Bills</option>
                  <option value="Other">Other</option>
                </select>
                {" "}
                <input
                  type="date"
                  value={editDate}
                  onChange={(e) => setEditDate(e.target.value)}
                />
                {" "}
                <button onClick={() => saveUpdatedExpense(exp.id)}>Save</button>
                {" "}
                <button onClick={() => setEditingExpenseId(null)}>Cancel</button>
              </>
            ) : (
              <>
                {exp.title} - ${exp.amount} ({exp.category}){" "}
                {exp.created_at
                  ? `on ${new Date(exp.created_at).toLocaleDateString()}`
                  : ""}
                {" "}
                <button onClick={() => startUpdateExpense(exp)}>Update</button>
                <button
                  className="deleteButton"
                  onClick={() => deleteExpense(exp.id)}
                >
                  Delete
                </button>
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default App;