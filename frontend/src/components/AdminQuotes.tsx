import React, { useState, useEffect, useRef, useCallback } from "react";
import axios from "axios";
import { Link } from "react-router-dom";
import {
  ShieldCheck, Search, X, Trash2, ThumbsUp, MessageSquare,
  Loader2, AlertTriangle, ChevronLeft, ChevronRight,
} from "lucide-react";
import Header from "./header";
import Footer from "./footer";

const API = "http://localhost:5000";

interface QuoteDoc {
  _id: string;
  quote: string;
  actor: string;
  quoteAvatar?: string | null;
  tags: string[];
  likedBy: { _id: string; firstName: string; lastName: string }[];
  comments: any[];
  createdAt: string;
}

/* ── Confirmation dialog ── */
const ConfirmDialog: React.FC<{
  quote: QuoteDoc;
  onConfirm: () => void;
  onCancel: () => void;
  loading: boolean;
}> = ({ quote, onConfirm, onCancel, loading }) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm animate-fadeIn">
    <div className="bg-white rounded-2xl shadow-xl border border-gray-100 w-full max-w-md mx-4 p-6">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 rounded-full bg-red-50 flex items-center justify-center flex-shrink-0">
          <AlertTriangle className="w-5 h-5 text-red-500" />
        </div>
        <h2 className="text-lg font-bold text-[#283d58]">Delete Quote?</h2>
      </div>
      <p className="text-sm text-gray-600 mb-2">This action is permanent and cannot be undone.</p>
      <p
        className="text-sm italic text-gray-500 border-l-2 border-gray-200 pl-3 mb-6 line-clamp-3"
        style={{ fontFamily: "'Playfair Display', serif" }}
      >
        "{quote.quote}"
      </p>
      <div className="flex gap-3 justify-end">
        <button
          onClick={onCancel}
          disabled={loading}
          className="px-4 py-2 rounded-xl text-sm font-semibold text-gray-600 border border-gray-200 hover:bg-gray-50 transition-colors disabled:opacity-50"
        >
          Cancel
        </button>
        <button
          onClick={onConfirm}
          disabled={loading}
          className="px-4 py-2 rounded-xl text-sm font-semibold bg-red-500 text-white hover:bg-red-600 transition-colors disabled:opacity-50 flex items-center gap-2"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
          Delete permanently
        </button>
      </div>
    </div>
  </div>
);

