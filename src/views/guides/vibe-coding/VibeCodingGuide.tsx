import "../free-hosting/guide.css";
import { GuideProgress } from "./islands";
import { Chapter1, Chapter2, GuideHero, GuideTakeaways, GuideToc } from "./content-a";
import { Chapter3 } from "./content-b";
import { Chapter4, Chapter5, Chapter6 } from "./content-c";

export default function VibeCodingGuide() {
  return (
    <div className="fh" lang="en">
      <div className="fh-wrap">
        <nav className="fh-crumb" aria-label="Breadcrumb">
          <a href="/">Home</a>
          <span aria-hidden="true"> › </span>
          <a href="/guides">Guides</a>
          <span aria-hidden="true"> › </span>
          <span aria-current="page">Vibe Coding Guide</span>
        </nav>
        <GuideProgress />
        <GuideHero />
        <GuideTakeaways />
        <div className="fh-layout">
          <div>
            <GuideToc />
          </div>
          <div>
            <Chapter1 />
            <Chapter2 />
            <Chapter3 />
            <Chapter4 />
            <Chapter5 />
            <Chapter6 />
          </div>
        </div>
      </div>
    </div>
  );
}
