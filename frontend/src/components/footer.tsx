import React from 'react';
import { Link } from 'react-router-dom';

const Footer: React.FC = () => {
  return (
    <footer className="relative mt-16 bg-gradient-to-br from-[#0f172a] via-[#132033] to-[#0b1220] text-gray-300 overflow-hidden">

      {/* Glow accent */}
      <div className="absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-yellow-400/40 to-transparent" />

      <div className="max-w-7xl mx-auto px-6 md:px-12 py-9 flex flex-col md:flex-row justify-between gap-10 md:gap-16">

        {/* LEFT */}
        <div className="md:w-1/2 space-y-5">
          <h2
            className="text-4xl font-bold text-white flex items-center gap-4 tracking-wide"
            style={{ fontFamily: "'Dancing Script', cursive" }}
          >
            <i className="fa-solid fa-feather-pointed  text-5xl drop-shadow-lg" />
            Quotes
          </h2>

          <p className="text-gray-400 text-sm leading-relaxed max-w-md">
            A modern social platform built for those who believe words have power.
            Discover inspiring quotes, explore legendary authors, and collect ideas
            that resonate deeply with your life. Share wisdom, save what moves you,
            and transform simple words into lasting inspiration.
          </p>

          <div className="flex items-center gap-4 pt-2">
            <span className="h-[2px] w-12 bg-yellow-400/60 rounded-full" />
            <span className="text-xs uppercase tracking-widest text-gray-500">
              Words that stay
            </span>
          </div>
        </div>

        {/* RIGHT */}
        <div>
          <h3 className="text-white font-semibold mb-8 text-xs uppercase tracking-[0.3em]">
            Explore
          </h3>

          <ul className="grid grid-cols-2 gap-x-8 sm:gap-x-16 gap-y-5 text-sm">
            {[
              ['Home', '/'],
              ['Quotes', '/Quotes'],
              ['Authors', '/authors'],
              ['Topics', '/topics'],
              ['Trending', '/Quotes'],
              ['Daily Quote', '/'],
            ].map(([label, path]) => (
              <li key={label}>
                <Link
                  to={path}
                  className="relative text-gray-400 transition-all duration-300 hover:text-yellow-400 after:absolute after:left-0 after:-bottom-1 after:h-[1px] after:w-0 after:bg-yellow-400 after:transition-all hover:after:w-full"
                >
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* BOTTOM */}
      <div className="border-t border-white/5 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-6 md:px-12 py-2 text-center text-xs text-gray-500">
          © {new Date().getFullYear()} <span className="text-gray-400">Quotes</span>. Crafted with words & meaning.
        </div>
      </div>
    </footer>
  );
};

export default Footer;