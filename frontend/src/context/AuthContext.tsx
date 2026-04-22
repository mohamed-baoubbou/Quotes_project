import React, { createContext, useContext, useState, useEffect } from "react";
import axios from "axios";
import { socket } from "../socket";

interface BanInfo {
  isBanned: boolean;
  reason?: string | null;
  until?: string | null;
}

interface User {
  _id: string;
  firstName: string;
  lastName: string;
  email: string;
  avatar?: string;
  following?: string[];
  role?: string;
  ban?: BanInfo;
}

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isBanned: boolean;
  banInfo: BanInfo | null;
  login: (token: string, userData: User) => void;
  logout: () => void;
  updateUser: (userData: User) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser]                       = useState<User | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [isBanned, setIsBanned]               = useState(false);
  const [banInfo, setBanInfo]                 = useState<BanInfo | null>(null);

  // ── Helper: clear all auth state ──────────────────────────
  const clearAuth = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setUser(null);
    setIsAuthenticated(false);
    delete axios.defaults.headers.common["Authorization"];
  };

  // ── Boot: fetch fresh user from DB ────────────────────────
  useEffect(() => {
    const token      = localStorage.getItem("token");
    const storedUser = localStorage.getItem("user");

    if (!token) return;

    axios.defaults.headers.common["Authorization"] = `Bearer ${token}`;

    axios
      .get("http://localhost:5000/api/auth/me")
      .then((res) => {
        const freshUser: User = res.data;

        // Ban check — authMiddleware may return 200 with ban embedded
        if (freshUser.ban?.isBanned) {
          const until = freshUser.ban.until;
          const isExpired = until && new Date(until) < new Date();
          if (!isExpired) {
            setBanInfo(freshUser.ban);
            setIsBanned(true);
            setUser(freshUser);
            setIsAuthenticated(false);
            return;
          }
        }

        localStorage.setItem("user", JSON.stringify(freshUser));
        setUser(freshUser);
        setIsAuthenticated(true);
        setIsBanned(false);
        setBanInfo(null);
      })
      .catch((err) => {
        // 403 with banned:true → ban middleware blocked us
        if (err.response?.status === 403 && err.response.data?.banned) {
          const { reason, until } = err.response.data;
          setBanInfo({ isBanned: true, reason, until: until ?? null });
          setIsBanned(true);
          if (storedUser) {
            try { setUser(JSON.parse(storedUser)); } catch {}
          }
          return;
        }
        // Fallback for network errors
        if (storedUser) {
          try {
            setUser(JSON.parse(storedUser));
            setIsAuthenticated(true);
          } catch {
            clearAuth();
          }
        } else {
          clearAuth();
        }
      });
  }, []);

  // ── Real-time ban via socket ───────────────────────────────
  useEffect(() => {
    const handleBanned = (data: { ban: BanInfo }) => {
      setBanInfo(data.ban);
      setIsBanned(true);
      setIsAuthenticated(false);
      setUser((prev) => (prev ? { ...prev, ban: data.ban } : prev));
      // Kill the session
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      delete axios.defaults.headers.common["Authorization"];
    };

    socket.on("user-banned", handleBanned);
    return () => { socket.off("user-banned", handleBanned); };
  }, []);

  const login = (token: string, userData: User) => {
    localStorage.setItem("token", token);
    localStorage.setItem("user", JSON.stringify(userData));
    setUser(userData);
    setIsAuthenticated(true);
    setIsBanned(false);
    setBanInfo(null);
    axios.defaults.headers.common["Authorization"] = `Bearer ${token}`;
  };

  const logout = () => {
    clearAuth();
    setIsBanned(false);
    setBanInfo(null);
  };

  const updateUser = (userData: User) => {
    localStorage.setItem("user", JSON.stringify(userData));
    setUser(userData);
  };

  return (
    <AuthContext.Provider value={{ user, isAuthenticated, isBanned, banInfo, login, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
