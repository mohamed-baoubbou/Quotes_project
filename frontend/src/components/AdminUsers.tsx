import React, { useState, useEffect, useRef, useCallback } from "react";
import axios from "axios";
import { Link } from "react-router-dom";
import {
  ShieldCheck, Search, X, Ban, CheckCircle2, Loader2,
  AlertTriangle, ChevronLeft, ChevronRight, Users, Calendar,
  UserCircle, Flag
} from "lucide-react";
import Header from "./header";
import Footer from "./footer";

const API = "http://localhost:5000";

interface BanInfo {
  isBanned: boolean;
  reason?: string | null;
  until?: string | null;
  bannedAt?: string | null;
}

interface ReportHistoryItem {
  reporterId?: string;
  reason: string;
  details: string;
  timestamp: string;
}

interface AdminUser {
  _id: string;
  firstName: string;
  lastName: string;
  email: string;
  avatar?: string;
  bio?: string;
  role: string;
  ban?: BanInfo;
  reports?: {
    totalReports: number;
    history: ReportHistoryItem[];
  };
  createdAt: string;
}

/* ── Ban Modal ──────────────────────────────────────── */
const BanModal: React.FC<{
  user: AdminUser;
  onBan: (reason: string, until: string | null) => void;
  onClose: () => void;
  loading: boolean;
}> = ({ user, onBan, onClose, loading }) => {
  const [reason, setReason]       = useState("");
  const [banType, setBanType]     = useState<"permanent" | "temporary">("permanent");
  const [untilDate, setUntilDate] = useState("");

  const minDate = new Date();
  minDate.setDate(minDate.getDate() + 1);
  const minDateStr = minDate.toISOString().split("T")[0];

  const handleSubmit = () => {
    if (!reason.trim()) { alert("Please provide a reason."); return; }
    if (banType === "temporary" && !untilDate) { alert("Please select an expiry date."); return; }
    onBan(reason.trim(), banType === "temporary" ? new Date(untilDate).toISOString() : null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white rounded-2xl shadow-xl border border-gray-100 w-full max-w-md mx-4 p-6">
        {/* Header */}
        <div className="flex items-center gap-3 mb-5">
          <div className="w-10 h-10 rounded-full bg-red-50 flex items-center justify-center flex-shrink-0">
            <Ban className="w-5 h-5 text-red-500" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-[#283d58]">Ban User</h2>
            <p className="text-xs text-gray-400">{user.firstName} {user.lastName} · {user.email}</p>
          </div>
        </div>

        {/* Reason */}
        <label className="block text-sm font-semibold text-gray-700 mb-1">
          Reason <span className="text-red-400">*</span>
        </label>
        <textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          rows={3}
          placeholder="Why is this user being banned?"
          className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm text-gray-700
                     outline-none focus:border-[#283d58] resize-none transition-colors mb-4"
        />

        {/* Ban type */}
        <label className="block text-sm font-semibold text-gray-700 mb-2">Ban duration</label>
        <div className="flex gap-3 mb-4">
          {(["permanent", "temporary"] as const).map((type) => (
            <button
              key={type}
              onClick={() => setBanType(type)}
              className={`flex-1 py-2.5 rounded-xl text-sm font-semibold border transition-all duration-200 capitalize ${
                banType === type
                  ? "bg-[#283d58] text-white border-[#283d58]"
                  : "bg-white text-gray-600 border-gray-200 hover:border-[#283d58]"
              }`}
            >
              {type}
            </button>
          ))}
        </div>

        {banType === "temporary" && (
          <div className="mb-4">
            <label className="block text-sm font-semibold text-gray-700 mb-1 flex items-center gap-1.5">
              <Calendar className="w-4 h-4" /> Ban until
            </label>
            <input
              type="date"
              min={minDateStr}
              value={untilDate}
              onChange={(e) => setUntilDate(e.target.value)}
              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm text-gray-700
                         outline-none focus:border-[#283d58] transition-colors"
            />
          </div>
        )}

        <div className="flex gap-3 justify-end mt-2">
          <button
            onClick={onClose}
            disabled={loading}
            className="px-4 py-2 rounded-xl text-sm font-semibold text-gray-600 border border-gray-200
                       hover:bg-gray-50 transition-colors disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={loading}
            className="px-4 py-2 rounded-xl text-sm font-semibold bg-red-500 text-white
                       hover:bg-red-600 transition-colors disabled:opacity-50 flex items-center gap-2"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Ban className="w-4 h-4" />}
            {banType === "permanent" ? "Ban permanently" : "Ban temporarily"}
          </button>
        </div>
      </div>
    </div>
  );
};

/* ── Reports History Modal ──────────────────────────────── */
const ReportsHistoryModal: React.FC<{
  user: AdminUser;
  onClose: () => void;
}> = ({ user, onClose }) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white rounded-2xl shadow-xl border border-gray-100 w-full max-w-xl mx-4 flex flex-col max-h-[80vh]">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-amber-50 flex items-center justify-center flex-shrink-0">
              <Flag className="w-5 h-5 text-amber-500" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#283d58]">Report History</h2>
              <p className="text-xs text-gray-400">
                {user.firstName} {user.lastName} · {user.reports?.totalReports || 0} total reports
              </p>
            </div>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition p-1 rounded-full hover:bg-gray-50">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4 custom-scrollbar">
          {!user.reports?.history || user.reports.history.length === 0 ? (
            <div className="text-center py-10 text-gray-400 italic">No detailed report history available.</div>
          ) : (
            user.reports.history.slice().reverse().map((report, idx) => (
              <div key={idx} className="bg-gray-50 rounded-xl p-4 border border-gray-100 relative group transition-all hover:bg-white hover:shadow-sm">
                <div className="flex justify-between items-start mb-2">
                  <span className="px-2 py-0.5 bg-amber-100 text-amber-700 text-[10px] font-bold rounded-full uppercase tracking-wider">
                    {report.reason}
                  </span>
                  <span className="text-[10px] text-gray-400 font-medium">
                    {new Date(report.timestamp).toLocaleDateString()} · {new Date(report.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                {report.details && (
                  <p className="text-sm text-gray-700 leading-relaxed mt-2 whitespace-pre-wrap">{report.details}</p>
                )}
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-gray-50/50 border-t border-gray-100 flex justify-end">
          <button
            onClick={onClose}
            className="px-6 py-2 rounded-xl text-sm font-bold bg-[#283d58] text-white hover:bg-[#1f2f45] transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

/* ══════════════════════════════════════════════════════
   AdminUsers
══════════════════════════════════════════════════════ */
const AdminUsers: React.FC = () => {
  const [users, setUsers]           = useState<AdminUser[]>([]);
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState<string | null>(null);
  const [search, setSearch]         = useState("");
  const [liveSearch, setLiveSearch] = useState("");
  const [page, setPage]             = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalUsers, setTotalUsers] = useState(0);
  const [banTarget, setBanTarget]   = useState<AdminUser | null>(null);
  const [reportHistoryTarget, setReportHistoryTarget] = useState<AdminUser | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null); // userId
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const LIMIT = 25;

  // ── Debounce search ────────────────────────────────
  const handleSearchChange = (val: string) => {
    setLiveSearch(val);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setSearch(val);
      setPage(1);
    }, 400);
  };

  // ── Fetch users ────────────────────────────────────
  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await axios.get(`${API}/api/admin/users`, {
        params: { page, limit: LIMIT, search },
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
      });
      setUsers(res.data.users || []);
      setTotalPages(res.data.totalPages || 1);
      setTotalUsers(res.data.totalUsers || 0);
    } catch (err: any) {
      setError(err.response?.data?.message || "Failed to load users.");
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => { fetchUsers(); }, [fetchUsers]);

  // ── Ban ────────────────────────────────────────────
  const handleBan = async (userId: string, reason: string, until: string | null) => {
    setActionLoading(userId);
    try {
      const res = await axios.post(
        `${API}/api/admin/users/${userId}/ban`,
        { reason, until },
        { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } }
      );
      setUsers((prev) =>
        prev.map((u) => u._id === userId ? { ...u, ban: res.data.ban } : u)
      );
      setBanTarget(null);
    } catch (err: any) {
      alert(err.response?.data?.message || "Ban failed.");
    } finally {
      setActionLoading(null);
    }
  };

  // ── Unban ──────────────────────────────────────────
  const handleUnban = async (userId: string) => {
    if (!confirm("Lift the ban on this user?")) return;
    setActionLoading(userId);
    try {
      await axios.post(
        `${API}/api/admin/users/${userId}/unban`,
        {},
        { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } }
      );
      setUsers((prev) =>
        prev.map((u) =>
          u._id === userId
            ? { ...u, ban: { isBanned: false, reason: null, until: null, bannedAt: null } }
            : u
        )
      );
    } catch (err: any) {
      alert(err.response?.data?.message || "Unban failed.");
    } finally {
      setActionLoading(null);
    }
  };

  // ── Ban status helper ──────────────────────────────
  const isBanned = (u: AdminUser) => {
    if (!u.ban?.isBanned) return false;
    if (u.ban.until && new Date(u.ban.until) < new Date()) return false; // expired
    return true;
  };

  return (
    <div className="min-h-screen bg-white">
      <Header />

      <div className="max-w-[90rem] mx-auto px-6 py-10">
        {/* ── Page title ── */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-1">
            <ShieldCheck className="w-6 h-6 text-amber-500" />
            <h1
              className="text-2xl sm:text-4xl font-bold text-black"
              style={{ fontFamily: "'Playfair Display', serif" }}
            >
              Users Admin
            </h1>
            <span className="ml-2 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-700 border border-amber-200">
              ADMIN
            </span>
          </div>
          <p className="text-gray-500 text-sm ml-9">
            Manage all registered users. {totalUsers > 0 && `${totalUsers} total.`}
          </p>
        </div>

        {/* ── Search bar ── */}
        <div className="relative max-w-xl mb-8">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search by name or email…"
            value={liveSearch}
            onChange={(e) => handleSearchChange(e.target.value)}
            className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-gray-200 bg-white text-gray-700
                       text-sm outline-none focus:border-[#283d58] transition-colors"
          />
          {liveSearch && (
            <button
              onClick={() => { setLiveSearch(""); setSearch(""); setPage(1); }}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* ── States ── */}
        {loading && (
          <div className="flex justify-center items-center py-32">
            <Loader2 className="w-8 h-8 animate-spin text-[#283d58]" />
          </div>
        )}
        {!loading && error && (
          <div className="flex flex-col items-center gap-3 py-24 text-red-400">
            <AlertTriangle className="w-10 h-10" />
            <p className="text-sm font-medium">{error}</p>
          </div>
        )}

        {/* ── User grid ── */}
        {!loading && !error && (
          <>
            {users.length === 0 ? (
              <div className="flex flex-col items-center gap-3 py-24 text-gray-300">
                <Users className="w-12 h-12" />
                <p className="italic">No users found.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                {users.map((u) => {
                  const banned = isBanned(u);
                  const pending = actionLoading === u._id;

                  return (
                    <article
                      key={u._id}
                      className={`rounded-2xl border transition-all duration-300 p-5 flex flex-col gap-3
                        ${banned
                          ? "bg-red-50 border-red-100"
                          : "bg-gray-50 border-transparent hover:border-gray-200 hover:bg-white hover:shadow-md"
                        }`}
                    >
                      {/* ── Avatar + name ── */}
                      <Link to={`/user/show/${u._id}`} className="flex items-center gap-3">
                        {u.avatar ? (
                          <img
                            src={u.avatar}
                            alt={`${u.firstName} ${u.lastName}`}
                            className="w-12 h-12 rounded-full object-cover border-2 border-white shadow flex-shrink-0"
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[#283d58] to-[#4a6880]
                                          flex items-center justify-center flex-shrink-0">
                            <img src="/public/profile.png" alt=""  className="rounded-full"/>
                          </div>
                        )}
                        <div className="overflow-hidden">
                          <p className="font-bold text-[#283d58] truncate leading-tight">
                            {u.firstName} {u.lastName}
                          </p>
                          <p className="text-xs text-gray-500 truncate">{u.email}</p>
                        </div>
                      </Link>

                      {/* ── Bio ── */}
                      {u.bio && u.bio.trim() && (
                        <p className="text-xs text-gray-400 line-clamp-2">{u.bio}</p>
                      )}

                      {/* ── Badges ── */}
                      <div className="flex flex-wrap gap-1.5">
                        {/* Role badge */}
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                            u.role === "admin"
                              ? "bg-amber-100 text-amber-700 border border-amber-200"
                              : "bg-gray-100 text-gray-500 border border-gray-200"
                          }`}
                        >
                          {u.role}
                        </span>

                        {/* Ban badge */}
                        {banned && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider
                                           bg-red-100 text-red-600 border border-red-200 flex items-center gap-1">
                            <Ban className="w-2.5 h-2.5" />
                            {u.ban?.until ? "Temp Ban" : "Banned"}
                          </span>
                        )}

                        {/* Reports badge */}
                        {(u.reports?.totalReports || 0) > 0 && (
                          <button 
                            onClick={() => setReportHistoryTarget(u)}
                            className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider
                                             bg-amber-100 text-amber-700 border border-amber-200 flex items-center gap-1 hover:bg-amber-200 transition-colors"
                          >
                            <Flag className="w-2.5 h-2.5" />
                            {u.reports?.totalReports} Reports
                          </button>
                        )}
                      </div>

                      {/* ── Ban info (if banned) ── */}
                      {banned && (
                        <div className="bg-red-50 border border-red-100 rounded-xl px-3 py-2 text-xs text-red-500 space-y-0.5">
                          <p><span className="font-semibold">Reason:</span> {u.ban?.reason || "—"}</p>
                          {u.ban?.until && (
                            <p>
                              <span className="font-semibold">Until:</span>{" "}
                              {new Date(u.ban.until).toLocaleDateString()}
                            </p>
                          )}
                          {!u.ban?.until && (
                            <p className="font-semibold">Permanent ban</p>
                          )}
                        </div>
                      )}

                      {/* ── Member since ── */}
                      <p className="text-[11px] text-gray-400">
                        Member since {new Date(u.createdAt).toLocaleDateString()}
                      </p>

                      {/* ── Action button ── */}
                      {u.role !== "admin" && (
                        banned ? (
                          <button
                            onClick={() => handleUnban(u._id)}
                            disabled={pending}
                            className="mt-auto w-full flex items-center justify-center gap-2 py-2.5 rounded-xl
                                       font-semibold text-sm transition-all duration-300
                                       bg-green-500 text-white hover:bg-green-600
                                       disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            {pending
                              ? <Loader2 className="w-4 h-4 animate-spin" />
                              : <CheckCircle2 className="w-4 h-4" />
                            }
                            Unban
                          </button>
                        ) : (
                          <button
                            onClick={() => setBanTarget(u)}
                            disabled={pending}
                            className="mt-auto w-full flex items-center justify-center gap-2 py-2.5 rounded-xl
                                       font-semibold text-sm transition-all duration-300
                                       bg-gray-100 text-gray-600 hover:bg-red-50 hover:text-red-500
                                       disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            {pending
                              ? <Loader2 className="w-4 h-4 animate-spin" />
                              : <Ban className="w-4 h-4" />
                            }
                            Ban
                          </button>
                        )
                      )}
                    </article>
                  );
                })}
              </div>
            )}

            {/* ── Pagination ── */}
            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-4 mt-12">
                <button
                  disabled={page === 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl border border-gray-200
                             text-[#283d58] font-semibold text-sm hover:bg-gray-50 transition-colors
                             disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="w-4 h-4" /> Previous
                </button>
                <div className="text-sm font-semibold text-gray-500">
                  Page {page} of {totalPages}
                </div>
                <button
                  disabled={page === totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl border border-gray-200
                             text-[#283d58] font-semibold text-sm hover:bg-gray-50 transition-colors
                             disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Next <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </>
        )}
      </div>

      <Footer />

      {/* ── Ban modal ── */}
      {banTarget && (
        <BanModal
          user={banTarget}
          onBan={(reason, until) => handleBan(banTarget._id, reason, until)}
          onClose={() => !actionLoading && setBanTarget(null)}
          loading={!!actionLoading}
        />
      )}

      {/* ── Reports History Modal ── */}
      {reportHistoryTarget && (
        <ReportsHistoryModal
          user={reportHistoryTarget}
          onClose={() => setReportHistoryTarget(null)}
        />
      )}
    </div>
  );
};

export default AdminUsers;
