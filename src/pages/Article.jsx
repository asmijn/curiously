import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Bookmark,
  Heart,
  Share2,
  Send,
  X,
} from "lucide-react";
import { supabase } from "../supabase";
import { useAuth } from "../auth/authContext";
import ArticleCard from "../components/ArticleCard";

/* =========================================================
   VISITOR ID
   ========================================================= */

function getVisitorId() {
  const key = "curiously_visitor_id";

  let visitorId = localStorage.getItem(key);

  if (!visitorId) {
    visitorId = crypto.randomUUID();
    localStorage.setItem(key, visitorId);
  }

  return visitorId;
}

/* =========================================================
   DATE
   ========================================================= */

function formatDate(dateString) {
  if (!dateString) return "";

  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) {
    return dateString;
  }

  return date.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });
}

/* =========================================================
   RICH TEXT SANITIZER
   ========================================================= */

function sanitizeArticleHtml(html) {
  if (!html) return "";

  const parser = new DOMParser();
  const doc = parser.parseFromString(
    String(html),
    "text/html"
  );

  const allowedTags = new Set([
    "P",
    "BR",
    "STRONG",
    "B",
    "U",
    "EM",
    "I",
    "MARK",
    "SPAN",
    "FONT",
    "FIGURE",
    "FIGCAPTION",
    "IMG",
    "BLOCKQUOTE",
    "H3",
    "H4",
    "UL",
    "OL",
    "LI",
    "HR",
    "DIV",
  ]);

  const figureSizes = new Set([
    "small",
    "center",
    "wide",
    "full",
    "left",
    "right",
  ]);

  const ornamentKinds = new Set([
    "lotus",
    "sparkle",
    "paisley",
    "dots",
  ]);

  const safeImageUrl = (value) => {
    const url = String(value || "").trim();

    return /^https:\/\/[^\s"'<>]+$/i.test(url)
      ? url
      : "";
  };

  const safeColor = (value) => {
    if (!value) return "";

    const color = String(value).trim();

    if (
      /^#[0-9a-f]{3,8}$/i.test(color) ||
      /^rgb(a)?\([^)]*\)$/i.test(color) ||
      /^hsl(a)?\([^)]*\)$/i.test(color)
    ) {
      return color;
    }

    return "";
  };

  function cleanNode(node) {
    if (node.nodeType === Node.TEXT_NODE) {
      return node.cloneNode(true);
    }

    if (node.nodeType !== Node.ELEMENT_NODE) {
      return null;
    }

    const tag = node.tagName;

    /*
     * If the editor somehow produced an unsupported tag,
     * keep its text/content rather than displaying the tag.
     */
    const isOrnament =
      tag === "DIV" &&
      node.classList?.contains("writer-ornament");

    if (
      !allowedTags.has(tag) ||
      (tag === "DIV" && !isOrnament)
    ) {
      const fragment = document.createDocumentFragment();

      Array.from(node.childNodes).forEach((child) => {
        const cleaned = cleanNode(child);

        if (cleaned) {
          fragment.appendChild(cleaned);
        }
      });

      return fragment;
    }

    const clean = document.createElement(
      tag.toLowerCase()
    );

    /*
     * Preserve only safe formatting styles.
     */
    const color =
      safeColor(node.style?.color) ||
      safeColor(node.getAttribute("color"));

    const backgroundColor =
      safeColor(node.style?.backgroundColor) ||
      safeColor(node.style?.background);

    if (color) {
      clean.style.color = color;
    }

    if (backgroundColor) {
      clean.style.backgroundColor =
        backgroundColor;
    }

    /*
     * Preserve the custom circle class only.
     */
    if (
      node.classList?.contains(
        "writer-text-circle"
      )
    ) {
      clean.className =
        "writer-text-circle";
    }

    if (tag === "IMG") {
      const src = safeImageUrl(
        node.getAttribute("src")
      );

      if (!src) return null;

      clean.setAttribute("src", src);
      clean.setAttribute(
        "alt",
        node.getAttribute("alt") || ""
      );
      clean.setAttribute("loading", "lazy");

      return clean;
    }

    if (tag === "FIGURE") {
      clean.className = "writer-figure";

      const size = node.getAttribute("data-size");

      clean.setAttribute(
        "data-size",
        figureSizes.has(size) ? size : "wide"
      );
    }

    if (tag === "BLOCKQUOTE") {
      clean.className = "writer-pullquote";
    }

    if (isOrnament) {
      const kind = node.getAttribute("data-kind");

      clean.className = "writer-ornament";
      clean.setAttribute(
        "data-kind",
        ornamentKinds.has(kind) ? kind : "sparkle"
      );

      return clean;
    }

    /*
     * Preserve child content.
     */
    Array.from(node.childNodes).forEach(
      (child) => {
        const cleaned = cleanNode(child);

        if (cleaned) {
          clean.appendChild(cleaned);
        }
      }
    );

    return clean;
  }

  const output =
    document.createElement("div");

  Array.from(doc.body.childNodes).forEach(
    (node) => {
      const cleaned = cleanNode(node);

      if (cleaned) {
        output.appendChild(cleaned);
      }
    }
  );

  return output.innerHTML;
}

