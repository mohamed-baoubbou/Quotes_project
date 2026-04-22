import React, { createContext, useContext, useEffect, useMemo, useReducer } from "react";
import axios from "axios";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000";

interface DirectoryState {
  topics: string[];
  authors: string[];
  loading: boolean;
  loaded: boolean;
  error: string | null;
}

type DirectoryAction =
  | { type: "FETCH_START" }
  | { type: "FETCH_SUCCESS"; payload: { topics: string[]; authors: string[] } }
  | { type: "FETCH_ERROR"; payload: string };

interface DirectoryContextType {
  state: DirectoryState;
  fetchDirectoryData: (force?: boolean) => Promise<void>;
}

const initialState: DirectoryState = {
  topics: [],
  authors: [],
  loading: false,
  loaded: false,
  error: null,
};

function directoryReducer(state: DirectoryState, action: DirectoryAction): DirectoryState {
  switch (action.type) {
    case "FETCH_START":
      return { ...state, loading: true, error: null };
    case "FETCH_SUCCESS":
      return {
        ...state,
        loading: false,
        loaded: true,
        error: null,
        topics: action.payload.topics,
        authors: action.payload.authors,
      };
    case "FETCH_ERROR":
      return { ...state, loading: false, loaded: false, error: action.payload };
    default:
      return state;
  }
}

const DirectoryContext = createContext<DirectoryContextType | undefined>(undefined);

export const DirectoryProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, dispatch] = useReducer(directoryReducer, initialState);

  const fetchDirectoryData = async (force = false) => {
    if (!force && (state.loaded || state.loading)) return;

    dispatch({ type: "FETCH_START" });
    try {
      const [topicsRes, authorsRes] = await Promise.all([
        axios.get<string[]>(`${API_BASE_URL}/api/quotes/topics`),
        axios.get<string[]>(`${API_BASE_URL}/api/quotes/authors`),
      ]);

      dispatch({
        type: "FETCH_SUCCESS",
        payload: {
          topics: Array.isArray(topicsRes.data) ? topicsRes.data : [],
          authors: Array.isArray(authorsRes.data) ? authorsRes.data : [],
        },
      });
    } catch (err) {
      dispatch({ type: "FETCH_ERROR", payload: "Failed to load topics and authors." });
      console.error("Directory fetch error:", err);
    }
  };

  useEffect(() => {
    fetchDirectoryData();
  }, []);

  const value = useMemo(
    () => ({
      state,
      fetchDirectoryData,
    }),
    [state]
  );

  return <DirectoryContext.Provider value={value}>{children}</DirectoryContext.Provider>;
};

export const useDirectory = () => {
  const context = useContext(DirectoryContext);
  if (context === undefined) {
    throw new Error("useDirectory must be used within a DirectoryProvider");
  }
  return context;
};
