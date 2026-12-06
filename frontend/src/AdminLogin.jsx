
import { useState } from "react";
import "./AdminLogin.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8080";

function AdminLogin({ onLogin }) {
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    async function handleLogin(event) {
        event.preventDefault();
        setLoading(true);
        setError("");

        try {
            const response = await fetch(`${API_URL}/api/auth/login`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({ email, password }),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Invalid email or password.");
            }

            if (!data.token) {
                throw new Error("Login response did not contain a token.");
            }

            onLogin(data.token);
        } catch (err) {
            setError(err.message || "Unable to log in.");
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="login-page">
            <form className="login-card" onSubmit={handleLogin}>
                <div className="login-brand-mark">W</div>

                <span className="eyebrow">WORKSPACE ADMINISTRATION</span>
                <h1>Welcome to WorkPulse</h1>
                <p>Sign in to manage your analytics workspace.</p>

                <label htmlFor="admin-email">Email address</label>
                <input
                    id="admin-email"
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="Enter admin email"
                    autoComplete="username"
                    required
                />

                <label htmlFor="admin-password">Password</label>
                <input
                    id="admin-password"
                    type="password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Enter password"
                    autoComplete="current-password"
                    required
                />

                {error && <div className="error-message">{error}</div>}

                <button
                    className="primary-button login-button"
                    type="submit"
                    disabled={loading}
                >
                    {loading ? "Signing in..." : "Sign In"}
                </button>

                <div className="login-footer">
                    Secure administrator access
                </div>
            </form>
        </div>
    );
}

export default AdminLogin;