/* =========================================================
   BODY FORMATTER
   ========================================================= */

function renderArticleBody(body) {
  if (!body) return "";

  const value = String(body);

  /*
   * Rich-text content from the Admin editor contains HTML.
   */
  if (
    /<\s*(p|br|strong|b|u|em|i|mark|span|font|figure|img|blockquote|h3|h4|ul|ol|div|hr)\b/i.test(
      value
    )
  ) {
    return sanitizeArticleHtml(value);
  }

  /*
   * Older articles may still contain plain text.
   * Convert newlines safely into paragraphs.
   */
  const escaped = value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");

  return escaped
    .split(/\n\s*\n/)
    .filter((paragraph) =>
      paragraph.trim()
    )
    .map(
      (paragraph) =>
        `<p>${paragraph
          .trim()
          .replace(/\n/g, "<br />")}</p>`
    )
    .join("");
}

/* =========================================================
   ARTICLE
   ========================================================= */

export default function Article() {
  const { id } = useParams();
  const location = useLocation();
  const { user, loading: authLoading } = useAuth();

  const [article, setArticle] =
    useState(null);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [saved, setSaved] =
    useState(false);

  const [likeCount, setLikeCount] =
    useState(0);

  const [liked, setLiked] =
    useState(false);

  const [relatedStories, setRelatedStories] =
    useState([]);

  const [comments, setComments] =
    useState([]);

  const [commentName, setCommentName] =
    useState("");

  const [commentText, setCommentText] =
    useState("");

  const [commentSubmitting, setCommentSubmitting] =
    useState(false);

  const [commentSubmitted, setCommentSubmitted] =
    useState(false);

  const [commentError, setCommentError] =
    useState("");

  const [receipts, setReceipts] =
    useState([]);

  const [readingProgress, setReadingProgress] =
    useState(0);

  const [showReadingProgress, setShowReadingProgress] =
    useState(() => {
      return (
        localStorage.getItem(
          "curiously_hide_reading_progress"
        ) !== "true"
      );
    });

  /* =========================================================
     LOAD ARTICLE
     ========================================================= */

  useEffect(() => {
    async function loadArticle() {
      setLoading(true);
      setError("");

      try {
        const { data, error } =
          await supabase
            .from("articles")
            .select(`
              *,
              categories (
                name
              )
            `)
            .eq("slug", id)
            .eq("published", true)
            .maybeSingle();

        if (error) {
          throw error;
        }

        if (!data) {
          setError("STORY NOT FOUND.");
          setArticle(null);
          return;
        }

        const formattedArticle = {
          ...data,

          category:
            data.categories?.name ||
            "CURIOUSLY",

          readTime:
            data.read_time ||
            "",

          coverImage:
            data.cover_image ||
            "",

          sections:
            data.sections ||
            [],

          /*
           * =================================================
           * MARGINALIA ONLY
           *
           * Keep the saved Y position.
           * X is no longer used for horizontal positioning.
           * Notes are always rendered in the right margin.
           * =================================================
           */
          marginalia:
            Array.isArray(data.marginalia)
              ? data.marginalia
                  .map((item, itemIndex) => ({
                    ...item,

                    /*
                     * Keep IDs intact.
                     */
                    id:
                      item?.id ||
                      `marginalia-${itemIndex}`,

                    /*
                     * X is retained in the database so
                     * existing data isn't destroyed, but
                     * Article.jsx does NOT use it to position
                     * the published note.
                     */
                    x: Math.max(
                      72,
                      Math.min(
                        92,
                        Number.isFinite(
                          Number(item?.x)
                        )
                          ? Number(item.x)
                          : 82
                      )
                    ),

                    /*
                     * Y controls the vertical position.
                     *
                     * Hard boundary:
                     * minimum = 4%
                     * maximum = 94%
                     */
                    y: Math.max(
                      4,
                      Math.min(
                        94,
                        Number.isFinite(
                          Number(item?.y)
                        )
                          ? Number(item.y)
                          : Math.min(
                              10 +
                                itemIndex *
                                  14,
                              94
                            )
                      )
                    ),

                    /*
                     * Keep rotation.
                     */
                    rotation: Math.max(
                      -8,
                      Math.min(
                        8,
                        Number.isFinite(
                          Number(
                            item?.rotation
                          )
                        )
                          ? Number(
                              item.rotation
                            )
                          : 0
                      )
                    ),
                  }))
                  .filter(
                    (item) =>
                      item?.note?.trim()
                  )
              : [],
        };

        setArticle(
          formattedArticle
        );

        loadLikes(data.id);
        loadComments(data.id);
        loadReceipts(data.id);
        loadRelatedStories(data);
      } catch (err) {
        console.error(
          "Error loading article:",
          err
        );

        setError(
          "WE COULDN'T LOAD THIS STORY. PLEASE TRY AGAIN."
        );
      } finally {
        setLoading(false);
      }
    }

    if (id) {
      loadArticle();
    }
  }, [id]);

  /* =========================================================
     READING PROGRESS
     ========================================================= */

  useEffect(() => {
    function updateReadingProgress() {
      const scrollTop =
        window.scrollY;

      const documentHeight =
        document.documentElement
          .scrollHeight -
        window.innerHeight;

      if (documentHeight <= 0) {
        setReadingProgress(0);
        return;
      }

      const progress =
        (scrollTop /
          documentHeight) *
        100;

      setReadingProgress(
        Math.min(
          100,
          Math.max(0, progress)
        )
      );
    }

    window.addEventListener(
      "scroll",
      updateReadingProgress,
      { passive: true }
    );

    updateReadingProgress();

    return () => {
      window.removeEventListener(
        "scroll",
        updateReadingProgress
      );
    };
  }, []);

  function closeReadingProgress() {
    setShowReadingProgress(false);

    localStorage.setItem(
      "curiously_hide_reading_progress",
      "true"
    );
  }

  function reopenReadingProgress() {
    setShowReadingProgress(true);

    localStorage.removeItem(
      "curiously_hide_reading_progress"
    );
  }

  /* =========================================================
     LIKES
     ========================================================= */

  async function loadLikes(articleId) {
    try {
      const visitorId =
        getVisitorId();

      const {
        count,
        error: countError,
      } = await supabase
        .from("article_likes")
        .select("*", {
          count: "exact",
          head: true,
        })
        .eq(
          "article_id",
          articleId
        );

      if (countError) {
        console.error(
          "Error loading like count:",
          countError
        );
      } else {
        setLikeCount(
          count || 0
        );
      }

      const { data, error } =
        await supabase
          .from("article_likes")
          .select("id")
          .eq(
            "article_id",
            articleId
          )
          .eq(
            "visitor_id",
            visitorId
          )
          .maybeSingle();

      if (error) {
        console.error(
          "Error checking like:",
          error
        );
      }

      setLiked(!!data);
    } catch (err) {
      console.error(
        "Like loading error:",
        err
      );
    }
  }

  async function toggleLike() {
    if (!article) return;

    try {
      const visitorId =
        getVisitorId();

      if (liked) {
        const { error } =
          await supabase
            .from("article_likes")
            .delete()
            .eq(
              "article_id",
              article.id
            )
            .eq(
              "visitor_id",
              visitorId
            );

        if (error) {
          throw error;
        }

        setLiked(false);

        setLikeCount(
          (count) =>
            Math.max(
              0,
              count - 1
            )
        );
      } else {
        const { error } =
          await supabase
            .from("article_likes")
            .insert({
              article_id:
                article.id,
              visitor_id:
                visitorId,
            });

        if (error) {
          throw error;
        }

        setLiked(true);

        setLikeCount(
          (count) =>
            count + 1
        );
      }
    } catch (err) {
      console.error(
        "Error toggling like:",
        err
      );

      loadLikes(article.id);
    }
  }

  /* =========================================================
     ACCOUNT: SAVED STATE, READING PROGRESS, RESUME
     ========================================================= */

  useEffect(() => {
    if (!article?.id || authLoading) return;

    loadBookmark(article.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [article?.id, user?.id, authLoading]);

  const hasScrolledRef = useRef(false);

  useEffect(() => {
    function markScrolled() {
      hasScrolledRef.current = true;
    }

    window.addEventListener("scroll", markScrolled, { passive: true });

    return () => window.removeEventListener("scroll", markScrolled);
  }, []);

  // Save how far a logged-in reader has got (only after they scroll,
  // so merely opening a story never wipes the saved place).
  useEffect(() => {
    if (!user || !article?.id || !hasScrolledRef.current) return undefined;

    const timer = setTimeout(() => {
      const row = {
        user_id: user.id,
        article_id: article.id,
        progress: Math.round(readingProgress * 100) / 100,
        updated_at: new Date().toISOString(),
      };

      if (readingProgress >= 92) row.completed = true;

      supabase
        .from("reading_progress")
        .upsert(row, { onConflict: "user_id,article_id" })
        .then(({ error }) => {
          if (error) console.error("Progress save error:", error);
        });
    }, 1500);

    return () => clearTimeout(timer);
  }, [readingProgress, user, article?.id]);

  // "Continue reading" links from the Library arrive with ?resume=1.
  const wantsResume = new URLSearchParams(location.search).get("resume") === "1";

  useEffect(() => {
    if (!wantsResume || !user || !article?.id) return undefined;

    let cancelled = false;
    let timer;

    supabase
      .from("reading_progress")
      .select("progress")
      .eq("article_id", article.id)
      .maybeSingle()
      .then(({ data }) => {
        const savedPercent = Number(data?.progress);

        if (cancelled || !(savedPercent > 2 && savedPercent < 95)) return;

        timer = setTimeout(() => {
          const height = document.documentElement.scrollHeight - window.innerHeight;

          window.scrollTo({ top: (height * savedPercent) / 100, behavior: "smooth" });
        }, 700);
      });

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wantsResume, user?.id, article?.id]);

  /* =========================================================
     BOOKMARKS
     ========================================================= */

  async function loadBookmark(
    articleId
  ) {
    try {
      if (user) {
        const { data, error } =
          await supabase
            .from("user_bookmarks")
            .select("article_id")
            .eq("article_id", articleId)
            .maybeSingle();

        if (error) {
          console.error("Error loading bookmark:", error);
          return;
        }

        setSaved(!!data);
        return;
      }

      const visitorId =
        getVisitorId();

      const { data, error } =
        await supabase
          .from(
            "article_bookmarks"
          )
          .select("id")
          .eq(
            "article_id",
            articleId
          )
          .eq(
            "visitor_id",
            visitorId
          )
          .maybeSingle();

      if (error) {
        console.error(
          "Error loading bookmark:",
          error
        );

        return;
      }

      setSaved(!!data);
    } catch (err) {
      console.error(
        "Bookmark loading error:",
        err
      );
    }
  }

  async function toggleSave() {
    if (!article) return;

    if (user) {
      try {
        if (saved) {
          const { error } = await supabase
            .from("user_bookmarks")
            .delete()
            .eq("article_id", article.id)
            .eq("user_id", user.id);
          if (error) throw error;
          setSaved(false);
        } else {
          const { error } = await supabase
            .from("user_bookmarks")
            .insert({ article_id: article.id });
          if (error) throw error;
          setSaved(true);
        }
      } catch (err) {
        console.error("Error toggling bookmark:", err);
      }

      return;
    }

    try {
      const visitorId =
        getVisitorId();

      if (saved) {
        const { error } =
          await supabase
            .from(
              "article_bookmarks"
            )
            .delete()
            .eq(
              "article_id",
              article.id
            )
            .eq(
              "visitor_id",
              visitorId
            );

        if (error) {
          throw error;
        }

        setSaved(false);
      } else {
        const { error } =
          await supabase
            .from(
              "article_bookmarks"
            )
            .insert({
              article_id:
                article.id,
              visitor_id:
                visitorId,
            });

        if (error) {
          throw error;
        }

        setSaved(true);
      }
    } catch (err) {
      console.error(
        "Error toggling bookmark:",
        err
      );
    }
  }

  /* =========================================================
     RECEIPTS
     ========================================================= */

  async function loadReceipts(
    articleId
  ) {
    try {
      const { data, error } =
        await supabase
          .from(
            "article_receipts"
          )
          .select(`
            id,
            type,
            title,
            description,
            source_url,
            image_url,
            author,
            publication,
            published_date,
            sort_order,
            created_at
          `)
          .eq(
            "article_id",
            articleId
          )
          .order(
            "sort_order",
            {
              ascending: true,
            }
          )
          .order(
            "created_at",
            {
              ascending: true,
            }
          );

      if (error) {
        console.error(
          "Error loading article receipts:",
          error
        );

        return;
      }

      setReceipts(
        data || []
      );
    } catch (err) {
      console.error(
        "Receipts loading error:",
        err
      );
    }
  }

  /* =========================================================
     COMMENTS
     ========================================================= */

  async function loadComments(
    articleId
  ) {
    try {
      const { data, error } =
        await supabase
          .from(
            "article_comments"
          )
          .select(`
            id,
            name,
            comment,
            created_at
          `)
          .eq(
            "article_id",
            articleId
          )
          .eq(
            "approved",
            true
          )
          .order(
            "created_at",
            {
              ascending: true,
            }
          );

      if (error) {
        console.error(
          "Error loading comments:",
          error
        );

        return;
      }

      setComments(
        data || []
      );
    } catch (err) {
      console.error(
        "Comments loading error:",
        err
      );
    }
  }

  async function submitComment(
    event
  ) {
    event.preventDefault();

    setCommentError("");
    setCommentSubmitted(false);

    const name =
      commentName.trim();

    const comment =
      commentText.trim();

    if (!name) {
      setCommentError(
        "PLEASE ENTER YOUR NAME."
      );

      return;
    }

    if (!comment) {
      setCommentError(
        "PLEASE WRITE A COMMENT."
      );

      return;
    }

    if (name.length > 60) {
      setCommentError(
        "NAME MUST BE 60 CHARACTERS OR LESS."
      );

      return;
    }

    if (comment.length > 1000) {
      setCommentError(
        "COMMENT MUST BE 1000 CHARACTERS OR LESS."
      );

      return;
    }

    if (!article) return;

    setCommentSubmitting(true);

    try {
      const { error } =
        await supabase
          .from(
            "article_comments"
          )
          .insert({
            article_id:
              article.id,
            name,
            comment,
            approved: false,
          });

      if (error) {
        throw error;
      }

      setCommentName("");
      setCommentText("");
      setCommentSubmitted(
        true
      );
    } catch (err) {
      console.error(
        "Error submitting comment:",
        err
      );

      setCommentError(
        "WE COULDN'T SUBMIT YOUR COMMENT. PLEASE TRY AGAIN."
      );
    } finally {
      setCommentSubmitting(
        false
      );
    }
  }

  /* =========================================================
     RELATED STORIES
     ========================================================= */

  async function loadRelatedStories(
    currentArticle
  ) {
    try {
      const { data, error } =
        await supabase
          .from("articles")
          .select(`
            *,
            categories (
              name
            )
          `)
          .eq(
            "published",
            true
          )
          .eq(
            "secret",
            false
          )
          .order(
            "created_at",
            {
              ascending: false,
            }
          )
          .limit(20);

      if (error) {
        console.error(
          "Error loading related stories:",
          error
        );

        return;
      }

      const currentCategory =
        currentArticle
          .categories?.name ||
        "";

      const otherArticles =
        (data || [])
          .filter(
            (story) =>
              story.id !==
              currentArticle.id
          )
          .map(
            (story) => ({
              ...story,

              category:
                story.categories
                  ?.name ||
                "UNCATEGORIZED",

              readTime:
                story.read_time ||
                "",

              coverImage:
                story.cover_image ||
                "",

              sections:
                story.sections ||
                [],
            })
          );

      const sameCategory =
        otherArticles.filter(
          (story) =>
            story.category ===
            currentCategory
        );

      const differentCategory =
        otherArticles.filter(
          (story) =>
            story.category !==
            currentCategory
        );

      const selected = [
        ...sameCategory,
        ...differentCategory,
      ].slice(0, 3);

      setRelatedStories(
        selected
      );
    } catch (err) {
      console.error(
        "Related stories error:",
        err
      );
    }
  }

  /* =========================================================
     SHARE
     ========================================================= */

  async function handleShare() {
    if (!article) return;

    const shareData = {
      title:
        article.title,

      text:
        article.subtitle ||
        "Read this story on CURIOUSLY.",

      url:
        window.location.href,
    };

    try {
      if (
        navigator.share &&
        typeof navigator.share ===
          "function"
      ) {
        await navigator.share(
          shareData
        );
      } else if (
        navigator.clipboard &&
        navigator.clipboard
          .writeText
      ) {
        await navigator.clipboard.writeText(
          window.location.href
        );
      } else {
        window.prompt(
          "COPY THIS LINK:",
          window.location.href
        );
      }
    } catch (err) {
      if (
        err?.name !==
        "AbortError"
      ) {
        console.error(
          "Error sharing article:",
          err
        );
      }
    }
  }

  /* =========================================================
     LOADING
     ========================================================= */

  if (loading) {
    return (
      <main className="article-page">
        <section className="article-loading">
          <p>
            LOADING STORY...
          </p>
        </section>
      </main>
    );
  }

  /* =========================================================
     ERROR
     ========================================================= */

  if (error || !article) {
    return (
      <main className="article-page">
        <section className="article-error">
          <p>
            {error ||
              "STORY NOT FOUND."}
          </p>

          <Link
            to="/articles"
            className="article-back"
          >
            <ArrowLeft
              size={14}
            />

            BACK TO THE ARCHIVE
          </Link>
        </section>
      </main>
    );
  }

  /* =========================================================
     ARTICLE DATA
     ========================================================= */

  const category =
    article.categories?.name ||
    article.category ||
    "CURIOUSLY";

  const cover =
    article.cover_image ||
    article.coverImage ||
    "";

  const sections =
    Array.isArray(
      article.sections
    ) &&
    article.sections.length >
      0
      ? article.sections
      : [];

  const marginalia =
    Array.isArray(
      article.marginalia
    )
      ? article.marginalia
      : [];

  const isSecret =
    article.secret === true;

  return (
    <main
      className={`article-page ${
        isSecret
          ? "article-secret"
          : ""
      }`}
      style={{
        "--reading-progress": `${readingProgress}%`,
      }}
    >
      {/* =====================================================
          READING PROGRESS
          ===================================================== */}

      {showReadingProgress ? (
        <div className="article-reading-progress">
          <button
            type="button"
            className="article-reading-progress-close"
            onClick={
              closeReadingProgress
            }
            aria-label="Hide reading progress"
            title="Hide reading progress"
          >
            <X size={13} />
          </button>

          <div className="article-reading-progress-line">
            <div className="article-reading-progress-fill" />
          </div>

          <span className="article-reading-progress-percent">
            {Math.round(
              readingProgress
            )}
            %
          </span>
        </div>
      ) : (
        <button
          type="button"
          className="article-reading-progress-reopen"
          onClick={
            reopenReadingProgress
          }
          aria-label="Show reading progress"
          title="Show reading progress"
        >
          <span>
            READING
          </span>

          <span>
            PROGRESS
          </span>

          <span>
            +
          </span>
        </button>
      )}

      {/* =====================================================
          HERO
          ===================================================== */}

      <header className="article-hero">
        {isSecret && (
          <div className="article-secret-mark">
            <span>✦</span>

            <span>
              CURIOUSLY SECRET
            </span>

            <span>✦</span>
          </div>
        )}

        <Link
          to="/articles"
          className="article-back"
        >
          <ArrowLeft
            size={14}
          />

          BACK TO THE ARCHIVE
        </Link>

        <div className="article-kicker">
          CURIOUSLY / {category}
        </div>

        <div className="article-meta">
          {article.date ||
            formatDate(
              article.created_at
            )}

          {" / "}

          {article.format ||
            "STORY"}

          {article.read_time &&
            ` / ${article.read_time}`}
        </div>

        <h1>
          {article.title}
        </h1>

        {article.subtitle && (
          <p className="article-subtitle">
            {article.subtitle}
          </p>
        )}

        {article.dek && (
          <p className="article-dek">
            {article.dek}
          </p>
        )}
      </header>

      {/* =====================================================
          COVER
          ===================================================== */}

      <div className="article-cover-wrap">
        {cover ? (
          <img
            src={cover}
            alt={article.title}
            className="article-cover"
            onError={(event) => {
              console.error(
                "Article cover failed to load:",
                cover
              );

              event.currentTarget.style.display =
                "none";
            }}
          />
        ) : (
          <div className="article-cover-placeholder">
            {category}
          </div>
        )}
      </div>

      {/* =====================================================
          ARTICLE LAYOUT
          ===================================================== */}

      <div className="article-layout">
        {/* ===================================================
            SIDEBAR
            =================================================== */}

        <aside className="article-sidebar">
          <div
            className={`article-sidebar-item category-${category
              .toLowerCase()
              .replace(
                /\s+/g,
                "-"
              )}`}
          >
            <span className="article-sidebar-label">
              CATEGORY
            </span>

            <strong>
              {category}
            </strong>
          </div>

          {article.format && (
            <div className="article-sidebar-item">
              <span className="article-sidebar-label">
                FORMAT
              </span>

              <strong>
                {article.format}
              </strong>
            </div>
          )}

          {article.tag && (
            <div className="article-sidebar-item">
              <span className="article-sidebar-label">
                TAG
              </span>

              <strong>
                {article.tag}
              </strong>
            </div>
          )}

          <button
            type="button"
            className={`article-save ${
              saved
                ? "saved"
                : ""
            }`}
            onClick={
              toggleSave
            }
          >
            <Bookmark
              size={15}
            />

            {saved
              ? "SAVED"
              : "SAVE STORY"}
          </button>
        </aside>

        {/* ===================================================
            ARTICLE BODY
            =================================================== */}

        <article className="article-body">
          {article.dek && (
            <div className="article-intro">
              {article.dek}
            </div>
          )}

          {/* =================================================
              STORY + MARGINALIA
              ================================================= */}

          {sections.length > 0 ? (
            <div className="article-story-with-marginalia">

              {/* =================================================
                  MARGINAL NOTES — ONLY THIS PART WAS CHANGED
                  ================================================= */}

              <div
                className="article-marginalia-layer"
                aria-hidden="false"
              >
                {marginalia.map(
                  (
                    note,
                    noteIndex
                  ) => {
                    const noteType =
                      note.type ||
                      "THOUGHT";

                    /*
                     * Y ONLY controls vertical placement.
                     *
                     * X is intentionally NOT used here.
                     *
                     * The note is fixed in the right margin.
                     */
                    const noteY =
                      Math.max(
                        4,
                        Math.min(
                          94,
                          Number.isFinite(
                            Number(
                              note.y
                            )
                          )
                            ? Number(
                                note.y
                              )
                            : 10
                        )
                      );

                    const noteRotation =
                      Math.max(
                        -8,
                        Math.min(
                          8,
                          Number.isFinite(
                            Number(
                              note.rotation
                            )
                          )
                            ? Number(
                                note.rotation
                              )
                            : 0
                        )
                      );

                    const noteContent = (
                      <span
                        className="article-marginalia-text"
                        dangerouslySetInnerHTML={{
                          __html:
                            sanitizeArticleHtml(
                              note.note ||
                                ""
                            ),
                        }}
                      />
                    );

                    return (
                      <aside
                        className={`article-marginalia article-marginalia-${noteType
                          .toLowerCase()
                          .replace(
                            /\s+/g,
                            "-"
                          )}`}
                        key={
                          note.id ||
                          `marginalia-${noteIndex}`
                        }
                        style={{
                          /*
                           * FIXED HORIZONTAL POSITION
                           *
                           * This keeps the note in the
                           * right-hand margin.
                           */
                          left:
                            "calc(100% + 35px)",

                          /*
                           * THIS is controlled by
                           * the Admin Y slider.
                           */
                          top:
                            `${noteY}%`,

                          /*
                           * Don't allow the old X
                           * positioning to affect it.
                           */
                          right:
                            "auto",

                          /*
                           * Keep the handwritten
                           * rotation.
                           */
                          transform:
                            `rotate(${noteRotation}deg)`,
                        }}
                      >
                        <div className="article-marginalia-note">
                          <div className="article-marginalia-mark">
                            <span>✎</span>

                            <span>
                              {noteType}
                            </span>
                          </div>

                          {note.link ? (
                            <Link
                              to={
                                note.link
                              }
                              className="article-marginalia-link"
                            >
                              {noteContent}

                              <span className="article-marginalia-arrow">
                                →
                              </span>
                            </Link>
                          ) : (
                            noteContent
                          )}
                        </div>
                      </aside>
                    );
                  }
                )}
              </div>

              {/* =================================================
                  ARTICLE SECTIONS — UNCHANGED
                  ================================================= */}

              {sections.map(
                (
                  section,
                  index
                ) => (
                  <div
                    key={index}
                    className="article-section-row"
                  >
                    <section className="article-section">
                      {section.heading && (
                        <h2>
                          {
                            section.heading
                          }
                        </h2>
                      )}

                      {section.body && (
                        <div
                          className="article-rich-text"
                          dangerouslySetInnerHTML={{
                            __html:
                              renderArticleBody(
                                section.body
                              ),
                          }}
                        />
                      )}
                    </section>
                  </div>
                )
              )}
            </div>
          ) : article.content ? (
            <div className="article-content">
              <div
                className="article-rich-text"
                dangerouslySetInnerHTML={{
                  __html:
                    renderArticleBody(
                      article.content
                    ),
                }}
              />
            </div>
          ) : (
            <p>
              THIS STORY DOESN'T HAVE ANY
              CONTENT YET.
            </p>
          )}

          {/* =================================================
              REACTIONS
              ================================================= */}

          <div className="article-reader-reaction">
            <div className="article-reaction-bar-inner">
              <button
                type="button"
                className={`article-like ${
                  liked
                    ? "liked"
                    : ""
                }`}
                onClick={
                  toggleLike
                }
                aria-label={
                  liked
                    ? "Unlike this story"
                    : "Like this story"
                }
              >
                <Heart
                  size={18}
                  fill={
                    liked
                      ? "currentColor"
                      : "none"
                  }
                />

                <span className="like-count">
                  {likeCount}
                </span>
              </button>

              <button
                type="button"
                className="article-share"
                onClick={
                  handleShare
                }
              >
                <Share2
                  size={17}
                />

                SHARE
              </button>
            </div>

            <div className="article-reaction-label">
              {liked
                ? "YOU LIKE THIS STORY."
                : "LIKE THIS STORY IF IT SENT YOU DOWN A RABBIT HOLE."}
            </div>
          </div>

          {/* =================================================
              COMMENTS
              ================================================= */}

          <section className="article-comments">
            <div className="article-comments-header">
              <div>
                <div className="section-kicker">
                  CURIOUSLY / READER MAIL
                </div>

                <h2>
                  SAY SOMETHING.
                </h2>
              </div>

              <span className="article-comments-count">
                {comments.length}{" "}
                {comments.length ===
                1
                  ? "COMMENT"
                  : "COMMENTS"}
              </span>
            </div>

            <form
              className="article-comment-form"
              onSubmit={
                submitComment
              }
            >
              <div className="article-comment-fields">
                <input
                  type="text"
                  value={
                    commentName
                  }
                  onChange={(
                    event
                  ) =>
                    setCommentName(
                      event.target
                        .value
                    )
                  }
                  placeholder="YOUR NAME"
                  maxLength={60}
                />

                <textarea
                  value={
                    commentText
                  }
                  onChange={(
                    event
                  ) =>
                    setCommentText(
                      event.target
                        .value
                    )
                  }
                  placeholder="YOUR THOUGHTS..."
                  maxLength={1000}
                  rows={5}
                />
              </div>

              {commentError && (
                <p className="article-comment-error">
                  {
                    commentError
                  }
                </p>
              )}

              {commentSubmitted && (
                <p className="article-comment-success">
                  COMMENT RECEIVED. IT'S
                  WAITING FOR APPROVAL BEFORE
                  IT APPEARS HERE.
                </p>
              )}

              <button
                type="submit"
                className="article-comment-submit"
                disabled={
                  commentSubmitting
                }
              >
                <Send
                  size={14}
                />

                {commentSubmitting
                  ? "SENDING..."
                  : "SEND COMMENT"}
              </button>
            </form>

            <div className="article-comments-list">
              {comments.length >
              0 ? (
                comments.map(
                  (
                    comment
                  ) => (
                    <article
                      key={
                        comment.id
                      }
                      className="article-comment"
                    >
                      <div className="article-comment-top">
                        <strong>
                          {
                            comment.name
                          }
                        </strong>

                        <span>
                          {formatDate(
                            comment.created_at
                          )}
                        </span>
                      </div>

                      <p>
                        {
                          comment.comment
                        }
                      </p>
                    </article>
                  )
                )
              ) : (
                <div className="article-no-comments">
                  NO COMMENTS YET. BE THE FIRST.
                </div>
              )}
            </div>
          </section>

          {/* =================================================
              THE RECEIPTS
              ================================================= */}

          {receipts.length > 0 && (
            <section className="article-receipts">
              <div className="article-receipts-header">
                <div className="article-receipts-heading">
                  <span className="article-receipts-page">
                    04
                  </span>

                  <div>
                    <div className="section-kicker">
                      CURIOUSLY / EVIDENCE FILE
                    </div>

                    <h2>
                      THE
                      <br />
                      RECEIPTS.
                    </h2>

                    <p>
                      Sources, rabbit holes, datasets,
                      screenshots, books, and other clues
                      behind this story.
                    </p>
                  </div>
                </div>

                <div className="article-receipts-stamp">
                  <span>
                    RESEARCH
                  </span>

                  <strong>
                    VERIFIED
                  </strong>
                </div>
              </div>

              <div className="article-receipts-board">
                {receipts.map(
                  (
                    receipt,
                    index
                  ) => {
                    const type =
                      receipt.type ||
                      "SOURCE";

                    const typeClass =
                      type
                        .toLowerCase()
                        .replace(
                          /\s+/g,
                          "-"
                        );

                    return (
                      <article
                        key={
                          receipt.id
                        }
                        className={`article-receipt-card receipt-${typeClass}`}
                      >
                        <div className="article-receipt-pin">
                          ●
                        </div>

                        <div className="article-receipt-number">
                          {String(
                            index + 1
                          ).padStart(
                            2,
                            "0"
                          )}
                        </div>

                        <div className="article-receipt-type">
                          {type}
                        </div>

                        {receipt.image_url && (
                          <div className="article-receipt-image">
                            <img
                              src={
                                receipt.image_url
                              }
                              alt={
                                receipt.title
                              }
                              loading="lazy"
                              onError={(
                                event
                              ) => {
                                event.currentTarget.parentElement.style.display =
                                  "none";
                              }}
                            />
                          </div>
                        )}

                        <div className="article-receipt-content">
                          <h3>
                            {
                              receipt.title
                            }
                          </h3>

                          {receipt.description && (
                            <p className="article-receipt-description">
                              {
                                receipt.description
                              }
                            </p>
                          )}

                          {(receipt.author ||
                            receipt.publication ||
                            receipt.published_date) && (
                            <div className="article-receipt-details">
                              {receipt.author && (
                                <span>
                                  <strong>
                                    BY
                                  </strong>{" "}
                                  {
                                    receipt.author
                                  }
                                </span>
                              )}

                              {receipt.publication && (
                                <span>
                                  <strong>
                                    FROM
                                  </strong>{" "}
                                  {
                                    receipt.publication
                                  }
                                </span>
                              )}

                              {receipt.published_date && (
                                <span>
                                  <strong>
                                    DATE
                                  </strong>{" "}
                                  {
                                    receipt.published_date
                                  }
                                </span>
                              )}
                            </div>
                          )}

                          {receipt.source_url && (
                            <a
                              href={
                                receipt.source_url
                              }
                              target="_blank"
                              rel="noreferrer"
                              className="article-receipt-link"
                            >
                              OPEN SOURCE

                              <span>
                                ↗
                              </span>
                            </a>
                          )}
                        </div>

                        <div className="article-receipt-tape" />
                      </article>
                    );
                  }
                )}
              </div>

              <div className="article-receipts-footer">
                <span>
                  FILE NO.{" "}
                  {article.slug?.toUpperCase() ||
                    "CURIOUSLY"}
                </span>

                <span>
                  {receipts.length}{" "}
                  {receipts.length === 1
                    ? "RECEIPT"
                    : "RECEIPTS"}
                </span>

                <span>
                  KEEP DIGGING →
                </span>
              </div>
            </section>
          )}
        </article>
      </div>

      {/* =====================================================
          RELATED STORIES
          ===================================================== */}

      {relatedStories.length > 0 && (
        <section className="article-related">
          <div className="article-related-header">
            <div className="section-kicker">
              CURIOUSLY / KEEP EXPLORING
            </div>

            <h2>
              YOU MIGHT
              <br />
              ALSO LIKE.
            </h2>
          </div>

          <div className="archive-grid">
            {relatedStories.map(
              (
                story,
                index
              ) => (
                <ArticleCard
                  key={
                    story.id
                  }
                  article={
                    story
                  }
                  index={
                    index
                  }
                />
              )
            )}
          </div>
        </section>
      )}
    </main>
  );
}