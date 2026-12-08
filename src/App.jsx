import { BrowserRouter, Routes, Route } from "react-router-dom";

import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import SubmitWork from "./pages/SubmitWork";
import { AuthProvider } from "./auth/AuthProvider";
import Account from "./pages/Account";
import Library from "./pages/Library";
import Members from "./pages/Members";
import Ticker from "./components/Ticker";
import NewIssueToast from "./components/NewIssueToast";
import { AskProvider } from "./components/AskPopup";

import Home from "./pages/Home";
import Articles from "./pages/Articles";
import Article from "./pages/Article";
import Saved from "./pages/Saved";
import About from "./pages/About";
import Contact from "./pages/Contact";
import AskCuriously from "./pages/AskCuriously";
import Confessions from "./pages/Confessions";

import AdminLogin from "./pages/AdminLogin";
import Admin from "./pages/Admin";
import AdminArticleEditor from "./pages/AdminArticleEditor";
import AdminInsights from "./pages/AdminInsights";

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
      <AskProvider>
      <Ticker />
      <Navbar />

      <Routes>
        <Route path="/" element={<Home />} />

        <Route
          path="/articles"
          element={<Articles />}
        />

        <Route
          path="/article/:id"
          element={<Article />}
        />

        <Route
          path="/saved"
          element={<Saved />}
        />

        <Route
          path="/about"
          element={<About />}
        />

        <Route
          path="/contact"
          element={<Contact />}
        />

        <Route
          path="/ask"
          element={<AskCuriously />}
        />

        <Route path="/account" element={<Account />} />

        <Route path="/library" element={<Library />} />

        <Route path="/members" element={<Members />} />

        <Route
          path="/submit"
          element={<SubmitWork />}
        />

        <Route
          path="/confessions"
          element={<Confessions />}
        />

        <Route
          path="/admin-login"
          element={<AdminLogin />}
        />

        <Route
          path="/admin/login"
          element={<AdminLogin />}
        />

        <Route
          path="/admin"
          element={<Admin />}
        />

        <Route
          path="/admin/insights/:id"
          element={<AdminInsights />}
        />

        <Route
          path="/admin/new"
          element={<AdminArticleEditor />}
        />

        <Route
          path="/admin/edit/:slug"
          element={<AdminArticleEditor />}
        />
      </Routes>

      <Footer />
      <NewIssueToast />
      </AskProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}