import React, { useEffect, useState } from "react";
import axios from "axios";
import { Link, useLocation, useParams } from "react-router-dom";
import Header from "./header";
import Footer from "./footer";
import { ThumbsUp, MessageSquare, Trash2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import CommentSection from "./CommentSection";
import LikesModal from "./LikesModal";
import { socket } from "../socket";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:5000";

interface Quote {
  _id: string;
  quote: string;
  actor: string;
  quoteAvatar?: string;
  tags?: string[];
  likedBy?: {
    _id: string;
    firstName: string;
    lastName: string;
    avatar?: string;
  }[];
  comments?: {
    _id: string;
    userId: {
      _id: string;
      firstName: string;
      lastName: string;
      avatar?: string;
    };
    comment: string;
    createdAt: string;
    likes?: string[];
    replies?: {
      _id: string;
      userId: {
        _id: string;
        firstName: string;
        lastName: string;
        avatar?: string;
      };
      text: string;
      createdAt: string;
    }[];
  }[];
}

interface LocationState {
  quote?: Quote;
}

const QuoteDetail: React.FC = () => {
  const { user: currentUser, isAuthenticated } = useAuth();
  const DEFAULT_PUBLISHED = "September 2005";

  const { idQuote } = useParams<{ idQuote: string }>();
  const location = useLocation();
  const queryParams = new URLSearchParams(location.search);
  const targetCommentId = queryParams.get("commentId");
  const apiPrefix = queryParams.get("apiPrefix") || "quote";
  const routeState = location.state as LocationState | null;

  const [quote, setQuote] = useState<Quote | null>(routeState?.quote || null);
  const [explanation, setExplanation] = useState("");
  const [exploreQuotes, setExploreQuotes] = useState<Quote[]>([]);
  const [loading, setLoading] = useState(!routeState?.quote);
  const [exploreLoading, setExploreLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showComments, setShowComments] = useState(false);
    const [selectedLikers, setSelectedLikers] = useState<any[]>([]);
    const [isLikesModalOpen, setIsLikesModalOpen] = useState(false);
  const isLikedByMe = quote?.likedBy?.some(
    (user) => user._id === currentUser?._id
  );

  useEffect(() => {
    if (routeState?.quote) {
      setQuote(routeState.quote);
    }
  }, [routeState?.quote]);

  /* ================= FETCH QUOTE ================= */
  useEffect(() => {
    const fetchQuote = async () => {
      if (!idQuote) return;
      if (quote?._id === idQuote) return;

      setLoading(true);
      setError(null);

      try {
        const res = await axios.get(`${API_BASE_URL}/api/${apiPrefix}/${idQuote}`);
        setQuote(res.data);
      } catch (err) {
        setError("Quote not found.");
        setQuote(null);
      } finally {
        setLoading(false);
      }
    };

    fetchQuote();
  }, [idQuote]);

  /* ================= EXPLANATION ================= */
  useEffect(() => {
    const fetchExplanation = async () => {
      if (!quote?._id) return;
      if (apiPrefix !== "quote") return; // Explanation currently only supported for standard quotes

      try {
        const res = await axios.get(`${API_BASE_URL}/api/${apiPrefix}/${quote._id}`);
        const dbExplanation = res.data?.explanation;

        if (dbExplanation) {
          setExplanation(dbExplanation);
          return;
        }

        const aiRes = await axios.get(
          `${API_BASE_URL}/api/quote-explanation`,
          {
            params: {
              quote: quote.quote,
              author: quote.actor,
            },
          }
        );

        const explanationText = aiRes.data?.explanation?.trim() || "";
        setExplanation(explanationText);

        if (explanationText && apiPrefix === "quote") {
          await axios.patch(`${API_BASE_URL}/api/quote/${quote._id}`, {
            explanation: explanationText,
          });
        }
      } catch (err) {
        console.error(err);
        setExplanation("");
      }
    };

    fetchExplanation();
  }, [quote?._id]);

  useEffect(() => {
    if (targetCommentId) {
      setShowComments(true);
    }
  }, [targetCommentId]);

  /* ================= EXPLORE QUOTES ================= */
  useEffect(() => {
    const fetchExploreQuotes = async () => {
      if (!quote?._id) return;

      setExploreLoading(true);

      try {
        if (!quote.tags?.length) {
          const randomRes = await axios.get(
            `${API_BASE_URL}/api/quotes/sources/random?page=1&limit=20`
          );

          const randomQuotes = Array.isArray(randomRes.data)
            ? randomRes.data
            : randomRes.data?.quotes || [];

          setExploreQuotes(
            randomQuotes.filter((q: Quote) => q._id !== quote._id).slice(0, 10)
          );
          return;
        }

        const requests = quote.tags.slice(0, 4).map((tag) =>
          axios.get(
            `${API_BASE_URL}/api/quotes/topic/${encodeURIComponent(
              tag
            )}?page=1&limit=20`
          )
        );

        const responses = await Promise.all(requests);
        const allQuotes = responses.flatMap((r) =>
          Array.isArray(r.data) ? r.data : r.data?.quotes || []
        );

        const unique = new Map<string, Quote>();
        for (const q of allQuotes) {
          if (q._id !== quote._id && !unique.has(q._id)) {
            unique.set(q._id, q);
          }
          if (unique.size === 10) break;
        }

        setExploreQuotes([...unique.values()]);
      } catch (err) {
        console.error(err);
        setExploreQuotes([]);
      } finally {
        setExploreLoading(false);
      }
    };

    fetchExploreQuotes();
  }, [quote?._id, quote?.tags]);

  const handleLike = async () => {
    if (!idQuote) return;
    if (!isAuthenticated) {
      alert("Please login to like quotes!");
      return;
    }

    try {
      const response = await axios.post(`${API_BASE_URL}/api/${apiPrefix}/${idQuote}/toggle-like`, {}, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`
        }
      });

      if (response.data.likedBy) {
        setQuote(prev => prev ? { ...prev, likedBy: response.data.likedBy } : null);
      }
    } catch (err) {
      console.error("Error liking quote:", err);
    }
  };

  useEffect(() => {
    const handleQuoteLiked = (data: { quoteId: string; likedBy: any[] }) => {
      setQuote((prev) => 
        prev && prev._id === data.quoteId ? { ...prev, likedBy: data.likedBy } : prev
      );
      setExploreQuotes((prev) => 
        prev.map((q) => q._id === data.quoteId ? { ...q, likedBy: data.likedBy } : q)
      );
    };

    socket.on("quote-liked", handleQuoteLiked);

    return () => {
      socket.off("quote-liked", handleQuoteLiked);
    };
  }, []);

  /* ================= RENDER ================= */
  return (
    <div className="min-h-screen bg-[#f8fafc]">
      <Header />

      <main className="max-w-[96rem] mx-auto px-4 py-10">
        {loading ? (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-8 text-gray-500">
            Loading quote details...
          </div>
        ) : error ? (
          <div className="bg-white rounded-2xl border border-red-100 shadow-sm p-8">
            <h2 className="text-2xl font-bold text-[#283d58] mb-2">
              Something went wrong
            </h2>
            <p className="text-gray-600 mb-5">{error}</p>
            <Link
              to="/Quotes"
              className="inline-flex px-5 py-2 rounded-full bg-[#283d58] text-white text-sm font-bold hover:opacity-90 transition"
            >
              Back to Quotes
            </Link>
          </div>
        ) : quote ? (
          <>
            {/* ================= TOP SECTION ================= */}
            <section className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
              {/* ========== SIDEBAR ========== */}
              <aside className="lg:col-span-1 space-y-4">
                <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
                  <p className="text-sm text-gray-500 mb-4">Author</p>
                  <div className="flex items-center gap-4">
                    {quote.quoteAvatar?<img
                      src={quote.quoteAvatar}
                      alt={quote.actor}
                      className="w-14 h-14 rounded-full object-cover border border-gray-100"
                    />:<div className="w-28">
                      </div>}
                    <div>
                      <p className="font-bold text-[#283d58]">
                        {quote.actor || "Unknown"}
                      </p>
                      <Link
                        to={`/author/${quote.actor}`}
                            className="text-xs text-[#4a3fa0] hover:text-[#1e2d40] font-semibold"
                      >
                        View author profile
                      </Link>
                    </div>
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
                      <h2 className="text-[#1e2d40] text-m"><p
                        className="hover:underline cursor-pointer"
                        onClick={(ev) => {
                          ev.preventDefault();
                          ev.stopPropagation();
                          setSelectedLikers(quote.likedBy || []);
                          setIsLikesModalOpen(true);
                        }}
                      >
                        likes
                      </p></h2>
                      <div className="flex items-center mt-4">

                        {/* Like button */}
                        <div className="flex items-center gap-3">

                          <button
                            onClick={handleLike}
                            className={`group relative flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold  overflow-hidden
      ${isLikedByMe
                                ? "bg-[#1e2d40] text-white "
                                : "bg-white border border-[#1e2d40] text-[#1e2d40] hover:bg-[#1e2d40] hover:text-white "
                              }`}
                          >
                            <ThumbsUp className="w-4 h-4" />
                              like
                            
                          </button>

                        </div>

                        {/* 👇 likes count pushed to far right */}
                        <div className="ml-auto flex items-center justify-center min-w-[42px] h-9 px-3 rounded-full bg-gray-100 text-[#1e2d40] font-bold text-sm shadow-inner">
                          {quote.likedBy?.length || 0}
                        </div>
                      </div>
            </div>
                    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">

                      {/* Header */}
                      <div className="">
                        <h2 className="text-[#1e2d40] text-base  font-bold">
                          Comments
                        </h2>
                      </div>

                      {/* Button + count row */}
                      <div className="flex items-center">

                        {/* button */}
                        <button
                          onClick={() => setShowComments(true)}
                          className={`group relative flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold transition-all duration-300 active:scale-95 overflow-hidden
        ${showComments
                            ? "bg-[#1e2d40] text-white "
                            : "bg-white border border-[#1e2d40] text-[#1e2d40] hover:bg-gray-50"
                            }`}
                        >
                          <MessageSquare className="w-4 h-4" />

                          <span>
                            Comments
                          </span>
                        </button>

                        {/* 👇 pushed to far right */}
                        <div className="ml-auto flex items-center justify-center min-w-[42px] h-9 px-3 rounded-full bg-gray-100 text-[#1e2d40] font-bold text-sm shadow-inner">
                          {quote.comments?.length || 0}
                        </div>

                      </div>

                      {/* Comments Section */}
                      {showComments && (
                        <div className="mt-8 border-t pt-6 relative">

                          {/* ❌ CLOSE BUTTON */}
                          <button
                            onClick={() => setShowComments(false)}
                            className="absolute top-2 right-2 text-gray-400 hover:text-gray-700 text-xl font-bold"
                          >
                            ×
                          </button>

                          <CommentSection
                            apiPrefix={apiPrefix}
                            quoteId={quote._id}
                            initialComments={quote.comments || []}
                            highlightedCommentId={targetCommentId || undefined}
                            onUpdate={(updatedComments) => {
                              setQuote(prev =>
                                prev ? { ...prev, comments: updatedComments } : null
                              );
                            }}
                          />
                        </div>
                      )}
                    </div>

                {!explanation && (
                  <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
                    <p className="text-sm text-gray-500">Published</p>
                    <p className="text-xl font-bold text-[#283d58] mt-1">
                      {DEFAULT_PUBLISHED}
                    </p>
                  </div>
                )}

                <Link
                  to="/Quotes"
                  className="w-full inline-flex justify-center px-5 py-3 rounded-xl border border-gray-200 text-[#283d58] font-semibold text-sm hover:border-[#283d58] hover:shadow-sm transition"
                >
                  Browse More Quotes
                </Link>

                {currentUser?.role === "admin" && (
                  <button
                    onClick={async () => {
                      if (!window.confirm("Are you sure you want to permanently delete this quote?")) return;
                      try {
                        await axios.delete(`${API_BASE_URL}/api/admin/quotes/${quote._id}`, { 
                          headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
                        });
                        window.location.href = "/Quotes";
                      } catch (err: any) {
                        alert(err.response?.data?.message || "Failed to delete quote");
                      }
                    }}
                    className="w-full mt-3 inline-flex justify-center items-center gap-2 px-5 py-3 rounded-xl border border-red-200 bg-red-50 text-red-500 font-semibold text-sm hover:bg-red-100 transition"
                  >
                    <Trash2 className="w-4 h-4" />
                    Delete Quote 
                  </button>
                )}
              </aside>

              {/* ========== MAIN CONTENT ========== */}
              <article className="lg:col-span-2 bg-white rounded-2xl border border-gray-100 shadow-sm p-8 md:p-10">
                <p className="text-xs uppercase tracking-[2px] text-gray-400 font-semibold mb-4">
                  Quote Detail
                </p>

                <p
                  className="text-2xl md:text-3xl leading-relaxed text-[#1f2f45] font-semibold"
                  style={{ fontFamily: "'Playfair Display', serif" }}
                >
                  “{quote.quote}”
                </p>

                <div className="mt-6 flex items-center gap-3">
                  <div className="w-10 h-[2px] bg-[#b02060]" />
                  <Link
                    to={`/author/${quote.actor}`}
                        className="text-[#283d90] font-semibold hover:text-[#1e2d40] transition-colors"
                  >
                    — {quote.actor || "Unknown"}
                  </Link>
                </div>

                <div className="mt-8 rounded-xl bg-[#f8fafc] border border-gray-100 p-5">
                  <p className="text-xs uppercase tracking-[1.5px] text-gray-400 font-bold mb-2">
                    Explanation
                  </p>

                  {explanation ? (
                    <p className="text-gray-700 leading-relaxed">
                      {explanation}
                    </p>
                  ) : (
                    <p className="text-gray-600">
                      <span className="font-semibold text-[#283d58]">
                        Published:
                      </span>{" "}
                      {DEFAULT_PUBLISHED}
                    </p>
                  )}
                </div>

                {quote.tags && quote.tags.length > 0 && (
                  <div className="mt-8">
                    <p className="text-xs uppercase tracking-[1.5px] text-gray-400 font-bold mb-3">
                      Tags
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {quote.tags.map((tag) => (
                        <Link
                          key={tag}
                          to={`/Quotes/Topic/${tag
                            .toLowerCase()
                            .replace(/\s+/g, "-")}`}
                          className="text-xs px-3 py-1.5 rounded-full bg-gray-100 text-[#283d58] font-semibold hover:bg-[#283d58] hover:text-white transition"
                        >
                          #{tag}
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </article>
            </section>

            {/* ================= EXPLORE ================= */}
            <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 md:p-8">
              <div className="flex items-center justify-between mb-6">
                <h2
                  className="text-3xl font-bold"
                  style={{
                    fontFamily: "'Dancing Script', cursive",
                    color: "#283d58",
                  }}
                >
                  Quotes to explore
                </h2>
                <Link
                  to="/Quotes"
                      className="text-sm font-semibold text-[#4a3fa0] hover:text-[#1e2d40] transition-colors"
                >
                  View all →
                </Link>
              </div>

              {exploreLoading ? (
                <p className="text-gray-500">Loading related quotes...</p>
              ) : exploreQuotes.length === 0 ? (
                <p className="text-gray-400 italic">
                  No related quotes found.
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {exploreQuotes.map((item) => (
                    <Link
                      key={item._id}
                      to={`/Quote/${item._id}`}
                      state={{ quote: item }}
                      className="block rounded-xl border border-gray-100 bg-[#f8fafc] p-5 hover:shadow-sm hover:border-gray-200 transition-all"
                    >
                      <p className="text-[#1f2f45] leading-relaxed font-medium line-clamp-3">
                        “{item.quote}”
                      </p>
                      <p className="mt-3 text-sm font-semibold text-[#283d58] truncate">
                        — {item.actor}
                      </p>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          </>
        ) : null}
      </main>

      <Footer />
      <LikesModal
        isOpen={isLikesModalOpen}
        onClose={() => setIsLikesModalOpen(false)}
        likers={selectedLikers}
      />
      
    </div>
  );
};

export default QuoteDetail;