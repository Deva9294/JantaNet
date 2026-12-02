import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, CalendarDays, MessageCircle, Newspaper, RadioTower, Users, UserRound, Vote } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import SignOutButton from "@/app/profile/sign-out-button";

const links = [
  { href: "/feed", icon: Newspaper, title: "News Feed", description: "Publish updates, like posts and read your community feed." },
  { href: "/community", icon: Users, title: "Community Hub", description: "Manage groups, pages, polls and events in one place." },
  { href: "/community", icon: Vote, title: "Polls", description: "Create questions and vote on community polls." },
  { href: "/community", icon: CalendarDays, title: "Events", description: "Create events and manage your attendance." },
  { href: "/profile", icon: UserRound, title: "My Profile", description: "View your account details and manage your session." },
  { href: "/chat", icon: MessageCircle, title: "Messages & Group Chat", description: "Private conversations and group chats with JantaNet members." }
];

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return (
    <main className="dashboard-page">
      <header className="site-header"><nav className="container nav">
        <Link className="brand" href="/"><span className="brand-mark"><RadioTower size={21} /></span><span>Janta<span className="gradient-text">Net</span></span></Link>
        <div className="nav-links"><Link href="/feed">News Feed</Link><Link href="/community">Community</Link><Link href="/chat">Messages</Link><Link href="/profile">Profile</Link></div>
        <SignOutButton />
      </nav></header>
      <section className="container dashboard-content">
        <span className="eyebrow">YOUR PERSONAL SPACE</span>
        <h1>Welcome back, {user.name}</h1>
        <p className="dashboard-lead">Your JantaNet dashboard. Pick up where you left off.</p>
        <div className="dashboard-grid">{links.map(({ href, icon: Icon, title, description }) => <Link className="dashboard-tile" href={href} key={title}><span className="dashboard-icon"><Icon size={22} /></span><h2>{title}</h2><p>{description}</p><span className="dashboard-open">Open <ArrowRight size={15} /></span></Link>)}</div>
      </section>
    </main>
  );
}
