import type { Metadata } from "next";
import Link from "next/link";
import { listPosts } from "@/app/lib/posts";

export const metadata: Metadata = {
  title: "Writing",
  description: "Essays by Shrey Singh: what I think about, written down.",
  alternates: { canonical: "/writing" },
};

const fmt = (d: string) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

export default async function WritingPage() {
  const posts = await listPosts();
  return (
    <div className="wx-col">
      <p className="wx-back"><Link href="/">◂ the room</Link></p>
      <h1 className="wx-h">Writing</h1>
      <p className="wx-lede">What I think about, written down.</p>
      <ul className="wx-list">
        {posts.map((p) => (
          <li key={p.slug}>
            <Link href={`/writing/${p.slug}`}>
              <b>{p.title}{p.draft ? " (draft)" : ""}</b>
              <time dateTime={p.date}>{fmt(p.date)}</time>
              {p.summary && <span className="wx-sum">{p.summary}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
