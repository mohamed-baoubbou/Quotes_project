import React, { useState, useEffect, useRef } from "react";
import { Bell, Search, X, LogOut, User as UserIcon, Users, ShieldCheck, Menu } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import axios from "axios";
import { socket } from "../socket";

interface HeaderProps {
  name_topic?: string;
}

const Header: React.FC<HeaderProps> = ({ name_topic }) => {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();

  const [searchValue, setSearchValue] = useState<string>("");
  const [allTags, setAllTags] = useState<string[]>([]);
  const [tagSuggestions, setTagSuggestions] = useState<string[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

  useEffect(() => {
    setSearchValue(name_topic ?? "");
  }, [name_topic]);

  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [unreadCount, setunreadCount] = useState<number>(0);
  const notifRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!user) return;
    axios
      .get(`http://localhost:5000/api/notification/${user?._id}`)
      .then((res) => {
        setNotifications(res.data.notifications);
        setunreadCount(res.data.unreadCount);
        console.log(res.data.unreadCount);
      })
      .catch((err) => {
        console.error(err);
        setNotifications([]);
      });

    const joinRoom = () => {
      if (user?._id) {
        console.log(`[Socket] Emitting join-user for ${user._id}`);
        socket.emit("join-user", String(user._id));
      }
    };

    if (socket.connected) {
      console.log(`[Socket] Already connected, executing joinRoom`);
      joinRoom();
    }

    const handleConnect = () => {
      console.log(`[Socket] Connected event fired, executing joinRoom`);
      joinRoom();
    };
    socket.on("connect", handleConnect);

    const handleNewNotification = (newNotif: any) => {
      console.log(`[Socket] Received new-notification!`, newNotif);
      setNotifications((prev) => [newNotif, ...prev]);
      setunreadCount((prev) => prev + 1);
    };

    socket.on("new-notification", handleNewNotification);

    return () => {
      socket.off("connect", handleConnect);
      socket.off("new-notification", handleNewNotification);
    };
  }, [user]);

  useEffect(() => {
    axios
      .get("http://localhost:5000/api/quotes/topics")
      .then((res) => setAllTags(res.data || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setSearchValue(val);
    if (val.trim() === "") {
      setTagSuggestions([]);
      setShowSuggestions(false);
      return;
    }
    const q = val.trim().toLowerCase();
    const matches = allTags
      .filter((tag) => tag.toLowerCase().includes(q))
      .sort((a, b) => {
        const aStarts = a.toLowerCase().startsWith(q);
        const bStarts = b.toLowerCase().startsWith(q);
        if (aStarts && !bStarts) return -1;
        if (!aStarts && bStarts) return 1;
        return a.localeCompare(b);
      })
      .slice(0, 8);
    setTagSuggestions(matches);
    setShowSuggestions(true);
  };

  const navigateToTag = (tag: string) => {
    setShowSuggestions(false);
    setSearchValue(tag);
    setMobileSearchOpen(false);
    setMobileMenuOpen(false);
    navigate(`/Quotes/Topic/${tag.toLowerCase().replace(/\s+/g, "-")}`);
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter") return;
    const tag = searchValue.trim();
    if (!tag) return;
    const exact = tagSuggestions.find((t) => t.toLowerCase() === tag.toLowerCase());
    navigateToTag(exact ?? tag);
  };

  const handleLogout = () => {
    setDropdownOpen(false);
    setMobileMenuOpen(false);
    logout();
    navigate("/login");
  };

  const markAsRead = async (id: string) => {
    try {
      await axios.put(`http://localhost:5000/api/notification/read/${id}`);
      setNotifications((prev) =>
        prev.map((n) => (n._id === id ? { ...n, isRead: true } : n))
      );
      setunreadCount((prev) => Math.max(prev - 1, 0));
    } catch (err) {
      console.error(err);
    }
  };

  const SuggestionsList = () => (
    <>
      {tagSuggestions.length > 0 ? (
        <ul>
          {tagSuggestions.map((tag) => {
            const q = searchValue.trim().toLowerCase();
            const idx = tag.toLowerCase().indexOf(q);
            const before = tag.slice(0, idx);
            const match = tag.slice(idx, idx + q.length);
            const after = tag.slice(idx + q.length);
            return (
              <li
                key={tag}
                onMouseDown={() => navigateToTag(tag)}
                className="flex items-center gap-2.5 px-3 py-2.5 cursor-pointer hover:bg-[#253545] text-[#d0dce8] text-xs transition-colors group"
              >
                <Search className="w-3 h-3 text-[#4a6580] flex-shrink-0" />
                <span>
                  {before}
                  <span className="text-white font-bold">{match}</span>
                  {after}
                </span>
                <span className="ml-auto text-[10px] text-[#4a6580] group-hover:text-[#7a90a4]">tag</span>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="px-3 py-4 text-center text-[#7a90a4] text-xs">
          No tags found for "<span className="text-white">{searchValue}</span>"
        </div>
      )}
    </>
  );

  return (
    <header className="w-full bg-[#1e2d40] shadow-[0_2px_8px_rgba(0,0,0,0.35)] shrink-0 font-sans relative z-40">

      {/* ── Main bar ── */}
      <div className="flex items-center justify-between px-4 sm:px-6 lg:px-14 py-4 gap-4">

        {/* Logo */}
        <div className="flex items-center gap-2 flex-shrink-0">
          <i className="fa-solid fa-feather-pointed text-[#e0e8f0] text-3xl sm:text-4xl" />
          <div>
            <Link
              to="/"
              className="font-bold text-white text-2xl sm:text-3xl leading-none block"
              style={{ fontFamily: "'Dancing Script', cursive" }}
            >
              Quote
            </Link>
            <p className="text-[#8aa4be] text-[10px] hidden sm:block leading-none mt-0.5">Social Media Platform</p>
          </div>
        </div>

        {/* Desktop Nav */}
        <nav className="hidden lg:flex gap-5 items-center text-sm text-[#c8d8e8] flex-shrink-0">
          <Link to="/" className="hover:text-white transition-colors">Home</Link>
          <Link to="/authors" className="hover:text-white transition-colors">Authors</Link>
          <Link to="/topics" className="hover:text-white transition-colors">Topics</Link>
          <Link to="/daily" className="hover:text-white transition-colors">Quotes of the day</Link>
          {user?.role === "admin" && (
            <>
              <Link
                to="/admin/quotes"
                className="flex items-center mx-auto gap-1.5 px-2.5 py-1 rounded-md text-[13px] font-semibold bg-amber-400/15 text-amber-300 border border-amber-400/30 hover:bg-amber-400/25 hover:text-amber-200 transition-all duration-200"
              >
                <ShieldCheck className="w-3.5 h-3.5" /> Quotes
              </Link>
              <Link
                to="/admin/users"
                className="flex items-center mx-auto  gap-1.5 px-2.5 py-1 rounded-md text-[13px] font-semibold bg-amber-400/15 text-amber-300 border border-amber-400/30 hover:bg-amber-400/25 hover:text-amber-200 transition-all duration-200"
              >
                <ShieldCheck className="w-3.5 h-3.5" /> Users
              </Link>
            </>
          )}
        </nav>

        {/* Desktop Search */}
        <div ref={searchRef} className="relative hidden md:block flex-shrink-0">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#7a90a4]" />
          <input
            type="text"
            placeholder="Search by tag…"
            value={searchValue}
            onChange={handleSearchChange}
            onKeyDown={handleSearchKeyDown}
            onFocus={() => searchValue.trim() && tagSuggestions.length > 0 && setShowSuggestions(true)}
            className="pl-8 pr-7 py-1.5 rounded-md border border-[#2e4258] bg-[#253545] text-[#d0dce8] text-xs w-48 lg:w-64 outline-none focus:border-[#4a6580] transition-colors"
          />
          {searchValue && (
            <button
              onClick={() => { setSearchValue(""); setTagSuggestions([]); setShowSuggestions(false); }}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-[#7a90a4] hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          {showSuggestions && (
            <div className="absolute top-full left-0 mt-1.5 w-64 bg-[#1a2a3a] border border-[#2e4258] rounded-lg shadow-2xl z-50 overflow-hidden">
              <SuggestionsList />
            </div>
          )}
        </div>

        {/* Right actions */}
        <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">

          {/* Mobile search toggle */}
          <button
            className="md:hidden text-[#c8d8e8] hover:text-white transition-colors p-1"
            onClick={() => setMobileSearchOpen(v => !v)}
            aria-label="Toggle search"
          >
            <Search className="w-5 h-5" />
          </button>

          {/* Notifications */}
          <div ref={notifRef} className="relative">
            <button
              onClick={() => setNotifOpen((v) => !v)}
              className="flex items-center justify-center relative focus:outline-none p-1"
            >
              <Bell className="w-[18px] h-[18px] text-[#c8d8e8] hover:text-white transition-colors" />
              {unreadCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[16px] h-[16px] px-1 bg-red-500 text-white text-[10px] font-bold flex items-center justify-center rounded-full border border-[#1e2d40]">
                  {unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 top-[calc(100%+12px)] w-[290px] sm:w-[340px] bg-white rounded-2xl shadow-[0_8px_30px_rgba(0,0,0,0.15)] border border-gray-100 overflow-hidden z-50">
                <div className="px-4 py-3 border-b border-gray-100 bg-gray-50/50">
                  <h3 className="text-sm font-bold text-[#283d58]">Notifications</h3>
                </div>
                <div className="max-h-[350px] overflow-y-auto">
                  {notifications.length === 0 ? (
                    <div className="px-4 py-10 text-center text-sm text-gray-500 font-medium">
                      No notifications right now.
                    </div>
                  ) : (
                    <ul className="flex flex-col divide-y divide-gray-50">
                      {notifications.map((notif: any) => (
                        <li
                          key={notif._id}
                          onClick={() => markAsRead(notif._id)}
                          className={`flex gap-1 items-center px-4 py-4 hover:bg-gray-50 transition-colors w-full ${notif.isRead ? "" : "bg-[#e5e7eb]"}`}
                        >
                          <Link to={`/user/show/${notif.sender?._id}`} onClick={() => setNotifOpen(false)} className="flex-shrink-0 mt-0.5">
                            <img
                              src={notif.sender?.avatar || "/profile.png"}
                              alt={notif.sender?.firstName || "User"}
                              className="w-10 h-10 rounded-full object-cover border border-gray-200 shadow-sm"
                            />
                          </Link>
                          <div className="flex flex-col flex-1 overflow-hidden pr-2">
                            <Link
                              to={notif.quoteId ? `/Quote/${notif.quoteId}?commentId=${notif.commentId}${notif.isDailyQuote ? '&apiPrefix=daily-quotes' : ''}#comment-${notif.commentId}` : `/user/show/${notif.sender?._id}`}
                              onClick={() => setNotifOpen(false)}
                            >
                              <p className="text-[12px] text-gray-800 leading-snug break-words">
                                <span className="font-bold mr-1">{notif.sender?.firstName || ""} {notif.sender?.lastName || ""}</span>
                                {notif.type === 'follow' ? "started following you." : notif.message}
                              </p>
                            </Link>
                            <p className="text-[10px] uppercase tracking-wider text-gray-400 mt-1.5 font-bold">
                              {new Date(notif.createdAt).toLocaleDateString()} • {new Date(notif.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </p>
                          </div>
                          {!notif.isRead && <div className="w-2 h-2 mt-2 bg-blue-500 rounded-full flex-shrink-0" />}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Friends icon — hidden on small mobile */}
          <Link to="/friends" className="hidden sm:block p-1">
            <Users className="w-[18px] h-[18px] text-[#c8d8e8] hover:text-white transition-colors" />
          </Link>

          {/* Auth area */}
          {isAuthenticated ? (
            <div ref={dropdownRef} className="relative">
              <button
                onClick={() => setDropdownOpen((v) => !v)}
                className="flex items-center gap-1.5 focus:outline-none group"
                aria-label="User menu"
              >
                <img
                  src={user?.avatar || "/profile.png"}
                  className="w-8 h-8 sm:w-9 sm:h-9 rounded-full border-2 border-[#3a5570] group-hover:border-[#6a8aaa] transition-colors object-cover"
                  alt="avatar"
                />
                <svg
                  className={`w-3 h-3 text-[#7a90a4] transition-transform duration-200 hidden sm:block ${dropdownOpen ? "rotate-180" : ""}`}
                  fill="none" stroke="currentColor" viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </button>

              {dropdownOpen && (
                <div className="absolute right-0 top-[calc(100%+10px)] w-56 bg-white rounded-2xl shadow-[0_8px_30px_rgba(0,0,0,0.15)] border border-gray-100 overflow-hidden z-50">
                  <div className="px-4 py-4 border-b border-gray-100 flex items-center gap-3">
                    <img
                      src={user?.avatar || "/profile.png"}
                      className="w-10 h-10 rounded-full object-cover border border-gray-200 flex-shrink-0"
                      alt="avatar"
                    />
                    <div className="overflow-hidden">
                      <p className="text-sm font-bold text-[#283d58] truncate">{user?.firstName} {user?.lastName}</p>
                      <p className="text-[11px] text-gray-400 truncate">{user?.email}</p>
                    </div>
                  </div>
                  <div className="py-2">
                    <Link to={`/user/show/${user?._id}`} onClick={() => setDropdownOpen(false)} className="flex items-center gap-3 px-4 py-2.5 text-sm text-gray-600 hover:bg-gray-50 hover:text-[#283d58] transition-colors">
                      <UserIcon className="w-4 h-4 text-gray-400" /> Profile
                    </Link>
                    <Link to="/friends" onClick={() => setDropdownOpen(false)} className="flex items-center gap-3 px-4 py-2.5 text-sm text-gray-600 hover:bg-gray-50 hover:text-[#283d58] transition-colors">
                      <Users className="w-4 h-4 text-gray-400" /> Browse People
                    </Link>
                    <div className="mx-4 my-1 h-px bg-gray-100" />
                    <button onClick={handleLogout} className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-red-500 hover:bg-red-50 transition-colors">
                      <LogOut className="w-4 h-4" /> Log out
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="hidden sm:flex gap-2 text-sm text-[#c8d8e8]">
              <Link to="/login" className="hover:text-white transition-colors px-2 py-1">Login</Link>
              <Link to="/signup" className="px-3 py-1 bg-[#b02060] text-white rounded-lg hover:opacity-90 transition-opacity">Sign Up</Link>
            </div>
          )}

          {/* Hamburger */}
          <button
            className="lg:hidden text-[#c8d8e8] hover:text-white transition-colors p-1 ml-1"
            onClick={() => setMobileMenuOpen(v => !v)}
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* Mobile search bar */}
      {mobileSearchOpen && (
        <div className="md:hidden px-4 pb-4 border-t border-[#2e4258] pt-3">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#7a90a4]" />
            <input
              type="text"
              placeholder="Search by tag…"
              value={searchValue}
              onChange={handleSearchChange}
              onKeyDown={handleSearchKeyDown}
              autoFocus
              className="pl-8 pr-7 py-2.5 rounded-md border border-[#2e4258] bg-[#253545] text-[#d0dce8] text-sm w-full outline-none focus:border-[#4a6580] transition-colors"
            />
            {searchValue && (
              <button
                onClick={() => { setSearchValue(""); setTagSuggestions([]); setShowSuggestions(false); }}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[#7a90a4] hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
            {showSuggestions && tagSuggestions.length > 0 && (
              <div className="absolute top-full left-0 mt-1.5 w-full bg-[#1a2a3a] border border-[#2e4258] rounded-lg shadow-2xl z-50 overflow-hidden">
                <SuggestionsList />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Mobile nav drawer overlay */}
      {mobileMenuOpen && (
        <div 
          className="lg:hidden fixed inset-0 bg-black/50 backdrop-blur-sm z-50 transition-opacity"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Mobile nav drawer panel */}
      <nav 
        className={`lg:hidden fixed top-0 right-0 h-full w-72 bg-[#1a2636] shadow-2xl z-50 transform transition-transform duration-300 ease-in-out flex flex-col ${
          mobileMenuOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between p-4 border-b border-[#2e4258]">
          <span className="font-bold text-white text-xl" style={{ fontFamily: "'Dancing Script', cursive" }}>Menu</span>
          <button onClick={() => setMobileMenuOpen(false)} className="text-[#c8d8e8] hover:text-white p-1">
            <X className="w-6 h-6" />
          </button>
        </div>
        
        <div className="flex flex-col px-4 py-2 text-[#c8d8e8] text-sm overflow-y-auto flex-1">
          {[
            { to: "/", label: "Home" },
            { to: "/authors", label: "Authors" },
            { to: "/topics", label: "Topics" },
            { to: "/daily", label: "Quotes of the day" },
            { to: "/friends", label: "Browse People" },
          ].map(({ to, label }) => (
            <Link key={to} to={to} onClick={() => setMobileMenuOpen(false)} className="py-4 border-b border-[#243548] hover:text-white transition-colors">
              {label}
            </Link>
          ))}
          {user?.role === "admin" && (
            <>
              <Link to="/admin/quotes" onClick={() => setMobileMenuOpen(false)} className="py-4 flex mx-auto border-b border-[#243548] text-amber-300 flex items-center gap-2"><ShieldCheck className="w-4 h-4" /> Admin Quotes</Link>
              <Link to="/admin/users" onClick={() => setMobileMenuOpen(false)} className="py-4 flex mx-auto border-b border-[#243548] text-amber-300 flex items-center gap-2"><ShieldCheck className="w-4 h-4" /> Admin Users</Link>
            </>
          )}
        </div>
        
        {!isAuthenticated && (
          <div className="p-4 border-t border-[#2e4258] flex flex-col gap-3">
            <Link to="/login" onClick={() => setMobileMenuOpen(false)} className="w-full text-center py-3 border border-[#2e4258] rounded-xl hover:bg-[#253545] transition-colors text-white">Login</Link>
            <Link to="/signup" onClick={() => setMobileMenuOpen(false)} className="w-full text-center py-3 bg-[#b02060] text-white rounded-xl hover:opacity-90 transition-opacity">Sign Up</Link>
          </div>
        )}
      </nav>
    </header>
  );
};

export default Header;