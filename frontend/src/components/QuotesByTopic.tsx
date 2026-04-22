import React, { useState, useEffect } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import axios from "axios";
import Header from "./header";
import Footer from "./footer";
import { Link } from "react-router-dom";
import { MessageSquare, ThumbsUp } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import CommentSection from "./CommentSection";
import LikesModal from "./LikesModal";
import { socket } from "../socket";


interface Quote {
  _id: string;
  quote: string;
  actor: string;
  quoteAvatar: string;
  tags: string[];
  likedBy: {
    _id: string;
    firstName: string;
    lastName: string;
    avatar?: string;
  }[];
  comments: {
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

const QuotesByTopic: React.FC = () => {
  const { user: currentUser, isAuthenticated } = useAuth();
  const { name_topic } = useParams<{ name_topic: string }>();
  const formattedTopic = name_topic ? name_topic.replace(/-/g, ' ') : '';

  const [searchParams, setSearchParams] = useSearchParams();
  const page = parseInt(searchParams.get("page") || "1");
  const limit = 30;

  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [activeCommentId, setActiveCommentId] = useState<string | null>(null);
  const [totalQuotes, setTotalQuotes] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedLikers, setSelectedLikers] = useState<any[]>([]);
  const [isLikesModalOpen, setIsLikesModalOpen] = useState(false);

  useEffect(() => {
    // hooks are not conditional, always the same
    const fetchQuotes = async () => {
      try {
        setLoading(true);
        setError(null);

        if (!name_topic) {
          setQuotes([]);
          return;
        }

        const response = await axios.get(
          `http://localhost:5000/api/quotes/topic/${name_topic}?page=${page}&limit=${limit}`
        );
        
        if (Array.isArray(response.data)) {
          // Fallback for old API response
          const allQuotes = response.data;
          const start = (page - 1) * limit;
          setQuotes(allQuotes.slice(start, start + limit));
          setTotalQuotes(allQuotes.length);
          setTotalPages(Math.ceil(allQuotes.length / limit) || 1);
        } else {
          // New paginated API response
          setQuotes(response.data.quotes || []);
          setTotalQuotes(response.data.totalQuotes || 0);
          setTotalPages(response.data.totalPages || 1);
        }
      } catch (err: any) {
        setError(err.message || "Error fetching quotes");
      } finally {
        setLoading(false);
      }
    };

    fetchQuotes();
  }, [name_topic, page]);

  const handleLike = async (quoteId: string) => {
    if (!isAuthenticated) {
      alert("Please login to like quotes!");
      return;
    }

    try {
      const response = await axios.post(`http://localhost:5000/api/quote/${quoteId}/toggle-like`, {}, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`
        }
      });

      if (response.data.likedBy) {
        setQuotes(prevQuotes => prevQuotes.map(q => 
          q._id === quoteId ? { ...q, likedBy: response.data.likedBy } : q
        ));
      }
    } catch (err) {
      console.error("Error liking quote:", err);
    }
  };

  useEffect(() => {
    const handleQuoteLiked = (data: { quoteId: string; likedBy: any[] }) => {
      setQuotes((prev) => 
        prev.map((q) => 
          q._id === data.quoteId ? { ...q, likedBy: data.likedBy } : q
        )
      );
    };

    socket.on("quote-liked", handleQuoteLiked);

    return () => {
      socket.off("quote-liked", handleQuoteLiked);
    };
  }, []);

  const getPagination = () => {
    const pages: (number | string)[] = [];
    const delta = 2;

    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
      return pages;
    }

    pages.push(1, 2);
    const start = Math.max(3, page - delta);
    const end = Math.min(totalPages - 2, page + delta);

    if (start > 3) pages.push("...");
    for (let i = start; i <= end; i++) pages.push(i);
    if (end < totalPages - 2) pages.push("...");
    pages.push(totalPages - 1, totalPages);

    return pages;
  };

  if (error) return <p>Error: {error}</p>;
  if (!formattedTopic) return <p>No topic selected.</p>;
  if (!loading && !error && quotes.length === 0) return (
    <div className="min-h-screen bg-white flex flex-col">
      <Header name_topic={formattedTopic} />
      <div className="flex-1 flex flex-col items-center justify-center px-4 py-24 text-center">
        <div className="text-6xl mb-6">🔍</div>
        <h2 className="text-2xl font-bold text-[#1e2d40] mb-3" style={{ fontFamily: "'Playfair Display', serif" }}>
          No quotes found for "{formattedTopic}"
        </h2>
        <p className="text-gray-500 text-sm max-w-md mb-8">
          We couldn't find any quotes tagged as <strong>"{formattedTopic}"</strong>. Try a different tag like <em>love</em>, <em>life</em>, or <em>motivation</em>.
        </p>
        <Link
          to="/Quotes"
          className="px-6 py-2.5 rounded-full bg-[#1e2d40] text-white text-sm font-semibold hover:opacity-90 transition"
        >
          Browse all quotes →
        </Link>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-white">
      <Header name_topic={formattedTopic} />

      <div className="px-4 sm:px-8 lg:px-18 mt-8 text-left">
        <h1
          className="text-2xl sm:text-4xl font-bold"
          style={{ fontFamily: "'Playfair Display', serif" }}
        >
          {formattedTopic} Quotes
        </h1>
        <p className="text-black font-light ml-0 sm:ml-4 text-sm sm:text-base">
          Quotes tagged as "{formattedTopic}" Showing {Math.min((page - 1) * limit + 1, totalQuotes)}-{Math.min(page * limit, totalQuotes)} of {totalQuotes}
        </p>
        <main className="mt-8 flex flex-col lg:flex-row gap-8 lg:gap-16">
          {/* Quotes List */}
          <div className="w-full lg:w-3/4 space-y-8">
            {loading ? (
              [1, 2, 3, 4].map((i) => (
                <div key={i} className="flex items-start gap-4 border-b border-gray-100 py-6 px-2">
                  <div className="w-12 h-12 bg-gray-200 rounded-full flex-shrink-0 animate-pulse mt-1"></div>
                  <div className="flex-1 space-y-4">
                    <div className="h-4 bg-gray-200 rounded w-32 animate-pulse"></div>
                    <div className="space-y-2">
                      <div className="h-4 bg-gray-200 rounded w-full animate-pulse"></div>
                      <div className="h-4 bg-gray-200 rounded w-5/6 animate-pulse"></div>
                    </div>
                    <div className="h-4 bg-gray-200 rounded w-24 animate-pulse mt-4"></div>
                    <div className="border-t border-gray-200 my-3"></div>
                    <div className="flex gap-4">
                      <div className="h-6 bg-gray-100 rounded w-16 animate-pulse"></div>
                      <div className="h-6 bg-gray-100 rounded w-20 animate-pulse"></div>
                    </div>
                  </div>
                </div>
              ))
            ) : quotes && quotes.length > 0 ? (
              <>
                {quotes.map((e) => (
                  <div
                    key={e._id}
                    className="flex items-start gap-4 border-b border-gray-200 py-6 hover:bg-gray-50 transition-colors px-2 rounded"
                  >
                    {/* Avatar + Header (ONLY THIS IS LINKED) */}
                    <Link
                      to={`/Quote/${e._id}`}
                      className="flex items-start gap-4 flex-shrink-0"
                    >
                      {e.quoteAvatar ? (
                        <img
                          src={e.quoteAvatar}
                          className="w-12 h-12 rounded-full object-cover mt-1"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-full  flex items-center justify-center mt-1">
                          <span className="text-white text-lg font-bold">
                            
                          </span>
                        </div>
                      )}
                    </Link>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      {/* Actor name + subtitle (also inside link area if you want) */}
                      <Link to={`/Quote/${e._id}`}>
                        <div className="mb-3">
                          <p className="text-sm font-semibold text-gray-900">{e.actor}</p>
                          <p className="text-xs text-gray-500">Quotes · Public Figure</p>
                        </div>
                      </Link>

                      {/* Quote text */}
                      <p
                        className="text-[15px] leading-relaxed text-gray-900 mb-2"
                        style={{ fontFamily: "'Playfair Display', serif" }}
                      >
                        "{e.quote}"
                      </p>

                      {/* Attribution */}
                      <p className="text-sm font-semibold text-gray-700 mb-1">
                        — {e.actor}
                      </p>

                      {/* Tags */}
                      {e.tags.length > 0 && (
                        <div className="text-xs text-gray-400 mb-4">
                          tags:{" "}
                          {e.tags.map((tag, i) => (
                            <span key={i}>
                              <Link
                                to={`/Quotes/Topic/${tag.toLowerCase()}`}
                                className="text-[#0a66c2] hover:underline"
                                onClick={(ev) => ev.stopPropagation()}
                              >
                                {tag}
                              </Link>
                              {i < e.tags.length - 1 && ", "}
                            </span>
                          ))}
                        </div>
                      )}

                      <hr className="border-gray-200 mb-3" />

                      {/* Actions */}
                      <div className="flex items-center gap-1">
                        <button
                          className={`flex items-center gap-2 px-3 py-2 rounded text-sm font-semibold transition-colors ${currentUser && e.likedBy?.some(liker => liker._id === currentUser._id)
                              ? "text-[#1e2d40] bg-white hover:bg-gray-100"
                              : "text-gray-500 hover:bg-gray-100 hover:text-gray-800"
                            }`}
                          onClick={(ev) => {
                            ev.preventDefault();
                            ev.stopPropagation();
                            handleLike(e._id);
                          }}
                        >
                          <ThumbsUp
                            className={`w-[18px] h-[18px] ${currentUser && e.likedBy?.some(liker => liker._id === currentUser._id)
                                ? "fill-current"
                                : ""
                              }`}
                          />
                          like
                        </button>

                        <button
                          className={`flex items-center gap-2 px-3 py-2 rounded text-sm font-semibold transition-colors ${activeCommentId === e._id
                            ? " text-[#1e2d40] "
                            : "text-gray-700 hover:bg-gray-100 hover:text-gray-800"
                            }`}
                          onClick={(ev) => {
                            ev.preventDefault();
                            ev.stopPropagation();
                            setActiveCommentId(
                              activeCommentId === e._id ? null : e._id
                            );
                          }}
                        >
                          <MessageSquare className="w-[18px] h-[18px]" />
                          Comment
                        </button>

                        <span className="ml-auto text-xs text-gray-500 whitespace-nowrap flex items-center gap-4">
                          <p
                            onClick={(ev) => {
                              ev.preventDefault();
                              ev.stopPropagation();
                              setActiveCommentId(
                                activeCommentId === e._id ? null : e._id
                              );
                            }}
                            className="hover:underline cursor-pointer"
                          >
                            {e.comments?.length || 0} comments
                          </p><div className="w-1.5 h-1.5 bg-gray-500 rounded-full"></div>
                          <p
                            className="hover:underline cursor-pointer"
                            onClick={(ev) => {
                              ev.preventDefault();
                              ev.stopPropagation();
                              setSelectedLikers(e.likedBy || []);
                              setIsLikesModalOpen(true);
                            }}
                          >
                            {e.likedBy?.length || 0} likes
                          </p>
                        </span>
                      </div>

                      {/* Comments Section */}
                      {activeCommentId === e._id && (
                        <div onClick={(ev) => ev.stopPropagation()}>
                          <CommentSection
                            quoteId={e._id}
                            initialComments={e.comments}
                            onUpdate={(updatedComments) => {
                              setQuotes((prev) =>
                                prev.map((q) =>
                                  q._id === e._id
                                    ? { ...q, comments: updatedComments }
                                    : q
                                )
                              );
                            }}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                ))}

                {/* Pagination UI */}
                <div className="flex justify-center items-center gap-2 mt-12 flex-wrap">
                  <button
                    disabled={page === 1}
                    onClick={() => setSearchParams({ page: String(page - 1) })}
                    className={`px-3 py-2 rounded-full text-sm font-bold transition-all
                      ${page === 1
                        ? "bg-gray-200 text-gray-400 cursor-not-allowed"
                        : "bg-[#b02060] text-white hover:opacity-90"
                      }`}
                  >
                    ← previous
                  </button>

                  {getPagination().map((p, i) =>
                    p === "..." ? (
                      <span key={i} className="px-2 text-gray-400">...</span>
                    ) : (
                      <button
                        key={i}
                        onClick={() => setSearchParams({ page: String(p) })}
                        className={`px-4 py-2 rounded-full text-sm font-bold transition-all
                          ${p === page
                            ? "bg-[#283d58] text-white"
                            : "bg-gray-100 text-gray-600 hover:bg-[#b02060] hover:text-white"
                          }`}
                      >
                        {p}
                      </button>
                    )
                  )}

                  <button
                    disabled={page === totalPages}
                    onClick={() => setSearchParams({ page: String(page + 1) })}
                    className={`px-3 py-2 rounded-full text-sm font-bold transition-all
                      ${page === totalPages
                        ? "bg-gray-200 text-gray-400 cursor-not-allowed"
                        : "bg-[#283d58] text-white hover:opacity-90"
                      }`}
                  >
                    Next→
                  </button>
                </div>
              </>
            ) : (
              <p>No quotes</p>
            )}
          </div>

          {/* Sidebar */}
          <div className="w-full lg:w-1/4 space-y-4 text-[#283d58]">
            <div className="">
              <a href="/Quotes">All Quotes</a> 
            </div>

            <div className="text-black">
              Browse By Tag
              <hr className="text-gray-400" />
            </div>

            <div>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <Link to="/Quotes/Topic/love" >
                  Love Quotes 
                </Link>
                <Link to="/Quotes/Topic/life" >
                  Life Quotes 
                </Link>
                <Link to="/Quotes/Topic/inspirational" >
                  Inspirational Quotes 
                </Link>
                <Link to="/Quotes/Topic/humor" >
                  Humor Quotes 
                </Link>
                <Link to="/Quotes/Topic/philosophy" >
                  Philosophy Quotes 
                </Link>
                <Link to="/Quotes/Topic/inspirational" >
                  Inspirational Quotes Quotes 
                </Link>
                <Link to="/Quotes/Topic/god" >
                  God Quotes 
                </Link>
                <Link to="/Quotes/Topic/wisdom" >
                  Wisdom Quotes
                </Link>
                <Link to="/Quotes/Topic/truth" >
                  Truth Quotes 
                </Link>
                <Link to="/Quotes/Topic/romance" >
                  Romance Quotes 
                </Link>
                <Link to="/Quotes/Topic/poetry" >
                  Poetry Quotes 
                </Link>
                <Link to="/Quotes/Topic/life-lessons" >
                  Life Lessons Quotes
                </Link>
                <Link to="/Quotes/Topic " >
                  Quotes Quotes 
                </Link>
                <Link to="/Quotes/Topic/death" >
                  Death Quotes 
                </Link>
                <Link to="/Quotes/Topic/happiness" >
                  Happiness Quotes
                </Link>
                <Link to="/Quotes/Topic/hope" >
                  Hope Quotes 
                </Link>
                <Link to="/Quotes/Topic/faith" >
                  Faith Quotes
                </Link>
                <Link to="/Quotes/Topic/inspiration" >
                  Inspiration Quotes 
                </Link>
                <Link to="/Quotes/Topic/spirituality" >
                  Spirituality Quotes
                </Link>
                <Link to="/Quotes/Topic/motivational" >
                  Motivational Quotes 
                </Link>
                <Link to="/Quotes/Topic/relationships" >
                  Relationships Quotes 
                </Link>
                <Link to="/Quotes/Topic/religion" >
                  Religion Quotes 
                </Link>
                <Link to="/Quotes/Topic/life" >
                  Life Quotes Quotes 
                </Link>
                <Link to="/Quotes/Topic/writing" >
                  Writing Quotes 
                </Link>
                <Link to="/Quotes/Topic/love-quotes" >
                  Love Quotes Quotes 
                </Link>
                <Link to="/Quotes/Topic/success" >
                  Success Quotes 
                </Link>
                <Link to="/Quotes/Topic/motivation" >
                  Motivation Quotes
                </Link>
                <Link to="/Quotes/Topic/time" >
                  Time Quotes 
                </Link>
                <Link to="/Quotes/Topic/motivational" >
                  Motivational Quotes Quotes
                </Link>
                <Link to="/Quotes/Topic/science" >
                  Science Quotes 
                </Link>
              </div>
            </div>
          </div>
        </main>
      </div>
      <Footer/>
      <LikesModal
        isOpen={isLikesModalOpen}
        onClose={() => setIsLikesModalOpen(false)}
        likers={selectedLikers}
      />
    </div>
  );
  
};

export default QuotesByTopic;