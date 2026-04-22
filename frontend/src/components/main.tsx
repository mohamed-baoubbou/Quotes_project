import React, { useState, useEffect } from "react";
import axios from "axios";
import Footer from "./footer";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";


const POPULAR_TOPICS = [
  "Motivational", "Funny", "Inspirational", "Life", "Positive",
  "Friendship", "Love", "War", "Attitude", "Change"
];

const BG_IMAGES = [
  "/imgs%20for%20home%20page/Gemini_Generated_Image_ytfrzmytfrzmytfr.png",
  "/imgs%20for%20home%20page/_%20(1).jpeg",
  "/imgs%20for%20home%20page/_%20(3).jpeg",
  "/imgs%20for%20home%20page/_%20(4).jpeg"
];

const getQuoteTextSize = (text: string) => {
  const len = text?.length || 0;
  if (len < 50) return "text-2xl md:text-3xl font-bold";
  if (len < 100) return "text-xl md:text-2xl font-semibold";
  if (len < 180) return "text-lg md:text-xl font-medium";
  return "text-base md:text-lg font-normal";
};

const Main: React.FC = () => {
  const [quoteDay, setQuoteDay] = useState([]);
  const [randomQuotes, setRandomQuotes] = useState<any[]>([]);
  const [bestQuotes, setBestQuotes] = useState<any[]>([]);
  const [authorData, setAuthorData] = useState<any>(null);
  const [best_authors, setbestauthors] = useState<any[]>([]);

  useEffect(() => {
    const today = new Date().toISOString().split("T")[0];

    // Each fetch is independent — sections render as soon as THEIR data arrives
    axios
      .get(`http://localhost:5000/api/daily-quotes/date/${today}`)
      .then((res) => { if (res.data?.quotes?.length) setRandomQuotes(res.data.quotes); })
      .catch(() => {});

    axios
      .get("http://localhost:5000/api/quotes/best")
      .then((res) => { if (res.data?.length) setBestQuotes(res.data); })
      .catch(() => {});

    axios
      .get("http://localhost:5000/api/quotes/author?name=Oscar Wilde")
      .then((res) => { if (res.data?.quotes) setAuthorData(res.data); })
      .catch(() => {});

    axios
      .get("http://localhost:5000/api/quotes/best_authors")
      .then((res) => { if (res.data?.length) setbestauthors(res.data); })
      .catch(() => {});
  }, []);



  return (
    <main className="w-full relative flex flex-col min-h-[calc(100vh-10px)] bg-white">
      {/* ── 1. Hero Image ───────────────────────────────── */}
      <div className="relative w-full">
        <img
          src="/image%20montagne.png"
          alt="Hero background"
          className="w-full h-[280px] sm:h-[420px] md:h-[520px] lg:h-[600px] object-cover block"
        />

        {/* Gradient overlay */}
        <div className="absolute bottom-0 left-0 right-0 h-[190px] bg-gradient-to-b from-transparent to-white pointer-events-none" />

        {/* Hero text */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-[60%] text-center text-white w-[90%] max-w-[680px] px-4">
          <p className="text-[13px] tracking-[2px] uppercase opacity-85 mb-3">
            Quote of the Moment
          </p>

          <h1 className="font-serif font-bold leading-tight mb-2 text-shadow text-[clamp(1.6rem,3vw,2.4rem)]">
            "Be yourself; everyone else is already taken."
          </h1>

          <p className="text-sm opacity-85 mb-6">— Oscar Wilde</p>

          <div className="flex gap-3 justify-center">
            <Link to={"/Quotes"} className="px-6 py-2.5 rounded-md bg-[#b02060] text-white font-semibold text-sm transition-opacity hover:opacity-85">
              Best Quotes
            </Link>

            <Link to={"/daily"} className="px-6 py-2.5 rounded-md bg-[#4a3fa0] text-white font-semibold text-sm transition-opacity hover:opacity-85">
              Quotes Of The Day
            </Link>
          </div>
        </div>
      </div>
      {/* ── 1. Best Quotes ───────────────────────────── */}
      {bestQuotes.length > 0 && (
        <article className="w-full  max-w-[90rem] mx-auto px-4 py-16">
          <div className="text-center mb-12">
            <div className="flex items-center gap-14 group">
              <Link to={"/Quotes"}>
                <h2
                  className="font-bold text-left transition-colors duration-300 text-3xl sm:text-4xl"
                  style={{
                    fontFamily: "'Dancing Script', cursive",
                    color: "#283d58",
                  }}
                >
                  Best Quotes
                </h2></Link>

              <svg
                className="w-6 h-6 fill-[#283d58] transform transition-all duration-300 group-hover:translate-x-2 group-hover:fill-[#1f2f45]"
                viewBox="0 0 24 24"
              >
                <path d="M5.622.631A2.153 2.153 0 0 0 5 2.147c0 .568.224 1.113.622 1.515l8.249 8.34-8.25 8.34a2.16 2.16 0 0 0-.548 2.07c.196.74.768 1.317 1.499 1.515a2.104 2.104 0 0 0 2.048-.555l9.758-9.866a2.153 2.153 0 0 0 0-3.03L8.62.61C7.812-.207 6.45-.207 5.622.63z" />
              </svg>
            </div>
            <p className="text-gray-500 mt-2 tracking-wide uppercase text-sm font-semibold text-left">Most inspirational and popular quotes</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 max-w-[90rem] mx-auto">
            {bestQuotes.slice(0, 4).map((quote) => (
              <Link to={`Quote/${quote._id}`} className="relative p-6 md:p-8 rounded-2xl bg-gradient-to-br from-[#1e2d40] to-[#2e4258] text-white shadow-lg overflow-hidden group hover:shadow-xl transition-shadow duration-300">
                <svg className="absolute top-3 left-3 w-12 h-12 text-white/5" fill="currentColor" viewBox="0 0 24 24"><path d="M14.017 21v-7.391c0-5.704 3.731-9.57 8.983-10.609l.995 2.151c-2.432.917-3.995 3.638-3.995 5.849h4v10h-9.983zm-14.017 0v-7.391c0-5.704 3.748-9.57 9-10.609l.996 2.151c-2.433.917-3.996 3.638-3.996 5.849h3.983v10h-9.983z" /></svg>
                <div className="relative z-10 flex flex-col h-full justify-between">
                  <p className="font-serif text-xl md:text-2xl font-semibold leading-relaxed mb-4 text-shadow-sm line-clamp-5">
                    "{quote.quote}"
                  </p>
                  <div className="flex items-center gap-3 mt-auto">
                    <div className="w-6 h-[2px] bg-[#c084fc]" />
                    <p className="text-[11px] md:text-xs tracking-[1.5px] uppercase font-bold text-[#d8b4fe]">
                      {quote.actor || "Unknown"}
                    </p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </article>
      )}

      {/* ── 2. Random Quotes (Trending) ────────────────── */}
      <article className="w-full  max-w-[90rem] mx-auto px-4 py-14">
        <div className="flex items-center gap-14 group mb-16">
          <Link to={"/daily"}
            className="font-bold text-left transition-colors duration-300 text-3xl sm:text-4xl"
            style={{
              fontFamily: "'Dancing Script', cursive",
              color: "#283d58",
            }}
          >
            Quotes Of the Day
          </Link>

          <svg
            className="w-6 h-6 fill-[#283d58] transform transition-all duration-300 group-hover:translate-x-2 group-hover:fill-[#1f2f45]"
            viewBox="0 0 24 24"
          >
            <path d="M5.622.631A2.153 2.153 0 0 0 5 2.147c0 .568.224 1.113.622 1.515l8.249 8.34-8.25 8.34a2.16 2.16 0 0 0-.548 2.07c.196.74.768 1.317 1.499 1.515a2.104 2.104 0 0 0 2.048-.555l9.758-9.866a2.153 2.153 0 0 0 0-3.03L8.62.61C7.812-.207 6.45-.207 5.622.63z" />
          </svg>
        </div>
        {randomQuotes.length > 0 ? (
          <Link to={`/daily`} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {randomQuotes.slice(0, 4).map((quote, index) => (
              <div 
                key={quote._id} 
                className="relative h-[250px] md:h-[280px] rounded-xl overflow-hidden group shadow-[0_4px_15px_rgb(0,0,0,0.1)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_8px_25px_rgb(0,0,0,0.15)] cursor-pointer"
              >
                <img 
                  src={BG_IMAGES[index % BG_IMAGES.length]} 
                  alt="Quote Background" 
                  className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/50 to-black/30 transition-opacity duration-300 group-hover:opacity-90" />
                
                <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center text-white">
                  <svg className="w-8 h-8 text-white/40 mb-4 flex-shrink-0" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M14.017 21v-7.391c0-5.704 3.731-9.57 8.983-10.609l.995 2.151c-2.432.917-3.995 3.638-3.995 5.849h4v10h-9.983zm-14.017 0v-7.391c0-5.704 3.748-9.57 9-10.609l.996 2.151c-2.433.917-3.996 3.638-3.996 5.849h3.983v10h-9.983z" />
                  </svg>
                  <p className={`font-serif leading-snug mb-4 text-shadow max-w-full overflow-hidden line-clamp-4 ${getQuoteTextSize(quote.text)}`}>
                    {quote.text}
                  </p>
                  <div className="mt-auto">
                    <div className="w-8 h-[2px] bg-[#b02060] mx-auto mb-2" />
                    <p className="text-[11px] tracking-[1px] uppercase font-bold text-white/90">
                      {quote.author || "Unknown"}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </Link>
        ) : (
          <div className="text-center text-gray-500 py-12">Loading random quotes...</div>
        )}
      </article>

      {authorData && authorData.quotes.length > 0 && (
        <article className="w-full bg-[#f8f9fa] py-20 mt-10">

          {/* Section Title */}
          <div className=" max-w-[90rem] mx-auto px-4 mb-14">
            <h2
              className="text-left text-3xl sm:text-4xl"
              style={{
                fontFamily: "'Dancing Script', cursive",
                color: "#283d58",
              }}
            >
              In the Words of {authorData.author}
            </h2>
          </div>

          {/* Content */}
          <div className=" max-w-[90rem] mx-auto px-4 flex flex-col lg:flex-row items-center gap-16">

            {/* LEFT */}
            <div className="w-full lg:w-1/3 flex flex-col items-center lg:items-start gap-6">
              <div className="flex items-center gap-6">
                <div className="w-44 h-44 rounded-full overflow-hidden shadow-2xl border-4 border-white transition-transform hover:scale-105 duration-500">
                  <img
                    src={authorData.quotes[0].quoteAvatar}
                    alt={authorData.author}
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="flex flex-col items-center lg:items-start gap-3">
                  <h2
                    className="text-4xl font-bold"
                    style={{
                      fontFamily: "'Dancing Script', cursive",
                      color: "#283d58",
                    }}
                  >
                    {authorData.author}
                  </h2>

                  <p className="text-xs font-bold text-gray-400 tracking-widest uppercase">
                    {authorData.totalQuotes} Total Quotes
                  </p>

                  <Link to={`author/${authorData.author}`} className="mt-2 px-5 py-2 text-sm font-semibold rounded-full border transition-all duration-300 text-[#283d58] bg-white hover:bg-[#283d58] hover:text-white shadow-sm">
                    View All →
                  </Link >
                </div>
              </div>

              <p className="text-gray-600 leading-relaxed text-center lg:text-left max-w-md italic">
                "Explore the wit and wisdom of {authorData.author}, whose words
                continue to inspire generations."
              </p>
            </div>

            {/* RIGHT */}
            <div className="w-full lg:w-2/3 flex flex-col gap-6">
              {authorData.quotes.slice(0, 4).map((quote: any) => (
                <Link to={`/Quote/${quote._id}`}
                  key={quote._id}
                  className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100 hover:shadow-md transition-all duration-300 transform hover:-translate-x-1"
                >
                  <p className={`font-serif leading-relaxed text-gray-800 line-clamp-4 ${getQuoteTextSize(quote.quote)}`}>
                    "{quote.quote}"
                  </p>
                  <div className="mt-4 flex gap-2">
                    {quote.tags.map((tag: string) => (
                      <span key={tag} className="text-[10px] bg-gray-50 text-gray-400 px-2 py-1 rounded-md uppercase tracking-wider font-bold">
                        #{tag}
                      </span>
                    ))}
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </article>
      )}

      {/* ── 4. Topics & Best Authors ────────────────────── */}
      <article className="w-full  max-w-[90rem] mx-auto px-4 py-20">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-12 lg:gap-20">
          
          {/* Left Column: Popular Topics */}
          <div>
            <div className="mb-8 pl-1">
              <h2 className="text-3xl font-bold mb-2" style={{ fontFamily: "'Dancing Script', cursive", color: "#283d58" }}>Popular Topics </h2>
              
              <div className="w-12 h-1 bg-[#b02060] rounded-full" />
            </div>
            
            <div className="bg-white rounded-2xl shadow-[0_4px_20px_rgba(0,0,0,0.05)] border border-gray-100 overflow-hidden">
              <div className="divide-y divide-gray-50">
                {POPULAR_TOPICS.map((topic, index) => (
                  <Link to={`Quotes/Topic/${topic.toLowerCase().replace(/\s+/g, '-')}`} 
                    key={topic} 
                    className="flex items-center justify-between p-4 hover:bg-gray-50 transition-colors cursor-pointer group"
                  >
                    <div className="flex items-center gap-4">
                      <span className="text-xs font-bold text-gray-300 w-4">{String(index + 1).padStart(2, '0')}</span>
                      <span className="text-gray-700 font-medium group-hover:text-[#b02060] transition-colors">{topic}</span>
                    </div>
                    <svg className="w-4 h-4 text-gray-300 group-hover:text-[#b02060] transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" />
                    </svg>
                  </Link>
                ))}
              </div>
              <Link to={"/Topics"} className="w-full py-4 bg-gray-50/50 hover:bg-gray-100/80 text-gray-500 text-sm font-semibold transition-all flex items-center justify-center gap-2 group">
                More Topics
                <span className="group-hover:translate-x-1 transition-transform">→</span>
              </Link>
                
              
            </div>
          </div>

          {/* Right Column: Best Authors */}
          <div>
            <div className="mb-8 pl-1">
              <h2 className="text-3xl font-bold mb-2" style={{ fontFamily: "'Dancing Script', cursive", color: "#283d58" }}>Best Authors</h2>
              <div className="w-12 h-1 bg-[#4a3fa0] rounded-full" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {best_authors.slice(0, 10).map((author, index) => (
                <Link to={`/author/${author.actor}`} 
                  key={index} 
                  className="flex items-center gap-4 p-3 bg-white rounded-xl shadow-sm border border-gray-50 hover:shadow-md hover:border-gray-100 transition-all cursor-pointer group"
                >
                  <div className="relative w-16 h-16 flex-shrink-0">
                    <img 
                      src={author.quoteAvatar || "/profile.png"} 
                      alt={author.actor} 
                      className="w-full h-full object-cover rounded-full border border-gray-100"
                    />
                    <div className="absolute -bottom-1 -right-1 w-5 h-5 bg-white rounded-full flex items-center justify-center shadow-sm">
                      <span className="text-[10px] font-bold text-gray-400">#{index + 1}</span>
                    </div>
                  </div>
                  <div className="overflow-hidden">
                    <p className="font-semibold text-gray-800 truncate group-hover:text-[#4a3fa0] transition-colors">{author.actor}</p>
                    <p className="text-[10px] text-gray-400 uppercase tracking-wider font-medium">Verified Author</p>
                  </div>
                </Link>
              ))}
              {best_authors.length === 0 && (
                <p className="text-gray-400 text-sm italic col-span-full py-4">No authors found</p>
              )}
            </div>
            
            <div className="mt-8 flex justify-center">
              <Link to={"/Authors"} className="px-8 py-3 rounded-xl border border-gray-100 text-gray-600 font-semibold text-sm hover:border-[#4a3fa0] hover:text-[#4a3fa0] hover:shadow-sm transition-all flex items-center gap-2 group" >
                Browse More Authors
                <span className="group-hover:translate-x-1 transition-transform">→</span>
              </Link>
            </div>
          </div>
        </div>
      </article>

      {/* ── Footer ─────────────────────────────────────── */}
      <Footer />
    </main>
  );
};

export default Main;