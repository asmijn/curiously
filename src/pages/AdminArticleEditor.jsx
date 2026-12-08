import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Eye,
  ImagePlus,
  Plus,
  Save,
  Trash2,
  Upload,
  X,
  LockKeyhole,
} from "lucide-react";
import { supabase } from "../supabase";
import { getAdminAuth } from "../auth/adminCheck";

function makeInlinePath(extension) {
  return `covers/inline-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2)}.${extension}`;
}

const emptySection = {
  heading: "",
  body: "",
};

const emptyMarginalia = {
  id: "",
  note: "",
  type: "THOUGHT",
  x: 82,
  y: 15,
  rotation: -2,
  link: "",
};

export default function AdminArticleEditor() {
  const marginaliaEditorRefs = useRef({});

  const navigate = useNavigate();
  const { slug } = useParams();

  const isEditing = Boolean(slug);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [categories, setCategories] = useState([]);

  const editorRefs = useRef([]);
  const selectionRefs = useRef([]);
  const historyRefs = useRef([]);
  const historyIndexRefs = useRef([]);
  const historyApplyingRef = useRef(false);

  const editorialColors = {
    ink: "#1c191b",
    red: "#b9414d",
    pink: "#edabc4",
    yellow: "#efd579",
    blue: "#a9d4dc",
    lavender: "#c8b8d8",
    mint: "#b9d5c4",
  };

  const highlightColors = {
    pink: "#f7dce8",
    yellow: "#f8edb9",
    blue: "#d8edf0",
    lavender: "#e6ddef",
    mint: "#dcebdd",
    peach: "#f6ddd0",
  };

  const [form, setForm] = useState({
    slug: "",
    title: "",
    subtitle: "",
    category_id: "",
    format: "",
    tag: "",
    read_time: "",
    date: "",
    color: "pink",
    dek: "",
    cover_image: "",
    content: "",
    published: false,

    // SECRET ARTICLE
    secret: false,
    secret_code: "",

    // STORY SECTIONS
    sections: [{ ...emptySection }],

    // DIGITAL MARGINALIA
    marginalia: [],

    // THE RECEIPTS
    receipts: [],
  });

  // =========================================================
  // INITIALIZE
  // =========================================================

  useEffect(() => {
    let cancelled = false;

    async function initialize() {
      setLoading(true);
      setError("");
      setMessage("");

      try {
        const {
          data: { user },
          error: authError,
        } = await getAdminAuth();

        if (authError) {
          console.error("Auth error:", authError);
        }

        if (!user) {
          navigate("/admin/login", {
            replace: true,
          });

          return;
        }

        // -----------------------------------------------------
        // LOAD CATEGORIES
        // -----------------------------------------------------

        const {
          data: categoryData,
          error: categoryError,
        } = await supabase
          .from("categories")
          .select("*")
          .order("name");

        if (categoryError) {
          console.error("Categories error:", categoryError);

          if (!cancelled) {
            setError(
              categoryError.message ||
                "Could not load categories."
            );
          }
        } else if (!cancelled) {
          setCategories(categoryData || []);
        }

        // -----------------------------------------------------
        // LOAD EXISTING ARTICLE
        // -----------------------------------------------------

        if (isEditing) {
          const {
            data: articleData,
            error: articleError,
          } = await supabase
            .from("articles")
            .select("*")
            .eq("slug", slug)
            .maybeSingle();

          if (articleError) {
            console.error(
              "Article loading error:",
              articleError
            );

            if (!cancelled) {
              setError(
                articleError.message ||
                  "Could not load article."
              );
            }

            return;
          }

          if (!articleData) {
            if (!cancelled) {
              setError("Article not found.");
            }

            return;
          }

          if (!cancelled) {
            const loadedMarginalia =
              Array.isArray(articleData.marginalia)
                ? articleData.marginalia.map(
                    (item, index) => ({
                      id:
                        item?.id ||
                        `note-${index}-${Date.now()}`,

                      note:
                        item?.note || "",

                      type:
                        item?.type ||
                        "THOUGHT",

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

                      y: Math.max(
                        4,
                        Math.min(
                          94,
                          Number.isFinite(
                            Number(item?.y)
                          )
                            ? Number(item.y)
                            : Math.min(
                                12 + index * 12,
                                82
                              )
                        )
                      ),

                      rotation:
                        Number.isFinite(
                          Number(item?.rotation)
                        )
                          ? Number(item.rotation)
                          : index % 2 === 0
                          ? -2
                          : 2,

                      link:
                        item?.link || "",
                    })
                  )
                : [];

            const {
              data: receiptData,
              error: receiptError,
            } = await supabase
              .from("article_receipts")
              .select("*")
              .eq("article_id", articleData.id)
              .order("sort_order", {
                ascending: true,
              });

            if (receiptError) {
              console.error(
                "Receipts loading error:",
                receiptError
              );
            }

            const loadedReceipts =
              Array.isArray(receiptData)
                ? receiptData.map(
                    (item, index) => ({
                      id: item.id,

                      type:
                        item.type ||
                        "SOURCE",

                      title:
                        item.title ||
                        "",

                      description:
                        item.description ||
                        "",

                      source_url:
                        item.source_url ||
                        "",

                      image_url:
                        item.image_url ||
                        "",

                      author:
                        item.author ||
                        "",

                      publication:
                        item.publication ||
                        "",

                      published_date:
                        item.published_date ||
                        "",

                      sort_order:
                        Number.isFinite(
                          item.sort_order
                        )
                          ? item.sort_order
                          : index,
                    })
                  )
                : [];

            setForm({
              slug:
                articleData.slug || "",

              title:
                articleData.title || "",

              subtitle:
                articleData.subtitle || "",

              category_id:
                articleData.category_id || "",

              format:
                articleData.format || "",

              tag:
                articleData.tag || "",

              read_time:
                articleData.read_time || "",

              date:
                articleData.date || "",

              color:
                articleData.color || "pink",

              dek:
                articleData.dek || "",

              cover_image:
                articleData.cover_image || "",

              content:
                articleData.content || "",

              published:
                Boolean(
                  articleData.published
                ),

              // SECRET ARTICLE
              secret:
                Boolean(
                  articleData.secret
                ),

              secret_code:
                articleData.secret_code || "",

              // STORY SECTIONS
              sections:
                Array.isArray(
                  articleData.sections
                ) &&
                articleData.sections.length > 0
                  ? articleData.sections.map(
                      (section) => ({
                        heading:
                          section?.heading ||
                          "",

                        body:
                          section?.body ||
                          "",
                      })
                    )
                  : [{ ...emptySection }],

              // DIGITAL MARGINALIA
              marginalia:
                loadedMarginalia,

              // RECEIPTS
              receipts:
                loadedReceipts,
            });
          }
        }
      } catch (err) {
        console.error(
          "Editor initialization error:",
          err
        );

        if (!cancelled) {
          setError(
            err?.message ||
              "Could not load the editor."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    initialize();

    return () => {
      cancelled = true;
    };
  }, [slug, isEditing, navigate]);

  // =========================================================
  // FIELD UPDATES
  // =========================================================

  function updateField(field, value) {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  }

  function handleTitleChange(value) {
    setForm((current) => {
      const generatedSlug = value
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");

      return {
        ...current,
        title: value,

        slug: isEditing
          ? current.slug
          : generatedSlug,
      };
    });
  }

  // =========================================================
  // STORY EDITOR
  // =========================================================

  function getEditorHtml(index) {
    return editorRefs.current[index]?.innerHTML || "";
  }

  function saveEditorSelection(index) {
    const editor = editorRefs.current[index];
    const selection = window.getSelection();

    if (
      !editor ||
      !selection ||
      selection.rangeCount === 0
    ) {
      return;
    }

    const range = selection.getRangeAt(0);

    if (
      !editor.contains(
        range.commonAncestorContainer
      )
    ) {
      return;
    }

    selectionRefs.current[index] =
      range.cloneRange();
  }

  function restoreEditorSelection(index) {
    const savedRange =
      selectionRefs.current[index];

    const editor =
      editorRefs.current[index];

    const selection =
      window.getSelection();

    if (
      !savedRange ||
      !editor ||
      !selection
    ) {
      return false;
    }

    try {
      if (
        !editor.contains(
          savedRange.commonAncestorContainer
        )
      ) {
        return false;
      }

      selection.removeAllRanges();
      selection.addRange(savedRange);

      return true;
    } catch (err) {
      console.error(
        "Could not restore editor selection:",
        err
      );

      return false;
    }
  }

  function updateEditorSection(
    index,
    html = null
  ) {
    const editor =
      editorRefs.current[index];

    if (!editor) return;

    const value =
      html !== null
        ? html
        : editor.innerHTML;

    updateSection(
      index,
      "body",
      value
    );
  }

  // =========================================================
  // HISTORY
  // =========================================================

  function ensureHistory(
    index,
    html = null
  ) {
    const currentHtml =
      html !== null
        ? html
        : getEditorHtml(index);

    if (
      !historyRefs.current[index]
    ) {
      historyRefs.current[index] = [
        currentHtml,
      ];

      historyIndexRefs.current[index] = 0;
    }

    return historyRefs.current[index];
  }

  function recordEditorHistory(
    index,
    html = null
  ) {
    if (
      historyApplyingRef.current
    ) {
      return;
    }

    const currentHtml =
      html !== null
        ? html
        : getEditorHtml(index);

    const history =
      ensureHistory(
        index,
        currentHtml
      );

    const currentIndex =
      historyIndexRefs.current[index] ??
      0;

    if (
      history[currentIndex] ===
      currentHtml
    ) {
      return;
    }

    const nextHistory =
      history.slice(
        0,
        currentIndex + 1
      );

    nextHistory.push(
      currentHtml
    );

    if (
      nextHistory.length > 100
    ) {
      nextHistory.shift();
    }

    historyRefs.current[index] =
      nextHistory;

    historyIndexRefs.current[index] =
      nextHistory.length - 1;
  }

  function restoreHistorySnapshot(
    index,
    targetIndex
  ) {
    const editor =
      editorRefs.current[index];

    const history =
      historyRefs.current[index];

    if (!editor || !history) {
      return;
    }

    if (
      targetIndex < 0 ||
      targetIndex >= history.length
    ) {
      return;
    }

    const html =
      history[targetIndex];

    historyApplyingRef.current =
      true;

    historyIndexRefs.current[index] =
      targetIndex;

    editor.innerHTML = html;

    selectionRefs.current[index] =
      null;

    updateEditorSection(
      index,
      html
    );

    requestAnimationFrame(() => {
      historyApplyingRef.current =
        false;

      editor.focus();
    });
  }

  function undoEditor(index) {
    const editor =
      editorRefs.current[index];

    if (!editor) return;

    const currentHtml =
      getEditorHtml(index);

    ensureHistory(
      index,
      currentHtml
    );

    const history =
      historyRefs.current[index];

    const currentIndex =
      historyIndexRefs.current[index] ??
      0;

    if (
      history[currentIndex] !==
      currentHtml
    ) {
      recordEditorHistory(
        index,
        currentHtml
      );
    }

    const updatedIndex =
      historyIndexRefs.current[index] ??
      0;

    if (
      updatedIndex <= 0
    ) {
      return;
    }

    restoreHistorySnapshot(
      index,
      updatedIndex - 1
    );
  }

  function redoEditor(index) {
    const editor =
      editorRefs.current[index];

    if (!editor) return;

    const history =
      historyRefs.current[index];

    if (!history) return;

    const currentHtml =
      getEditorHtml(index);

    const currentIndex =
      historyIndexRefs.current[index] ??
      0;

    if (
      history[currentIndex] !==
      currentHtml
    ) {
      recordEditorHistory(
        index,
        currentHtml
      );

      return;
    }

    if (
      currentIndex >=
      history.length - 1
    ) {
      return;
    }

    restoreHistorySnapshot(
      index,
      currentIndex + 1
    );
  }

  // =========================================================
  // FORMATTING
  // =========================================================

  function runEditorCommand(
    index,
    command,
    value = null
  ) {
    const editor =
      editorRefs.current[index];

    if (!editor) return;

    const restored =
      restoreEditorSelection(
        index
      );

    if (!restored) {
      editor.focus();
      return;
    }

    try {
      editor.focus();

      let success = false;

      if (
        command === "hiliteColor"
      ) {
        success =
          document.execCommand(
            "hiliteColor",
            false,
            value
          ) ||
          document.execCommand(
            "backColor",
            false,
            value
          );
      } else {
        success =
          document.execCommand(
            command,
            false,
            value
          );
      }

      if (!success) {
        console.warn(
          `Formatting command "${command}" was not applied.`
        );
      }

      saveEditorSelection(index);

      const html =
        getEditorHtml(index);

      updateEditorSection(
        index,
        html
      );

      recordEditorHistory(
        index,
        html
      );
    } catch (err) {
      console.error(
        "Formatting command failed:",
        err
      );
    }
  }

  function wrapSelectionInCircle(
    index
  ) {
    const editor =
      editorRefs.current[index];

    if (!editor) return;

    const selection =
      window.getSelection();

    if (
      !selection ||
      selection.rangeCount === 0
    ) {
      return;
    }

    const liveRange =
      selection.getRangeAt(0);

    if (
      selection.isCollapsed ||
      !editor.contains(
        liveRange.commonAncestorContainer
      )
    ) {
      return;
    }

    try {
      const range =
        liveRange.cloneRange();

      const circle =
        document.createElement(
          "span"
        );

      circle.className =
        "writer-text-circle";

      circle.style.display =
        "inline-block";

      circle.style.position =
        "relative";

      circle.style.padding =
        "0.02em 0.28em 0.08em";

      circle.style.border =
        "1.5px solid currentColor";

      circle.style.borderRadius =
        "48% 52% 46% 54% / 52% 45% 55% 48%";

      circle.style.lineHeight =
        "1.25";

      const contents =
        range.extractContents();

      circle.appendChild(
        contents
      );

      range.insertNode(
        circle
      );

      const newRange =
        document.createRange();

      newRange.selectNodeContents(
        circle
      );

      selection.removeAllRanges();

      selection.addRange(
        newRange
      );

      selectionRefs.current[
        index
      ] = newRange.cloneRange();

      const html =
        getEditorHtml(index);

      updateEditorSection(
        index,
        html
      );

      recordEditorHistory(
        index,
        html
      );
    } catch (err) {
      console.error(
        "Circle formatting failed:",
        err
      );
    }
  }

  function removeCircle(index) {
    const editor =
      editorRefs.current[index];

    if (!editor) return;

    const restored =
      restoreEditorSelection(
        index
      );

    if (!restored) {
      editor.focus();
      return;
    }

    const selection =
      window.getSelection();

    if (
      !selection ||
      selection.rangeCount === 0
    ) {
      return;
    }

    const range =
      selection.getRangeAt(0);

    let node =
      range.commonAncestorContainer;

    if (
      node.nodeType ===
      Node.TEXT_NODE
    ) {
      node = node.parentElement;
    }

    const circles = [];

    const closestCircle =
      node?.closest?.(
        ".writer-text-circle"
      );

    if (
      closestCircle &&
      editor.contains(
        closestCircle
      )
    ) {
      circles.push(
        closestCircle
      );
    } else if (
      !selection.isCollapsed
    ) {
      editor
        .querySelectorAll(
          ".writer-text-circle"
        )
        .forEach((circle) => {
          try {
            if (
              range.intersectsNode(
                circle
              )
            ) {
              circles.push(
                circle
              );
            }
          } catch {
            // Ignore detached nodes.
          }
        });
    }

    if (!circles.length) {
      return;
    }

    try {
      circles.forEach(
        (circle) => {
          const parent =
            circle.parentNode;

          if (!parent) return;

          while (
            circle.firstChild
          ) {
            parent.insertBefore(
              circle.firstChild,
              circle
            );
          }

          parent.removeChild(
            circle
          );
        }
      );

      const html =
        getEditorHtml(index);

      updateEditorSection(
        index,
        html
      );

      recordEditorHistory(
        index,
        html
      );
    } catch (err) {
      console.error(
        "Could not remove circle:",
        err
      );
    }
  }

  function removeFormatting(
    index
  ) {
    const editor =
      editorRefs.current[index];

    if (!editor) return;

    const restored =
      restoreEditorSelection(
        index
      );

    if (!restored) {
      editor.focus();
      return;
    }

    const selection =
      window.getSelection();

    if (
      !selection ||
      selection.rangeCount === 0
    ) {
      return;
    }

    const range =
      selection.getRangeAt(0);

    if (
      selection.isCollapsed ||
      !editor.contains(
        range.commonAncestorContainer
      )
    ) {
      return;
    }

    try {
      document.execCommand(
        "removeFormat",
        false,
        null
      );

      const circles =
        Array.from(
          editor.querySelectorAll(
            ".writer-text-circle"
          )
        );

      circles.forEach(
        (circle) => {
          if (
            range.intersectsNode(
              circle
            )
          ) {
            const parent =
              circle.parentNode;

            while (
              circle.firstChild
            ) {
              parent.insertBefore(
                circle.firstChild,
                circle
              );
            }

            parent.removeChild(
              circle
            );
          }
        }
      );

      saveEditorSelection(
        index
      );

      const html =
        getEditorHtml(index);

      updateEditorSection(
        index,
        html
      );

      recordEditorHistory(
        index,
        html
      );
    } catch (err) {
      console.error(
        "Could not remove formatting:",
        err
      );
    }
  }

  // =========================================================
  // INSERT IMAGES / GRAPHICS ANYWHERE IN THE BODY
  // =========================================================

  const imageInputRef = useRef(null);
  const imageTargetRef = useRef(0);
  const selectedFigureRef = useRef(null);

  const [figureBar, setFigureBar] =
    useState(null);

  const [insertingImage, setInsertingImage] =
    useState(false);

  function syncEditor(index) {
    const html = getEditorHtml(index);

    updateEditorSection(index, html);
    recordEditorHistory(index, html);
  }

  function insertHtmlAtCursor(index, html) {
    const editor = editorRefs.current[index];

    if (!editor) return;

    editor.focus();

    if (!restoreEditorSelection(index)) {
      const range = document.createRange();

      range.selectNodeContents(editor);
      range.collapse(false);

      const selection = window.getSelection();

      selection.removeAllRanges();
      selection.addRange(range);
    }

    document.execCommand(
      "insertHTML",
      false,
      html
    );

    saveEditorSelection(index);
    syncEditor(index);
  }

  function chooseImageFor(index) {
    saveEditorSelection(index);
    imageTargetRef.current = index;
    imageInputRef.current?.click();
  }

  async function handleInlineImage(event) {
    const file = event.target.files?.[0];

    event.target.value = "";

    if (!file) return;

    const index = imageTargetRef.current;

    if (
      ![
        "image/jpeg",
        "image/png",
        "image/webp",
        "image/gif",
      ].includes(file.type)
    ) {
      setError(
        "Please choose a JPG, PNG, WEBP, or GIF image."
      );

      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setError("Image must be smaller than 10MB.");

      return;
    }

    setInsertingImage(true);

    try {
      const extension =
        file.name
          .split(".")
          .pop()
          ?.toLowerCase()
          .replace(/[^a-z0-9]/g, "") || "jpg";

      const filePath = makeInlinePath(extension);

      const { error: uploadError } =
        await supabase.storage
          .from("article-covers")
          .upload(filePath, file, {
            cacheControl: "3600",
            upsert: false,
            contentType: file.type,
          });

      if (uploadError) {
        setError(
          uploadError.message ||
            "Could not upload the image."
        );

        return;
      }

      const { data } = supabase.storage
        .from("article-covers")
        .getPublicUrl(filePath);

      if (!data?.publicUrl) {
        setError(
          "The image uploaded, but we couldn't get its link."
        );

        return;
      }

      insertHtmlAtCursor(
        index,
        `<figure class="writer-figure" data-size="wide" contenteditable="false"><img src="${escapeHtml(
          data.publicUrl
        )}" alt="" /><figcaption contenteditable="true"></figcaption></figure><p><br></p>`
      );
    } catch (err) {
      console.error(err);
      setError("Could not add the image.");
    } finally {
      setInsertingImage(false);
    }
  }

  function insertOrnament(index, kind) {
    insertHtmlAtCursor(
      index,
      `<div class="writer-ornament" data-kind="${kind}" contenteditable="false"></div><p><br></p>`
    );
  }

  function insertPullQuote(index) {
    insertHtmlAtCursor(
      index,
      `<blockquote class="writer-pullquote"><p>Type a standout line here</p></blockquote><p><br></p>`
    );
  }

  function selectFigure(index, event) {
    const figure = event.target.closest?.(
      "figure.writer-figure"
    );

    if (selectedFigureRef.current) {
      selectedFigureRef.current.classList.remove(
        "is-selected"
      );
    }

    if (!figure || event.target.closest("figcaption")) {
      selectedFigureRef.current = null;
      setFigureBar(null);

      return;
    }

    figure.classList.add("is-selected");
    selectedFigureRef.current = figure;

    setFigureBar({
      index,
      size:
        figure.getAttribute("data-size") ||
        "wide",
      alt:
        figure
          .querySelector("img")
          ?.getAttribute("alt") || "",
    });
  }

  function withFigure(index, change) {
    const figure = selectedFigureRef.current;

    if (!figure) return;

    figure.classList.remove("is-selected");
    change(figure);
    syncEditor(index);
    figure.classList.add("is-selected");
  }

  function setFigureSize(index, size) {
    withFigure(index, (figure) =>
      figure.setAttribute("data-size", size)
    );

    setFigureBar((bar) => bar && { ...bar, size });
  }

  function setFigureAlt(index, alt) {
    withFigure(index, (figure) =>
      figure.querySelector("img")?.setAttribute("alt", alt)
    );

    setFigureBar((bar) => bar && { ...bar, alt });
  }

  function removeFigure(index) {
    const figure = selectedFigureRef.current;

    if (!figure) return;

    figure.remove();
    selectedFigureRef.current = null;
    setFigureBar(null);
    syncEditor(index);
  }

  function handleEditorKeyDown(
    event
  ) {
    const index = Number(
      event.currentTarget.dataset
        .sectionIndex
    );

    if (
      (event.metaKey ||
        event.ctrlKey) &&
      event.key.toLowerCase() ===
        "b"
    ) {
      event.preventDefault();

      runEditorCommand(
        index,
        "bold"
      );
    }

    if (
      (event.metaKey ||
        event.ctrlKey) &&
      event.key.toLowerCase() ===
        "u"
    ) {
      event.preventDefault();

      runEditorCommand(
        index,
        "underline"
      );
    }
  }

  function escapeHtml(value) {
    return String(value || "")
      .replace(/&/g, "&amp;")
      .replace(
        /</g,
        "&lt;"
      )
      .replace(
        />/g,
        "&gt;"
      )
      .replace(
        /"/g,
        "&quot;"
      )
      .replace(
        /'/g,
        "&#039;"
      );
  }

  function bodyToEditorHtml(
    value
  ) {
    const text =
      String(value || "");

    if (!text.trim()) {
      return "";
    }

    if (
      /<[a-z][\s\S]*>/i.test(
        text
      )
    ) {
      return text;
    }

    return text
      .split(/\n{2,}/)
      .map(
        (paragraph) =>
          `<p>${escapeHtml(
            paragraph
          ).replace(
            /\n/g,
            "<br />"
          )}</p>`
      )
      .join("");
  }

  // =========================================================
  // IMPORTANT EDITOR FIX
  //
  // React does NOT rewrite contentEditable on every keystroke.
  // It only initializes/synchronizes the editor when the stored
  // content is actually different.
  // =========================================================

  useEffect(() => {
    form.sections.forEach(
      (section, index) => {
        const editor =
          editorRefs.current[index];

        if (!editor) {
          return;
        }

        const desiredHtml =
          bodyToEditorHtml(
            section?.body || ""
          );

        // Critical:
        // Do NOT reset the DOM if it already contains
        // what React expects. This preserves the browser's
        // caret position while the user is typing.
        if (
          editor.innerHTML !==
          desiredHtml
        ) {
          editor.innerHTML =
            desiredHtml;
        }

        // Initialize history for this editor.
        ensureHistory(
          index,
          editor.innerHTML
        );
      }
    );
  }, [form.sections]);

  // =========================================================
  // STORY SECTIONS
  // =========================================================

  function updateSection(
    index,
    field,
    value
  ) {
    setForm((current) => {
      const sections = [
        ...current.sections,
      ];

      sections[index] = {
        ...sections[index],
        [field]: value,
      };

      return {
        ...current,
        sections,
      };
    });
  }

  function addSection() {
    setForm((current) => ({
      ...current,

      sections: [
        ...current.sections,
        {
          heading: "",
          body: "",
        },
      ],
    }));
  }

  function removeSection(
    index
  ) {
    setForm((current) => {
      const sections =
        current.sections.filter(
          (_, sectionIndex) =>
            sectionIndex !== index
        );

      return {
        ...current,

        sections:
          sections.length > 0
            ? sections
            : [{ ...emptySection }],
      };
    });

    // Clean up editor references.
    editorRefs.current =
      editorRefs.current.filter(
        (_, sectionIndex) =>
          sectionIndex !== index
      );

    selectionRefs.current =
      selectionRefs.current.filter(
        (_, sectionIndex) =>
          sectionIndex !== index
      );

    historyRefs.current =
      historyRefs.current.filter(
        (_, sectionIndex) =>
          sectionIndex !== index
      );

    historyIndexRefs.current =
      historyIndexRefs.current.filter(
        (_, sectionIndex) =>
          sectionIndex !== index
      );
  }

  // =========================================================
  // DIGITAL MARGINALIA
  // =========================================================

  function createMarginaliaId() {
    return `note-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 8)}`;
  }

  function addMarginalia() {
    setForm((current) => {
      const existing =
        current.marginalia || [];

      return {
        ...current,

        marginalia: [
          ...existing,

          {
            ...emptyMarginalia,

            id: createMarginaliaId(),

            x: 82,

            y: Math.min(
              12 +
                existing.length *
                  12,
              82
            ),

            rotation:
              existing.length %
                2 ===
              0
                ? -2
                : 2,
          },
        ],
      };
    });
  }

  function updateMarginalia(
    index,
    field,
    value
  ) {
    setForm((current) => ({
      ...current,

      marginalia: (
        current.marginalia || []
      ).map(
        (item, itemIndex) =>
          itemIndex === index
            ? {
                ...item,
                [field]: value,
              }
            : item
      ),
    }));
  }

  function deleteMarginalia(
    index
  ) {
    setForm((current) => ({
      ...current,

      marginalia: (
        current.marginalia || []
      ).filter(
        (_, itemIndex) =>
          itemIndex !== index
      ),
    }));
  }

  function syncMarginaliaEditor(
    index,
    html
  ) {
    const editor =
      marginaliaEditorRefs.current[
        index
      ];

    if (
      editor &&
      editor.innerHTML !== html
    ) {
      editor.innerHTML =
        html || "";
    }
  }

  useEffect(() => {
    (
      form.marginalia || []
    ).forEach(
      (item, index) => {
        syncMarginaliaEditor(
          index,
          item?.note || ""
        );
      }
    );
  }, [form.marginalia]);

  function formatMarginalia(
    index,
    command,
    value = null
  ) {
    const editor =
      marginaliaEditorRefs.current[
        index
      ];

    if (!editor) return;

    editor.focus();

    document.execCommand(
      command,
      false,
      value
    );

    updateMarginalia(
      index,
      "note",
      editor.innerHTML
    );
  }

  // =========================================================
  // THE RECEIPTS
  // =========================================================

  function addReceipt() {
    setForm((current) => ({
      ...current,

      receipts: [
        ...(current.receipts || []),

        {
          id: `new-${Date.now()}-${Math.random()
            .toString(36)
            .slice(2)}`,

          type: "SOURCE",

          title: "",

          description: "",

          source_url: "",

          image_url: "",

          author: "",

          publication: "",

          published_date: "",

          sort_order: (
            current.receipts || []
          ).length,
        },
      ],
    }));
  }

  function updateReceipt(
    index,
    field,
    value
  ) {
    setForm((current) => ({
      ...current,

      receipts: (
        current.receipts || []
      ).map(
        (item, itemIndex) =>
          itemIndex === index
            ? {
                ...item,
                [field]: value,
              }
            : item
      ),
    }));
  }

  function deleteReceipt(
    index
  ) {
    setForm((current) => ({
      ...current,

      receipts: (
        current.receipts || []
      )
        .filter(
          (_, itemIndex) =>
            itemIndex !== index
        )
        .map(
          (
            item,
            itemIndex
          ) => ({
            ...item,
            sort_order:
              itemIndex,
          })
        ),
    }));
  }

  function moveReceipt(
    index,
    direction
  ) {
    setForm((current) => {
      const receipts = [
        ...(current.receipts || []),
      ];

      const newIndex =
        index + direction;

      if (
        newIndex < 0 ||
        newIndex >=
          receipts.length
      ) {
        return current;
      }

      [
        receipts[index],
        receipts[newIndex],
      ] = [
        receipts[newIndex],
        receipts[index],
      ];

      return {
        ...current,

        receipts:
          receipts.map(
            (
              item,
              itemIndex
            ) => ({
              ...item,
              sort_order:
                itemIndex,
            })
          ),
      };
    });
  }

  // =========================================================
  // COVER IMAGE UPLOAD
  // =========================================================

  async function uploadCover(
    file
  ) {
    if (!file) return;

    setError("");
    setMessage("");

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/gif",
    ];

    if (
      !allowedTypes.includes(
        file.type
      )
    ) {
      setError(
        "Please upload a JPG, PNG, WEBP, or GIF image."
      );

      return;
    }

    if (
      file.size >
      10 * 1024 * 1024
    ) {
      setError(
        "Image must be smaller than 10MB."
      );

      return;
    }

    setUploading(true);

    try {
      const extension =
        file.name
          .split(".")
          .pop()
          ?.toLowerCase() ||
        "jpg";

      const fileName =
        `cover-${Date.now()}-${Math.random()
          .toString(36)
          .slice(2)}.${extension}`;

      const filePath =
        `covers/${fileName}`;

      const {
        error: uploadError,
      } = await supabase.storage
        .from("article-covers")
        .upload(
          filePath,
          file,
          {
            cacheControl:
              "3600",

            upsert: false,

            contentType:
              file.type,
          }
        );

      if (uploadError) {
        console.error(
          "Cover upload error:",
          uploadError
        );

        setError(
          uploadError.message ||
            "Could not upload the cover image."
        );

        return;
      }

      const {
        data: publicUrlData,
      } = supabase.storage
        .from("article-covers")
        .getPublicUrl(
          filePath
        );

      const publicUrl =
        publicUrlData?.publicUrl;

      if (!publicUrl) {
        setError(
          "The image uploaded, but we couldn't create its public URL."
        );

        return;
      }

      setForm((current) => ({
        ...current,

        cover_image:
          publicUrl,
      }));

      setMessage(
        "Cover uploaded. Save the article to keep it."
      );
    } catch (err) {
      console.error(
        "Unexpected cover upload error:",
        err
      );

      setError(
        err?.message ||
          "Something went wrong uploading the cover."
      );
    } finally {
      setUploading(false);
    }
  }

  // =========================================================
  // REMOVE COVER
  // =========================================================

  async function removeCover() {
    if (!form.cover_image) {
      return;
    }

    try {
      const marker =
        "/storage/v1/object/public/article-covers/";

      const markerIndex =
        form.cover_image.indexOf(
          marker
        );

      if (
        markerIndex !== -1
      ) {
        const filePath =
          form.cover_image.substring(
            markerIndex +
              marker.length
          );

        const {
          error:
            storageError,
        } = await supabase.storage
          .from(
            "article-covers"
          )
          .remove([
            filePath,
          ]);

        if (storageError) {
          console.error(
            "Storage removal error:",
            storageError
          );
        }
      }
    } catch (err) {
      console.error(
        "Cover removal error:",
        err
      );
    }

    updateField(
      "cover_image",
      ""
    );

    setMessage(
      "Cover removed. Save the article to update it."
    );
  }

  // =========================================================
  // SAVE ARTICLE
  // =========================================================

  async function saveArticle(
    publishedValue = form.published
  ) {
    if (saving) return;

    setSaving(true);
    setError("");
    setMessage("");

    try {
      // -----------------------------------------------------
      // AUTH CHECK
      // -----------------------------------------------------

      const {
        data: { user },
        error: authError,
      } = await getAdminAuth();

      if (authError) {
        throw authError;
      }

      if (!user) {
        navigate(
          "/admin/login",
          {
            replace: true,
          }
        );

        return;
      }

      // -----------------------------------------------------
      // VALIDATION
      // -----------------------------------------------------

      const title =
        form.title.trim();

      const articleSlug =
        form.slug
          .trim()
          .toLowerCase()
          .replace(
            /[^a-z0-9-]+/g,
            "-"
          )
          .replace(
            /^-+|-+$/g,
            "");

      if (!title) {
        setError(
          "Please enter an article title."
        );

        return;
      }

      if (!articleSlug) {
        setError(
          "Please enter a URL slug."
        );

        return;
      }

      // -----------------------------------------------------
      // CLEAN SECTIONS
      // -----------------------------------------------------

      const cleanedSections =
        form.sections
          .map(
            (section) => ({
              heading:
                section?.heading?.trim() ||
                "",

              body:
                section?.body?.trim() ||
                "",
            })
          )
          .filter(
            (section) =>
              section.heading ||
              section.body
          );

      // -----------------------------------------------------
      // CLEAN MARGINALIA
      // -----------------------------------------------------

      const cleanedMarginalia =
        (
          form.marginalia ||
          []
        )
          .map(
            (
              item,
              index
            ) => ({
              id:
                item?.id ||
                `note-${Date.now()}-${index}`,

              note:
                item?.note?.trim() ||
                "",

              type:
                item?.type ||
                "THOUGHT",

              x: Math.max(
                72,
                Math.min(
                  92,
                  Number(item?.x) ||
                    82
                )
              ),

              y: Math.max(
                4,
                Math.min(
                  94,
                  Number(item?.y) ||
                    15
                )
              ),

              rotation:
                Math.max(
                  -8,
                  Math.min(
                    8,
                    Number(
                      item?.rotation
                    ) || 0
                  )
                ),

              link:
                item?.link?.trim() ||
                null,
            })
          )
          .filter(
            (item) =>
              item.note
          );

      // -----------------------------------------------------
      // CLEAN RECEIPTS
      // -----------------------------------------------------

      const cleanedReceipts =
        (
          form.receipts ||
          []
        )
          .map(
            (
              item,
              index
            ) => ({
              type:
                item?.type?.trim() ||
                "SOURCE",

              title:
                item?.title?.trim() ||
                "",

              description:
                item?.description?.trim() ||
                "",

              source_url:
                item?.source_url?.trim() ||
                null,

              image_url:
                item?.image_url?.trim() ||
                null,

              author:
                item?.author?.trim() ||
                "",

              publication:
                item?.publication?.trim() ||
                "",

              published_date:
                item?.published_date?.trim() ||
                "",

              sort_order:
                index,
            })
          )
          .filter(
            (item) =>
              item.title ||
              item.description ||
              item.source_url ||
              item.image_url
          );

      // -----------------------------------------------------
      // SECRET CODE
      // -----------------------------------------------------

      const secretCode =
        form.secret
          ? form.secret_code
              .trim()
              .toUpperCase() ||
            null
          : null;

      // -----------------------------------------------------
      // ARTICLE DATA
      // -----------------------------------------------------

      const articleData = {
        slug: articleSlug,

        title,

        subtitle:
          form.subtitle.trim(),

        category_id:
          form.category_id ||
          null,

        format:
          form.format.trim(),

        tag:
          form.tag.trim(),

        read_time:
          form.read_time.trim(),

        date:
          form.date.trim(),

        color:
          form.color ||
          "pink",

        dek:
          form.dek.trim(),

        cover_image:
          form.cover_image?.trim() ||
          null,

        content:
          form.content?.trim() ||
          "",

        published:
          Boolean(
            publishedValue
          ),

        sections:
          cleanedSections,

        secret:
          Boolean(
            form.secret
          ),

        secret_code:
          secretCode,

        marginalia:
          cleanedMarginalia,
      };

      console.log(
        "Saving article:",
        articleData
      );

      // -----------------------------------------------------
      // UPDATE EXISTING ARTICLE
      // -----------------------------------------------------

      if (isEditing) {
        const {
          data:
            updatedArticle,
          error:
            updateError,
        } = await supabase
          .from("articles")
          .update(
            articleData
          )
          .eq(
            "slug",
            slug
          )
          .select()
          .maybeSingle();

        if (updateError) {
          console.error(
            "UPDATE ARTICLE ERROR:",
            updateError
          );

          throw updateError;
        }

        if (
          !updatedArticle
        ) {
          throw new Error(
            "The article could not be found to update."
          );
        }

        // ---------------------------------------------------
        // SAVE RECEIPTS
        // ---------------------------------------------------

        const {
          error:
            deleteReceiptsError,
        } = await supabase
          .from(
            "article_receipts"
          )
          .delete()
          .eq(
            "article_id",
            updatedArticle.id
          );

        if (
          deleteReceiptsError
        ) {
          throw deleteReceiptsError;
        }

        if (
          cleanedReceipts.length >
          0
        ) {
          const receiptRows =
            cleanedReceipts.map(
              (
                receipt,
                index
              ) => ({
                article_id:
                  updatedArticle.id,

                type:
                  receipt.type,

                title:
                  receipt.title,

                description:
                  receipt.description ||
                  null,

                source_url:
                  receipt.source_url,

                image_url:
                  receipt.image_url,

                author:
                  receipt.author ||
                  null,

                publication:
                  receipt.publication ||
                  null,

                published_date:
                  receipt.published_date ||
                  null,

                sort_order:
                  index,
              })
            );

          const {
            error:
              receiptInsertError,
          } = await supabase
            .from(
              "article_receipts"
            )
            .insert(
              receiptRows
            );

          if (
            receiptInsertError
          ) {
            throw receiptInsertError;
          }
        }

        setForm(
          (current) => ({
            ...current,

            slug:
              updatedArticle.slug,

            published:
              Boolean(
                updatedArticle.published
              ),

            secret:
              Boolean(
                updatedArticle.secret
              ),

            secret_code:
              updatedArticle.secret_code ||
              "",

            sections:
              cleanedSections.length
                ? cleanedSections
                : [
                    {
                      ...emptySection,
                    },
                  ],

            marginalia:
              cleanedMarginalia,

            receipts:
              cleanedReceipts,
          })
        );

        setMessage(
          publishedValue
            ? "Article published successfully."
            : "Article saved as draft."
        );

        if (
          updatedArticle.slug !==
          slug
        ) {
          navigate(
            `/admin/edit/${updatedArticle.slug}`,
            {
              replace: true,
            }
          );
        }

        return;
      }

      // -----------------------------------------------------
      // CREATE NEW ARTICLE
      // -----------------------------------------------------

      const {
        data: newArticle,
        error: insertError,
      } = await supabase
        .from("articles")
        .insert(
          articleData
        )
        .select()
        .single();

      if (insertError) {
        console.error(
          "INSERT ARTICLE ERROR:",
          insertError
        );

        throw insertError;
      }

      if (!newArticle) {
        throw new Error(
          "The article was not created."
        );
      }

      // -----------------------------------------------------
      // SAVE RECEIPTS
      // -----------------------------------------------------

      if (
        cleanedReceipts.length >
        0
      ) {
        const receiptRows =
          cleanedReceipts.map(
            (
              receipt,
              index
            ) => ({
              article_id:
                newArticle.id,

              type:
                receipt.type,

              title:
                receipt.title,

              description:
                receipt.description ||
                null,

              source_url:
                receipt.source_url,

              image_url:
                receipt.image_url,

              author:
                receipt.author ||
                null,

              publication:
                receipt.publication ||
                null,

              published_date:
                receipt.published_date ||
                null,

              sort_order:
                index,
            })
          );

        const {
          error:
            receiptInsertError,
        } = await supabase
          .from(
            "article_receipts"
          )
          .insert(
            receiptRows
          );

        if (
          receiptInsertError
        ) {
          throw receiptInsertError;
        }
      }

      setForm(
        (current) => ({
          ...current,

          slug:
            newArticle.slug,

          published:
            Boolean(
              newArticle.published
            ),

          secret:
            Boolean(
              newArticle.secret
            ),

          secret_code:
            newArticle.secret_code ||
            "",

          sections:
            cleanedSections.length
              ? cleanedSections
              : [
                  {
                    ...emptySection,
                  },
                ],

          marginalia:
            cleanedMarginalia,

          receipts:
            cleanedReceipts,
        })
      );

      setMessage(
        publishedValue
          ? "Article published successfully."
          : "Article saved as draft."
      );

      navigate(
        `/admin/edit/${newArticle.slug}`,
        {
          replace: true,
        }
      );
    } catch (err) {
      console.error(
        "SAVE ARTICLE ERROR:",
        err
      );

      setError(
        err?.message ||
          "Could not save article."
      );
    } finally {
      setSaving(false);
    }
  }

  // =========================================================
  // BUTTONS
  // =========================================================

  async function handleSaveDraft() {
    await saveArticle(false);
  }

  async function handlePublish() {
    await saveArticle(true);
  }

  // =========================================================
  // PREVIEW
  // =========================================================

  function previewArticle() {
    const articleSlug =
      form.slug.trim();

    if (!articleSlug) {
      setError(
        "Save the article before previewing it."
      );

      return;
    }

    window.open(
      `/article/${articleSlug}`,
      "_blank",
      "noopener,noreferrer"
    );
  }

  // =========================================================
  // WORD COUNT
  // =========================================================

  const wordCount =
    form.sections.reduce(
      (total, section) => {
        const words =
          `${section?.heading || ""} ${
            section?.body || ""
          }`
            .trim()
            .split(/\s+/)
            .filter(Boolean);

        return (
          total +
          words.length
        );
      },
      0
    );

  // =========================================================
  // LOADING
  // =========================================================

  if (loading) {
    return (
      <main className="admin-editor-page">
        <div className="admin-loading">
          LOADING EDITOR...
        </div>
      </main>
    );
  }

  // =========================================================
  // PAGE
  // =========================================================

  return (
    <main className="admin-editor-page">

      {/* =====================================================
          HEADER
          ===================================================== */}

      <header className="writer-header">

        <div className="writer-header-left">

          <button
            className="writer-back"
            onClick={() =>
              navigate("/admin")
            }
            type="button"
          >
            <ArrowLeft size={15} />
            BACK TO ADMIN
          </button>

          <div className="writer-brand">
            <span>
              CURIOUSLY
            </span>

            <span>
              WRITER
            </span>
          </div>

        </div>

        <div className="writer-header-actions">

          <button
            type="button"
            className="writer-preview-button"
            onClick={
              previewArticle
            }
            disabled={saving}
          >
            <Eye size={15} />
            PREVIEW
          </button>

          <button
            type="button"
            className="writer-save-button"
            onClick={
              handleSaveDraft
            }
            disabled={saving}
          >
            <Save size={15} />

            {saving
              ? "SAVING..."
              : "SAVE DRAFT"}
          </button>

          <button
            type="button"
            className="writer-publish-button"
            onClick={
              handlePublish
            }
            disabled={saving}
          >
            {saving
              ? "SAVING..."
              : "PUBLISH →"}
          </button>

        </div>

      </header>

      {/* =====================================================
          MESSAGES
          ===================================================== */}

      {error && (
        <div className="writer-message writer-error">

          <span>
            {error}
          </span>

          <button
            type="button"
            onClick={() =>
              setError("")
            }
            aria-label="Dismiss error"
          >
            <X size={15} />
          </button>

        </div>
      )}

      {message && (
        <div className="writer-message writer-success">

          <span>
            {message}
          </span>

          <button
            type="button"
            onClick={() =>
              setMessage("")
            }
            aria-label="Dismiss message"
          >
            <X size={15} />
          </button>

        </div>
      )}

      {/* =====================================================
          EDITOR
          ===================================================== */}

      <div className="writer-layout">

        {/* ===================================================
            MAIN
            =================================================== */}

        <div className="writer-main">

          {/* TITLE */}

          <section className="writer-title-area">

            <input
              className="writer-title"
              value={form.title}
              onChange={(event) =>
                handleTitleChange(
                  event.target.value
                )
              }
              placeholder="Write your headline..."
              aria-label="Article title"
            />

            <textarea
              className="writer-subtitle"
              value={
                form.subtitle
              }
              onChange={(event) =>
                updateField(
                  "subtitle",
                  event.target.value
                )
              }
              placeholder="Write a short introduction to your story..."
              rows="2"
              aria-label="Article subtitle"
            />

            <div className="writer-slug">

              <span>
                /article/
              </span>

              <input
                value={
                  form.slug
                }
                onChange={(event) =>
                  updateField(
                    "slug",
                    event.target.value
                  )
                }
                aria-label="Article URL slug"
              />

            </div>

          </section>

          {/* INTRO */}

          <section className="writer-section">

            <div className="writer-section-label">
              STORY INTRO
            </div>

            <textarea
              className="writer-dek"
              value={form.dek}
              onChange={(event) =>
                updateField(
                  "dek",
                  event.target.value
                )
              }
              placeholder="Start with the thought that pulls the reader in..."
              rows="4"
              aria-label="Article dek"
            />

          </section>

          {/* STORY */}

          <section className="writer-section writer-story">

            <div className="writer-section-heading">

              <div>

                <span className="writer-section-label">
                  STORY
                </span>

                <span className="writer-word-count">
                  {wordCount} words
                </span>

              </div>

              <span className="writer-hint">
                Write freely. You can edit this later.
              </span>

            </div>

            <input
              ref={imageInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              hidden
              onChange={handleInlineImage}
            />

            <div className="writer-sections">

              {form.sections.map(
                (
                  section,
                  index
                ) => (
                  <article
                    className="writer-story-section"
                    key={index}
                  >

                    <div className="writer-section-number">
                      {String(
                        index + 1
                      ).padStart(
                        2,
                        "0"
                      )}
                    </div>

                    <div className="writer-section-fields">

                      <input
                        className="writer-heading-input"
                        value={
                          section.heading
                        }
                        onChange={(event) =>
                          updateSection(
                            index,
                            "heading",
                            event
                              .target
                              .value
                          )
                        }
                        placeholder="Section heading..."
                        aria-label={`Section ${
                          index + 1
                        } heading`}
                      />

                      <div className="writer-rich-editor">

                        {/* TOOLBAR */}

                        <div className="writer-format-toolbar">

                          <div className="writer-format-group">

                            {/* BOLD */}

                            <button
                              type="button"
                              className="writer-format-button writer-format-bold"
                              onMouseDown={(
                                event
                              ) => {
                                event.preventDefault();

                                saveEditorSelection(
                                  index
                                );
                              }}
                              onClick={() =>
                                runEditorCommand(
                                  index,
                                  "bold"
                                )
                              }
                              title="Bold"
                              aria-label="Bold"
                            >
                              B
                            </button>

                            {/* UNDERLINE */}

                            <button
                              type="button"
                              className="writer-format-button writer-format-underline"
                              onMouseDown={(
                                event
                              ) => {
                                event.preventDefault();

                                saveEditorSelection(
                                  index
                                );
                              }}
                              onClick={() =>
                                runEditorCommand(
                                  index,
                                  "underline"
                                )
                              }
                              title="Underline"
                              aria-label="Underline"
                            >
                              U
                            </button>

                            {/* CIRCLE */}

                            <button
                              type="button"
                              className="writer-format-button writer-format-circle"
                              onMouseDown={(
                                event
                              ) => {
                                event.preventDefault();

                                wrapSelectionInCircle(
                                  index
                                );
                              }}
                              title="Circle selected text"
                              aria-label="Circle selected text"
                            >
                              ◯
                            </button>

                            {/* REMOVE CIRCLE */}

                            <button
                              type="button"
                              className="writer-format-button writer-format-uncircle"
                              onMouseDown={(
                                event
                              ) => {
                                event.preventDefault();

                                saveEditorSelection(
                                  index
                                );
                              }}
                              onClick={() =>
                                removeCircle(
                                  index
                                )
                              }
                              title="Remove circle"
                              aria-label="Remove circle"
                            >
                              ⊖
                            </button>

                            {/* HIGHLIGHT */}

                            <button
                              type="button"
                              className="writer-format-button writer-format-highlight"
                              onMouseDown={(
                                event
                              ) => {
                                event.preventDefault();

                                saveEditorSelection(
                                  index
                                );
                              }}
                              onClick={() =>
                                runEditorCommand(
                                  index,
                                  "hiliteColor",
                                  highlightColors.yellow
                                )
                              }
                              title="Highlight with yellow"
                              aria-label="Highlight with yellow"
                            >
                              ✦
                            </button>

                            {/* UNDO */}

                            <button
                              type="button"
                              className="writer-format-button writer-format-history"
                              onMouseDown={(
                                event
                              ) => {
                                event.preventDefault();

                                saveEditorSelection(
                                  index
                                );
                              }}
                              onClick={() =>
                                undoEditor(
                                  index
                                )
                              }
                              title="Undo last edit"
                              aria-label="Undo last edit"
                            >
                              ↶
                            </button>

                            {/* REDO */}

                            <button
                              type="button"
                              className="writer-format-button writer-format-history"
                              onMouseDown={(
                                event
                              ) => {
                                event.preventDefault();

                                saveEditorSelection(
                                  index
                                );
                              }}
                              onClick={() =>
                                redoEditor(
                                  index
                                )
                              }
                              title="Redo edit"
                              aria-label="Redo edit"
                            >
                              ↷
                            </button>

                            {/* CLEAR */}

                            <button
                              type="button"
                              className="writer-format-button writer-format-clear"
                              onMouseDown={(
                                event
                              ) => {
                                event.preventDefault();

                                saveEditorSelection(
                                  index
                                );
                              }}
                              onClick={() =>
                                removeFormatting(
                                  index
                                )
                              }
                              title="Clear formatting"
                              aria-label="Clear formatting"
                            >
                              Tx
                            </button>

                          </div>

                          <div className="writer-format-divider" />

                          <div className="writer-format-group writer-insert-group">
                            {[
                              ["Image", "🖼", () => chooseImageFor(index)],
                              ["Pull quote", "❝", () => insertPullQuote(index)],
                              ["Subheading", "H", () => runEditorCommand(index, "formatBlock", "h3")],
                              ["Lotus divider", "❀", () => insertOrnament(index, "lotus")],
                              ["Sparkle divider", "✦", () => insertOrnament(index, "sparkle")],
                              ["Paisley divider", "❁", () => insertOrnament(index, "paisley")],
                            ].map(([label, icon, action]) => (
                              <button
                                key={label}
                                type="button"
                                className="writer-format-button"
                                onMouseDown={(event) => {
                                  event.preventDefault();
                                  saveEditorSelection(index);
                                }}
                                onClick={action}
                                title={`Insert: ${label}`}
                                aria-label={`Insert ${label}`}
                                disabled={insertingImage}
                              >
                                {icon}
                              </button>
                            ))}
                          </div>

                          <div className="writer-format-divider" />

                          {/* COLORS */}

                          <div className="writer-format-colors">

                            <span className="writer-format-label">
                              COLOR
                            </span>

                            {Object.entries(
                              editorialColors
                            ).map(
                              ([
                                name,
                                color,
                              ]) => (
                                <div
                                  className="writer-color-pair"
                                  key={`text-${name}`}
                                >

                                  <button
                                    type="button"
                                    className="writer-color-swatch"
                                    style={{
                                      "--swatch":
                                        color,
                                    }}
                                    onMouseDown={(
                                      event
                                    ) => {
                                      event.preventDefault();

                                      saveEditorSelection(
                                        index
                                      );
                                    }}
                                    onClick={() =>
                                      runEditorCommand(
                                        index,
                                        "foreColor",
                                        color
                                      )
                                    }
                                    title={`Text color: ${name}`}
                                    aria-label={`Text color: ${name}`}
                                  >
                                    A
                                  </button>

                                </div>
                              )
                            )}

                            {Object.entries(
                              highlightColors
                            ).map(
                              ([
                                name,
                                color,
                              ]) => (
                                <div
                                  className="writer-color-pair"
                                  key={`highlight-${name}`}
                                >

                                  <button
                                    type="button"
                                    className="writer-highlight-swatch"
                                    style={{
                                      "--swatch":
                                        color,

                                      backgroundColor:
                                        color,
                                    }}
                                    onMouseDown={(
                                      event
                                    ) => {
                                      event.preventDefault();

                                      saveEditorSelection(
                                        index
                                      );
                                    }}
                                    onClick={() =>
                                      runEditorCommand(
                                        index,
                                        "hiliteColor",
                                        color
                                      )
                                    }
                                    title={`Highlight color: ${name}`}
                                    aria-label={`Highlight color: ${name}`}
                                  >
                                    H
                                  </button>

                                </div>
                              )
                            )}

                          </div>

                        </div>

                        {/* =================================================
                            FIXED RICH TEXT EDITOR

                            IMPORTANT:
                            There is NO dangerouslySetInnerHTML here.

                            React does not rewrite this element every
                            time the user types.
                            ================================================= */}

                        <div
                          ref={(
                            element
                          ) => {
                            editorRefs.current[
                              index
                            ] = element;
                          }}
                          className="writer-body-input writer-rich-text"
                          contentEditable
                          suppressContentEditableWarning
                          data-section-index={
                            index
                          }
                          data-placeholder="Start writing here..."
                          onInput={(
                            event
                          ) => {
                            updateEditorSection(
                              index,
                              event
                                .currentTarget
                                .innerHTML
                            );
                          }}
                          onClick={(event) =>
                            selectFigure(index, event)
                          }
                          onMouseUp={() =>
                            saveEditorSelection(
                              index
                            )
                          }
                          onKeyUp={() =>
                            saveEditorSelection(
                              index
                            )
                          }
                          onFocus={() =>
                            saveEditorSelection(
                              index
                            )
                          }
                          onKeyDown={
                            handleEditorKeyDown
                          }
                          aria-label={`Section ${
                            index + 1
                          } body`}
                          role="textbox"
                        />

                        {figureBar?.index === index && (
                          <div className="writer-figure-bar">
                            <span>IMAGE</span>
                            {[
                              ["small", "Small"],
                              ["center", "Centered"],
                              ["wide", "Wide"],
                              ["full", "Full width"],
                              ["left", "Float left"],
                              ["right", "Float right"],
                            ].map(([size, label]) => (
                              <button
                                key={size}
                                type="button"
                                className={figureBar.size === size ? "active" : ""}
                                onClick={() => setFigureSize(index, size)}
                              >
                                {label}
                              </button>
                            ))}
                            <input
                              value={figureBar.alt}
                              onChange={(event) => setFigureAlt(index, event.target.value)}
                              placeholder="Describe the image (for screen readers)"
                              aria-label="Image description"
                            />
                            <button
                              type="button"
                              className="danger"
                              onClick={() => removeFigure(index)}
                            >
                              Remove image
                            </button>
                          </div>
                        )}

                        <div className="writer-format-help">
                          SELECT TEXT → BOLD / UNDERLINE / CIRCLE / HIGHLIGHT / COLOR · PUT THE CURSOR WHERE YOU WANT AN IMAGE, THEN TAP 🖼 · CLICK AN IMAGE TO RESIZE IT
                        </div>

                      </div>

                    </div>

                    {form.sections
                      .length >
                      1 && (
                      <button
                        type="button"
                        className="writer-remove-section"
                        onClick={() =>
                          removeSection(
                            index
                          )
                        }
                        aria-label={`Remove section ${
                          index + 1
                        }`}
                        title="Remove section"
                      >
                        <Trash2
                          size={15}
                        />
                      </button>
                    )}

                  </article>
                )
              )}

            </div>

            <button
              type="button"
              className="writer-add-section"
              onClick={
                addSection
              }
            >
              <Plus size={17} />
              ADD ANOTHER SECTION
            </button>

          </section>

        </div>

        {/* ===================================================
            SIDEBAR
            =================================================== */}

        <aside className="writer-sidebar">

          {/* PUBLISHING */}

          <section className="writer-sidebar-card">

            <div className="writer-sidebar-title">
              PUBLISHING
            </div>

            <div className="writer-status">

              <span
                className={
                  form.published
                    ? "status-dot published"
                    : "status-dot draft"
                }
              />

              {form.published
                ? "PUBLISHED"
                : "DRAFT"}

            </div>

            {/* CATEGORY */}

            <label className="writer-field">

              <span>
                CATEGORY
              </span>

              <select
                value={
                  form.category_id
                }
                onChange={(event) =>
                  updateField(
                    "category_id",
                    event.target.value
                  )
                }
              >

                <option value="">
                  SELECT CATEGORY
                </option>

                {categories.map(
                  (
                    category
                  ) => (
                    <option
                      key={
                        category.id
                      }
                      value={
                        category.id
                      }
                    >
                      {
                        category.name
                      }
                    </option>
                  )
                )}

              </select>

            </label>

            {/* FORMAT */}

            <label className="writer-field">

              <span>
                FORMAT
              </span>

              <input
                value={
                  form.format
                }
                onChange={(event) =>
                  updateField(
                    "format",
                    event.target.value
                  )
                }
                placeholder="THE RABBIT HOLE"
              />

            </label>

            {/* TAG */}

            <label className="writer-field">

              <span>
                TAG
              </span>

              <input
                value={
                  form.tag
                }
                onChange={(event) =>
                  updateField(
                    "tag",
                    event.target.value
                  )
                }
                placeholder="INTERNET CULTURE"
              />

            </label>

            {/* READ TIME */}

            <label className="writer-field">

              <span>
                READ TIME
              </span>

              <input
                value={
                  form.read_time
                }
                onChange={(event) =>
                  updateField(
                    "read_time",
                    event.target.value
                  )
                }
                placeholder="7 min read"
              />

            </label>

            {/* DATE */}

            <label className="writer-field">

              <span>
                DATE
              </span>

              <input
                value={
                  form.date
                }
                onChange={(event) =>
                  updateField(
                    "date",
                    event.target.value
                  )
                }
                placeholder="September 3, 2026"
              />

            </label>

            {/* COLOR */}

            <label className="writer-field">

              <span>
                ACCENT COLOR
              </span>

              <select
                value={
                  form.color
                }
                onChange={(event) =>
                  updateField(
                    "color",
                    event.target.value
                  )
                }
              >

                <option value="pink">
                  PINK
                </option>

                <option value="yellow">
                  YELLOW
                </option>

                <option value="blue">
                  BLUE
                </option>

                <option value="lavender">
                  LAVENDER
                </option>

                <option value="mint">
                  MINT
                </option>

              </select>

            </label>

          </section>

          {/* =================================================
              SECRET ARTICLE
              ================================================= */}

          <section
            className={`writer-sidebar-card writer-secret-card ${
              form.secret
                ? "is-secret"
                : ""
            }`}
          >

            <div className="writer-sidebar-title">

              <span>
                SECRET ARTICLE
              </span>

              <LockKeyhole
                size={15}
              />

            </div>

            <div className="writer-secret-toggle">

              <div className="writer-secret-toggle-copy">

                <strong>
                  CURIOUSLY SECRET
                </strong>

                <span>
                  Hide this story from the
                  normal magazine.
                </span>

              </div>

              <button
                type="button"
                className={`writer-secret-switch ${
                  form.secret
                    ? "active"
                    : ""
                }`}
                onClick={() =>
                  updateField(
                    "secret",
                    !form.secret
                  )
                }
                aria-pressed={
                  form.secret
                }
                aria-label="Toggle secret article"
              >
                <span />
              </button>

            </div>

            {form.secret && (
              <div className="writer-secret-details">

                <div className="writer-secret-status">

                  <span>
                    ✦
                  </span>

                  THIS ARTICLE IS HIDDEN

                </div>

                <label className="writer-field">

                  <span>
                    SECRET CODE
                    <small>
                      OPTIONAL
                    </small>
                  </span>

                  <input
                    value={
                      form.secret_code
                    }
                    onChange={(event) =>
                      updateField(
                        "secret_code",
                        event.target.value
                      )
                    }
                    placeholder="SECRET-001"
                    autoComplete="off"
                  />

                </label>

                <p className="writer-secret-help">
                  Readers can only reach this
                  article through a secret clue
                  or direct link.
                </p>

              </div>
            )}

          </section>

          {/* =================================================
              DIGITAL MARGINALIA
              ================================================= */}

          <section className="writer-sidebar-card writer-marginalia-card">

            <div className="writer-sidebar-title writer-marginalia-heading">

              <span>
                DIGITAL MARGINALIA
              </span>

              <span className="writer-marginalia-count">
                {(
                  form.marginalia ||
                  []
                ).length}
              </span>

            </div>

            <p className="writer-marginalia-description">
              Little editorial thoughts that
              appear in the story margins.
            </p>

            <button
              type="button"
              className="writer-add-marginalia"
              onClick={
                addMarginalia
              }
            >
              <Plus size={15} />
              ADD NOTE
            </button>

            {(
              form.marginalia ||
              []
            ).length >
              0 && (
              <div className="writer-marginalia-list">

                {form.marginalia.map(
                  (
                    item,
                    index
                  ) => (
                    <div
                      className="writer-marginalia-item"
                      key={
                        item.id ||
                        index
                      }
                    >

                      <div className="writer-marginalia-item-top">

                        <div>

                          <span className="writer-marginalia-number">
                            {String(
                              index +
                                1
                            ).padStart(
                              2,
                              "0"
                            )}
                          </span>

                          <span className="writer-marginalia-hand-label">
                            ✎ MARGIN NOTE
                          </span>

                        </div>

                        <button
                          type="button"
                          className="writer-marginalia-delete"
                          onClick={() =>
                            deleteMarginalia(
                              index
                            )
                          }
                          aria-label="Delete note"
                          title="Delete note"
                        >
                          <Trash2
                            size={
                              13
                            }
                          />
                        </button>

                      </div>

                      <div className="writer-marginalia-editor">

                        <div className="writer-marginalia-toolbar">

                          <button
                            type="button"
                            onMouseDown={(
                              event
                            ) => {
                              event.preventDefault();

                              formatMarginalia(
                                index,
                                "bold"
                              );
                            }}
                          >
                            B
                          </button>

                          <button
                            type="button"
                            onMouseDown={(
                              event
                            ) => {
                              event.preventDefault();

                              formatMarginalia(
                                index,
                                "underline"
                              );
                            }}
                          >
                            U
                          </button>

                          <button
                            type="button"
                            className="marginalia-tool-red"
                            onMouseDown={(
                              event
                            ) => {
                              event.preventDefault();

                              formatMarginalia(
                                index,
                                "foreColor",
                                editorialColors.red
                              );
                            }}
                          >
                            A
                          </button>

                          <button
                            type="button"
                            className="marginalia-tool-pink"
                            onMouseDown={(
                              event
                            ) => {
                              event.preventDefault();

                              formatMarginalia(
                                index,
                                "foreColor",
                                editorialColors.pink
                              );
                            }}
                          >
                            A
                          </button>

                          <button
                            type="button"
                            className="marginalia-tool-blue"
                            onMouseDown={(
                              event
                            ) => {
                              event.preventDefault();

                              formatMarginalia(
                                index,
                                "foreColor",
                                editorialColors.blue
                              );
                            }}
                          >
                            A
                          </button>

                          <button
                            type="button"
                            className="marginalia-tool-yellow"
                            onMouseDown={(
                              event
                            ) => {
                              event.preventDefault();

                              formatMarginalia(
                                index,
                                "hiliteColor",
                                highlightColors.yellow
                              );
                            }}
                          >
                            ✦
                          </button>

                        </div>

                        <div
                          ref={(
                            element
                          ) => {
                            if (
                              element
                            ) {
                              marginaliaEditorRefs.current[
                                index
                              ] =
                                element;

                              if (
                                element.innerHTML !==
                                (
                                  item.note ||
                                  ""
                                )
                              ) {
                                element.innerHTML =
                                  item.note ||
                                  "";
                              }
                            } else {
                              delete marginaliaEditorRefs.current[
                                index
                              ];
                            }
                          }}
                          className="writer-marginalia-rich-text"
                          contentEditable
                          suppressContentEditableWarning
                          spellCheck="true"
                          role="textbox"
                          aria-label={`Margin note ${
                            index +
                            1
                          }`}
                          onInput={(
                            event
                          ) =>
                            updateMarginalia(
                              index,
                              "note",
                              event
                                .currentTarget
                                .innerHTML
                            )
                          }
                        />

                      </div>

                      <label className="writer-field">

                        <span>
                          TYPE
                        </span>

                        <select
                          value={
                            item.type ||
                            "THOUGHT"
                          }
                          onChange={(
                            event
                          ) =>
                            updateMarginalia(
                              index,
                              "type",
                              event
                                .target
                                .value
                            )
                          }
                        >

                          <option value="THOUGHT">
                            THOUGHT
                          </option>

                          <option value="RABBIT HOLE">
                            RABBIT HOLE
                          </option>

                          <option value="EDITORIAL NOTE">
                            EDITORIAL NOTE
                          </option>

                          <option value="LOOK">
                            LOOK
                          </option>

                          <option value="OBSESSION">
                            OBSESSION
                          </option>

                        </select>

                      </label>

                      <div className="writer-marginalia-position">

                        <div className="writer-marginalia-position-heading">

                          <span>
                            MARGIN POSITION
                          </span>

                          <span>
                            X{" "}
                            {Math.round(
                              item.x ??
                                82
                            )}
                            % · Y{" "}
                            {Math.round(
                              item.y ??
                                15
                            )}
                            %
                          </span>

                        </div>

                        <label>

                          <span>
                            X
                          </span>

                          <input
                            type="range"
                            min="72"
                            max="92"
                            value={
                              item.x ??
                              82
                            }
                            onChange={(
                              event
                            ) =>
                              updateMarginalia(
                                index,
                                "x",
                                Number(
                                  event
                                    .target
                                    .value
                                )
                              )
                            }
                          />

                        </label>

                        <label>

                          <span>
                            Y
                          </span>

                          <input
                            type="range"
                            min="4"
                            max="94"
                            value={
                              item.y ??
                              15
                            }
                            onChange={(
                              event
                            ) =>
                              updateMarginalia(
                                index,
                                "y",
                                Number(
                                  event
                                    .target
                                    .value
                                )
                              )
                            }
                          />

                        </label>

                        <label>

                          <span>
                            ROTATION
                          </span>

                          <input
                            type="range"
                            min="-8"
                            max="8"
                            value={
                              item.rotation ??
                              0
                            }
                            onChange={(
                              event
                            ) =>
                              updateMarginalia(
                                index,
                                "rotation",
                                Number(
                                  event
                                    .target
                                    .value
                                )
                              )
                            }
                          />

                        </label>

                      </div>

                      <label className="writer-field">

                        <span>
                          LINK{" "}
                          <small>
                            OPTIONAL
                          </small>
                        </span>

                        <input
                          type="text"
                          value={
                            item.link ||
                            ""
                          }
                          onChange={(
                            event
                          ) =>
                            updateMarginalia(
                              index,
                              "link",
                              event
                                .target
                                .value
                            )
                          }
                          placeholder="/article/another-story"
                        />

                      </label>

                    </div>
                  )
                )}

              </div>
            )}

            {(
              form.marginalia ||
              []
            ).length === 0 && (
              <div className="writer-marginalia-empty">

                <span>
                  ✎
                </span>

                <p>
                  No notes yet.
                  <br />
                  Add one when you have a
                  thought worth leaving in
                  the margin.
                </p>

              </div>
            )}

          </section>

          {/* =================================================
              THE RECEIPTS
              ================================================= */}

          <section className="writer-sidebar-card writer-receipts-card">

            <div className="writer-sidebar-title writer-receipts-heading">

              <span>
                THE RECEIPTS
              </span>

              <span className="writer-receipts-count">
                {(
                  form.receipts ||
                  []
                ).length}
              </span>

            </div>

            <p className="writer-receipts-description">
              Sources, data, screenshots, books, links &amp; other evidence behind the story.
            </p>

            <button
              type="button"
              className="writer-add-marginalia"
              onClick={
                addReceipt
              }
            >
              <Plus size={15} />
              ADD RECEIPT
            </button>

            {(
              form.receipts ||
              []
            ).length >
              0 && (
              <div className="writer-receipts-list">

                {form.receipts.map(
                  (
                    receipt,
                    index
                  ) => (
                    <div
                      className="writer-receipt-item"
                      key={
                        receipt.id ||
                        index
                      }
                    >

                      <div className="writer-receipt-item-top">

                        <span className="writer-receipt-number">
                          {String(
                            index +
                              1
                          ).padStart(
                            2,
                            "0"
                          )}
                        </span>

                        <div className="writer-receipt-order">

                          <button
                            type="button"
                            onClick={() =>
                              moveReceipt(
                                index,
                                -1
                              )
                            }
                            disabled={
                              index ===
                              0
                            }
                            aria-label="Move receipt up"
                          >
                            ↑
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              moveReceipt(
                                index,
                                1
                              )
                            }
                            disabled={
                              index ===
                              form.receipts
                                .length -
                                1
                            }
                            aria-label="Move receipt down"
                          >
                            ↓
                          </button>

                          <button
                            type="button"
                            className="writer-marginalia-delete"
                            onClick={() =>
                              deleteReceipt(
                                index
                              )
                            }
                            aria-label="Delete receipt"
                          >
                            <Trash2
                              size={
                                13
                              }
                            />
                          </button>

                        </div>

                      </div>

                      <label className="writer-field">

                        <span>
                          TYPE
                        </span>

                        <select
                          value={
                            receipt.type ||
                            "SOURCE"
                          }
                          onChange={(
                            event
                          ) =>
                            updateReceipt(
                              index,
                              "type",
                              event
                                .target
                                .value
                            )
                          }
                        >

                          <option value="SOURCE">
                            SOURCE
                          </option>

                          <option value="DATA">
                            DATA
                          </option>

                          <option value="SCREENSHOT">
                            SCREENSHOT
                          </option>

                          <option value="BOOK">
                            BOOK
                          </option>

                          <option value="ARTICLE">
                            ARTICLE
                          </option>

                          <option value="VIDEO">
                            VIDEO
                          </option>

                          <option value="ARCHIVE">
                            ARCHIVE
                          </option>

                          <option value="OTHER">
                            OTHER
                          </option>

                        </select>

                      </label>

                      <label className="writer-field">

                        <span>
                          TITLE
                        </span>

                        <input
                          value={
                            receipt.title ||
                            ""
                          }
                          onChange={(
                            event
                          ) =>
                            updateReceipt(
                              index,
                              "title",
                              event
                                .target
                                .value
                            )
                          }
                          placeholder="The source, book, dataset..."
                        />

                      </label>

                      <label className="writer-field">

                        <span>
                          DESCRIPTION{" "}
                          <small>
                            OPTIONAL
                          </small>
                        </span>

                        <textarea
                          value={
                            receipt.description ||
                            ""
                          }
                          onChange={(
                            event
                          ) =>
                            updateReceipt(
                              index,
                              "description",
                              event
                                .target
                                .value
                            )
                          }
                          placeholder="What is this evidence?"
                          rows="3"
                        />

                      </label>

                      <label className="writer-field">

                        <span>
                          SOURCE LINK{" "}
                          <small>
                            OPTIONAL
                          </small>
                        </span>

                        <input
                          type="url"
                          value={
                            receipt.source_url ||
                            ""
                          }
                          onChange={(
                            event
                          ) =>
                            updateReceipt(
                              index,
                              "source_url",
                              event
                                .target
                                .value
                            )
                          }
                          placeholder="https://..."
                        />

                      </label>

                      <label className="writer-field">

                        <span>
                          IMAGE URL{" "}
                          <small>
                            OPTIONAL
                          </small>
                        </span>

                        <input
                          type="url"
                          value={
                            receipt.image_url ||
                            ""
                          }
                          onChange={(
                            event
                          ) =>
                            updateReceipt(
                              index,
                              "image_url",
                              event
                                .target
                                .value
                            )
                          }
                          placeholder="https://..."
                        />

                      </label>

                      <label className="writer-field">

                        <span>
                          AUTHOR{" "}
                          <small>
                            OPTIONAL
                          </small>
                        </span>

                        <input
                          value={
                            receipt.author ||
                            ""
                          }
                          onChange={(
                            event
                          ) =>
                            updateReceipt(
                              index,
                              "author",
                              event
                                .target
                                .value
                            )
                          }
                          placeholder="Author name"
                        />

                      </label>

                      <label className="writer-field">

                        <span>
                          PUBLICATION{" "}
                          <small>
                            OPTIONAL
                          </small>
                        </span>

                        <input
                          value={
                            receipt.publication ||
                            ""
                          }
                          onChange={(
                            event
                          ) =>
                            updateReceipt(
                              index,
                              "publication",
                              event
                                .target
                                .value
                            )
                          }
                          placeholder="Publication, institution..."
                        />

                      </label>

                      <label className="writer-field">

                        <span>
                          DATE{" "}
                          <small>
                            OPTIONAL
                          </small>
                        </span>

                        <input
                          value={
                            receipt.published_date ||
                            ""
                          }
                          onChange={(
                            event
                          ) =>
                            updateReceipt(
                              index,
                              "published_date",
                              event
                                .target
                                .value
                            )
                          }
                          placeholder="September 2026"
                        />

                      </label>

                    </div>
                  )
                )}

              </div>
            )}

            {(
              form.receipts ||
              []
            ).length === 0 && (
              <div className="writer-marginalia-empty writer-receipts-empty">

                <span>
                  ⌁
                </span>

                <p>
                  No receipts yet.
                  <br />
                  Add the evidence behind this story.
                </p>

              </div>
            )}

          </section>

          {/* =================================================
              COVER
              ================================================= */}

          <section className="writer-sidebar-card">

            <div className="writer-sidebar-title">
              COVER IMAGE
            </div>

            {form.cover_image ? (

              <div className="writer-cover">

                <img
                  src={
                    form.cover_image
                  }
                  alt="Article cover preview"
                />

                <button
                  type="button"
                  onClick={
                    removeCover
                  }
                >
                  <X size={14} />
                  REMOVE
                </button>

              </div>

            ) : (

              <label className="writer-upload">

                <ImagePlus
                  size={24}
                />

                <strong>
                  {uploading
                    ? "UPLOADING..."
                    : "UPLOAD COVER"}
                </strong>

                <span>
                  JPG, PNG, WEBP or GIF
                  <br />
                  Maximum 10MB
                </span>

                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={(
                    event
                  ) =>
                    uploadCover(
                      event.target
                        .files?.[0]
                    )
                  }
                  disabled={
                    uploading
                  }
                  hidden
                />

                <span className="writer-upload-link">

                  <Upload
                    size={13}
                  />

                  CHOOSE IMAGE

                </span>

              </label>
            )}

          </section>

          {/* =================================================
              WRITING TIP
              ================================================= */}

          <section className="writer-sidebar-card writer-tip">

            <div className="writer-sidebar-title">
              WRITING NOTE
            </div>

            <p>
              Don't worry about making every
              section perfect. Get the thought
              down first. You can always come back
              and edit.
            </p>

            <span>
              ✦ CURIOUSLY EDITORIAL
            </span>

          </section>

        </aside>

      </div>

      {/* =====================================================
          FOOTER
          ===================================================== */}

      <footer className="writer-footer">

        <button
          type="button"
          onClick={() =>
            navigate("/admin")
          }
        >
          <ArrowLeft size={15} />
          BACK TO ADMIN
        </button>

        <div>

          <button
            type="button"
            onClick={
              handleSaveDraft
            }
            disabled={saving}
          >
            SAVE DRAFT
          </button>

          <button
            type="button"
            onClick={
              handlePublish
            }
            disabled={saving}
          >
            PUBLISH →
          </button>

        </div>

      </footer>

    </main>
  );
}