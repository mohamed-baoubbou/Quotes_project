import React, { useState, useEffect } from "react";
import { useSearchParams, useNavigate, Link } from "react-router-dom";
import axios from "axios";
import Header from "../components/header";
import Footer from "../components/footer";
import { ThumbsUp, MessageSquare, Bookmark, Share2, ChevronLeft, ChevronRight, Calendar } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import CommentSection from "../components/CommentSection";
import LikesModal from "../components/LikesModal";
import { socket } from "../socket";

interface DailyQuote {
    _id: string;
    text: string;
    author: string;
    authorAvatar: string | null;
    date: string;
    topic: string;
    position: number;
    shares: number;
    likedBy: any[];
    savedBy: any[];
    comments: any[];
}

const TOPIC_COLORS: Record<string, { bg: string; text: string; border: string }> = {
    motivation: { bg: "bg-orange-100", text: "text-orange-700", border: "border-orange-200" },
    life:       { bg: "bg-teal-100",   text: "text-teal-700",   border: "border-teal-200" },
    success:    { bg: "bg-amber-100",  text: "text-amber-700",  border: "border-amber-200" },
    love:       { bg: "bg-rose-100",   text: "text-rose-700",   border: "border-rose-200" },
    wisdom:     { bg: "bg-violet-100", text: "text-violet-700", border: "border-violet-200" },
};

