import React, { useState, useEffect } from "react";
import { useParams, Link, useSearchParams } from "react-router-dom";
import axios from "axios";
import Header from "../components/header";
import Footer from "../components/footer";

const ITEMS_PER_PAGE = 24;

const AuthorsByLetter: React.FC = () => {
  const { letter } = useParams<{ letter: string }>();
  const [searchParams, setSearchParams] = useSearchParams();

  const page = parseInt(searchParams.get("page") || "1");

  const [authors, setAuthors] = useState<string[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);

    axios
      .get("http://localhost:5000/api/quotes/authors")
      .then((res) => {
        const data = res.data as string[];

        // regex للفلترة بالحرف بلا ما نبدلو الاسم
        const regex = new RegExp(`^${letter}`, "i");

        const unique = Array.from(new Set(data));

        const processed = unique
          .filter((a) => a && regex.test(a))
          .sort((a, b) => a.localeCompare(b));

        const total = processed.length;
        const start = (page - 1) * ITEMS_PER_PAGE;
        const paginated = processed.slice(start, start + ITEMS_PER_PAGE);

        setAuthors(paginated);
        setTotalPages(Math.ceil(total / ITEMS_PER_PAGE));
        setLoading(false);
      })
      .catch((err) => {
        console.error("Fetch error:", err);
        setLoading(false);
      });
  }, [letter, page]);

  // 🔥 pagination ذكية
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

  return (
    <div className="min-h-screen bg-white">
      <Header />

      <main className="max-w-[90rem] mx-auto px-4 py-20">
        {/* Header */}
        <div className="mb-14">
          <Link
            to="/authors"
            className="text-[#4a3fa0] font-semibold text-sm hover:underline mb-4 inline-block"
          >
            ← Back to all authors
          </Link>

          <h1
            className="text-3xl sm:text-4xl lg:text-5xl font-bold mb-4"
            style={{
              fontFamily: "'Dancing Script', cursive",
              color: "#283d58",
            }}
          >
            Authors starting with "{letter}"
          </h1>

          <div className="w-20 h-1.5 bg-[#4a3fa0] rounded-full" />
        </div>

        {/* Loading */}
        {loading ? (
          <div className="flex justify-center py-20">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#4a3fa0]" />
          </div>
        ) : authors.length > 0 ? (
          <>
            {/* Authors Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {authors.map((author, index) => (
                <div
                  key={index}
                  className="p-6 bg-white rounded-2xl shadow-sm border border-gray-100 hover:shadow-md hover:-translate-y-1 transition-all duration-300 group"
                >
                  <Link to={`/author/${author}`} className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-full bg-gray-50 flex items-center justify-center text-[#283d58] font-bold text-lg group-hover:bg-[#4a3fa0] group-hover:text-white transition">
                      {author[0]}
                    </div>

                    <div>
                      <h3 className="font-semibold text-gray-800 group-hover:text-[#4a3fa0] transition">
                        {author}
                      </h3>
                      <p className="text-[10px] text-gray-400 uppercase tracking-wider font-bold">
                        Famous Author
                      </p>
                    </div>
                  </Link>
                </div>
              ))}
            </div>

            {/* Pagination */}
            <div className="flex justify-center items-center gap-2 mt-16 flex-wrap">
              {/* Prev */}
              <button
                disabled={page === 1}
                onClick={() =>
                  setSearchParams({ page: String(page - 1) })
                }
                className={`px-3 py-2 rounded-full text-sm font-bold
                  ${page === 1
                    ? "bg-gray-200 text-gray-400 cursor-not-allowed"
                    : "bg-[#4a3fa0] text-white hover:opacity-90"
                  }`}
              >
                ←
              </button>

              {/* Numbers */}
              {getPagination().map((p, i) =>
                p === "..." ? (
                  <span key={i} className="px-2 text-gray-400">
                    ...
                  </span>
                ) : (
                  <button
                    key={i}
                    onClick={() =>
                      setSearchParams({ page: String(p) })
                    }
                    className={`px-4 py-2 rounded-full text-sm font-bold transition
                      ${p === page
                        ? "bg-[#283d58] text-white"
                        : "bg-gray-100 text-gray-600 hover:bg-[#4a3fa0] hover:text-white"
                      }`}
                  >
                    {p}
                  </button>
                )
              )}

              {/* Next */}
              <button
                disabled={page === totalPages}
                onClick={() =>
                  setSearchParams({ page: String(page + 1) })
                }
                className={`px-3 py-2 rounded-full text-sm font-bold
                  ${page === totalPages
                    ? "bg-gray-200 text-gray-400 cursor-not-allowed"
                    : "bg-[#4a3fa0] text-white hover:opacity-90"
                  }`}
              >
                →
              </button>
            </div>
          </>
        ) : (
          <div className="text-center py-20 text-gray-400">
            <p className="text-xl">
              No authors found starting with "{letter}"
            </p>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
};

export default AuthorsByLetter;