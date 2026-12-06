
import { useEffect, useMemo, useState } from "react";
import "./App.css";

import CodeMirror from "@uiw/react-codemirror";
import { sql, MySQL } from "@codemirror/lang-sql";
import { oneDark } from "@codemirror/theme-one-dark";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import AdminLogin from "./AdminLogin.jsx";

import {
    ResponsiveContainer,
    BarChart,
    Bar,
    LineChart,
    Line,
    PieChart,
    Pie,
    Cell,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    Legend,
} from "recharts";

/* =========================================================
   CONFIGURATION
========================================================= */

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8080";
const TOKEN_STORAGE_KEY = "workpulseAdminToken";
const STORAGE_KEY = "workpulseDashboards";
const HISTORY_STORAGE_KEY = "workpulseQueryHistory";

async function apiFetch(url, options = {}) {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);

    const headers = {
        ...options.headers,
    };

    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }

    return fetch(url, {
        ...options,
        headers,
    });
}

const CHART_COLORS = [
    "#6366f1",
    "#06b6d4",
    "#10b981",
    "#f59e0b",
    "#ef4444",
    "#8b5cf6",
];

const menuItems = [
    { name: "Dashboard Overview", icon: "▦" },
    { name: "SQL Query Explorer", icon: "⌘" },
    { name: "SQL Query History", icon: "◷" },
    { name: "Data Sources", icon: "▤" },
    { name: "Settings", icon: "⚙" },
];

/* =========================================================
   STORAGE HELPERS
========================================================= */

function readDashboards() {
    try {
        return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    } catch {
        return [];
    }
}

function readQueryHistory() {
    try {
        return JSON.parse(
            localStorage.getItem(HISTORY_STORAGE_KEY) || "[]"
        );
    } catch {
        return [];
    }
}

function saveQueryHistory(query, status, source = "SQL Explorer") {
    const history = readQueryHistory();

    const newEntry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        query,
        status,
        source,
        executedAt: new Date().toISOString(),
    };

    localStorage.setItem(
        HISTORY_STORAGE_KEY,
        JSON.stringify([newEntry, ...history].slice(0, 100))
    );
}

