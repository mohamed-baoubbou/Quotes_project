import React, { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import axios from "axios";
import Header from "./header";
import { useAuth } from "../context/AuthContext";
import { MapPin, Check, Plus, Mail, MessageSquare, ThumbsUp, Heart, Share2, CornerUpLeft, Loader2, X, MessageCircle, Ban, Flag } from "lucide-react";
import CommentSection from "./CommentSection";
import LikesModal from "./LikesModal";
import { socket } from "../socket";

const API = "http://localhost:5000";

const UserShow: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { isAuthenticated, user: currentUser } = useAuth();
  useEffect(
    ()=>{
      console.log(currentUser)
    }
  ,[isAuthenticated])
  
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"liked" | "commented">("liked");
  const [pendingFollow, setPendingFollow] = useState(false);

  const [modalType, setModalType] = useState<"followers" | "following" | null>(null);
  const [modalUsers, setModalUsers] = useState<any[]>([]);
  const [loadingModal, setLoadingModal] = useState(false);
  
  const [activeCommentId, setActiveCommentId] = useState<string | null>(null);
  const [selectedLikers, setSelectedLikers] = useState<any[]>([]);
  const [isLikesModalOpen, setIsLikesModalOpen] = useState(false);
  
  // Reporting state
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [reportReason, setReportReason] = useState("");
  const [reportDetails, setReportDetails] = useState("");
  const [isSubmittingReport, setIsSubmittingReport] = useState(false);
  const [reportSuccess, setReportSuccess] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);
  const [isReportsHistoryModalOpen, setIsReportsHistoryModalOpen] = useState(false);

  const reportReasons = [
    "Hate speech (racism, religion, etc.)",
    "Harassment / bullying",
    "Fake account",
    "Spam",
    "Scams / fraud",
    "Nudity or sexual content",
    "Violence or threats",
    "Illegal activities",
    "Impersonation (pretending to be someone else)",
    "Misinformation (false or misleading content)",
    "Self-harm related content",
    "Intellectual property violation (copyright issues)",
    "Other",
  ];

  const openModal = async (type: "followers" | "following") => {
    setModalType(type);
    setLoadingModal(true);
    setModalUsers([]);
    try {
      const token = localStorage.getItem("token");
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const res = await axios.get(`${API}/api/users/${id}/${type}`, { headers });
      setModalUsers(res.data);
    } catch (err) {
      console.error("Failed to load users", err);
    } finally {
      setLoadingModal(false);
    }
  };

  const closeModal = () => {
    setModalType(null);
    setModalUsers([]);
  };

  const toggleModalUserFollow = async (userId: string, isCurrentlyFollowing: boolean) => {
    setModalUsers(prev => prev.map(u => 
      u._id === userId ? { ...u, isFollowing: !isCurrentlyFollowing } : u
    ));
    try {
      const action = isCurrentlyFollowing ? "unfollow" : "follow";
      const token = localStorage.getItem("token");
      await axios.post(`${API}/api/users/${userId}/${action}`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
    } catch {
      setModalUsers(prev => prev.map(u => 
        u._id === userId ? { ...u, isFollowing: isCurrentlyFollowing } : u
      ));
    }
  };

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        setLoading(true);
        const token = localStorage.getItem("token");
        const headers = token ? { Authorization: `Bearer ${token}` } : {};
        const res = await axios.get(`${API}/api/users/${id}/profile`, { headers });
        setProfile(res.data);
        console.log(res.data);
      } catch (err) {
        setError("User not found or an error occurred.");
      } finally {
        setLoading(false);
      }
    };
    if (id) fetchProfile();
  }, [id, isAuthenticated]);

  const toggleFollow = async () => {
    if (!profile) return;
    setPendingFollow(true);
    const wasFollowing = profile.user.isFollowing;
    
    // optimistic update
    setProfile((prev: any) => ({
        ...prev, 
        user: { 
            ...prev.user, 
            isFollowing: !wasFollowing,
            followersCount: prev.user.followersCount + (wasFollowing ? -1 : 1)
        }
    }));

    try {
        const action = wasFollowing ? "unfollow" : "follow";
        const token = localStorage.getItem("token");
        await axios.post(`${API}/api/users/${id}/${action}`, {}, {
            headers: { Authorization: `Bearer ${token}` }
        });
    } catch {
        // revert on error
        setProfile((prev: any) => ({
            ...prev, 
            user: { 
                ...prev.user, 
                isFollowing: wasFollowing,
                followersCount: prev.user.followersCount + (wasFollowing ? 1 : -1)
            }
        }));
    } finally {
        setPendingFollow(false);
    }
  };

  const handleLike = async (quoteId: string) => {
    if (!isAuthenticated) {
      alert("Please login to like quotes!");
      return;
    }

    try {
      const response = await axios.post(`${API}/api/quote/${quoteId}/toggle-like`, {}, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`
        }
      });

      if (response.data.likedBy) {
        setProfile((prev: any) => {
          if (!prev) return prev;
          const updateQuotes = (quotes: any[]) => 
            quotes.map(q => q._id === quoteId ? { ...q, likedBy: response.data.likedBy } : q);
          
          return {
            ...prev,
            likedQuotes: updateQuotes(prev.likedQuotes),
            commentedQuotes: updateQuotes(prev.commentedQuotes)
          };
        });
      }
    } catch (err) {
      console.error("Error liking quote:", err);
    }
  };

  const handleReportUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportReason) return;

    setIsSubmittingReport(true);
    setReportError(null);

    try {
      const token = localStorage.getItem("token");
      await axios.post(`${API}/api/users/${id}/report`, {
        reason: reportReason,
        details: reportDetails
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });

      setReportSuccess(true);
      setTimeout(() => {
        setIsReportModalOpen(false);
        setReportSuccess(false);
        setReportReason("");
        setReportDetails("");
      }, 2000);
    } catch (err: any) {
      setReportError(err.response?.data?.message || "Failed to submit report. Please try again.");
    } finally {
      setIsSubmittingReport(false);
    }
  };

  useEffect(() => {
    const handleQuoteLiked = (data: { quoteId: string; likedBy: any[] }) => {
      setProfile((prev: any) => {
        if (!prev) return prev;
        const updateQuotes = (quotes: any[]) => 
          quotes.map(q => q._id === data.quoteId ? { ...q, likedBy: data.likedBy } : q);
        
        return {
          ...prev,
          likedQuotes: updateQuotes(prev.likedQuotes),
          commentedQuotes: updateQuotes(prev.commentedQuotes)
        };
      });
    };

    socket.on("quote-liked", handleQuoteLiked);

    return () => {
      socket.off("quote-liked", handleQuoteLiked);
    };
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#faf9f6]">
        <Header />
        <div className="flex justify-center items-center h-[60vh]"><Loader2 className="w-8 h-8 animate-spin text-[#283d58]" /></div>
      </div>
    );
  }

  if (error || !profile) {
     return (
      <div className="min-h-screen bg-[#faf9f6]">
        <Header />
        <div className="flex justify-center items-center h-[60vh] text-gray-500 font-medium">{error}</div>
      </div>
    );
  }

  const { user, likedQuotes, commentedQuotes } = profile;
  
  const isOwnProfile = isAuthenticated && currentUser && id === (currentUser._id);
  
  // Format joined date 
  const joinedDate = new Date(user.createdAt).toLocaleDateString("en-US", { month: "short", year: "numeric" });
  
  const displayedQuotes = activeTab === "liked" ? likedQuotes : commentedQuotes;

  return (
    <div className="min-h-screen bg-[#faf9f6] pb-20">
      <Header />
      
      <main className="max-w-[75rem] mx-auto flex justify-center px-4 md:px-8 mt-12 flex flex-col md:flex-row gap-10">
        
        {/* --- Left Sidebar (Profile Card) --- */}
        <aside className="w-full md:w-[400px] flex-shrink-0">
          <div className="bg-white rounded-6xl p-8 shadow-[0_2px_15px_-3px_rgba(0,0,0,0.04)] border border-gray-100 flex flex-col items-center text-center relative">
            <div className="relative mb-4">
              <img 
                src={user.avatar && user.avatar !== "" ? user.avatar : "/profile.png"} 
                alt={`${user.firstName} ${user.lastName}`} 
                className="w-28 h-28 rounded-full object-cover shadow-sm border-2 border-white"
              />
            </div>
            
            <h1 className="text-2xl font-bold text-[#1f2937] leading-tight flex items-center justify-center gap-2">
                {user.firstName} {user.lastName} 
            </h1>
            <p className="text-gray-500 text-sm font-medium mt-1">@{user.firstName.toLowerCase()}_{user.lastName.toLowerCase()}</p>
            
            <p className="text-gray-700 text-[15px] mt-6 leading-relaxed italic border-b border-gray-100 pb-6 w-full px-2">
              {user.bio || "Lover of words, seeking inspiration in everyday life. ✨ Sharing thoughts & favorite quotes."}
            </p>
            
            <div className="flex items-center justify-center gap-2 text-sm w-full mt-6 text-gray-800 font-semibold" style={{ cursor: "pointer" }}>
               <button 
                 onClick={() => openModal('following')}
                 className="flex gap-1 hover:underline focus:outline-none transition-colors"
               >
                 <span className="text-gray-900">{user.followingCount}</span> <span className="text-gray-500 font-normal">Following</span> 
               </button>
               <span className="text-gray-300">|</span> 
               <button 
                 onClick={() => openModal('followers')}
                 className="flex gap-1 hover:underline focus:outline-none transition-colors"
               >
                 <span className="text-gray-900">{user.followersCount}</span> <span className="text-gray-500 font-normal">Followers</span>
               </button>
            </div>
            <p className="text-xs text-gray-400 mt-2 font-medium">Joined {joinedDate}</p>
            
            <div className="flex items-center gap-1.5 text-gray-500 text-sm mt-5 w-full justify-center">
              {user.country && (
                <>
                  <MapPin className="w-4 h-4" />
                  <span>{user.country}</span>
                </>
              )}
              
            </div>
            {/* mentual friend */}
            {profile.mutualFriends?.length > 0 && !isOwnProfile && (
              <div className=" pt-3 mt-2 text-[12px] text-gray-500 flex items-center gap-2 flex-nowrap overflow-hidden">

                {/* avatars */}
                <div className="flex items-center flex-shrink-0">
                  {profile.mutualFriends.slice(0, 3).map((u:any, index:number) => (
                    <img
                      key={u._id || index}
                      src={u.avatar || "/profile.png"}
                      className={`w-5 h-5 rounded-full border border-white shadow-sm ${index !== 0 ? "-ml-2" : ""
                        }`}
                    />
                  ))}
                </div>

                {/* text */}
                <span className="whitespace-nowrap truncate">
                  Followed by{" "}

                  {profile.mutualFriends.slice(0, 2).map((u:any, index:number) => (
                    <span key={u._id}>
                      <Link
                        to={`/user/show/${u._id}`}
                        className="font-semibold text-[#283d58] hover:underline"
                      >
                        {u.firstName} {u.lastName}
                      </Link>

                      {index === 0 && profile.mutualFriends.length > 1 && ", "}
                    </span>
                  ))}

                  {profile.mutualFriends.length > 2 && (
                    <>
                      {" "}and{" "}
                      <span className="font-medium">
                        +{profile.mutualFriends.length - 2} more
                      </span>
                    </>
                  )}
                </span>

              </div>
            )}
                         <div className="flex gap-3 w-full mt-8">
                {isOwnProfile ? (
                  <Link 
                    to="/user/edit"
                    className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl font-semibold text-[15px] transition-all duration-300 bg-gray-100 text-[#1f2937] hover:bg-gray-200 border border-gray-200"
                  >
                    Edit Profile
                  </Link>
                ) : (
                  <>
                    <button 
                       onClick={toggleFollow}
                       disabled={pendingFollow || !isAuthenticated}
                       className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl font-semibold text-[15px] transition-all duration-300 ${
                          user.isFollowing 
                         ? "bg-gray-200 text-gray-600 hover:bg-red-50 hover:text-red-500"
                         : "bg-[#283d58] text-white hover:bg-[#1f2f45]"
                       }`}
                    >
                       {user.isFollowing ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                       {user.isFollowing ? "Following" : "Follow"}
                    </button>
                    
                    <button 
                      onClick={() => setIsReportModalOpen(true)}
                      className="p-3 rounded-xl bg-gray-50 text-gray-400 hover:text-red-500 hover:bg-red-50 transition-all border border-gray-100"
                      title="Report User"
                    >
                      <Flag className="w-5 h-5" />
                    </button>
                  </>
                )}
             </div>


             {/* ── Admin: Ban User ── */}
             {currentUser?.role === "admin" && !isOwnProfile && user.role !== "admin" && (
               <button
                 onClick={() => {
                   const reason = window.prompt("Enter reason for permanent ban:");
                   if (!reason) return;
                   axios.post(`${API}/api/admin/users/${user._id}/ban`, { reason, until: null }, { 
                     headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
                   })
                   .then(() => alert(`${user.firstName} has been permanently banned.`))
                   .catch((err) => alert(err.response?.data?.message || "Ban failed"));
                 }}
                 className="w-full mt-3 flex items-center justify-center gap-2 py-3 rounded-xl font-semibold text-[15px] transition-all duration-300 bg-red-50 text-red-500 hover:bg-red-100 border border-red-200"
               >
                 <Ban className="w-4 h-4" />
                  Ban User (Admin)
                </button>
              )}

              {/* ── Admin: Show all reports ── */}
              {currentUser?.role === "admin" && (user.reports?.totalReports || 0) > 0 && (
                <button
                  onClick={() => setIsReportsHistoryModalOpen(true)}
                  className="w-full mt-3 flex items-center justify-center gap-2 py-3 rounded-xl font-semibold text-[15px] transition-all duration-300 bg-amber-50 text-amber-600 hover:bg-amber-100 border border-amber-200"
                >
                  <Flag className="w-4 h-4" />
                  Show all reports ({user.reports?.totalReports})
                </button>
              )}
          </div>
        </aside>
        
        {/* --- Right Area (Tabs & Quotes Grid) --- */}
        <section className="flex-1">
          
          {/* Tabs */}
          <div className="flex items-center gap-6 mb-8 border-b border-gray-200">
             <button 
                onClick={() => setActiveTab("liked")}
                className={`pb-4 px-2 text-[15px] font-bold transition-colors relative ${activeTab === "liked" ? "text-gray-900" : "text-gray-400 hover:text-gray-600"}`}
             >
                Liked Quotes
               
             </button>
             
             <button 
                onClick={() => setActiveTab("commented")}
                className={`pb-4 px-2 text-[15px] font-bold transition-colors relative ${activeTab === "commented" ? "text-gray-900" : "text-gray-400 hover:text-gray-600"}`}
             >
                Commented Quotes
                
             </button>
          </div>
          
          {/* Quotes Grid */}
          {displayedQuotes.length === 0 ? (
             <div className="text-center py-20 text-gray-400 bg-white rounded-3xl border border-gray-100 border-dashed">
              <p>No {activeTab == "liked" ?"likes":"Comments"}  have been added yet.</p>
             </div>
          ) : (
              <div className="space-y-8">
                {displayedQuotes.map((e: any) => (
                  <div
                    key={e._id}
                    className="flex items-start gap-4 border-b border-gray-200 py-6 hover:bg-gray-50 transition-colors px-2 rounded"
                  >
                    {/* Avatar + Header */}
                    <Link
                      to={`/Quote/${e._id}`}
                      className="flex items-start gap-4 flex-shrink-0"
                    >
                      {e.quoteAvatar ? (
                        <img
                          src={e.quoteAvatar}
                          alt={e.actor}
                          className="w-12 h-12 rounded-full object-cover mt-1"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-full bg-gray-400 flex items-center justify-center mt-1">
                          <span className="text-white text-lg font-bold">
                            {e.actor?.charAt(0)}
                          </span>
                        </div>
                      )}
                    </Link>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      {/* Actor name + subtitle */}
                      <Link to={`/Quote/${e._id}`}>
                        <div className="mb-3 text-left">
                          <p className="text-sm font-semibold text-gray-900">{e.actor}</p>
                          <p className="text-xs text-gray-500">Quotes · Public Figure</p>
                        </div>
                      </Link>

                      {/* Quote text */}
                      <p
                        className="text-[15px] leading-relaxed text-gray-900 mb-2 text-left"
                        style={{ fontFamily: "'Playfair Display', serif" }}
                      >
                        "{e.quote}"
                      </p>

                      {/* Attribution */}
                      <p className="text-sm font-semibold text-gray-700 mb-1 text-left">
                        — {e.actor}
                      </p>

                      {/* Tags */}
                      {e.tags && e.tags.length > 0 && (
                        <div className="text-xs text-gray-400 mb-4 text-left">
                          tags:{" "}
                          {e.tags.map((tag: string, i: number) => (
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
                          className={`flex items-center gap-2 px-3 py-2 rounded text-sm font-semibold transition-colors ${
                              currentUser && e.likedBy?.some((liker: any) => liker._id === currentUser._id)
                            ? "text-[#1e2d40]  hover:opacity-90 "
                            : "text-gray-500 hover:bg-gray-100 hover:text-gray-800"
                            }`}
                          onClick={(ev) => {
                            ev.preventDefault();
                            ev.stopPropagation();
                            handleLike(e._id);
                          }}
                        >
                          <ThumbsUp
                            className={`w-[18px] h-[18px] ${
                                currentUser && e.likedBy?.some((liker: any) => liker._id === currentUser._id)
                              ? "text-[#1e2d40] fill-[#1e2d40] stroke-[#1e2d40] stroke-[1.5]"
                              : "text-gray-500"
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
                          </p>
                          <div className="w-1.5 h-1.5 bg-gray-500 rounded-full"></div>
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
                              setProfile((prev: any) => {
                                if (!prev) return prev;
                                const updateQuotes = (quotes: any[]) => 
                                  quotes.map(q => q._id === e._id ? { ...q, comments: updatedComments } : q);
                                return {
                                  ...prev,
                                  likedQuotes: updateQuotes(prev.likedQuotes),
                                  commentedQuotes: updateQuotes(prev.commentedQuotes)
                                };
                              });
                            }}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                ))}
            </div>
          )}
          
        </section>
      </main>
      
      {/* --- Modal --- */}
      {modalType && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm px-4 shadow-2xl">
          <div className="bg-white rounded-3xl w-full max-w-md max-h-[80vh] flex flex-col shadow-xl overflow-hidden relative border border-gray-100">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 bg-gray-50/50">
              <h2 className="text-lg font-bold text-[#1f2937] capitalize">
                {modalType}
              </h2>
              <button onClick={closeModal} className="text-gray-400 hover:text-gray-600 transition bg-white rounded-full p-1 border border-gray-100 hover:shadow-sm">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="flex-1 overflow-y-auto p-2 scrollbar-thin scrollbar-thumb-gray-200">
              {loadingModal ? (
                <div className="flex items-center justify-center h-40">
                  <Loader2 className="w-6 h-6 animate-spin text-[#283d58]" />
                </div>
              ) : modalUsers.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-40 text-gray-400 text-sm">
                  <p>No {modalType} found.</p>
                </div>
              ) : (
                <ul className="flex flex-col gap-1 p-2">
                  {modalUsers.map((u) => (
                    <li key={u._id} className="flex items-center justify-between  p-2 hover:bg-gray-50 rounded-2xl transition">
                      {u._id !== currentUser?._id ? (<Link to={`/user/show/${u._id}`} onClick={closeModal} className="flex items-center  overflow-hidden group">
                        <img
                          src={u.avatar && u.avatar !== "" ? u.avatar : "/profile.png"}
                          alt={u.firstName}
                          className="w-12 h-12 rounded-full object-cover border border-gray-200 shadow-sm"
                        />
                        <div className="truncate flex-1 ml-3">
                          <p className="font-bold text-sm text-[#1f2937] truncate group-hover:text-[#283d58] transition-colors">{u.firstName} {u.lastName}</p>
                          <p className="text-xs text-gray-500 font-medium truncate">@{u.firstName.toLowerCase()}_{u.lastName.toLowerCase()}</p>
                        </div>
                      </Link>) : 
                      (
                        <Link to={`/user/show/${u._id}`} onClick={closeModal} className="flex items-center  overflow-hidden group">
                        <img
                          src={u.avatar && u.avatar !== "" ? u.avatar : "/profile.png"}
                          alt={u.firstName}
                          className="w-12 h-12 rounded-full object-cover border border-gray-200 shadow-sm"
                        />
                        <div className="truncate flex-1 ml-3">
                          <p className="font-bold text-sm text-[#1f2937] truncate group-hover:text-[#283d58] transition-colors">{u.firstName} {u.lastName}</p>
                          <p className="text-xs text-gray-500 font-medium truncate">@{u.firstName.toLowerCase()}_{u.lastName.toLowerCase()}</p>
                        </div>
                      </Link>
                    )}
                      
                      {isAuthenticated && (!currentUser || u._id !== (currentUser._id )) ?(
                        <button 
                          onClick={() => toggleModalUserFollow(u._id, u.isFollowing)}
                          className={`ml-2 px-4 py-1.5 text-sm w-24  font-semibold rounded transition border shadow-sm ${
                            u.isFollowing 
                              ? "bg-gray-100 text-gray-700 hover:bg-red-50 text-center hover:text-red-600 border-transparent hover:border-red-100" 
                              : "bg-[#283d58] text-white hover:bg-[#1f2f45] border-[#283d58]"
                          }`}
                        >
                          {u.isFollowing ? "Following" : "Follow"}
                        </button>
                      ):(
                        <div className="w-[110px]"></div>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
      {/* --- Report Modal --- */}
      {isReportModalOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 backdrop-blur-sm px-4">
          <div className="bg-white rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-200">
            <div className="p-6 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-red-50 rounded-lg">
                  <Flag className="w-5 h-5 text-red-500" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-gray-900">Report User</h2>
                  <p className="text-sm text-gray-500">Tell us why you're reporting this profile.</p>
                </div>
              </div>
              <button 
                onClick={() => setIsReportModalOpen(false)}
                className="text-gray-400 hover:text-gray-600 p-2 hover:bg-white rounded-full transition border border-transparent hover:border-gray-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleReportUser} className="p-6 space-y-4">
              {reportSuccess ? (
                <div className="py-8 text-center animate-in zoom-in">
                  <div className="w-16 h-16 bg-green-50 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Check className="w-8 h-8 text-green-500" />
                  </div>
                  <h3 className="text-lg font-bold text-gray-900">Report Submitted</h3>
                  <p className="text-gray-500">Thank you for helping keep our community safe.</p>
                </div>
              ) : (
                <>
                  {reportError && (
                    <div className="p-3 bg-red-50 border border-red-100 rounded-xl text-red-600 text-sm font-medium">
                      {reportError}
                    </div>
                  )}

                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-700 ml-1">Reason for report</label>
                    <select
                      required
                      value={reportReason}
                      onChange={(e) => setReportReason(e.target.value)}
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-[15px] focus:ring-2 focus:ring-[#283d58] focus:border-transparent outline-none transition appearance-none cursor-pointer"
                    >
                      <option value="" disabled>Select a reason...</option>
                      {reportReasons.map(reason => (
                        <option key={reason} value={reason}>{reason}</option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-700 ml-1">
                      Additional details {reportReason !== "Other" && <span className="text-gray-400 font-normal">(Optional)</span>}
                    </label>
                    <textarea
                      required={reportReason === "Other"}
                      value={reportDetails}
                      onChange={(e) => setReportDetails(e.target.value)}
                      placeholder={reportReason === "Other" ? "Please explain in detail..." : "Provide any extra information (optional)..."}
                      rows={4}
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-[15px] focus:ring-2 focus:ring-[#283d58] focus:border-transparent outline-none transition resize-none"
                    />
                  </div>

                  <div className="flex gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setIsReportModalOpen(false)}
                      className="flex-1 py-3 rounded-xl font-bold text-gray-500 bg-gray-50 hover:bg-gray-100 transition"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmittingReport || !reportReason || (reportReason === "Other" && !reportDetails.trim())}
                      className="flex-1 py-3 rounded-xl font-bold text-white bg-[#283d58] hover:bg-[#1f2f45] disabled:opacity-50 disabled:cursor-not-allowed transition flex items-center justify-center gap-2"
                    >
                      {isSubmittingReport ? <Loader2 className="w-5 h-5 animate-spin" /> : "Submit Report"}
                    </button>
                  </div>
                </>
              )}
            </form>
          </div>
        </div>
      )}

      {/* --- Reports History Modal (Admin) --- */}
      {isReportsHistoryModalOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 backdrop-blur-sm px-4">
          <div className="bg-white rounded-3xl w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh] animate-in slide-in-from-bottom duration-300">
            <div className="p-6 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-amber-100 rounded-xl">
                  <Flag className="w-6 h-6 text-amber-600" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-gray-900">Report History</h2>
                  <p className="text-sm text-gray-500">All reports submitted against {user.firstName}.</p>
                </div>
              </div>
              <button 
                onClick={() => setIsReportsHistoryModalOpen(false)}
                className="text-gray-400 hover:text-gray-600 p-2 hover:bg-white rounded-full transition border border-transparent hover:border-gray-100 shadow-sm"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {!user.reports?.history || user.reports.history.length === 0 ? (
                <div className="text-center py-12">
                  <p className="text-gray-400 italic">No reports found for this user.</p>
                </div>
              ) : (
                [...user.reports.history].reverse().map((report, idx) => (
                  <div key={idx} className="bg-gray-50 rounded-2xl p-5 border border-gray-100 relative group hover:bg-white hover:shadow-md transition-all duration-300">
                    <div className="flex justify-between items-start mb-3">
                      <span className="px-3 py-1 bg-amber-100 text-amber-700 text-[11px] font-bold rounded-full uppercase tracking-wider">
                        {report.reason}
                      </span>
                      <div className="flex flex-col items-end">
                        <span className="text-xs text-gray-500 font-semibold">
                          {new Date(report.timestamp).toLocaleDateString("en-GB", { day: 'numeric', month: 'short', year: 'numeric' })}
                        </span>
                        <span className="text-[10px] text-gray-400">
                          {new Date(report.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    </div>
                    {report.details ? (
                      <p className="text-sm text-gray-700 leading-relaxed bg-white/50 p-4 rounded-xl border border-dotted border-gray-200">
                        {report.details}
                      </p>
                    ) : (
                      <p className="text-xs text-gray-400 italic">No additional details provided.</p>
                    )}
                  </div>
                ))
              )}
            </div>

            <div className="p-6 bg-gray-50/50 border-t border-gray-100 flex justify-end">
              <button
                onClick={() => setIsReportsHistoryModalOpen(false)}
                className="px-8 py-3 rounded-xl font-bold bg-[#283d58] text-white hover:bg-[#1f2f45] transition-all shadow-lg active:scale-95"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      <LikesModal 
        isOpen={isLikesModalOpen} 
        onClose={() => setIsLikesModalOpen(false)} 
        likers={selectedLikers} 
      />
    </div>
  );
};

export default UserShow;
