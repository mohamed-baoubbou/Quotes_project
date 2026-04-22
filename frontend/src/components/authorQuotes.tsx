import React, { useState, useEffect, useRef } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import axios from "axios";
import Header from "./header";
import Footer from "./footer";
import { ThumbsUp, MessageSquare } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import CommentSection from "./CommentSection";
import LikesModal from "./LikesModal";
import { socket } from "../socket";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000";

interface Quote {
  _id: string;
  quote: string;
  actor: string;
  quoteAvatar?: string;
  tags: string[];
  bio?: string;
  likedBy?: {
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

interface AuthorBio {
  author?: string;
  bio: string;
  birth?: string;
  death?: string;
}

interface RelatedAuthor {
  _id: string;
  quote: string;
  quoteAvatar?: string;
}

interface AuthorApiResponse {
  quotes?: Quote[];
  relatedAuthors?: RelatedAuthor[];
  totalLikes?: number;
  totalQuotes?: number;
  uniqueTags?: string[];
}

const AuthorQuotes: React.FC = () => {
  const { user: currentUser, isAuthenticated } = useAuth();
  const { nameAuthor } = useParams<{ nameAuthor: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const page = parseInt(searchParams.get("page") || "1");
  const limit = 25;
  const [bio, setBio] = useState<AuthorBio | null>(null);
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [relatedAuthors, setRelatedAuthors] = useState<RelatedAuthor[]>([]);
  const [likes, setLikes] = useState<number>(0);
  const [totalQuotes, setTotalQuotes] = useState<number>(0);
  const [uniqueTagsCount, setUniqueTagsCount] = useState<number>(0);
  const [type, setType] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [activeCommentId, setActiveCommentId] = useState<string | null>(null);
  const [selectedLikers, setSelectedLikers] = useState<any[]>([]);
  const [isLikesModalOpen, setIsLikesModalOpen] = useState(false);
  const authorPhotoRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const quotesRes = await axios.get<AuthorApiResponse>(
          `${API_BASE_URL}/api/author/${nameAuthor}`
        );
        setQuotes(quotesRes.data?.quotes || []);
        setRelatedAuthors(quotesRes.data?.relatedAuthors || []);
        setLikes(quotesRes.data?.totalLikes || 0);
        console.log(quotesRes);
        setTotalQuotes(quotesRes.data?.totalQuotes || 0);
        setUniqueTagsCount(quotesRes.data?.uniqueTags?.length || 0);

        const existingBio =
          quotesRes.data?.quotes?.find((q) => q?.bio && q.bio.trim())?.bio || "";

        if (existingBio) {
          setBio({ author: nameAuthor, bio: existingBio });
        } else {
          const bioRes = await axios.get(
            `${API_BASE_URL}/api/author-bio/${nameAuthor}`
          );
          const generatedBio = bioRes.data?.bio || "";
          setBio({ author: nameAuthor, bio: generatedBio });

          if (generatedBio.trim()) {
            await axios.post(`${API_BASE_URL}/api/author/${nameAuthor}/bio`, {
              bio: generatedBio,
            });
          }
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [nameAuthor]);
  
  const handleLike = async (quoteId: string) => {
    if (!isAuthenticated) {
      alert("Please login to like quotes!");
      return;
    }

    try {
      const response = await axios.post(`${API_BASE_URL}/api/quote/${quoteId}/toggle-like`, {}, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`
        }
      });

      if (response.data.likedBy) {
        setQuotes(prevQuotes => prevQuotes.map(q => 
          q._id === quoteId ? { ...q, likedBy: response.data.likedBy } : q
        ));
        
        // Also update total likes counter if needed
        // This is a bit complex as we might need to recalculate from all quotes
        // For simplicity, we just update the specific quote state for now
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
  
  useEffect(() => {
    if (bio?.bio) {
      setType(bio.bio.split(" ")[0] || "");
    }
  }, [bio]);

  const totalPages = Math.max(1, Math.ceil(quotes.length / limit));
  const safePage = Math.min(Math.max(page, 1), totalPages);
  const paginatedQuotes = quotes.slice((safePage - 1) * limit, safePage * limit);

  useEffect(() => {
    if (!loading && paginatedQuotes.length > 0 && authorPhotoRef.current) {
      authorPhotoRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [safePage, loading, paginatedQuotes.length]);

  const getPagination = () => {
    const pages: (number | string)[] = [];
    const delta = 2;

    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
      return pages;
    }

    pages.push(1, 2);
    const start = Math.max(3, safePage - delta);
    const end = Math.min(totalPages - 2, safePage + delta);

    if (start > 3) pages.push("...");
    for (let i = start; i <= end; i++) pages.push(i);
    if (end < totalPages - 2) pages.push("...");
    pages.push(totalPages - 1, totalPages);

    return pages;
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] " ref={authorPhotoRef}>
      <Header />
      <main className="max-w-7xl mx-auto px-4 py-10">
        <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 md:p-8 mb-8">
          <div className="flex flex-col md:flex-row md:items-start gap-6">
            {loading ? (
              <div className="w-24 h-24 md:w-28 md:h-28 rounded-full bg-gray-200 animate-pulse border-4 border-[#eef2ff] shadow-sm flex-shrink-0"></div>
            ) : quotes[0]?.quoteAvatar ? (
              <img
                src={quotes[0]?.quoteAvatar}
                alt={nameAuthor}
                className="w-24 h-24 md:w-28 md:h-28 rounded-full object-cover border-4 border-[#eef2ff] shadow-sm"
              />
            ) : (
              ""
            )}
            <div className="flex-1 w-full">
              <h1
                className="text-3xl md:text-4xl font-bold text-[#283d58]"
                style={{ fontFamily: "'Dancing Script', cursive" }}
              >
                {nameAuthor}
              </h1>
              {loading ? (
                <div className="w-full mt-2 space-y-3">
                  <div className="h-4 bg-gray-200 rounded w-48 animate-pulse mt-2"></div>
                  <div className="h-4 bg-gray-200 rounded w-full animate-pulse mt-4"></div>
                  <div className="h-4 bg-gray-200 rounded w-5/6 animate-pulse"></div>
                  <div className="h-4 bg-gray-200 rounded w-4/6 animate-pulse"></div>
                </div>
              ) : (
                <>
                  <p className="text-sm text-gray-500 mt-1">
                    {type || "Author"} • {totalQuotes} quotes
                  </p>
                  <p className="text-gray-700 leading-relaxed mt-4">
                    {bio?.bio || "No biography available for this author yet."}
                  </p>
                </>
              )}
            </div>
          </div>
        </section>

        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
          <div className="bg-white rounded-xl border border-gray-100 p-5 text-center flex flex-col items-center">
            <p className="text-gray-500 text-sm">Total Quotes</p>
            {loading ? <div className="h-8 w-16 bg-gray-200 rounded animate-pulse mt-1"></div> : <p className="text-2xl font-bold text-[#283d58] mt-1">{totalQuotes}</p>}
          </div>
          <div className="bg-white rounded-xl border border-gray-100 p-5 text-center flex flex-col items-center">
            <p className="text-gray-500 text-sm">Total Likes</p>
            {loading ? <div className="h-8 w-16 bg-gray-200 rounded animate-pulse mt-1"></div> : <p className="text-2xl font-bold text-[#b02060] mt-1">{likes}</p>}
          </div>
          <div className="bg-white rounded-xl border border-gray-100 p-5 text-center flex flex-col items-center">
            <p className="text-gray-500 text-sm">Topics</p>
            {loading ? <div className="h-8 w-16 bg-gray-200 rounded animate-pulse mt-1"></div> : <p className="text-2xl font-bold text-[#4a3fa0] mt-1">{uniqueTagsCount}</p>}
          </div>
        </section>

        <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <h2 className="text-2xl font-bold mb-4 text-[#283d58]">Latest Quotes</h2>
            {quotes.length > 0 && (
              <p className="text-black font-light mb-4">
                Showing {Math.min((safePage - 1) * limit + 1, quotes.length)}-
                {Math.min(safePage * limit, quotes.length)} of {quotes.length}
              </p>
            )}
            <div className="space-y-8 text-left">
              {loading ? (
                [1, 2, 3, 4].map((i) => (
                  <div key={i} className="flex items-start gap-4 border-b border-gray-200 py-6 px-2">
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
              ) : quotes.length > 0 ? (
                paginatedQuotes.map((quote) => (
                  <div
                    key={quote._id}
                    className="flex items-start gap-4 border-b border-gray-200 py-6 hover:bg-gray-50 transition-colors px-2 rounded"
                  >
                    {/* Avatar (Left) */}
                    <Link
                      to={`/Quote/${quote._id}`}
                      className="flex items-start gap-4 flex-shrink-0"
                    >
                      {quote.quoteAvatar ? (
                        <img
                          src={quote.quoteAvatar}
                          className="w-12 h-12 rounded-full object-cover mt-1"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-full flex items-center justify-center mt-1">
                          <span className="text-white text-lg font-bold">
                          </span>
                        </div>
                      )}
                    </Link>

                    {/* Content (Right) */}
                    <div className="flex-1 min-w-0">
                      {/* Actor name + subtitle */}
                      <Link to={`/Quote/${quote._id}`}>
                        <div className="mb-3">
                          <p className="text-sm font-semibold text-gray-900">{quote.actor}</p>
                          <p className="text-xs text-gray-500">Quotes · Public Figure</p>
                        </div>
                      </Link>

                      {/* Quote text */}
                      <p
                        className="text-[15px] leading-relaxed text-gray-900 mb-2"
                        style={{ fontFamily: "'Playfair Display', serif" }}
                      >
                        "{quote.quote}"
                      </p>

                      {/* Attribution */}
                      <p className="text-sm font-semibold text-gray-700 mb-1">
                        — {quote.actor}
                      </p>

                      {/* Tags */}
                      {quote.tags?.length > 0 && (
                        <div className="text-xs text-gray-400 mb-4">
                          tags:{" "}
                          {quote.tags.map((tag, i) => (
                            <span key={i}>
                              <Link
                                to={`/Quotes/Topic/${tag.toLowerCase()}`}
                                className="text-[#0a66c2] hover:underline"
                                onClick={(ev) => ev.stopPropagation()}
                              >
                                {tag}
                              </Link>
                              {i < quote.tags.length - 1 && ", "}
                            </span>
                          ))}
                        </div>
                      )}

                      <hr className="border-gray-200 mb-3" />

                      {/* Actions */}
                      <div className="flex items-center gap-1">
                        <button
                          className={`flex items-center gap-2 px-3 py-2 rounded text-sm font-semibold transition-colors ${
                              currentUser && quote.likedBy?.some(liker => liker._id === currentUser._id)
                              ? "text-[#1e2d40]  hover:opacity-90 "
                              : "text-gray-500 hover:bg-gray-100 hover:text-gray-800"
                            }`}
                          onClick={(ev) => {
                            ev.preventDefault();
                            ev.stopPropagation();
                            handleLike(quote._id);
                          }}
                        >
                          <ThumbsUp
                            className={`w-[18px] h-[18px] transition-all ${currentUser &&
                                quote.likedBy?.some(liker => liker._id === currentUser._id)
                                ? "text-[#1e2d40] fill-[#1e2d40] stroke-[#1e2d40] stroke-[1.5]"
                                : "text-gray-500"
                              }`}
                          />
                          like
                        </button>

                        <button
                          className={`flex items-center gap-2 px-3 py-2 rounded text-sm font-semibold transition-colors ${activeCommentId === quote._id
                            ? " text-[#1e2d40] "
                              : "text-gray-700 hover:bg-gray-100 hover:text-gray-800"
                            }`}
                          onClick={(ev) => {
                            ev.preventDefault();
                            ev.stopPropagation();
                            setActiveCommentId(
                              activeCommentId === quote._id ? null : quote._id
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
                                activeCommentId === quote._id ? null : quote._id
                              );
                            }}
                            className="hover:underline cursor-pointer"
                          >
                            {quote.comments?.length || 0} comments 
                          </p><div className="w-1.5 h-1.5 bg-gray-500 rounded-full"></div>
                          <p 
                            className="hover:underline cursor-pointer"
                            onClick={(ev) => {
                              ev.preventDefault();
                              ev.stopPropagation();
                              setSelectedLikers(quote.likedBy || []);
                              setIsLikesModalOpen(true);
                            }}
                          >
                            {quote.likedBy?.length || 0} likes
                          </p>
                        </span>
                      </div>

                      {/* Comments Section */}
                      {activeCommentId === quote._id && (
                        <div onClick={(ev) => ev.stopPropagation()}>
                          <CommentSection
                            quoteId={quote._id}
                            initialComments={quote.comments}
                            onUpdate={(updatedComments) => {
                              setQuotes((prev) =>
                                prev.map((q) =>
                                  q._id === quote._id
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
                ))
              ) : (
                <div className="bg-white rounded-xl border border-gray-100 p-6 text-gray-500">
                  No quotes found for this author.
                </div>
              )}
            </div>
            {quotes.length > limit && (
              <div className="flex justify-center items-center gap-2 mt-10 flex-wrap">
                <button
                  disabled={safePage === 1}
                  onClick={() => setSearchParams({ page: String(safePage - 1) })}
                  className={`px-3 py-2 rounded-full text-sm font-bold transition-all
                    ${safePage === 1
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
                        ${p === safePage
                          ? "bg-[#283d58] text-white"
                          : "bg-gray-100 text-gray-600 hover:bg-[#b02060] hover:text-white"
                        }`}
                    >
                      {p}
                    </button>
                  )
                )}

                <button
                  disabled={safePage === totalPages}
                  onClick={() => setSearchParams({ page: String(safePage + 1) })}
                  className={`px-3 py-2 rounded-full text-sm font-bold transition-all
                    ${safePage === totalPages
                      ? "bg-gray-200 text-gray-400 cursor-not-allowed"
                      : "bg-[#283d58] text-white hover:opacity-90"
                    }`}
                >
                  Next→
                </button>
              </div>
            )}
          </div>

          <aside className="lg:col-span-1">
            <h2 className="text-2xl font-bold mb-4 text-[#283d58]">Related Authors</h2>
            <div className="space-y-3">
              {loading ? (
                [1, 2, 3].map((i) => (
                  <div key={i} className="block bg-white rounded-xl border border-gray-100 p-3 shadow-sm flex items-center gap-3">
                    <div className="w-11 h-11 bg-gray-200 rounded-full animate-pulse flex-shrink-0"></div>
                    <div className="h-4 bg-gray-200 rounded w-32 animate-pulse"></div>
                  </div>
                ))
              ) : relatedAuthors.length > 0 ? (
                relatedAuthors.map((author) => (
                  <Link
                    to={`/author/${author._id}`}
                    key={`${author._id}-${author.quote}`}
                    className="block bg-white rounded-xl border border-gray-100 p-3 shadow-sm hover:shadow-md transition-shadow"
                  >
                    <div className="flex items-center gap-3">
                      {author.quoteAvatar ?<img
                        src={author.quoteAvatar}
                        alt={author._id}
                        className="w-11 h-11 rounded-full object-cover"
                      /> : <div className="w-14">
                      </div>}
                      <div className="min-w-0">
                        <p className="font-semibold text-gray-800 truncate">{author._id}</p>
                        
                      </div>
                    </div>
                  </Link>
                ))
              ) : (
                <div className="bg-white rounded-xl border border-gray-100 p-5 text-gray-500">
                  No related authors available.
                </div>
              )}
            </div>
          </aside>
        </section>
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

export default AuthorQuotes;