/* ══════════════════════════════════════════════════════
   AdminQuotes
══════════════════════════════════════════════════════ */
const AdminQuotes: React.FC = () => {
  const [quotes, setQuotes]           = useState<QuoteDoc[]>([]);
  const [loading, setLoading]         = useState(true);
  const [error, setError]             = useState<string | null>(null);
  const [search, setSearch]           = useState("");
  const [liveSearch, setLiveSearch]   = useState("");
  const [page, setPage]               = useState(1);
  const [totalPages, setTotalPages]   = useState(1);
  const [totalQuotes, setTotalQuotes] = useState(0);
  const [confirmTarget, setConfirmTarget] = useState<QuoteDoc | null>(null);
  const [deleting, setDeleting]       = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const LIMIT = 30;

  // ── Debounce search input ──────────────────────────
  const handleSearchChange = (val: string) => {
    setLiveSearch(val);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setSearch(val);
      setPage(1);
    }, 400);
  };

  // ── Fetch quotes ───────────────────────────────────
  const fetchQuotes = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await axios.get(`${API}/api/admin/quotes`, {
        params: { page, limit: LIMIT, search },
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
      });
      setQuotes(res.data.quotes || []);
      setTotalPages(res.data.totalPages || 1);
      setTotalQuotes(res.data.totalQuotes || 0);
    } catch (err: any) {
      setError(err.response?.data?.message || "Failed to load quotes.");
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => { fetchQuotes(); }, [fetchQuotes]);

  // ── Delete ─────────────────────────────────────────
  const handleDelete = async () => {
    if (!confirmTarget) return;
    setDeleting(true);
    try {
      await axios.delete(`${API}/api/admin/quotes/${confirmTarget._id}`, {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
      });
      setQuotes((prev) => prev.filter((q) => q._id !== confirmTarget._id));
      setTotalQuotes((prev) => prev - 1);
      setConfirmTarget(null);
    } catch (err: any) {
      alert(err.response?.data?.message || "Delete failed.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="min-h-screen bg-white">
      <Header />

      {/* ── Page header ── */}
      <div className="px-4 sm:px-8 lg:px-18 mt-8">
        <div className="flex items-center gap-3 mb-1">
          <h1
            className="text-2xl sm:text-4xl font-bold text-black"
            style={{ fontFamily: "'Playfair Display', serif" }}
          >
            Quotes Admin
          </h1>
          <span className="ml-2 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-700 border border-amber-200">
            ADMIN
          </span>
        </div>
        <p className="text-gray-500 text-sm ml-9 mb-6">
          Manage all quotes 
        </p>

        {/* ── Search bar ── */}
        <div className="relative max-w-xl mb-8">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search by quote text or author…"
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

        {/* ── Quotes list ── */}
        {!loading && !error && (
          <main className="flex flex-col lg:flex-row gap-8 lg:gap-16">
            <div className="w-full lg:w-3/4 space-y-0">
              {quotes.length === 0 ? (
                <p className="text-gray-400 italic py-16 text-center">No quotes found.</p>
              ) : (
                quotes.map((q) => (
                  <div
                    key={q._id}
                    className="flex items-start gap-4 border-b border-gray-200 py-6 hover:bg-gray-50
                               transition-colors px-2 rounded group"
                  >
                    {/* Avatar */}
                    <Link to={`/Quote/${q._id}`} className="flex-shrink-0">
                      {q.quoteAvatar ? (
                        <img
                          src={q.quoteAvatar}
                          alt={q.actor}
                          className="w-12 h-12 rounded-full object-cover mt-1"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[#283d58] to-[#4a6880]
                                        flex items-center justify-center mt-1">
                          <span className="text-white text-lg font-bold">{q.actor?.charAt(0)}</span>
                        </div>
                      )}
                    </Link>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <Link to={`/Quote/${q._id}`}>
                        <div className="mb-3">
                          <p className="text-sm font-semibold text-gray-900">{q.actor}</p>
                          <p className="text-xs text-gray-500">
                            Quotes · {new Date(q.createdAt).toLocaleDateString()}
                          </p>
                        </div>
                      </Link>

                      <p
                        className="text-[15px] leading-relaxed text-gray-900 mb-2"
                        style={{ fontFamily: "'Playfair Display', serif" }}
                      >
                        "{q.quote}"
                      </p>

                      {q.tags.length > 0 && (
                        <div className="text-xs text-left text-gray-400 mb-4">
                          tags:{" "}
                          {q.tags.map((tag, i) => (
                            <span key={i}>
                              <Link
                                to={`/Quotes/Topic/${tag.toLowerCase()}`}
                                className="text-[#0a66c2] hover:underline"
                              >
                                {tag}
                              </Link>
                              {i < q.tags.length - 1 && ", "}
                            </span>
                          ))}
                        </div>
                      )}

                      <hr className="border-gray-200 mb-3" />

                      {/* Actions row */}
                      <div className="flex items-center gap-1">
                        <span className="flex items-center gap-1.5 text-xs text-gray-400 px-3 py-2">
                          <ThumbsUp className="w-4 h-4" />
                          {q.likedBy?.length || 0} likes
                        </span>
                        <span className="flex items-center gap-1.5 text-xs text-gray-400 px-3 py-2">
                          <MessageSquare className="w-4 h-4" />
                          {q.comments?.length || 0} comments
                        </span>

                        {/* Delete button */}
                        <button
                          onClick={() => setConfirmTarget(q)}
                          className="ml-auto flex items-center gap-1.5 px-3 py-2 rounded text-xs font-semibold
                                     text-red-400 hover:bg-red-50 hover:text-red-600 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                          Delete
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}

              {/* ── Pagination ── */}
              {totalPages > 1 && (
                <div className="flex items-center justify-center gap-3 mt-12 pb-6">
                  <button
                    disabled={page === 1}
                    onClick={() => setPage((p) => p - 1)}
                    className="flex items-center gap-1 px-4 py-2 rounded-full text-sm font-bold
                               bg-[#283d58] text-white hover:opacity-90 disabled:bg-gray-200 disabled:text-gray-400
                               disabled:cursor-not-allowed transition-all"
                  >
                    <ChevronLeft className="w-4 h-4" /> Prev
                  </button>
                  <span className="text-sm font-semibold text-gray-500">
                    Page {page} of {totalPages}
                  </span>
                  <button
                    disabled={page === totalPages}
                    onClick={() => setPage((p) => p + 1)}
                    className="flex items-center gap-1 px-4 py-2 rounded-full text-sm font-bold
                               bg-[#283d58] text-white hover:opacity-90 disabled:bg-gray-200 disabled:text-gray-400
                               disabled:cursor-not-allowed transition-all"
                  >
                    Next <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            {/* ── Sidebar ── */}
            <aside className="w-full lg:w-1/4 space-y-4 text-[#283d58] pt-2">
              <div className="bg-amber-50 border border-amber-100 rounded-xl p-4">
                <p className="text-xs font-bold uppercase tracking-widest text-amber-600 mb-1">
                  Admin Panel
                </p>
                <p className="text-sm text-gray-600">
                  You can search and delete any quote. Deletions are permanent.
                </p>
              </div>
              
            </aside>
          </main>
        )}
      </div>

      <Footer />

      {/* ── Confirm dialog ── */}
      {confirmTarget && (
        <ConfirmDialog
          quote={confirmTarget}
          onConfirm={handleDelete}
          onCancel={() => !deleting && setConfirmTarget(null)}
          loading={deleting}
        />
      )}
    </div>
  );
};

export default AdminQuotes;
