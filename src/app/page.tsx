import Link from "next/link";
import { ArrowRight, Users, MessageCircle, CalendarDays, Vote, Newspaper, UserRound, ShieldCheck, RadioTower, Compass } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";

const spaces = [
  { href: "/feed", icon: Newspaper, title: "News Feed", description: "Share updates, read posts and connect through conversations.", status: "Available" },
  { href: "/community", icon: Users, title: "Community Hub", description: "Create and discover groups, pages, polls and events.", status: "Available" },
  { href: "/profile", icon: UserRound, title: "Your Profile", description: "View your JantaNet account and sign out securely.", status: "Available" },
  { href: "/community", icon: CalendarDays, title: "Events", description: "Create events and mark your attendance from Community Hub.", status: "Inside Community Hub" },
  { href: "/community", icon: Vote, title: "Polls", description: "Ask your community a question and vote on active polls.", status: "Inside Community Hub" },
  { href: "/community", icon: MessageCircle, title: "Groups & Pages", description: "Build public groups and follow community pages.", status: "Inside Community Hub" }
];

export default async function HomePage() {
  const user = await getCurrentUser();
  return (
    <>
      <header className="site-header">
        <nav className="container nav" aria-label="Main navigation">
          <Link className="brand" href="/" aria-label="JantaNet home"><span className="brand-mark"><RadioTower size={21} /></span><span>Janta<span className="gradient-text">Net</span></span></Link>
          <div className="nav-links">
            <Link href="/dashboard">Dashboard</Link><Link href="/feed">News Feed</Link><Link href="/community">Community</Link><Link href="/profile">Profile</Link>
          </div>
          <div className="nav-actions">
            {user ? <Link className="btn btn-primary" href="/dashboard">Open dashboard <ArrowRight size={16} /></Link> : <Link className="btn btn-primary" href="/login">Join JantaNet <ArrowRight size={16} /></Link>}
          </div>
        </nav>
      </header>
      <main>
        <section className="hero container home-hero">
          <span className="eyebrow"><Compass size={14} /> YOUR PEOPLE. YOUR COMMUNITY.</span>
          <h1>Welcome to <span className="gradient-text">JantaNet</span></h1>
          <p className="hero-copy">A place to connect with people, share what matters and build communities. Choose a space below to get started.</p>
          <div className="hero-actions">
            <Link className="btn btn-primary" href={user ? "/dashboard" : "/login"}>{user ? "Go to dashboard" : "Create free account"} <ArrowRight size={17} /></Link>
            <Link className="btn" href="/feed">Explore the feed</Link>
          </div>
          <p className="hero-note"><ShieldCheck size={14} /> Secure sign-in · Community tools · Mobile-friendly</p>
        </section>
        <section className="section container" id="spaces">
          <div className="section-heading"><span className="eyebrow">YOUR JANTANET</span><h2>Explore the platform</h2><p>These links open the actual sections currently included in the application.</p></div>
          <div className="module-grid">
            {spaces.map(({ href, icon: Icon, title, description, status }) => (
              <Link className="module-card home-space-card" href={href} key={title}>
                <div className="module-icon"><Icon size={21} /></div><span className="space-status">{status}</span><h3>{title}</h3><p>{description}</p><span className="space-open">Open section <ArrowRight size={14} /></span>
              </Link>
            ))}
          </div>
        </section>
        <section className="section container home-next">
          <div><span className="eyebrow">GET STARTED</span><h2>{user ? "Continue building your community." : "Your community starts with you."}</h2><p>{user ? "Open your dashboard to reach the main JantaNet sections." : "Create an account or sign in to publish posts, join groups and take part in community activities."}</p></div>
          <Link className="btn btn-primary" href={user ? "/dashboard" : "/login"}>{user ? "Open dashboard" : "Sign in / Register"} <ArrowRight size={16} /></Link>
        </section>
      </main>
      <footer className="footer"><div className="container footer-inner"><span>© {new Date().getFullYear()} JantaNet. Connect • Chat • Share.</span><span>Built for people and communities.</span></div></footer>
    </>
  );
}
