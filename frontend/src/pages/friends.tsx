import React, { useEffect, useState, useCallback } from "react";
import axios from "axios";
import { Search, UserPlus, Check, X, Filter, Loader2, Users } from "lucide-react";
import Header from "../components/header";
import { useAuth } from "../context/AuthContext";
import { Link } from "react-router-dom";
import Footer from "../components/footer";

const API = "http://localhost:5000";

interface MutualUser {
  _id: string;
  firstName: string;
  lastName: string;
  avatar?: string;
}

interface UserCard {
  _id: string;
  firstName: string;
  lastName: string;
  email: string;
  avatar?: string;
  bio?: string;
  likedTags?: string[];
  isFollowing: boolean;
  isFollowedBy: boolean;
  isMutual: boolean;
  mutualConnections: MutualUser[];

}

interface PaginatedResponse {
  users: UserCard[];
  totalUsers: number;
  totalPages: number;
  currentPage: number;
}

const Friends: React.FC = () => {
  const { isAuthenticated } = useAuth();

  const [users, setUsers] = useState<UserCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [query, setQuery] = useState("");
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [filterOpen, setFilterOpen] = useState(false);

  const [followOverride, setFollowOverride] = useState<Record<string, boolean>>({});
  const [pendingIds, setPendingIds] = useState<Set<string>>(new Set());

  const fetchUsers = useCallback(async (page: number) => {
    setLoading(true);
    setError(null);
    try {
      const res = await axios.get<PaginatedResponse>(`${API}/api/users?page=${page}&limit=20`);
      setUsers(res.data.users);
      setTotalPages(res.data.totalPages);
    } catch (err: any) {
      if (err.response?.status === 401) {
        setError("Please log in to browse people.");
      } else {
        setError("Failed to load users. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isAuthenticated) fetchUsers(currentPage);
    else {
      setLoading(false);
      setError("Please log in to browse people.");
    }
  }, [isAuthenticated, fetchUsers, currentPage]);

  const allTags = Array.from(
    new Set(users.flatMap((u) => u.likedTags ?? []))
  ).sort();

  const toggleFollow = async (userId: string, currentlyFollowing: boolean) => {
    if (pendingIds.has(userId)) return;

    setFollowOverride((prev) => ({ ...prev, [userId]: !currentlyFollowing }));
    setPendingIds((prev) => new Set(prev).add(userId));

    try {
      const action = currentlyFollowing ? "unfollow" : "follow";
      await axios.post(`${API}/api/users/${userId}/${action}`);
    } catch {
      setFollowOverride((prev) => ({ ...prev, [userId]: currentlyFollowing }));
    } finally {
      setPendingIds((prev) => {
        const next = new Set(prev);
        next.delete(userId);
        return next;
      });
    }
  };

  useEffect(() => {
    console.log(users)
  }, [users])

  const isFollowing = (user: UserCard) =>
    followOverride[user._id] !== undefined
      ? followOverride[user._id]
      : user.isFollowing;

  const filteredUsers = users.filter((user) => {
    const fullName = `${user.firstName} ${user.lastName}`.toLowerCase();
    const matchesQuery =
      query.trim() === "" ||
      fullName.includes(query.toLowerCase()) ||
      user.email.toLowerCase().includes(query.toLowerCase()) ||
      (user.bio ?? "").toLowerCase().includes(query.toLowerCase());

    const matchesTag =
      !activeTag ||
      (user.likedTags ?? []).includes(activeTag);

    return matchesQuery && matchesTag;
  });

  return (
    <div className="min-h-screen bg-white">
      <Header />

      <main className="max-w-[90rem] mx-auto px-4 py-20">

        <div className="text-center mb-10 sm:mb-16">
          <h1
            className="text-3xl sm:text-5xl lg:text-6xl font-bold mb-4"
            style={{ fontFamily: "'Dancing Script', cursive", color: "#283d58" }}
          >
            Find Your Next Inspiration
          </h1>
          <p className="text-gray-500 uppercase tracking-widest text-xs sm:text-sm font-bold px-4">
            Discover passionate readers and quote curators with similar tastes.
          </p>
          <div className="w-24 h-1.5 bg-[#b02060] mx-auto mt-6 rounded-full" />
        </div>

        <div className="flex flex-col sm:flex-row gap-3 mb-6 max-w-3xl mx-auto">
          <button
            onClick={() => setFilterOpen((v) => !v)}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl border font-semibold text-sm transition-all duration-200 ${filterOpen
              ? "bg-[#283d58] text-white border-[#283d58]"
              : "border-gray-200 text-[#283d58] hover:bg-gray-50"
              }`}
          >
            <Filter className="w-4 h-4" />
            Filter {activeTag && `· ${activeTag}`}
          </button>

          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search by name, email, or bio…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-gray-200 bg-white text-gray-700 text-sm outline-none focus:border-[#283d58] transition-colors"
            />
            {query && (
              <button
                onClick={() => setQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {filterOpen && allTags.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-10 max-w-3xl mx-auto">
            {allTags.map((tag) => (
              <button
                key={tag}
                onClick={() => setActiveTag((prev) => (prev === tag ? null : tag))}
                className={`px-4 py-1.5 rounded-full text-sm font-semibold border transition-all duration-200 ${activeTag === tag
                  ? "bg-[#283d58] text-white border-[#283d58]"
                  : "bg-white text-gray-600 border-gray-200 hover:border-[#283d58] hover:text-[#283d58]"
                  }`}
              >
                {tag}
              </button>
            ))}
          </div>
        )}

        {loading && (
          <div className="flex flex-col items-center justify-center py-32 gap-4 text-gray-400">
            <Loader2 className="w-8 h-8 animate-spin text-[#283d58]" />
            <p className="text-sm font-medium">Loading people…</p>
          </div>
        )}

        {!loading && error && (
          <div className="flex flex-col items-center justify-center py-32 gap-4">
            <Users className="w-12 h-12 text-gray-200" />
            <p className="text-gray-400 italic">{error}</p>
          </div>
        )}

        {!loading && !error && (
          <>
            {/* Mutual Friends Section */}
            {filteredUsers.some(u => (u.mutualConnections?.length || 0) > 0) && !query && !activeTag && (
              <div className="mb-12">
                <div className="flex items-center gap-3 mb-6">
                  <div className="p-2 bg-[#b02060]/10 rounded-xl">
                    <Users className="w-5 h-5 text-[#b02060]" />
                  </div>
                  <h2 className="text-xl font-bold text-[#283d58]">Mutual Enthusiasts</h2>
                  <span className="text-xs font-bold text-gray-400 uppercase tracking-widest bg-gray-100 px-2 py-1 rounded-md">People you may know</span>
                </div>
                <div className="flex gap-4 overflow-x-auto pb-6 -mx-4 px-4 scrollbar-hide">
                  {filteredUsers
                    .filter(u => (u.mutualConnections?.length || 0) > 0)
                    .slice(0, 8)
                    .map((user) => (
                      <div
                        key={`mutual-${user._id}`}
                        className="flex-shrink-0 w-72 bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-md transition-all p-5 flex flex-col items-center text-center relative group"
                      >
                        <div className="absolute top-3 right-3 flex -space-x-2">
                          {user.mutualConnections.slice(0, 3).map((m, i) => (
                            <img
                              key={m._id || i}
                              src={m.avatar || "/profile.png"}
                              alt={m.firstName}
                              className="w-6 h-6 rounded-full border-2 border-white shadow-sm"
                              title={`${m.firstName} follows them`}
                            />
                          ))}
                        </div>

                        <Link to={`/user/show/${user._id}`} className="flex flex-col items-center">
                          <img
                            src={user.avatar || "/profile.png"}
                            alt={user.firstName}
                            className="w-20 h-20 rounded-full object-cover border-4 border-white shadow-lg mb-3"
                          />
                          <h3 className="font-bold text-[#283d58] text-lg">{user.firstName} {user.lastName}</h3>
                          <p className="text-xs text-gray-400 font-medium mb-3">
                            {user.mutualConnections.length} mutual {user.mutualConnections.length === 1 ? 'connection' : 'connections'}
                          </p>
                        </Link>

                        <button
                          onClick={() => toggleFollow(user._id, isFollowing(user))}
                          disabled={pendingIds.has(user._id)}
                          className={`mt-auto w-full py-2 rounded-xl font-bold text-sm transition-all ${isFollowing(user)
                            ? "bg-gray-100 text-gray-500 hover:bg-red-50 hover:text-red-500"
                            : "bg-[#283d58] text-white hover:bg-[#1f2f45]"
                            }`}
                        >
                          {pendingIds.has(user._id) ? "..." : isFollowing(user) ? "Unfollow" : "Follow"}
                        </button>
                      </div>
                    ))}
                </div>
                <div className="w-full h-px bg-gray-100 mt-4 mb-12" />
              </div>
            )}

            {filteredUsers.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredUsers.map((user) => {
                  const following = isFollowing(user);
                  const pending = pendingIds.has(user._id);

                  return (
                    <article
                      key={user._id}
                      className="bg-gray-50 rounded-2xl border border-transparent hover:border-gray-200 hover:bg-white hover:shadow-md transition-all duration-300 p-6 flex flex-col gap-4"
                    >
                      <Link to={`/user/show/${user._id}`} className="">
                        <div className="flex items-center gap-4">

                          <img
                            src={user.avatar || "/profile.png"}
                            alt={`${user.firstName} ${user.lastName}`}
                            className="w-14 h-14 rounded-full object-cover border-2 border-white shadow-md flex-shrink-0"
                          />
                          <div className="overflow-hidden ">
                            <p
                              className="font-bold text-lg leading-tight truncate"
                              style={{ color: "#283d58" }}
                            >
                              {user.firstName} {user.lastName}
                            </p>
                            <p className="text-xs text-gray-700 font-medium truncate ml-8">
                              {user.email}
                            </p>
                          </div>
                        </div>
                        <div>
                          {user.bio && user.bio.trim() !== "" && (
                            <div className="font-semibold text-gray-400 text-[13px] text-left ml-16">
                              {user.bio ? user.bio?.length < 40
                                ? user.bio
                                : user.bio.slice(0, 40) + "..." : ""}
                            </div>

                          )}
                        </div>
                      </Link>


                      {(user.mutualConnections?.length ?? 0) > 0 && (
                        <div className="border-t border-gray-100 pt-3 mt-1">
                          <div className="text-[11px] text-gray-500 font-medium">



                            <span className="font-bold text-[#283d58]">

                              {user.mutualConnections.length === 1 && (
                                <div className="flex items-center gap-1">
                                  <img
                                    src={user.mutualConnections[0].avatar || "/profile.png"}
                                    className="w-5 h-5 rounded-full"
                                  />
                                  <p className="font-light text-gray-700">Followed by {" "}</p>

                                  <Link to={`/user/show/${user.mutualConnections[0]._id}`}>{user.mutualConnections[0].firstName}{" "}
                                    {user.mutualConnections[0].lastName}
                                  </Link>
                                </div >
                              )}

                              {user.mutualConnections.length === 2 && (
                                <div className="flex items-center gap-1">
                                  <span className="flex items-center">
                                    {user.mutualConnections?.slice(0, 3).map((u, index) => (
                                      <img
                                        key={u._id || index}
                                        src={u.avatar || "/profile.png"}
                                        className={`w-5 h-5 rounded-full border border-white ${index !== 0 ? "-ml-2" : ""
                                          }`}
                                      />
                                    ))}
                                  </span>
                                  <p className="font-light text-gray-700">Followed by {" "}</p>
                                  <Link to={`/user/show/${user.mutualConnections[0]._id}`}>{user.mutualConnections[0].firstName}{" "}
                                    {user.mutualConnections[0].lastName}
                                  </Link>{" "}
                                  and{" "}
                                  <Link to={`/user/show/${user.mutualConnections[1]._id}`}>{user.mutualConnections[1].firstName}{" "}
                                    {user.mutualConnections[1].lastName}
                                  </Link>
                                </div>
                              )}

                              {user.mutualConnections.length > 2 && (
                                <div className="flex items-center gap-1">

                                  <span className="flex items-center">
                                    {user.mutualConnections?.slice(0, 3).map((u, index) => (
                                      <img
                                        key={u._id || index}
                                        src={u.avatar || "/profile.png"}
                                        className={`w-5 h-5 rounded-full border border-white ${index !== 0 ? "-ml-2" : ""
                                          }`}
                                      />
                                    ))}
                                  </span>
                                  <p className="font-light text-gray-700">Followed by {" "}</p>
                                  <Link to={`user/show/${user.mutualConnections[0]._id}`}>{user.mutualConnections[0].firstName}{" "}
                                    {user.mutualConnections[0].lastName}
                                  </Link>
                                  ,{" "}
                                  <Link to={`user/show/${user.mutualConnections[1]._id}`}>{user.mutualConnections[1].firstName}{" "}
                                    {user.mutualConnections[1].lastName}
                                  </Link>
                                  {" "}and{" "}
                                  +{user.mutualConnections.length - 2} more
                                </div>
                              )}

                            </span>
                          </div>
                        </div>
                      )}
                      {(() => {
                        const isCurrentlyFollowing = following;
                        const isCurrentlyFollowedBy = user.isFollowedBy;
                        const isCurrentlyMutual = isCurrentlyFollowing && isCurrentlyFollowedBy;

                        if (isCurrentlyMutual) {
                          return (
                            <div className="border-t border-gray-100 pt-3 mt-1">
                              <p className="text-[11px] text-[#b02060] font-bold tracking-widest uppercase flex items-center gap-1">

                              </p>
                            </div>
                          );
                        }


                        return null;
                      })()}

                      <button
                        onClick={() => toggleFollow(user._id, following)}
                        disabled={pending}
                        className={`mt-auto w-full flex items-center justify-center gap-2 py-2.5 rounded-xl font-semibold text-sm transition-all duration-300 ${pending
                          ? "bg-gray-100 text-gray-400 cursor-not-allowed"
                          : following
                            ? "bg-gray-200 text-gray-600 hover:bg-red-50 hover:text-red-500"
                            : "bg-[#283d58] text-white hover:bg-[#1f2f45]"
                          }`}
                      >
                        {pending ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : following ? (
                          <>
                            <Check className="w-4 h-4" />
                            Following
                          </>
                        ) : (
                          <>
                            <UserPlus className="w-4 h-4" />
                            Follow
                          </>
                        )}
                      </button>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-24">
                <Users className="w-12 h-12 text-gray-200 mx-auto mb-4" />
                <p className="text-gray-300 italic text-lg">
                  No users match your search.
                </p>
              </div>
            )}

            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-4 mt-12">
                <button
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="px-5 py-2.5 rounded-xl border border-gray-200 text-[#283d58] font-semibold text-sm hover:bg-gray-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Previous
                </button>
                <div className="text-sm font-semibold text-gray-500">
                  Page {currentPage} of {totalPages}
                </div>
                <button
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                  className="px-5 py-2.5 rounded-xl border border-gray-200 text-[#283d58] font-semibold text-sm hover:bg-gray-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Next
                </button>
              </div>
            )}
          </>
        )}
      </main>

      <Footer />
    </div>
  );
};

export default Friends;
