import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, ArrowRight, Mail, Sparkles } from "lucide-react";
import SecretClue from "../components/SecretClue";
import { supabase } from "../supabase";

const categories = ["FASHION", "MUSIC", "ART", "MEDIA", "POLITICS", "STEM"];
const palette = ["#e9bd59", "#b9d2d8", "#e58c75", "#c8b8d8", "#aab17a", "#e9a9b8"];

export default function Home() {
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [subscribeStatus, setSubscribeStatus] = useState("");

  useEffect(() => {
    async function loadArticles() {
      const { data, error } = await supabase
        .from("articles")
        .select("*, categories(name)")
        .eq("published", true)
        .eq("secret", false)
        .order("created_at", { ascending: false })
        .limit(20);
      if (error) {
        console.error("Homepage articles error:", error);
        setArticles([]);
      } else {
        setArticles((data || []).map((article) => ({
          ...article,
          category: article.categories?.name || "UNCATEGORIZED",
          readTime: article.read_time || "",
          coverImage: article.cover_image || "",
        })));
      }
      setLoading(false);
    }
    loadArticles();
  }, []);

  async function handleSubscribe(event) {
    event.preventDefault();
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail) return setSubscribeStatus("PLEASE ENTER YOUR EMAIL.");
    setSubscribeStatus("SUBSCRIBING...");
    const { error } = await supabase.from("subscribers").insert({ email: normalizedEmail });
    if (error) {
      setSubscribeStatus(error.code === "23505" ? "YOU'RE ALREADY ON THE LIST ✦" : "SOMETHING WENT WRONG. PLEASE TRY AGAIN.");
      return;
    }
    setEmail("");
    setSubscribeStatus("YOU'RE ON THE LIST ✦");
  }

  const featuredArticles = articles.filter((article) => article.featured);
  const featured = featuredArticles[0] || articles[0];
  const latest = articles.filter((article) => article.id !== featured?.id).slice(0, 5);

  return (
    <main className="home-page collage-home">
      <section className="collage-masthead">
        <div className="collage-masthead-meta">
          <span>INDEPENDENTLY CURIOUS / VOL. 01</span>
          <span>ISSUE 001 · 2026</span>
          <span>MADE FOR THE QUESTION-ASKERS</span>
        </div>
        <div className="collage-masthead-title">
          <span className="masthead-side-note">A MAGAZINE FOR<br />THE CURIOUS</span>
          <h1>CURIOUSLY<span className="masthead-period">.</span></h1>
          <span className="masthead-sticker">STAY<br />CURIOUS ✳</span>
        </div>
        <div className="collage-masthead-bottom">
          <p>Questions, experiments, internet rabbit holes<br />& the little things hiding in plain sight.</p>
          <Link to="/articles">STEP INSIDE <ArrowUpRight size={15} /></Link>
        </div>
      </section>

      <section className="collage-opening">
        <div className="opening-copy">
          <span className="eyebrow">A NOTE ON CURIOSITY / 001</span>
          <h2>The world is full<br />of <em>side quests.</em></h2>
          <p>We follow the questions that refuse to leave us alone. From culture and creativity to strange data and tiny obsessions, consider this your invitation to look a little closer.</p>
          <Link className="underlined-link" to="/about">GET TO KNOW US <ArrowRight size={14} /></Link>
        </div>
        <div className="opening-collage" aria-label="A collage of curiosities">
          <div className="collage-photo collage-photo-one"><span>FIG. 01 / LOOK CLOSER</span><div className="photo-art photo-art-flower">✿</div></div>
          <div className="collage-photo collage-photo-two"><span>COLLECT MOMENTS</span><div className="photo-art photo-art-sun">✳</div></div>
          <div className="collage-paper-note">things<br /><em>worth</em><br />wondering.</div>
          <div className="collage-tape">A LITTLE DETOUR ↗</div>
        </div>
      </section>

      <section className="collage-feature-section">
        <div className="section-heading-collage">
          <div><span className="eyebrow">01 / CURRENT OBSESSION</span><h2>Down the <em>rabbit hole.</em></h2></div>
          <span className="heading-aside">THE STORY WE CAN'T<br />STOP THINKING ABOUT</span>
        </div>
        {!loading && featured && (
          <Link to={`/article/${featured.slug}`} className="feature-collage-card">
            <div className="feature-collage-image">
              {featured.coverImage ? <img src={featured.coverImage} alt={featured.title} /> : <div className="feature-image-placeholder">✳<span>{featured.category}</span></div>}
              <span className="image-caption">THE BIG QUESTION / FIG. 01</span>
            </div>
            <div className="feature-collage-copy">
              <span className="eyebrow">{featured.category} · {featured.format || "FEATURE"}</span>
              <h3>{featured.title}</h3>
              <p>{featured.subtitle}</p>
              <div className="feature-read-link">FOLLOW THE THREAD <ArrowUpRight size={17} /></div>
              <span className="feature-number">01</span>
            </div>
          </Link>
        )}
        {loading && <p className="collage-loading">GATHERING THE GOOD STUFF...</p>}
        {!loading && !featured && <p className="collage-loading">THE FIRST STORY IS TAKING SHAPE. CHECK BACK SOON.</p>}
      </section>

      <section className="collage-category-section">
        <div className="section-heading-collage compact-heading">
          <div><span className="eyebrow">PICK A THREAD</span><h2>Where should we <em>wander?</em></h2></div>
          <span className="heading-aside">NO WRONG TURNS HERE</span>
        </div>
        <div className="collage-category-cloud">
          {categories.map((category, index) => (
            <Link key={category} to={`/articles?category=${category}`} style={{ "--chip-color": palette[index] }} className={`category-cutout category-cutout-${index + 1}`}>
              <span>0{index + 1}</span><strong>{category}</strong><ArrowUpRight size={16} />
            </Link>
          ))}
        </div>
      </section>

      <section className="collage-latest-section">
        <div className="section-heading-collage">
          <div><span className="eyebrow">02 / FRESHLY FOUND</span><h2>Recent <em>rabbit holes.</em></h2></div>
          <Link className="underlined-link" to="/articles">ALL STORIES <ArrowRight size={14} /></Link>
        </div>
        <div className="latest-collage-grid">
          {latest.map((article, index) => (
            <Link to={`/article/${article.slug}`} key={article.id} className={`latest-cutout latest-cutout-${index + 1}`}>
              <div className="latest-cutout-image">
                {article.coverImage ? <img src={article.coverImage} alt={article.title} /> : <div className="latest-placeholder" style={{ background: palette[index % palette.length] }}>{article.category}</div>}
                <span className="cutout-index">0{index + 1}</span>
              </div>
              <div className="latest-cutout-copy">
                <span className="eyebrow">{article.category} / {article.format || "STORY"}</span>
                <h3>{article.title}</h3>
                <p>{article.subtitle}</p>
                <span className="cutout-read">READ THE STORY ↗</span>
              </div>
            </Link>
          ))}
        </div>
        {!loading && latest.length === 0 && featured && <p className="collage-loading">MORE STORIES ARE ON THEIR WAY.</p>}
      </section>

      <section className="curious-note-collage">
        <div className="note-stamp">FROM<br />OUR<br />DESK</div>
        <div className="note-collage-copy">
          <span className="eyebrow">LETTERS, UPDATES & LITTLE DISCOVERIES</span>
          <h2>The Curious <em>Note.</em></h2>
          <p>A peek behind the stories. What we're making, what we're reading, and what's currently living rent-free in our heads.</p>
          <Link to="/the-note" className="underlined-link">OPEN THE NOTEBOOK <ArrowUpRight size={15} /></Link>
        </div>
        <span className="note-doodle">✳</span>
      </section>

      <section className="collage-question-section">
        <div className="question-orbit">?</div>
        <span className="eyebrow">YOUR TURN / ASK US ANYTHING</span>
        <h2>What's the question<br />you <em>can't shake?</em></h2>
        <p>Send it our way. It might become our next deep dive.</p>
        <Link to="/ask" className="dark-cutout-button">DROP US A QUESTION <ArrowUpRight size={15} /></Link>
        <SecretClue to="/article/secret-002" symbol="✳" label="You found another secret." className="collage-secret" />
      </section>

      <section className="collage-newsletter" id="mail">
        <div className="newsletter-decoration"><Mail size={25} /><span>POST<br />FOR YOU</span></div>
        <div className="newsletter-collage-copy">
          <span className="eyebrow">A GOOD THING IN YOUR INBOX</span>
          <h2>The Curious <em>Letter.</em></h2>
          <p>Occasional stories, experiments, internet archaeology and things worth wondering about. No noise, just the good stuff.</p>
        </div>
        <form className="newsletter-collage-form" onSubmit={handleSubscribe}>
          <label htmlFor="home-email">YOUR EMAIL ADDRESS</label>
          <div><input id="home-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="hello@example.com" required autoComplete="email" disabled={subscribeStatus === "SUBSCRIBING..."} /><button type="submit" disabled={subscribeStatus === "SUBSCRIBING..."}>{subscribeStatus === "SUBSCRIBING..." ? "..." : <ArrowUpRight size={19} />}</button></div>
          {subscribeStatus && <p className="newsletter-status">{subscribeStatus}</p>}
        </form>
      </section>

      <div className="collage-colophon"><span>CURIOUSLY / AN OPEN TAB IN THE UNIVERSE</span><span>KEEP WANDERING ✳</span></div>
    </main>
  );
}