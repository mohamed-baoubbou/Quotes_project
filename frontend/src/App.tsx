import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import { GoogleOAuthProvider } from "@react-oauth/google";
import Header from "./components/header";
import Main from "./components/main";
import LoginPage from "./pages/LoginPage";
import SignupPage from "./pages/SignupPage";
import { AuthProvider } from "./context/AuthContext";
import Authors from "./components/authors";
import AuthorsByLetter from "./pages/AuthorsByLetter";
import Topics from "./components/topics";
import TopicsByLetter from "./pages/TopicsByLetter";
import QuotesByTopic from "./components/QuotesByTopic";
import Quotes from "./components/Quotes";
import AuthorQuotes from "./components/authorQuotes";
import { DirectoryProvider } from "./context/DirectoryContext";
import QuoteDetail from "./components/QuoteDetail";
import Friends from "./components/friends";
import UserShow from "./components/UserShow";
import UserEdit from "./components/UserEdit";
import AdminRoute from "./components/AdminRoute";
import AdminQuotes from "./components/AdminQuotes";
import AdminUsers from "./components/AdminUsers";
import BannedPage from "./pages/BannedPage";
import DailyQuotesPage from "./pages/DailyQuotesPage";
import { useAuth } from "./context/AuthContext";

function HomePage() {
  return (
    <>
      <Header />
      <Main />
    </>
  );
}

function AppContent() {
  const { isBanned } = useAuth();
  if (isBanned) {
    return <BannedPage />;
  }
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/signup" element={<SignupPage />} />
      <Route path="/authors" element={<Authors />} />
      <Route path="/authors/:letter" element={<AuthorsByLetter />} />
      <Route path="/topics" element={<Topics />} />
      <Route path="/topics/:letter" element={<TopicsByLetter />} />
      <Route path="/Quotes/Topic/:name_topic" element={<QuotesByTopic />} />
      <Route path="/Quotes" element={<Quotes />} />
      <Route path="/quotes" element={<Quotes />} />
      <Route path="/daily" element={<DailyQuotesPage />} />
      <Route path="/author/:nameAuthor" element={<AuthorQuotes />} />
      <Route path="/quote/:idQuote" element={<QuoteDetail />} />
      <Route path="/friends" element={<Friends />} />
      <Route path="/user/show/:id" element={<UserShow />} />
      <Route path="/user/edit" element={<UserEdit />} />

      {/* ── Admin Routes (guarded) ── */}
      <Route
        path="/admin/quotes"
        element={<AdminRoute><AdminQuotes /></AdminRoute>}
      />
      <Route
        path="/admin/users"
        element={<AdminRoute><AdminUsers /></AdminRoute>}
      />
    </Routes>
  );
}

function App() {
  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || "1234567890-mock.apps.googleusercontent.com";

  return (
    <>
      <GoogleOAuthProvider clientId={googleClientId}>
        <AuthProvider>
          <DirectoryProvider>
            <Router>
              <AppContent />
            </Router>
          </DirectoryProvider>
        </AuthProvider>
      </GoogleOAuthProvider>
    </>
  );
}

export default App;