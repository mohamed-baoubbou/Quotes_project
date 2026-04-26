import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Header from "../components/header";
import { useDirectory } from "../context/DirectoryContext";
import Footer from "../components/footer";

const Authors: React.FC = () => {
  const {
    state: { authors, loading },
  } = useDirectory();

  const [searchTerm, setSearchTerm] = useState("");

  const processAuthors = (authors: string[], search: string) => {
    const uniqueMap = new Map<string, string>();

    authors.forEach((author) => {
      if (author && author.toLowerCase().includes(search.toLowerCase())) {
        uniqueMap.set(author, author);
      }
    });

    const uniqueAuthors = Array.from(uniqueMap.values());
    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

    return alphabet.map((letter) => {
      const regex = new RegExp(`^${letter}`, "i");

      const filtered = uniqueAuthors
        .filter((a) => regex.test(a))
        .sort((a, b) => a.localeCompare(b));

      const total = filtered.length;

      let displayed: string[] = [];
      if (filtered.length > 0) {
        const first3 = filtered.slice(0, 3);
        const remainingAfterSkip = filtered.slice(6);
        displayed = [...first3, ...remainingAfterSkip.slice(0, 7)];
      }

      return {
        letter,
        authors: displayed,
        total
      };
    });
  };

  const groupedAuthors = useMemo(() => processAuthors(authors, searchTerm), [authors, searchTerm]);
  const hasNoAuthors = groupedAuthors.every(g => g.total === 0);

  return (
    <div className="min-h-screen bg-white">
      <Header />

      <main className="max-w-[90rem] mx-auto px-4 py-20">
        <div className="text-center mb-16">
          <h1
            className="text-4xl sm:text-5xl lg:text-6xl font-bold mb-4"
            style={{ fontFamily: "'Dancing Script', cursive", color: "#283d58" }}
          >
            Browse Authors
          </h1>
          <p className="text-gray-500 uppercase tracking-widest text-sm font-bold">
            Discover wisdom alphabetically
          </p>
          <div className="w-24 h-1.5 bg-[#b02060] mx-auto mt-6 rounded-full" />
        </div>

        {loading && (
          <p className="text-center text-gray-400 mb-8">
            Loading authors...
          </p>
        )}

        <div className="max-w-xl mx-auto mb-16 relative">
          <input
            type="text"
            placeholder="Search authors by name..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full px-6 py-4 rounded-xl border-2 border-gray-100 placeholder-gray-400 text-gray-700 bg-gray-50 focus:bg-white focus:border-[#283d58] focus:ring-0 transition-all duration-300 outline-none shadow-sm"
          />
          <div className="absolute right-6 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>
        </div>

        {hasNoAuthors && !loading ? (
          <div className="text-center py-20 bg-gray-50 rounded-2xl mx-auto max-w-3xl border border-gray-100 shadow-sm">
            <div className="w-20 h-20 bg-white rounded-full flex items-center justify-center mx-auto mb-6 shadow-sm border border-gray-50">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10 text-gray-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <p className="text-2xl text-[#283d58] font-bold mb-3">No authors found</p>
            <p className="text-gray-500">We couldn't find any authors matching <span className="font-semibold text-gray-700">"{searchTerm}"</span>.</p>
          </div>
        ) : (
          <div className="space-y-24">
            {groupedAuthors.map((group) => {
              if (searchTerm && group.total === 0) return null;

              return (
                <section
                  key={group.letter}
                  id={`letter-${group.letter}`}
                  className="scroll-mt-40 transition-opacity duration-500"
                  style={{ opacity: group.total === 0 ? 0.4 : 1 }}
                >
                  <div className="flex items-center gap-6 mb-10">
                    <div className="w-16 h-16 rounded-2xl bg-[#283d58] text-white flex items-center justify-center text-3xl font-bold shadow-lg">
                      {group.letter}
                    </div>
                    <div className="flex-1 h-px bg-gray-100" />
                    <span className="text-gray-400 font-mono text-sm">
                      {group.total} Authors
                    </span>
                  </div>

                  {group.authors.length > 0 ? (
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                        {group.authors.map((author, index) => (
                          <Link
                            key={index}
                            to={`/author/${author}`}
                            className="p-4 bg-gray-50 rounded-xl border border-transparent hover:bg-white hover:border-gray-200 hover:shadow-sm transition-all duration-300"
                          >
                            <p className="text-gray-700 font-medium">
                              {author}
                            </p>
                          </Link>
                        ))}
                      </div>

                      {group.total > group.authors.length && (
                        <div className="mt-8 flex justify-center">
                          <Link
                            to={`/authors/${group.letter}`}
                            className="px-6 py-2 rounded-full border border-gray-200 text-[#283d58] font-bold text-xs uppercase tracking-widest hover:bg-[#283d58] hover:text-white transition-all duration-300"
                          >
                            Show More {group.letter} Authors →
                          </Link>
                        </div>
                      )}
                    </>
                  ) : (
                    <p className="text-gray-300 italic text-sm">
                      No authors found starting with {group.letter}
                    </p>
                  )}
                </section>
              );
            })}
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
};

export default Authors;