const DailyQuotesPage: React.FC = () => {
    const { user: currentUser, isAuthenticated } = useAuth();
    const [searchParams, setSearchParams] = useSearchParams();
    const navigate = useNavigate();
    
    // Default to today if no date in URL
    const getTodayStr = () => new Date().toISOString().split("T")[0];
    const currentDateStr = searchParams.get("date") || getTodayStr();

    const [quotes, setQuotes] = useState<DailyQuote[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [activeCommentId, setActiveCommentId] = useState<string | null>(null);
    const [availableDates, setAvailableDates] = useState<string[]>([]);
    const [isLikesModalOpen, setIsLikesModalOpen] = useState(false);
    const [selectedLikers, setSelectedLikers] = useState<any[]>([]);

    useEffect(() => {
        // Fetch list of available dates so we can disable the Next/Prev buttons if needed
        axios.get("http://localhost:5000/api/daily-quotes/history?limit=100")
            .then(res => setAvailableDates(res.data.dates.map((d: any) => d.date)))
            .catch(err => console.error("Failed to load dates:", err));
    }, []);

    useEffect(() => {
        setLoading(true);
        axios.get(`http://localhost:5000/api/daily-quotes/date/${currentDateStr}`)
            .then(res => {
                setQuotes(res.data.quotes);
                setError(null);
            })
            .catch(err => {
                setError("Could not load quotes for this date.");
                setQuotes([]);
            })
            .finally(() => setLoading(false));
    }, [currentDateStr]);

    // 📡 Real-time: sync like counts when any user likes/unlikes a daily quote
    useEffect(() => {
        const handleQuoteLiked = (data: { quoteId: string; likedBy: any[] }) => {
            setQuotes(prev =>
                prev.map(q => String(q._id) === String(data.quoteId) ? { ...q, likedBy: data.likedBy } : q)
            );
        };
        socket.on("quote-liked", handleQuoteLiked);
        return () => { socket.off("quote-liked", handleQuoteLiked); };
    }, []);

    const handleDateNav = (direction: 'prev' | 'next') => {
        const d = new Date(currentDateStr);
        d.setDate(d.getDate() + (direction === 'next' ? 1 : -1));
        const newStr = d.toISOString().split("T")[0];
        setSearchParams({ date: newStr });
    };

    const handleToday = () => setSearchParams({ date: getTodayStr() });

    const handleAction = async (action: 'like' | 'save' | 'share', quoteId: string) => {
        if (!isAuthenticated && action !== 'share') {
            alert("Please login to perform this action.");
            return;
        }

        try {
            const endpoint = action === 'like' ? 'toggle-like' : action === 'save' ? 'toggle-save' : 'share';
            const headers = isAuthenticated ? { Authorization: `Bearer ${localStorage.getItem("token")}` } : {};
            
            const res = await axios.post(`http://localhost:5000/api/daily-quotes/${quoteId}/${endpoint}`, {}, { headers });
            
            setQuotes(prev => prev.map(q => {
                if (q._id !== quoteId) return q;
                if (action === 'like') return { ...q, likedBy: res.data.likedBy };
                if (action === 'save') return { ...q, savedBy: res.data.savedBy };
                if (action === 'share') return { ...q, shares: res.data.shares };
                return q;
            }));
        } catch (err) {
            console.error(`Error performing ${action}:`, err);
        }
    };

    const displayDate = new Date(currentDateStr).toLocaleDateString('en-US', {
        weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
    });
    
    // Sort logic for available dates to power next/prev disabling accurately
    const sortedDates = [...availableDates].sort();
    const hasNext = sortedDates.some(d => d > currentDateStr) || currentDateStr < getTodayStr(); 

    return (
        <div className="min-h-screen bg-[#f8f9fa] flex flex-col">
            <Header />

            <main className="flex-1 w-full max-w-4xl mx-auto px-4 py-8">
                
                {/* ── Date Navigator ── */}
                <div className="flex flex-col items-center justify-center mb-10 space-y-4">
                    <h1 className="text-2xl sm:text-4xl font-bold text-[#1e2d40]" style={{ fontFamily: "'Playfair Display', serif" }}>
                        Quotes of the Day
                    </h1>
                    
                    <div className="flex items-center gap-2 sm:gap-4 bg-white px-2 py-1.5 border border-gray-200 rounded-full shadow-sm max-w-full overflow-x-auto">
                        <button 
                            onClick={() => handleDateNav('prev')}
                            className="p-2 rounded-full hover:bg-gray-100 text-gray-500 transition-colors flex-shrink-0"
                        >
                            <ChevronLeft className="w-5 h-5" />
                        </button>
                        
                        <div className="flex items-center gap-1.5 sm:gap-2 px-2 sm:px-4 cursor-pointer hover:bg-gray-50 rounded-full py-1 transition-colors flex-shrink-0" onClick={handleToday}>
                            <Calendar className="w-4 h-4 text-[#aa3bff] flex-shrink-0" />
                            <span className="font-semibold text-gray-800 text-xs sm:text-base whitespace-nowrap">{displayDate}</span>
                            {currentDateStr === getTodayStr() && (
                                <span className="text-[10px] uppercase font-bold bg-[#aa3bff]/10 text-[#aa3bff] px-2 py-0.5 rounded-full border border-[#aa3bff]/20 flex-shrink-0">Today</span>
                            )}
                        </div>

                        <button 
                            onClick={() => handleDateNav('next')}
                            disabled={!hasNext}
                            className={`p-2 rounded-full transition-colors flex-shrink-0 ${!hasNext ? 'opacity-30 cursor-not-allowed' : 'hover:bg-gray-100 text-gray-500'}`}
                        >
                            <ChevronRight className="w-5 h-5" />
                        </button>
                    </div>
                </div>

                {loading ? (
                    <div className="flex justify-center py-20"><div className="w-8 h-8 rounded-full border-4 border-gray-200 border-t-[#aa3bff] animate-spin" /></div>
                ) : error ? (
                    <div className="text-center py-10 text-red-500">{error}</div>
                ) : quotes.length === 0 ? (
                    <div className="text-center py-20 bg-white rounded-2xl border border-dashed border-gray-300">
                        <p className="text-gray-500 font-medium">No quotes found for this day.</p>
                        <button onClick={handleToday} className="mt-4 text-[#aa3bff] font-semibold hover:underline">Return to Today</button>
                    </div>
                ) : (
                    <div className="space-y-6">
                        {quotes.map(q => {
                            const colors = TOPIC_COLORS[q.topic as keyof typeof TOPIC_COLORS] || { bg: "bg-gray-100", text: "text-gray-700", border: "border-gray-200" };
                            const isLiked = currentUser && (q.likedBy || []).some((u:any) => u._id === currentUser._id);
                            const isSaved = currentUser && (q.savedBy || []).some((u:any) => u._id === currentUser._id);

                            return (
                                <div
                                    key={q._id}
                                    className="flex items-start gap-4 border-b border-gray-200 py-6 hover:bg-gray-50 transition-colors px-2 rounded group relative"
                                >
                                    {/* Position Number Overlay - subtle */}
                                    <div className="absolute top-2 right-4 text-6xl font-black text-gray-100/50 pointer-events-none select-none" style={{ fontFamily: "sans-serif" }}>
                                        #{q.position}
                                    </div>

                                    {/* Avatar */}
                                    <div className="flex items-start gap-4 flex-shrink-0">
                                        {q.authorAvatar ? (
                                            <img
                                                src={q.authorAvatar}
                                                alt={q.author}
                                                className="w-12 h-12 rounded-full object-cover mt-1"
                                            />
                                        ) : (
                                            <div className="w-12 h-12 rounded-full  flex items-center justify-center mt-1">
                                                <span className="text-white text-lg font-bold">
                                                </span>
                                            </div>
                                        )}
                                    </div>

                                    {/* Content */}
                                    <div className="flex-1 min-w-0">
                                        <div className="mb-3">
                                            <p className="text-sm font-semibold text-gray-900">{q.author}</p>
                                            <p className="text-xs text-gray-500">Daily Quote · Position {q.position}</p>
                                        </div>

                                        <p
                                            className="text-[15px] leading-relaxed text-gray-900 mb-2 whitespace-pre-wrap relative z-10"
                                            style={{ fontFamily: "'Playfair Display', serif" }}
                                        >
                                            "{q.text}"
                                        </p>

                                        <p className="text-sm font-semibold text-gray-700 mb-1">— {q.author}</p>

                                        <div className="text-xs text-gray-400 mb-4 flex items-center gap-2">
                                            <span>tags:</span>
                                            <Link to={`/Quotes/Topic/${q.topic}`} className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold  text-[#1e2d40] uppercase`}>
                                                {q.topic}
                                            </Link>
                                        </div>

                                        <hr className="border-gray-200 mb-3" />

                                        {/* Actions */}
                                        <div className="flex items-center gap-1 relative z-10">
                                            <button
                                                className={`flex items-center gap-2 px-3 py-2 rounded text-sm font-semibold transition-colors ${
                                                    isLiked
                                                    ? "text-[#1e2d40] hover:opacity-90"
                                                    : "text-gray-500 hover:bg-gray-100 hover:text-gray-800"
                                                }`}
                                                onClick={() => handleAction('like', q._id)}
                                            >
                                                <ThumbsUp
                                                    className={`w-[18px] h-[18px] transition-all ${
                                                        isLiked
                                                        ? "text-[#1e2d40] fill-[#1e2d40] stroke-[#1e2d40] stroke-[1.5]"
                                                        : "text-gray-500"
                                                    }`}
                                                />
                                                like
                                            </button>

                                            <button
                                                className={`flex items-center gap-2 px-3 py-2 rounded text-sm font-semibold transition-colors ${
                                                    activeCommentId === q._id
                                                    ? "text-[#1e2d40]"
                                                    : "text-gray-700 hover:bg-gray-100 hover:text-gray-800"
                                                }`}
                                                onClick={() => setActiveCommentId(activeCommentId === q._id ? null : q._id)}
                                            >
                                                <MessageSquare className="w-[18px] h-[18px]" />
                                                Comment
                                            </button>

                                            <span className="ml-auto text-xs text-gray-500 flex items-center gap-4">
                                                <p
                                                    onClick={() => setActiveCommentId(activeCommentId === q._id ? null : q._id)}
                                                    className="cursor-pointer hover:underline"
                                                >
                                                    {(q.comments || []).length} comments
                                                </p>
                                                <p
                                                    onClick={() => {
                                                        setSelectedLikers(q.likedBy || []);
                                                        setIsLikesModalOpen(true);
                                                    }}
                                                    className="cursor-pointer hover:underline"
                                                >
                                                    {(q.likedBy || []).length} likes
                                                </p>
                                            </span>
                                        </div>

                                        {/* Expandable Comments */}
                                        {activeCommentId === q._id && (
                                            <div className="mt-4">
                                                <CommentSection
                                                    quoteId={q._id}
                                                    initialComments={q.comments || []}
                                                    apiPrefix="daily-quotes"
                                                    onUpdate={(updatedComments) => {
                                                        setQuotes(prev => prev.map(hq => hq._id === q._id ? { ...hq, comments: updatedComments } : hq));
                                                    }}
                                                />
                                            </div>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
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

export default DailyQuotesPage;
