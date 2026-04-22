import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import { GoogleLogin } from "@react-oauth/google";
import { useAuth } from "../context/AuthContext";

const LoginPage: React.FC = () => {
  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });

  const [banData, setBanData] = useState<{
    message: string;
    reason: string;
    until: string | null;
  } | null>(null);

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setBanData(null);

    try {
      setLoading(true);
      const res = await axios.post(
        "http://localhost:5000/api/auth/login",
        formData
      );
      login(res.data.token, res.data.user);
      navigate("/");
    } catch (err: any) {
      const data = err.response?.data;
      if (data?.banned) {
        setBanData({
          message: data.message,
          reason: data.reason || "No reason provided",
          until: data.until || null,
        });
      } else {
        setError(data?.message || "Invalid credentials");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSuccess = async (credentialResponse: any) => {
    try {
      setLoading(true);
      const res = await axios.post(
        "http://localhost:5000/api/auth/google",
        {
          credential: credentialResponse.credential,
        }
      );
      login(res.data.token, res.data.user);
      navigate("/");
    } catch (err: any) {
      setError(err.response?.data?.message || "Google authentication failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0b1622] flex items-center justify-center px-4">
      <div className="w-full max-w-md bg-[#1e2d40] rounded-2xl shadow-2xl p-8">

        {/* HEADER */}
        <div className="flex flex-col items-center mb-6">
          <div className="w-14 h-14 rounded-full bg-[#243a55] flex items-center justify-center mb-3">
            <svg
              className="w-7 h-7 text-gray-200"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.5 20.25a7.5 7.5 0 0115 0"
              />
            </svg>
          </div>

          <h2 className="text-2xl font-bold text-white">
            Welcome back
          </h2>
        </div>

        {/* ERROR */}
        {error && (
          <div className="mb-4 bg-red-500/10 border border-red-500/30 text-red-400 text-sm rounded-lg p-3 text-center">
            {error}
          </div>
        )}

        {/* BAN MESSAGE */}
        {banData && (
          <div className="mb-4 bg-red-500/10 border border-red-500/30 rounded-lg p-4 text-center">
            <p className="text-red-400 font-semibold mb-1">
              {banData.message}
            </p>
            <p className="text-gray-300 text-sm">
              Reason: {banData.reason}
            </p>
            {banData.until && (
              <p className="text-gray-400 text-xs mt-1">
                Banned until:{" "}
                {new Date(banData.until).toLocaleDateString()}
              </p>
            )}
          </div>
        )}

        {/* FORM */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="email"
            name="email"
            required
            placeholder="Type your email here"
            value={formData.email}
            onChange={handleChange}
            className="w-full rounded-xl bg-[#162537] border border-[#2b405a] px-4 py-3 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#1e2d40]"
          />

          <input
            type="password"
            name="password"
            required
            placeholder="Type your password here"
            value={formData.password}
            onChange={handleChange}
            className="w-full rounded-xl bg-[#162537] border border-[#2b405a] px-4 py-3 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#1e2d40]"
          />

          <div className="text-right">
            <Link
              to="/forgot-password"
              className="text-sm text-[#8ab4f8] hover:underline"
            >
              Forgot password?
            </Link>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-full py-3 text-white font-semibold bg-gradient-to-r from-[#1e2d40] to-[#2f4b6a] hover:opacity-90 transition disabled:opacity-50"
          >
            {loading ? "Signing in..." : "Sign in"}
          </button>
        </form>

        {/* DIVIDER */}
        <div className="my-6 flex items-center gap-3">
          <div className="flex-1 h-px bg-[#2b405a]" />
          <span className="text-sm text-gray-300">OR</span>
          <div className="flex-1 h-px bg-[#2b405a]" />
        </div>

        {/* GOOGLE */}
        <div className="flex justify-center">
          <GoogleLogin
            onSuccess={handleGoogleSuccess}
            onError={() => setError("Google authentication failed")}
            theme="filled_black"
            shape="pill"
            size="large"
            text="signin_with"
          />
        </div>

        {/* FOOTER */}
        <p className="mt-6 text-center text-sm text-gray-300">
          Don&apos;t have an account?{" "}
          <Link
            to="/signup"
            className="text-[#8ab4f8] hover:underline"
          >
            Sign up
          </Link>
        </p>
      </div>
    </div>
  );
};

export default LoginPage;