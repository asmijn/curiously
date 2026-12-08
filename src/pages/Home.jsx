import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import SecretClue from "../components/SecretClue";
import { useAsk } from "../components/askContext";
import { ThanksModal } from "../components/AskPopup";
import { Sparkle, Lotus, Paisley, Starburst } from "../components/Doodles";
import { supabase } from "../supabase";

const TONES = ["pink", "yellow", "blue", "salmon", "sage", "peach"];
const TONE_MAP = {
  pink: "pink",
  yellow: "yellow",
  blue: "blue",
  lavender: "salmon",
  lav: "salmon",
  mint: "sage",
};

function tone(article, index) {
  return (
    TONE_MAP[article?.color] ||
    TONES[index % TONES.length]
  );
}

function StoryCard({ article, index, className = "", large = false }) {
  return (
    <Link
      to={`/article/${article.slug}`}
      className={`hx-card hx-tone-${tone(article, index)} ${className}`}
    >
      <span className="hx-bubble">read me →</span>

      {(large || className.includes("hx-photo")) && (
        <div className="hx-card-image">
          {article.coverImage ? (
            <img src={article.coverImage} alt={article.title} />
          ) : (
            <div className="hx-ph">{article.category}</div>
          )}
        </div>
      )}

      <div className="hx-card-copy">
        <span className="hx-pill">{article.category}</span>
        <h3>{article.title}</h3>
        {(large || className.includes("hx-photo")) && article.subtitle && (
          <p>{article.subtitle}</p>
        )}
        {article.readTime && (
          <span className="hx-meta">{article.readTime}</span>
        )}
      </div>
    </Link>
  );
}


