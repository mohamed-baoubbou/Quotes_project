import React, { useMemo } from "react";
import { Link } from "react-router-dom";
import Header from "./header";
import { useDirectory } from "../context/DirectoryContext";
import Footer from "./footer";

type GroupedTopic = {
  letter: string;
  topics: string[];
  total: number;
};

const Topics: React.FC = () => {
  const {
    state: { topics, loading },
  } = useDirectory();

  // تنظيف اسم الtopic
  const cleanTopicName = (name: string) => {
    if (!name) return "";
    return name
      .toLowerCase()
      .replace(/[^a-z\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .replace(/\b\w/g, (c) => c.toUpperCase());
  };

  const processTopics = (topics: string[]) => {
    const uniqueMap = new Map<string, string>();

    topics.forEach((topic) => {
      const cleaned = cleanTopicName(topic);
      if (cleaned) {
        uniqueMap.set(cleaned.toLowerCase(), cleaned);
      }
    });

    const uniqueTopics = Array.from(uniqueMap.values()).sort();
    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
    const LIMIT = 10;

    return alphabet.map((letter) => {
      const filtered = uniqueTopics.filter(
        (t) => t[0].toUpperCase() === letter
      );

      const total = filtered.length;
      let displayed: string[] = [];

      if (total <= LIMIT) {
        displayed = filtered;
      } else {
        const middle = Math.floor(total / 2);
        const start = Math.max(0, middle - Math.floor(LIMIT / 2));
        displayed = filtered.slice(start, start + LIMIT);
      }

      return {
        letter,
        topics: displayed,
        total,
      };
    });
  };

  const groupedTopics = useMemo(() => processTopics(topics), [topics]);

  return (
    <div className="min-h-screen bg-white">
      <Header />

      <main className="max-w-[90rem] mx-auto px-4 py-20">
        <div className="text-center mb-16">
          <h1
            className="text-4xl sm:text-5xl lg:text-6xl font-bold mb-4"
            style={{ fontFamily: "'Dancing Script', cursive", color: "#283d58" }}
          >
            Explore Topics
          </h1>
          <p className="text-gray-500 uppercase tracking-widest text-sm font-bold">
            Discover wisdom by category
          </p>
          <div className="w-24 h-1.5 bg-[#4a3fa0] mx-auto mt-6 rounded-full" />
        </div>

        {loading && (
          <p className="text-center text-gray-400 mb-8">Loading topics...</p>
        )}

        <div className="space-y-24">
          {groupedTopics.map((group) => (
            <section
              key={group.letter}
              id={`letter-${group.letter}`}
              className="scroll-mt-40"
              style={{ opacity: group.total === 0 ? 0.4 : 1 }}
            >
              <div className="flex items-center gap-6 mb-10">
                <div className="w-16 h-16 rounded-2xl bg-[#283d58] text-white flex items-center justify-center text-3xl font-bold shadow-lg">
                {/* <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#4a3fa0] to-[#b02060] text-white flex items-center justify-center text-3xl font-bold shadow-lg"> */}
                  {group.letter}
                </div>
                <div className="flex-1 h-px bg-gray-100" />
                <span className="text-gray-400 font-mono text-sm">
                  {group.total} Topics
                </span>
              </div>

              {group.topics.length ? (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                    {group.topics.map((topic, i) => (
                      <Link to={`/Quotes/Topic/${topic.toLowerCase().replace(/\s+/g, '-') }`}
                        key={i}
                        className="p-4 bg-gray-50 rounded-xl hover:bg-white hover:shadow-sm transition cursor-pointer"
                      >
                        <p className="text-gray-700 font-medium truncate">
                          #{topic}
                        </p>
                      </Link>
                    ))}
                  </div>

                  {group.total > group.topics.length && (
                    <div className="mt-8 flex justify-center">
                      <Link
                        to={`/topics/${group.letter.toLowerCase()}`}
                        className="px-6 py-2 rounded-full border text-[#283d58] font-bold text-xs uppercase tracking-widest hover:bg-[#283d58] hover:text-white transition"
                      >
                        Show More {group.letter} Topics →
                      </Link>
                    </div>
                  )}
                </>
              ) : (
                <p className="text-gray-300 italic text-sm">
                  No topics found starting with {group.letter}
                </p>
              )}
            </section>
          ))}
        </div>
      </main>

      <Footer  />
    </div>
  );
};

export default Topics;