function makeId() {
    return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function getColumns(rows) {
    return rows?.length ? Object.keys(rows[0]) : [];
}

/* =========================================================
   CSV EXPORT
========================================================= */

function exportDashboardToCsv(dashboard) {
    if (!dashboard || !dashboard.panels?.length) {
        alert("There are no panels to export.");
        return;
    }

    const panelsWithData = dashboard.panels.filter(
        (panel) => panel.results?.length
    );

    if (!panelsWithData.length) {
        alert("There is no panel data available to export.");
        return;
    }

    const columns = [
        "Panel",
        ...new Set(
            panelsWithData.flatMap((panel) =>
                panel.results.flatMap((row) => Object.keys(row))
            )
        ),
    ];

    function escapeCsv(value) {
        const text = String(value ?? "");
        return `"${text.replace(/"/g, '""')}"`;
    }

    const csvRows = [
        columns.map(escapeCsv).join(","),
        ...panelsWithData.flatMap((panel) =>
            panel.results.map((row) =>
                columns.map((column) =>
                    column === "Panel"
                        ? escapeCsv(panel.title)
                        : escapeCsv(row[column])
                ).join(",")
            )
        ),
    ];

    const blob = new Blob(
        ["\uFEFF" + csvRows.join("\r\n")],
        { type: "text/csv;charset=utf-8;" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;

    const safeName = dashboard.name
        .replace(/[^a-z0-9]/gi, "_")
        .toLowerCase();

    link.download = `${safeName}_dashboard.csv`;

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    URL.revokeObjectURL(url);
}

/* =========================================================
   PDF EXPORT
========================================================= */

function exportDashboardToPdf(dashboard) {
    if (!dashboard || !dashboard.panels?.length) {
        alert("There are no panels to export.");
        return;
    }

    const panelsWithData = dashboard.panels.filter(
        (panel) => panel.results?.length
    );

    if (!panelsWithData.length) {
        alert("There is no panel data available to export.");
        return;
    }

    const doc = new jsPDF();

    doc.setFontSize(20);
    doc.text("WorkPulse Dashboard Report", 14, 20);

    doc.setFontSize(12);
    doc.text(`Dashboard: ${dashboard.name}`, 14, 30);

    doc.setFontSize(10);
    doc.text(
        `Generated on: ${new Date().toLocaleString()}`,
        14,
        38
    );

    let currentY = 48;

    panelsWithData.forEach((panel) => {
        doc.setFontSize(14);
        doc.text(panel.title || "Untitled Panel", 14, currentY);

        const columns = Object.keys(panel.results[0]);

        const rows = panel.results.map((row) =>
            columns.map((column) => String(row[column] ?? ""))
        );

        autoTable(doc, {
            startY: currentY + 5,
            head: [columns],
            body: rows,
            theme: "grid",
            styles: {
                fontSize: 8,
                cellPadding: 3,
            },
            headStyles: {
                fillColor: [79, 70, 229],
            },
        });

        currentY = doc.lastAutoTable.finalY + 15;

        if (currentY > 250) {
            doc.addPage();
            currentY = 20;
        }
    });

    const safeName = dashboard.name
        .replace(/[^a-z0-9]/gi, "_")
        .toLowerCase();

    doc.save(`${safeName}_dashboard.pdf`);
}

/* =========================================================
   CHART LEGEND CONFIGURATION
========================================================= */

const chartLegendStyle = {
    width: "100%",
    paddingTop: "15px",
};

const chartLegendContentStyle = {
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "12px 22px",
};

/* =========================================================
   CHART / TABLE VIEW
========================================================= */

function ChartView({ rows, type }) {
    const columns = getColumns(rows);

    const numericColumn = columns.find((column) =>
        rows.some(
            (row) =>
                typeof row[column] === "number" ||
                (
                    !Number.isNaN(Number(row[column])) &&
                    row[column] !== null &&
                    row[column] !== ""
                )
        )
    );

    const categoryColumn =
        columns.find((column) => column !== numericColumn) || columns[0];

    if (type === "table") {
        if (!rows?.length) {
            return (
                <div className="empty-preview">
                    Run a query to preview your results here.
                </div>
            );
        }

        return (
            <div className="table-wrap">
                <table className="data-table">
                    <thead>
                    <tr>
                        {columns.map((column) => (
                            <th key={column}>{column}</th>
                        ))}
                    </tr>
                    </thead>

                    <tbody>
                    {rows.map((row, index) => (
                        <tr key={index}>
                            {columns.map((column) => (
                                <td key={column}>
                                    {String(row[column] ?? "")}
                                </td>
                            ))}
                        </tr>
                    ))}
                    </tbody>
                </table>
            </div>
        );
    }

    if (!rows?.length || !numericColumn) {
        return (
            <div className="empty-preview">
                Run a query with at least one numeric column to display this chart.
            </div>
        );
    }

    const chartData = rows.map((row) => ({
        ...row,
        [numericColumn]: Number(row[numericColumn]),
        [categoryColumn]: String(row[categoryColumn] ?? ""),
    }));

    return (
        <div className="chart-area">
            <ResponsiveContainer width="100%" height={300}>
                {type === "bar" ? (
                    <BarChart
                        data={chartData}
                        margin={{ top: 10, right: 20, left: 0, bottom: 10 }}
                    >
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey={categoryColumn} />
                        <YAxis />
                        <Tooltip />
                        <Legend
                            verticalAlign="bottom"
                            align="center"
                            layout="horizontal"
                            wrapperStyle={chartLegendStyle}
                            contentStyle={chartLegendContentStyle}
                        />
                        <Bar
                            dataKey={numericColumn}
                            fill="#6366f1"
                            name={numericColumn}
                            radius={[5, 5, 0, 0]}
                        />
                    </BarChart>
                ) : type === "line" ? (
                    <LineChart
                        data={chartData}
                        margin={{ top: 10, right: 20, left: 0, bottom: 10 }}
                    >
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey={categoryColumn} />
                        <YAxis />
                        <Tooltip />
                        <Legend
                            verticalAlign="bottom"
                            align="center"
                            layout="horizontal"
                            wrapperStyle={chartLegendStyle}
                            contentStyle={chartLegendContentStyle}
                        />
                        <Line
                            type="monotone"
                            dataKey={numericColumn}
                            stroke="#6366f1"
                            strokeWidth={3}
                            name={numericColumn}
                            dot={{ r: 4 }}
                            activeDot={{ r: 6 }}
                        />
                    </LineChart>
                ) : (
                    <PieChart>
                        <Pie
                            data={chartData}
                            dataKey={numericColumn}
                            nameKey={categoryColumn}
                            outerRadius={105}
                            label
                        >
                            {chartData.map((entry, index) => (
                                <Cell
                                    key={index}
                                    fill={
                                        CHART_COLORS[
                                        index % CHART_COLORS.length
                                            ]
                                    }
                                />
                            ))}
                        </Pie>

                        <Tooltip />

                        <Legend
                            verticalAlign="bottom"
                            align="center"
                            layout="horizontal"
                            wrapperStyle={chartLegendStyle}
                            contentStyle={chartLegendContentStyle}
                        />
                    </PieChart>
                )}
            </ResponsiveContainer>
        </div>
    );
}

/* =========================================================
   VISUALIZATION SELECTOR
========================================================= */

function VisualizationSelector({ value, onChange }) {
    return (
        <div className="visualization-options">
            {["table", "bar", "line", "pie"].map((item) => (
                <button
                    type="button"
                    key={item}
                    className={`visualization-option ${
                        value === item ? "selected" : ""
                    }`}
                    onClick={() => onChange(item)}
                >
                    {item === "table"
                        ? "▤ Table"
                        : item === "bar"
                            ? "▥ Bar"
                            : item === "line"
                                ? "⌁ Line"
                                : "◉ Pie"}
                </button>
            ))}
        </div>
    );
}

/* =========================================================
   SQL QUERY EXPLORER
========================================================= */

function SQLQueryExplorer() {
    const [question, setQuestion] = useState("");
    const [query, setQuery] = useState(
        "SELECT * FROM employees LIMIT 10;"
    );

    const [rows, setRows] = useState([]);
    const [visualization, setVisualization] = useState("table");

    const [loading, setLoading] = useState(false);
    const [generating, setGenerating] = useState(false);

    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    async function generateSql() {
        if (!question.trim()) {
            setError("Please enter a question first.");
            return;
        }

        setGenerating(true);
        setError("");
        setMessage("");

        try {
            const response = await apiFetch(
                `${API_URL}/api/ai/generate-sql`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        question: question.trim(),
                    }),
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || data.error ||
                    "AI SQL generation failed."
                );
            }

            if (!data.sql) {
                throw new Error("AI did not return a SQL query.");
            }

            const cleanSql = data.sql
                .replace(/^```sql\s*/i, "")
                .replace(/^```\s*/i, "")
                .replace(/\s*```$/i, "")
                .trim();

            setQuery(cleanSql);
            setRows([]);
            setMessage(
                "SQL query generated successfully. Review it before running."
            );
        } catch (err) {
            setError(
                err.message ||
                "Unable to generate SQL. Check your backend and Ollama."
            );
        } finally {
            setGenerating(false);
        }
    }

    async function runQuery() {
        if (!query.trim()) {
            setError("Please enter a SQL query.");
            return;
        }

        setLoading(true);
        setError("");
        setMessage("");

        try {
            const response = await apiFetch(
                `${API_URL}/api/sql/execute`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({ query }),
                }
            );

            if (!response.ok) {
                throw new Error(
                    (await response.text()) || "Query execution failed."
                );
            }

            const data = await response.json();

            setRows(Array.isArray(data) ? data : []);
            setMessage("Query executed successfully.");

            saveQueryHistory(query, "Success", "SQL Explorer");
        } catch (err) {
            setError(
                err.message ||
                "Unable to execute query. Check that the backend is running."
            );

            saveQueryHistory(query, "Failed", "SQL Explorer");
        } finally {
            setLoading(false);
        }
    }

    return (
        <section className="page-container">
            <div className="page-heading">
                <div>
                    <span className="eyebrow">AI DATA EXPLORATION</span>
                    <h1>SQL Query Explorer</h1>
                    <p>
                        Ask questions in plain English and let AI generate
                        SQL queries for your data.
                    </p>
                </div>
            </div>

            <div className="content-card">
                <div className="section-heading">
                    <div>
                        <h2>Ask WorkPulse AI</h2>
                        <p>
                            Describe the information you want from your database.
                        </p>
                    </div>
                    <span>✦ AI POWERED</span>
                </div>

                <textarea
                    value={question}
                    onChange={(event) => setQuestion(event.target.value)}
                    placeholder="Example: Show completed tasks by employee"
                    rows={3}
                />

                <div className="editor-actions">
                    <button
                        className="primary-button"
                        onClick={generateSql}
                        disabled={generating || loading}
                    >
                        {generating ? "Generating SQL..." : "✦ Generate SQL"}
                    </button>
                </div>
            </div>

            <div className="editor-card">
                <div className="editor-toolbar">
                    <strong>Generated SQL Query</strong>
                    <span>MySQL</span>
                </div>

                <CodeMirror
                    value={query}
                    height="190px"
                    theme={oneDark}
                    extensions={[sql({ dialect: MySQL })]}
                    onChange={(value) => {
                        setQuery(value);
                        setMessage("");
                    }}
                />

                <div className="editor-actions">
                    <button
                        className="primary-button"
                        onClick={runQuery}
                        disabled={loading || generating}
                    >
                        {loading ? "Running..." : "▶ Run Query"}
                    </button>
                </div>
            </div>

            {message && (
                <div className="success-message">{message}</div>
            )}

            {error && (
                <div className="error-message">{error}</div>
            )}

            <div className="content-card">
                <div className="section-heading">
                    <div>
                        <h2>Query Results</h2>
                        <p>{rows.length} rows returned</p>
                    </div>

                    <VisualizationSelector
                        value={visualization}
                        onChange={setVisualization}
                    />
                </div>

                <ChartView rows={rows} type={visualization} />
            </div>
        </section>
    );
}

/* =========================================================
   SQL QUERY HISTORY
========================================================= */

function SQLQueryHistoryPage() {
    const [history, setHistory] = useState(readQueryHistory);

    function refreshHistory() {
        setHistory(readQueryHistory());
    }

    function clearHistory() {
        if (!window.confirm("Clear all saved query history?")) {
            return;
        }

        localStorage.removeItem(HISTORY_STORAGE_KEY);
        setHistory([]);
    }

    return (
        <section className="page-container">
            <div className="page-heading overview-heading">
                <div>
                    <span className="eyebrow">QUERY ACTIVITY</span>
                    <h1>SQL Query History</h1>
                    <p>
                        Review queries executed from the SQL Explorer and Panel Editor.
                    </p>
                </div>

                <div className="dashboard-actions">
                    <button
                        className="secondary-button"
                        onClick={refreshHistory}
                    >
                        ↻ Refresh
                    </button>

                    <button
                        className="secondary-button"
                        onClick={clearHistory}
                        disabled={!history.length}
                    >
                        Clear History
                    </button>
                </div>
            </div>

            <div className="content-card">
                <div className="section-heading">
                    <div>
                        <h2>Recent Queries</h2>
                        <p>{history.length} recorded queries</p>
                    </div>
                </div>

                {!history.length ? (
                    <div className="empty-state">
                        <div className="empty-state-icon">◷</div>
                        <h3>No query history yet</h3>
                        <p>
                            Queries will appear here after you execute them.
                        </p>
                    </div>
                ) : (
                    <div className="table-wrap">
                        <table className="data-table">
                            <thead>
                            <tr>
                                <th>SQL Query</th>
                                <th>Source</th>
                                <th>Status</th>
                                <th>Executed At</th>
                            </tr>
                            </thead>

                            <tbody>
                            {history.map((item) => (
                                <tr key={item.id}>
                                    <td>
                                        <code>{item.query}</code>
                                    </td>
                                    <td>{item.source}</td>
                                    <td>
                                            <span
                                                className={
                                                    item.status === "Success"
                                                        ? "share-link-active"
                                                        : "share-status-error"
                                                }
                                            >
                                                {item.status}
                                            </span>
                                    </td>
                                    <td>
                                        {new Date(
                                            item.executedAt
                                        ).toLocaleString()}
                                    </td>
                                </tr>
                            ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </section>
    );
}

/* =========================================================
   DATA SOURCES
========================================================= */

function DataSourcesPage() {
    const [dataSources, setDataSources] = useState([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [testing, setTesting] = useState(false);
    const [showForm, setShowForm] = useState(false);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    const emptyForm = {
        name: "",
        type: "MYSQL",
        host: "localhost",
        port: 3306,
        databaseName: "",
        username: "",
        password: "",
    };

    const [form, setForm] = useState(emptyForm);

    async function loadDataSources() {
        setLoading(true);
        setError("");

        try {
            const response = await apiFetch(`${API_URL}/api/datasources`);

            if (!response.ok) {
                throw new Error("Unable to load data sources.");
            }

            const data = await response.json();
            setDataSources(Array.isArray(data) ? data : []);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        loadDataSources();
    }, []);

    function updateField(event) {
        const { name, value } = event.target;

        setForm((current) => ({
            ...current,
            [name]: value,
        }));
    }

    function validateForm() {
        if (
            !form.name.trim() ||
            !form.host.trim() ||
            !form.databaseName.trim() ||
            !form.username.trim() ||
            !form.password
        ) {
            setError("Please complete all required fields.");
            return false;
        }

        return true;
    }

    async function testConnection() {
        if (!validateForm()) return;

        setTesting(true);
        setMessage("");
        setError("");

        try {
            const response = await apiFetch(
                `${API_URL}/api/datasources/test`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        ...form,
                        port: Number(form.port),
                    }),
                }
            );

            const result = await response.json();

            if (!response.ok || result.status !== "success") {
                throw new Error(
                    result.message || "Database connection failed."
                );
            }

            setMessage(
                result.message || "Database connection successful."
            );
        } catch (err) {
            setError(err.message || "Connection test failed.");
        } finally {
            setTesting(false);
        }
    }

    async function saveDataSource(event) {
        event.preventDefault();

        if (!validateForm()) return;

        setSaving(true);
        setMessage("");
        setError("");

        try {
            const response = await apiFetch(`${API_URL}/api/datasources`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    ...form,
                    port: Number(form.port),
                }),
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(
                    result.message || "Unable to save data source."
                );
            }

            setMessage("Data source saved successfully.");
            setForm(emptyForm);
            setShowForm(false);

            await loadDataSources();
        } catch (err) {
            setError(err.message || "Unable to save data source.");
        } finally {
            setSaving(false);
        }
    }

    async function deleteDataSource(id) {
        if (
            !window.confirm(
                "Are you sure you want to delete this data source?"
            )
        ) {
            return;
        }

        setError("");
        setMessage("");

        try {
            const response = await apiFetch(
                `${API_URL}/api/datasources/${id}`,
                { method: "DELETE" }
            );

            if (!response.ok) {
                throw new Error("Unable to delete data source.");
            }

            setMessage("Data source deleted successfully.");
            await loadDataSources();
        } catch (err) {
            setError(err.message);
        }
    }

    return (
        <section className="page-container">
            <div className="page-heading overview-heading">
                <div>
                    <span className="eyebrow">CONFIGURATION</span>
                    <h1>Data Sources</h1>
                    <p>
                        Connect and manage the databases used by your workspace.
                    </p>
                </div>

                <button
                    className="primary-button"
                    onClick={() => {
                        setForm(emptyForm);
                        setShowForm(true);
                        setMessage("");
                        setError("");
                    }}
                >
                    ＋ Add Data Source
                </button>
            </div>

            {message && (
                <div className="success-message">{message}</div>
            )}

            {error && (
                <div className="error-message">{error}</div>
            )}

            {showForm && (
                <form
                    className="content-card"
                    onSubmit={saveDataSource}
                >
                    <div className="section-heading">
                        <div>
                            <h2>New Database Connection</h2>
                            <p>Enter your database connection details.</p>
                        </div>
                    </div>

                    <div className="data-source-form-grid">
                        <div>
                            <label>Connection Name *</label>
                            <input
                                name="name"
                                value={form.name}
                                onChange={updateField}
                                placeholder="e.g. WorkPulse MySQL"
                                required
                            />
                        </div>

                        <div>
                            <label>Database Type *</label>
                            <select
                                name="type"
                                value={form.type}
                                onChange={updateField}
                            >
                                <option value="MYSQL">MySQL</option>
                            </select>
                        </div>

                        <div>
                            <label>Host *</label>
                            <input
                                name="host"
                                value={form.host}
                                onChange={updateField}
                                placeholder="localhost"
                                required
                            />
                        </div>

                        <div>
                            <label>Port *</label>
                            <input
                                name="port"
                                type="number"
                                value={form.port}
                                onChange={updateField}
                                required
                            />
                        </div>

                        <div>
                            <label>Database Name *</label>
                            <input
                                name="databaseName"
                                value={form.databaseName}
                                onChange={updateField}
                                placeholder="workpulse"
                                required
                            />
                        </div>

                        <div>
                            <label>Username *</label>
                            <input
                                name="username"
                                value={form.username}
                                onChange={updateField}
                                placeholder="Database username"
                                required
                            />
                        </div>

                        <div className="data-source-password">
                            <label>Password *</label>
                            <input
                                name="password"
                                type="password"
                                value={form.password}
                                onChange={updateField}
                                placeholder="Database password"
                                required
                            />
                        </div>
                    </div>

                    <div className="form-actions">
                        <button
                            type="button"
                            className="secondary-button"
                            onClick={testConnection}
                            disabled={testing || saving}
                        >
                            {testing ? "Testing..." : "Test Connection"}
                        </button>

                        <button
                            type="button"
                            className="secondary-button"
                            onClick={() => setShowForm(false)}
                        >
                            Cancel
                        </button>

                        <button
                            type="submit"
                            className="primary-button"
                            disabled={saving || testing}
                        >
                            {saving ? "Saving..." : "Save Data Source"}
                        </button>
                    </div>
                </form>
            )}

            <div className="content-card">
                <div className="section-heading">
                    <div>
                        <h2>Saved Data Sources</h2>
                        <p>
                            {dataSources.length} connection
                            {dataSources.length === 1 ? "" : "s"} configured
                        </p>
                    </div>

                    <button
                        className="secondary-button"
                        onClick={loadDataSources}
                    >
                        ↻ Refresh
                    </button>
                </div>

                {loading ? (
                    <p>Loading data sources...</p>
                ) : dataSources.length === 0 ? (
                    <div className="empty-state">
                        <div className="empty-state-icon">▤</div>
                        <h3>No data sources yet</h3>
                        <p>Add a database connection to get started.</p>
                    </div>
                ) : (
                    <div className="table-wrap">
                        <table className="data-table">
                            <thead>
                            <tr>
                                <th>Name</th>
                                <th>Type</th>
                                <th>Host</th>
                                <th>Database</th>
                                <th>Username</th>
                                <th>Action</th>
                            </tr>
                            </thead>

                            <tbody>
                            {dataSources.map((source) => (
                                <tr key={source.id}>
                                    <td>{source.name}</td>
                                    <td>{source.type}</td>
                                    <td>
                                        {source.host}:{source.port}
                                    </td>
                                    <td>{source.databaseName}</td>
                                    <td>{source.username}</td>
                                    <td>
                                        <button
                                            className="text-button"
                                            onClick={() =>
                                                deleteDataSource(source.id)
                                            }
                                        >
                                            Delete
                                        </button>
                                    </td>
                                </tr>
                            ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </section>
    );
}

/* =========================================================
   MAIN APPLICATION
========================================================= */

function App() {
    const [token, setToken] = useState(
        () => localStorage.getItem(TOKEN_STORAGE_KEY)
    );

    function handleLogin(loginToken) {
        localStorage.setItem(TOKEN_STORAGE_KEY, loginToken);
        setToken(loginToken);
    }

    function handleLogout() {
        localStorage.removeItem(TOKEN_STORAGE_KEY);
        setToken(null);
        setSelectedDashboard(null);
        setShowShareModal(false);
        setActivePage("Dashboard Overview");
    }

    const [activePage, setActivePage] = useState("Dashboard Overview");

    /* THEME STATE */

    const [theme, setTheme] = useState(
        () => localStorage.getItem("workpulseTheme") || "system"
    );

    useEffect(() => {
        const root = document.documentElement;

        const applyTheme = () => {
            const resolvedTheme =
                theme === "system"
                    ? (
                        window.matchMedia("(prefers-color-scheme: dark)").matches
                            ? "dark"
                            : "light"
                    )
                    : theme;

            root.setAttribute("data-theme", resolvedTheme);
        };

        applyTheme();
        localStorage.setItem("workpulseTheme", theme);

        if (theme !== "system") return;

        const media = window.matchMedia("(prefers-color-scheme: dark)");
        media.addEventListener("change", applyTheme);

        return () => {
            media.removeEventListener("change", applyTheme);
        };
    }, [theme]);

    /* DASHBOARD STATE */

    const [dashboards, setDashboards] = useState(readDashboards);
    const [dashboardSearch, setDashboardSearch] = useState("");
    const [searchOpen, setSearchOpen] = useState(false);

    const [newDashboardName, setNewDashboardName] = useState("");
    const [newDashboardDescription, setNewDashboardDescription] =
        useState("");

    const [selectedDashboard, setSelectedDashboard] = useState(null);
    const [dashboardError, setDashboardError] = useState("");

    /* DASHBOARD SHARING STATE */

    const [showShareModal, setShowShareModal] = useState(false);
    const [shareExpiryDays, setShareExpiryDays] = useState(7);
    const [shareUrl, setShareUrl] = useState("");
    const [shareToken, setShareToken] = useState("");
    const [shareLoading, setShareLoading] = useState(false);
    const [shareError, setShareError] = useState("");
    const [shareMessage, setShareMessage] = useState("");

    /* PANEL STATE */

    const [panelTitle, setPanelTitle] = useState("");
    const [panelQuery, setPanelQuery] = useState(
        "SELECT * FROM employees LIMIT 10;"
    );

    const [panelVisualization, setPanelVisualization] = useState("table");
    const [panelResults, setPanelResults] = useState([]);

    const [panelLoading, setPanelLoading] = useState(false);
    const [panelError, setPanelError] = useState("");
    const [panelExecuted, setPanelExecuted] = useState(false);

    const [editingPanelId, setEditingPanelId] = useState(null);
    const [undoStack, setUndoStack] = useState([]);

    /* SAVE DASHBOARDS */

    useEffect(() => {
        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify(dashboards)
        );
    }, [dashboards]);

    /* LOAD DASHBOARDS FROM DATABASE */

    useEffect(() => {
        if (!token) return;

        let cancelled = false;

        async function loadSavedDashboards() {
            try {
                const response = await apiFetch(
                    `${API_URL}/api/saved-dashboards`
                );

                if (!response.ok) {
                    throw new Error("Unable to load saved dashboards.");
                }

                const savedDashboards = await response.json();

                if (!cancelled && Array.isArray(savedDashboards)) {
                    setDashboards(savedDashboards);
                    console.log(
                        "Dashboards loaded from database:",
                        savedDashboards.length
                    );
                }
            } catch (error) {
                console.error("Dashboard database loading failed:", error);
            }
        }

        loadSavedDashboards();

        return () => {
            cancelled = true;
        };
    }, [token]);

    const filteredDashboards = useMemo(() => {
        return dashboards.filter((item) =>
            `${item.name} ${item.description || ""}`
                .toLowerCase()
                .includes(dashboardSearch.toLowerCase())
        );
    }, [dashboards, dashboardSearch]);

    /* =====================================================
       DASHBOARD CREATION
    ===================================================== */

    function startDashboardCreation() {
        setNewDashboardName("");
        setNewDashboardDescription("");
        setDashboardError("");
        setActivePage("Create Dashboard");
    }

    function createDashboard(event) {
        event.preventDefault();

        if (!newDashboardName.trim()) {
            setDashboardError("Please enter a dashboard name.");
            return;
        }

        const draft = {
            id: makeId(),
            name: newDashboardName.trim(),
            description: newDashboardDescription.trim(),
            panels: [],
            updatedAt: new Date().toISOString(),
        };

        setSelectedDashboard(draft);
        setUndoStack([]);
        setActivePage("Dashboard");
    }

    function openDashboard(dashboard) {
        setSelectedDashboard(
            JSON.parse(JSON.stringify(dashboard))
        );

        setUndoStack([]);
        setActivePage("Dashboard");
    }

    function backToOverview() {
        setActivePage("Dashboard Overview");
        setSelectedDashboard(null);
        setShowShareModal(false);
    }

    /* =====================================================
       PANEL EDITOR
    ===================================================== */

    function openPanelEditor(panel = null) {
        setEditingPanelId(panel?.id || null);
        setPanelTitle(panel?.title || "");

        setPanelQuery(
            panel?.query || "SELECT * FROM employees LIMIT 10;"
        );

        setPanelVisualization(panel?.visualization || "table");
        setPanelResults(panel?.results || []);
        setPanelExecuted(Boolean(panel?.results?.length));
        setPanelError("");

        setActivePage("Panel Editor");
    }

    async function executePanelQuery() {
        if (!panelQuery.trim()) {
            setPanelError("Please enter a SQL query.");
            return;
        }

        setPanelLoading(true);
        setPanelError("");

        try {
            const response = await apiFetch(
                `${API_URL}/api/sql/execute`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({ query: panelQuery }),
                }
            );

            if (!response.ok) {
                throw new Error(
                    (await response.text()) || "Query execution failed."
                );
            }

            const data = await response.json();

            setPanelResults(Array.isArray(data) ? data : []);
            setPanelExecuted(true);

            saveQueryHistory(
                panelQuery,
                "Success",
                "Panel Editor"
            );
        } catch (err) {
            setPanelError(
                err.message ||
                "Unable to execute query. Check the backend connection."
            );

            setPanelExecuted(false);

            saveQueryHistory(
                panelQuery,
                "Failed",
                "Panel Editor"
            );
        } finally {
            setPanelLoading(false);
        }
    }

    function savePanel() {
        if (!selectedDashboard) return;

        if (!panelTitle.trim()) {
            setPanelError("Please enter a panel title before saving.");
            return;
        }

        if (!panelExecuted) {
            setPanelError("Run the SQL query before saving this panel.");
            return;
        }

        const previousPanels = selectedDashboard.panels || [];

        setUndoStack((stack) => [...stack, previousPanels]);

        const panel = {
            id: editingPanelId || makeId(),
            title: panelTitle.trim(),
            query: panelQuery,
            visualization: panelVisualization,
            results: panelResults,
        };

        const nextPanels = editingPanelId
            ? previousPanels.map((item) =>
                item.id === editingPanelId ? panel : item
            )
            : [...previousPanels, panel];

        setSelectedDashboard({
            ...selectedDashboard,
            panels: nextPanels,
        });

        setActivePage("Dashboard");
    }

    function removePanel(panelId) {
        if (!selectedDashboard) return;

        setUndoStack((stack) => [
            ...stack,
            selectedDashboard.panels || [],
        ]);

        setSelectedDashboard({
            ...selectedDashboard,
            panels: selectedDashboard.panels.filter(
                (panel) => panel.id !== panelId
            ),
        });
    }

    function undoPanelChange() {
        if (!undoStack.length || !selectedDashboard) return;

        const previousPanels = undoStack[undoStack.length - 1];

        setSelectedDashboard({
            ...selectedDashboard,
            panels: previousPanels,
        });

        setUndoStack((stack) => stack.slice(0, -1));
    }

    /* =====================================================
       SAVE DASHBOARD
    ===================================================== */


    async function saveDashboard() {
        if (!selectedDashboard) return;

        const saved = {
            ...selectedDashboard,
            updatedAt: new Date().toISOString(),
        };

        try {
            const response = await apiFetch(
                `${API_URL}/api/saved-dashboards`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify(saved),
                }
            );

            if (!response.ok) {
                const errorText = await response.text();
                throw new Error(errorText || "Database save failed.");
            }

            const savedFromDatabase = await response.json();

            setDashboards((current) => {
                const exists = current.some(
                    (item) => item.id === savedFromDatabase.id
                );

                if (exists) {
                    return current.map((item) =>
                        item.id === savedFromDatabase.id
                            ? savedFromDatabase
                            : item
                    );
                }

                return [savedFromDatabase, ...current];
            });

            setSelectedDashboard(savedFromDatabase);
            setDashboardError("");
            setActivePage("Dashboard");

            console.log("Dashboard saved to database:", savedFromDatabase.name);
        } catch (error) {
            console.error("Dashboard save failed:", error);
            setDashboardError(error.message || "Unable to save dashboard.");
        }
    }


    /* =====================================================
       DASHBOARD SHARING
    ===================================================== */

    async function createDashboardShare() {
        if (!selectedDashboard) return;

        setShareLoading(true);
        setShareError("");
        setShareMessage("");
        setShareUrl("");
        setShareToken("");

        try {
            const response = await apiFetch(
                `${API_URL}/api/dashboard-shares`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        dashboardName: selectedDashboard.name,
                        dashboardData: selectedDashboard,
                        expiryDays: Number(shareExpiryDays),
                    }),
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message ||
                    data.error ||
                    "Unable to create share link."
                );
            }

            setShareUrl(data.shareUrl);
            setShareToken(data.token);
            setShareMessage(
                "Dashboard share link created successfully."
            );
        } catch (error) {
            setShareError(
                error.message || "Unable to create share link."
            );
        } finally {
            setShareLoading(false);
        }
    }

    async function copyShareUrl() {
        try {
            await navigator.clipboard.writeText(shareUrl);
            setShareMessage("Share link copied to clipboard.");
            setShareError("");
        } catch {
            setShareError(
                "Unable to copy the link. Please copy it manually."
            );
        }
    }

    async function revokeDashboardShare() {
        if (!shareToken) return;

        if (
            !window.confirm(
                "Are you sure you want to revoke this share link?"
            )
        ) {
            return;
        }

        setShareError("");
        setShareMessage("");

        try {
            const response = await apiFetch(
                `${API_URL}/api/dashboard-shares/${shareToken}`,
                { method: "DELETE" }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message ||
                    data.error ||
                    "Unable to revoke share link."
                );
            }

            setShareUrl("");
            setShareToken("");
            setShareMessage("Share link revoked successfully.");
        } catch (error) {
            setShareError(
                error.message || "Unable to revoke share link."
            );
        }
    }

    function openShareModal() {
        setShareUrl("");
        setShareToken("");
        setShareError("");
        setShareMessage("");
        setShareExpiryDays(7);
        setShowShareModal(true);
    }

    /* =====================================================
       DASHBOARD OVERVIEW
    ===================================================== */

    function renderDashboardOverview() {
        return (
            <section className="page-container">
                <div className="page-heading overview-heading">
                    <div>
                        <span className="eyebrow">WORKSPACE</span>
                        <h1>Dashboard Overview</h1>
                        <p>
                            Create, organize, and manage your custom dashboards.
                        </p>
                    </div>

                    <button
                        className="primary-button"
                        onClick={startDashboardCreation}
                    >
                        ＋ Create New Dashboard
                    </button>
                </div>

                <div className="search-card">
                    <span>⌕</span>

                    <input
                        value={dashboardSearch}
                        onChange={(event) =>
                            setDashboardSearch(event.target.value)
                        }
                        placeholder="Search dashboards..."
                    />
                </div>

                <div className="section-heading dashboard-list-heading">
                    <div>
                        <h2>Your Dashboards</h2>
                        <p>
                            {filteredDashboards.length} dashboard
                            {filteredDashboards.length === 1 ? "" : "s"}
                        </p>
                    </div>
                </div>

                {filteredDashboards.length ? (
                    <div className="dashboard-grid">
                        {filteredDashboards.map((dashboard) => (
                            <article
                                className="dashboard-card"
                                key={dashboard.id}
                            >
                                <div className="dashboard-card-icon">▦</div>

                                <h3>{dashboard.name}</h3>

                                <p>
                                    {dashboard.description ||
                                        "No description added."}
                                </p>

                                <div className="dashboard-card-meta">
                                    <span>
                                        {dashboard.panels?.length || 0} panels
                                    </span>

                                    <span>
                                        Updated{" "}
                                        {new Date(
                                            dashboard.updatedAt
                                        ).toLocaleDateString()}
                                    </span>
                                </div>

                                <button
                                    className="secondary-button full-button"
                                    onClick={() => openDashboard(dashboard)}
                                >
                                    Open Dashboard <span>→</span>
                                </button>
                            </article>
                        ))}
                    </div>
                ) : (
                    <div className="empty-state">
                        <div className="empty-state-icon">▦</div>

                        <h3>
                            {dashboardSearch
                                ? "No dashboards found"
                                : "No dashboards yet"}
                        </h3>

                        <p>
                            {dashboardSearch
                                ? "Try another search term."
                                : "Create your first dashboard, then add panels with your own SQL queries and visualizations."}
                        </p>

                        {!dashboardSearch && (
                            <button
                                className="primary-button"
                                onClick={startDashboardCreation}
                            >
                                ＋ Create New Dashboard
                            </button>
                        )}
                    </div>
                )}
            </section>
        );
    }

    /* =====================================================
       CREATE DASHBOARD PAGE
    ===================================================== */

    function renderCreateDashboard() {
        return (
            <section className="page-container narrow-page">
                <button
                    className="text-button"
                    onClick={backToOverview}
                >
                    ← Back to Dashboard Overview
                </button>

                <div className="page-heading">
                    <div>
                        <span className="eyebrow">NEW WORKSPACE</span>
                        <h1>Create New Dashboard</h1>
                        <p>Start with a name. You can add panels next.</p>
                    </div>
                </div>

                <form
                    className="content-card create-form"
                    onSubmit={createDashboard}
                >
                    <label>
                        Dashboard Name <span>*</span>
                    </label>

                    <input
                        value={newDashboardName}
                        onChange={(event) =>
                            setNewDashboardName(event.target.value)
                        }
                        placeholder="e.g. Workforce Analytics"
                        autoFocus
                    />

                    <label>
                        Description <small>Optional</small>
                    </label>

                    <textarea
                        rows="4"
                        value={newDashboardDescription}
                        onChange={(event) =>
                            setNewDashboardDescription(event.target.value)
                        }
                        placeholder="What is this dashboard used for?"
                    />

                    {dashboardError && (
                        <div className="error-message">
                            {dashboardError}
                        </div>
                    )}

                    <div className="form-actions">
                        <button
                            type="button"
                            className="secondary-button"
                            onClick={backToOverview}
                        >
                            Cancel
                        </button>

                        <button
                            type="submit"
                            className="primary-button"
                        >
                            Create Dashboard →
                        </button>
                    </div>
                </form>
            </section>
        );
    }

    /* =====================================================
       PANEL EDITOR PAGE
    ===================================================== */

    function renderPanelEditor() {
        return (
            <section className="page-container">
                <button
                    className="text-button"
                    onClick={() => setActivePage("Dashboard")}
                >
                    ← Back to Dashboard
                </button>

                <div className="page-heading">
                    <div>
                        <span className="eyebrow">DASHBOARD CONFIGURATION</span>
                        <h1>
                            {editingPanelId ? "Edit Panel" : "Add Panel"}
                        </h1>
                        <p>
                            Configure a SQL query and choose how to visualize its results.
                        </p>
                    </div>
                </div>

                <div className="content-card">
                    <div className="section-heading">
                        <div>
                            <h2>Panel Configuration</h2>
                            <p>Give your visualization a meaningful title.</p>
                        </div>
                    </div>

                    <label>Panel Title *</label>

                    <input
                        value={panelTitle}
                        onChange={(event) =>
                            setPanelTitle(event.target.value)
                        }
                        placeholder="e.g. Completed Tasks by Employee"
                    />
                </div>

                <div className="editor-card">
                    <div className="editor-toolbar">
                        <strong>SQL Query</strong>
                        <span>MySQL</span>
                    </div>

                    <CodeMirror
                        value={panelQuery}
                        height="200px"
                        theme={oneDark}
                        extensions={[sql({ dialect: MySQL })]}
                        onChange={(value) => {
                            setPanelQuery(value);
                            setPanelExecuted(false);
                        }}
                    />

                    <div className="editor-actions">
                        <button
                            className="primary-button"
                            onClick={executePanelQuery}
                            disabled={panelLoading}
                        >
                            {panelLoading ? "Running..." : "▶ Run Query"}
                        </button>
                    </div>
                </div>

                {panelError && (
                    <div className="error-message">{panelError}</div>
                )}

                <div className="content-card">
                    <div className="section-heading">
                        <div>
                            <h2>Visualization</h2>
                            <p>Choose how your query results should be displayed.</p>
                        </div>
                    </div>

                    <VisualizationSelector
                        value={panelVisualization}
                        onChange={setPanelVisualization}
                    />

                    <div className="panel-preview">
                        <ChartView
                            rows={panelResults}
                            type={panelVisualization}
                        />
                    </div>
                </div>

                <div className="form-actions">
                    <button
                        className="secondary-button"
                        onClick={() => setActivePage("Dashboard")}
                    >
                        Cancel
                    </button>

                    <button
                        className="primary-button"
                        onClick={savePanel}
                        disabled={!panelExecuted || panelLoading}
                    >
                        ✓ Save Panel
                    </button>
                </div>
            </section>
        );
    }

    /* =====================================================
       INDIVIDUAL DASHBOARD PAGE
    ===================================================== */

    function renderDashboard() {
        if (!selectedDashboard) {
            return renderDashboardOverview();
        }

        return (
            <section className="page-container">
                <button
                    className="text-button"
                    onClick={backToOverview}
                >
                    ← Back to Dashboard Overview
                </button>

                <div className="page-heading dashboard-detail-heading">
                    <div>
                        <span className="eyebrow">CUSTOM DASHBOARD</span>
                        <h1>{selectedDashboard.name}</h1>
                        <p>
                            {selectedDashboard.description ||
                                "Build your dashboard by adding SQL-powered panels."}
                        </p>
                    </div>

                    <div className="dashboard-actions">
                        <button
                            className="secondary-button"
                            onClick={undoPanelChange}
                            disabled={!undoStack.length}
                        >
                            ↶ Undo
                        </button>

                        <button
                            className="primary-button"
                            onClick={saveDashboard}
                        >
                            ✓ Save Dashboard
                        </button>

                        <button
                            className="secondary-button"
                            onClick={() =>
                                exportDashboardToCsv(selectedDashboard)
                            }
                        >
                            ↓ Export CSV
                        </button>

                        <button
                            className="secondary-button"
                            onClick={() =>
                                exportDashboardToPdf(selectedDashboard)
                            }
                        >
                            ↓ Export PDF
                        </button>

                        <button
                            className="primary-button"
                            onClick={openShareModal}
                        >
                            ↗ Share Dashboard
                        </button>
                    </div>
                </div>

                <div className="dashboard-toolbar">
                    <div>
                        <h2>Dashboard Panels</h2>
                        <p>
                            {selectedDashboard.panels?.length || 0} panel
                            {selectedDashboard.panels?.length === 1 ? "" : "s"} added
                        </p>
                    </div>

                    <button
                        className="primary-button"
                        onClick={() => openPanelEditor()}
                    >
                        ＋ Add Panel
                    </button>
                </div>

                {selectedDashboard.panels?.length ? (
                    <div className="panel-grid">
                        {selectedDashboard.panels.map((panel) => (
                            <article
                                className="saved-panel-card"
                                key={panel.id}
                            >
                                <div className="saved-panel-header">
                                    <div>
                                        <h3>{panel.title}</h3>
                                        <span className="panel-type">
                                            {panel.visualization.toUpperCase()} VISUALIZATION
                                        </span>
                                    </div>

                                    <div className="panel-card-actions">
                                        <button
                                            title="Edit panel"
                                            onClick={() => openPanelEditor(panel)}
                                        >
                                            ✎
                                        </button>

                                        <button
                                            title="Remove panel"
                                            onClick={() => removePanel(panel.id)}
                                        >
                                            ×
                                        </button>
                                    </div>
                                </div>

                                <ChartView
                                    rows={panel.results}
                                    type={panel.visualization}
                                />
                            </article>
                        ))}
                    </div>
                ) : (
                    <div className="empty-state panel-empty">
                        <div className="empty-state-icon">＋</div>

                        <h3>Add your first panel</h3>

                        <p>
                            Click Add Panel to write a SQL query and choose
                            how its results should be visualized.
                        </p>

                        <button
                            className="primary-button"
                            onClick={() => openPanelEditor()}
                        >
                            ＋ Add Panel
                        </button>
                    </div>
                )}

                <div className="save-dashboard-note">
                    Remember to click <strong>Save Dashboard</strong> to
                    store your dashboard in the overview.
                </div>

                {/* DASHBOARD SHARE MODAL */}

                {showShareModal && (
                    <div
                        className="share-modal-overlay"
                        onClick={() => setShowShareModal(false)}
                    >
                        <div
                            className="share-modal"
                            onClick={(event) => event.stopPropagation()}
                        >
                            <div className="share-modal-header">
                                <div>
                                    <span className="share-modal-eyebrow">
                                        COLLABORATION
                                    </span>

                                    <h2>Share dashboard</h2>

                                    <p>
                                        Create a link that allows others to view this dashboard.
                                    </p>
                                </div>

                                <button
                                    type="button"
                                    className="share-modal-close"
                                    onClick={() => setShowShareModal(false)}
                                    aria-label="Close modal"
                                >
                                    ×
                                </button>
                            </div>

                            <div className="share-modal-content">
                                <div className="share-dashboard-info">
                                    <div className="share-dashboard-icon">
                                        ▦
                                    </div>

                                    <div className="share-dashboard-details">
                                        <span>SHARING DASHBOARD</span>
                                        <strong>{selectedDashboard.name}</strong>
                                    </div>

                                    <span className="share-readonly-badge">
                                        Read only
                                    </span>
                                </div>

                                <div className="share-expiry-section">
                                    <label>Link expiration</label>

                                    <p>
                                        Choose how long this share link should remain active.
                                    </p>

                                    <div className="share-expiry-options">
                                        {[1, 7, 30].map((days) => (
                                            <button
                                                type="button"
                                                key={days}
                                                className={`share-expiry-option ${
                                                    shareExpiryDays === days
                                                        ? "selected"
                                                        : ""
                                                }`}
                                                onClick={() =>
                                                    setShareExpiryDays(days)
                                                }
                                            >
                                                <strong>{days}</strong>
                                                <span>
                                                    {days === 1 ? "Day" : "Days"}
                                                </span>
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {shareMessage && (
                                    <div className="share-status share-status-success">
                                        <span>✓</span>
                                        {shareMessage}
                                    </div>
                                )}

                                {shareError && (
                                    <div className="share-status share-status-error">
                                        <span>!</span>
                                        {shareError}
                                    </div>
                                )}

                                {!shareUrl && (
                                    <button
                                        type="button"
                                        className="share-generate-button"
                                        onClick={createDashboardShare}
                                        disabled={shareLoading}
                                    >
                                        {shareLoading
                                            ? "Generating link..."
                                            : "↗ Generate share link"}
                                    </button>
                                )}

                                {shareUrl && (
                                    <div className="share-link-section">
                                        <div className="share-link-heading">
                                            <div>
                                                <strong>Share link created</strong>
                                                <p>
                                                    Anyone with this link can view the dashboard.
                                                </p>
                                            </div>

                                            <span className="share-link-active">
                                                Active
                                            </span>
                                        </div>

                                        <label htmlFor="dashboard-share-url">
                                            Shareable URL
                                        </label>

                                        <div className="share-link-row">
                                            <input
                                                id="dashboard-share-url"
                                                type="text"
                                                value={shareUrl}
                                                readOnly
                                                onFocus={(event) =>
                                                    event.target.select()
                                                }
                                            />

                                            <button
                                                type="button"
                                                className="share-copy-button"
                                                onClick={copyShareUrl}
                                            >
                                                Copy
                                            </button>
                                        </div>

                                        <button
                                            type="button"
                                            className="share-revoke-button"
                                            onClick={revokeDashboardShare}
                                        >
                                            Revoke share link
                                        </button>
                                    </div>
                                )}
                            </div>

                            <div className="share-modal-footer">
                                <span>
                                    <span className="share-lock-icon">▣</span>
                                    Read-only access
                                </span>

                                <button
                                    type="button"
                                    className="share-close-button"
                                    onClick={() => setShowShareModal(false)}
                                >
                                    Close
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </section>
        );
    }

    /* =====================================================
       APPLICATION LAYOUT
    ===================================================== */

    if (!token) {
        return <AdminLogin onLogin={handleLogin} />;
    }

    return (
        <div className="app-layout">
            <aside className="sidebar">
                <div className="brand">
                    <div className="brand-mark">W</div>

                    <div>
                        <strong>WorkPulse</strong>
                        <span>ANALYTICS PLATFORM</span>
                    </div>
                </div>

                {/* DASHBOARD SEARCH */}

                <div className="sidebar-search">
                    <button
                        className={`sidebar-search-toggle ${
                            searchOpen ? "active" : ""
                        }`}
                        onClick={() => {
                            if (searchOpen) {
                                setSearchOpen(false);
                                setDashboardSearch("");
                            } else {
                                setSearchOpen(true);
                            }
                        }}
                        title="Search dashboards"
                    >
                        <span>⌕</span>
                        <span>Search dashboards</span>
                    </button>

                    {searchOpen && (
                        <div className="sidebar-search-panel">
                            <input
                                autoFocus
                                type="text"
                                placeholder="Search dashboards..."
                                value={dashboardSearch}
                                onChange={(event) =>
                                    setDashboardSearch(event.target.value)
                                }
                            />

                            <div className="sidebar-search-results">
                                {!dashboardSearch.trim() ? (
                                    <p className="search-hint">
                                        Start typing to find a dashboard.
                                    </p>
                                ) : filteredDashboards.length > 0 ? (
                                    filteredDashboards.map((dashboard) => (
                                        <button
                                            key={dashboard.id}
                                            className="sidebar-search-result"
                                            onClick={() => {
                                                openDashboard(dashboard);
                                                setSearchOpen(false);
                                                setDashboardSearch("");
                                            }}
                                        >
                                            <span>▦</span>
                                            <span>{dashboard.name}</span>
                                        </button>
                                    ))
                                ) : (
                                    <p className="search-hint">
                                        No matching dashboards found.
                                    </p>
                                )}
                            </div>
                        </div>
                    )}
                </div>

                <div className="sidebar-label">WORKSPACE</div>

                <nav className="sidebar-nav">
                    {menuItems.map((item) => (
                        <button
                            key={item.name}
                            className={`nav-item ${
                                activePage === item.name ? "active" : ""
                            }`}
                            onClick={() => {
                                setActivePage(item.name);
                                setSelectedDashboard(null);
                                setShowShareModal(false);
                                setSearchOpen(false);
                                setDashboardSearch("");
                            }}
                        >
                            <span className="nav-icon">{item.icon}</span>
                            {item.name}
                        </button>
                    ))}
                </nav>

                <div className="sidebar-footer">
                    <span className="status-dot" />
                    System Online
                </div>
            </aside>

            <main className="main-area">
                <header className="topbar">
                    <div className="breadcrumb">
                        WorkPulse <span>/</span>{" "}
                        {activePage === "Dashboard"
                            ? selectedDashboard?.name || "Dashboard"
                            : activePage}
                    </div>

                    <button
                        type="button"
                        className="secondary-button"
                        onClick={handleLogout}
                    >
                        Log out
                    </button>
                </header>

                {activePage === "Dashboard Overview" &&
                    renderDashboardOverview()}

                {activePage === "Create Dashboard" &&
                    renderCreateDashboard()}

                {activePage === "Dashboard" &&
                    renderDashboard()}

                {activePage === "Panel Editor" &&
                    renderPanelEditor()}

                {activePage === "SQL Query Explorer" &&
                    <SQLQueryExplorer />}

                {activePage === "SQL Query History" &&
                    <SQLQueryHistoryPage />}

                {activePage === "Data Sources" &&
                    <DataSourcesPage />}

                {/* SETTINGS PAGE */}

                {activePage === "Settings" && (
                    <section className="page-container">
                        <div className="page-heading">
                            <div>
                                <span className="eyebrow">PREFERENCES</span>
                                <h1>Settings</h1>
                                <p>
                                    Manage your workspace preferences and appearance.
                                </p>
                            </div>
                        </div>

                        <div className="content-card">
                            <div className="section-heading">
                                <div>
                                    <h2>Appearance</h2>
                                    <p>
                                        Customize how WorkPulse looks across your workspace.
                                    </p>
                                </div>
                            </div>

                            <div className="theme-options">
                                <button
                                    className={`theme-option ${
                                        theme === "light" ? "selected" : ""
                                    }`}
                                    onClick={() => setTheme("light")}
                                >
                                    <span className="theme-icon">☀</span>
                                    <strong>Light</strong>
                                    <small>Bright appearance</small>
                                </button>

                                <button
                                    className={`theme-option ${
                                        theme === "dark" ? "selected" : ""
                                    }`}
                                    onClick={() => setTheme("dark")}
                                >
                                    <span className="theme-icon">☾</span>
                                    <strong>Dark</strong>
                                    <small>Dark appearance</small>
                                </button>

                                <button
                                    className={`theme-option ${
                                        theme === "system" ? "selected" : ""
                                    }`}
                                    onClick={() => setTheme("system")}
                                >
                                    <span className="theme-icon">⚙</span>
                                    <strong>System</strong>
                                    <small>Use device settings</small>
                                </button>
                            </div>
                        </div>
                    </section>
                )}
            </main>
        </div>
    );
}

export default App;