export default function Home() {
  const { openAsk } = useAsk();
  const [showSubThanks, setShowSubThanks] = useState(false);
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);

  // EMAIL SUBSCRIPTION
  const [email, setEmail] = useState("");
  const [subscribeStatus, setSubscribeStatus] =
    useState("");

  useEffect(() => {
    async function loadArticles() {
      const { data, error } = await supabase
        .from("articles")
        .select(`
          *,
          categories (
            name
          )
        `)
        .eq("published", true)
        .eq("secret", false)
        .order("created_at", {
          ascending: false,
        })
        .limit(20);

      if (error) {
        console.error(
          "Homepage articles error:",
          error
        );

        setArticles([]);
      } else {
        setArticles(
          (data || []).map((article) => ({
            ...article,

            category:
              article.categories?.name ||
              "UNCATEGORIZED",

            readTime:
              article.read_time || "",

            coverImage:
              article.cover_image || "",

            sections:
              article.sections || [],
          }))
        );
      }

      setLoading(false);
    }

    loadArticles();
  }, []);

  async function handleSubscribe(event) {
    event.preventDefault();

    const normalizedEmail =
      email.trim().toLowerCase();

    if (!normalizedEmail) {
      setSubscribeStatus(
        "PLEASE ENTER YOUR EMAIL."
      );

      return;
    }

    setSubscribeStatus("SUBSCRIBING...");

    const { error } = await supabase
      .from("subscribers")
      .insert({
        email: normalizedEmail,
      });

    if (error) {
      console.error(
        "Subscription error:",
        error
      );

      if (error.code === "23505") {
        setSubscribeStatus(
          "YOU'RE ALREADY ON THE LIST ✦"
        );
      } else {
        setSubscribeStatus(
          "SOMETHING WENT WRONG. PLEASE TRY AGAIN."
        );
      }

      return;
    }

    setEmail("");

    setSubscribeStatus(
      "YOU'RE ON THE LIST ✦"
    );
    setShowSubThanks(true);
  }

  /*
   * Featured story: manually featured in Admin, else the newest.
   */
  const featured =
    articles.find((article) => article.featured) ||
    articles[0];

  const others = articles.filter(
    (article) => article.id !== featured?.id
  );
  const sideStories = others.slice(0, 2);
  const rowStories = others.slice(2, 5);

  const CATEGORIES = [
    "FASHION",
    "MUSIC",
    "ART",
    "MEDIA",
    "POLITICS",
    "STEM",
  ];

  return (
    <main className="hx-home">

      {/* HERO */}
      <section className="hx-hero">
        <Sparkle className="hx-spark" style={{ left: "38%", top: 40, width: 34 }} />
        <Sparkle className="hx-spark" color="var(--cantaloupe)" style={{ left: "2%", bottom: 36, width: 22 }} />
        <Sparkle className="hx-spark" color="var(--sage)" style={{ left: "47%", bottom: 90, width: 28 }} />

        <div className="hx-hero-copy">
          <span className="hx-pill">VOL. 01 / 2026 · NO. 001</span>
          <span className="hx-secret">
            <SecretClue
              to="/article/secret-001"
              symbol="♡"
              label="You found something curious."
            />
          </span>

          <h1>
            Questions worth falling down the{" "}
            <span className="hx-squiggle">
              rabbit hole
              <svg aria-hidden="true" viewBox="0 0 300 14" preserveAspectRatio="none">
                <path d="M2 8C20 0 30 14 50 7C70 0 80 14 100 7C120 0 130 14 150 7C170 0 180 14 200 7C220 0 230 14 250 7C270 0 280 14 298 7" />
              </svg>
            </span>{" "}
            for.
          </h1>

          <p>
            A digital magazine about the things hiding in plain
            sight: questions, experiments and tiny obsessions.
          </p>

          <div className="hx-actions">
            <Link to="/articles" className="hx-btn hx-btn-primary">
              Read the latest issue →
            </Link>
            <button type="button" className="hx-btn hx-btn-ghost" onClick={openAsk}>
              Ask a question
            </button>
          </div>
        </div>

        <div className="hx-collage">
          <button type="button" className="hx-badge" onClick={openAsk} aria-label="Ask me anything">
            <svg viewBox="0 0 130 130" className="hx-spin">
              <circle cx="65" cy="65" r="63" fill="var(--yellow)" stroke="var(--rule)" strokeWidth="2" />
              <path id="hx-ring" d="M65,65 m-47,0 a47,47 0 1,1 94,0 a47,47 0 1,1 -94,0" fill="none" />
              <text fontFamily="DM Sans" fontWeight="700" fontSize="10.5" fill="var(--ink)">
                <textPath href="#hx-ring" textLength="288" lengthAdjust="spacing">ASK ME ANYTHING ✦ ASK ME ANYTHING ✦</textPath>
              </text>
            </svg>
            <span>?</span>
          </button>
          <span className="hx-clickme" aria-hidden="true">click me!</span>

          <div className="hx-patch" aria-hidden="true" />

          <div className="hx-polaroid">
            <i className="hx-tape" aria-hidden="true" />
            {featured?.coverImage ? (
              <img src={featured.coverImage} alt={featured.title} />
            ) : (
              <div className="hx-ph">this month</div>
            )}
            <span className="hx-script">this month’s obsession</span>
          </div>

          <Starburst className="hx-burst" />
          <Lotus className="hx-lotus" />
        </div>
      </section>


      {/* THIS ISSUE */}
      <section className="hx-issue">
        <div className="hx-heading">
          <h2>
            This issue
            <Sparkle className="hx-spark" style={{ right: -42, top: -8, width: 30 }} />
            <Sparkle className="hx-spark" color="var(--cantaloupe)" style={{ right: -62, top: 34, width: 18 }} />
          </h2>
          <Link to="/articles">SEE ALL STORIES →</Link>
        </div>

        {loading ? (
          <div className="hx-empty">LOADING THE RABBIT HOLE...</div>
        ) : !featured ? (
          <div className="hx-empty">THE FIRST ISSUE IS COMING SOON ✦</div>
        ) : (
          <>
            <div className="hx-bento">
              <StoryCard article={featured} index={0} className="hx-feature" large />

              <div className="hx-side">
                {sideStories.map((article, i) => (
                  <StoryCard key={article.id} article={article} index={i + 1} className="hx-small" />
                ))}
              </div>
            </div>

            {rowStories.length > 0 && (
              <div className="hx-row">
                {rowStories.map((article, i) => (
                  <StoryCard key={article.id} article={article} index={i + 3} className="hx-photo" />
                ))}
              </div>
            )}
          </>
        )}
      </section>


      {/* ASK + CONFESS */}
      <section className="hx-tiles">
        <div className="hx-tile hx-tile-ask">
          <div className="hx-halftone" aria-hidden="true" />
          <Paisley className="hx-paisley" />
          <span className="hx-script">got a question?</span>
          <div>
            <h3>Ask Curiously</h3>
            <p>Send in something you’ve always wondered. We might turn it into a story.</p>
            <button type="button" className="hx-btn hx-btn-yellow" onClick={openAsk}>
              Ask now →
            </button>
          </div>
          <span className="hx-secret hx-secret-q">
            <SecretClue
              to="/article/secret-002"
              symbol="?"
              label="You found another secret."
            />
          </span>
        </div>

        <Link to="/confessions" className="hx-tile hx-tile-confess">
          <Lotus className="hx-tile-lotus" />
          <span className="hx-script">shhh…</span>
          <div>
            <h3>Confessions</h3>
            <p>Anonymous, honest and a little bit unhinged. Read them or add your own.</p>
            <span className="hx-link">READ THEM →</span>
          </div>
        </Link>
      </section>


      {/* SUBMIT YOUR WORK */}
      <section className="hx-submit">
        <Lotus className="hx-submit-lotus" />
        <div>
          <span className="hx-script">got something to say?</span>
          <h3>Publish your work with us</h3>
          <p>Essays, art, research or a PDF. Our editors read everything.</p>
        </div>
        <Link to="/submit" className="hx-btn hx-btn-primary">
          Submit your work →
        </Link>
      </section>


      {/* RABBIT HOLES */}
      <section className="hx-holes">
        <h2>Pick a rabbit hole</h2>
        <div className="hx-chips">
          {CATEGORIES.map((category, index) => (
            <Link
              key={category}
              to={`/articles?category=${category}`}
              className={`hx-chip hx-tone-${TONES[index]}`}
            >
              {category}
            </Link>
          ))}
        </div>
      </section>


      {/* NEWSLETTER */}
      <section className="hx-letter" id="mail">
        <Paisley className="hx-letter-paisley hx-lp-1" fill="var(--yellow)" />
        <Paisley className="hx-letter-paisley hx-lp-2" fill="var(--cantaloupe)" />
        <Sparkle className="hx-spark" style={{ left: "26%", bottom: 50, width: 30 }} />
        <Sparkle className="hx-spark" color="var(--paper2)" style={{ left: "72%", top: 40, width: 26 }} />

        <h2>
          Stay <span>curious.</span>
        </h2>
        <p>New questions and experiments, straight to your inbox.</p>

        <form className="hx-letter-form" onSubmit={handleSubscribe}>
          <label htmlFor="home-email" className="hx-sr">YOUR EMAIL</label>
          <input
            id="home-email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="your@email.com"
            required
            autoComplete="email"
            disabled={subscribeStatus === "SUBSCRIBING..."}
          />
          <button
            type="submit"
            className="hx-btn hx-btn-dark"
            disabled={subscribeStatus === "SUBSCRIBING..."}
          >
            {subscribeStatus === "SUBSCRIBING..." ? "..." : "Subscribe"}
          </button>
        </form>

        {subscribeStatus && (
          <p className="hx-letter-status">{subscribeStatus}</p>
        )}

        <p className="hx-letter-account">
          Want to save stories and get members-only updates?{" "}
          <Link to="/account?mode=signup">Create a free account →</Link>
        </p>
      </section>

      {showSubThanks && (
        <ThanksModal
          title="You’re in!"
          body="Watch your inbox for the next issue."
          onClose={() => setShowSubThanks(false)}
        />
      )}
    </main>
  );
}
