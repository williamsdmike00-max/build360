import type { Metadata } from "next";
import { LegalPage } from "../legal-page";

export const metadata: Metadata = { title: "AI and Financial Information Disclaimer" };

export default function DisclaimerPage() {
  return (
    <LegalPage title="AI and Financial Information Disclaimer">
      <p>BUILD360 provides business planning tools, calculators and general educational information. Please read the following carefully.</p>
      <h2>Not professional advice</h2>
      <p>Nothing in BUILD360 is legal, tax, accounting, financial, investment or insurance advice. For decisions in those areas, consult a qualified professional licensed in your location.</p>
      <h2>No guarantee of results</h2>
      <p>BUILD360 cannot guarantee that any business will succeed, earn a profit, obtain financing or receive regulatory approval. Business outcomes depend on many factors outside any software&apos;s control.</p>
      <h2>AI-generated content</h2>
      <ul>
        <li>AI responses can be incomplete or wrong. Review recommendations before acting on them.</li>
        <li>BUILD360 labels assumptions and flags missing information rather than inventing it, and cites sources when external research is used.</li>
        <li>BUILD360 will ask for your approval before changing saved business data or taking any external action.</li>
      </ul>
      <h2>Financial calculations</h2>
      <p>Calculators use precise decimal arithmetic and the formulas shown in each tool. Results are only as accurate as the numbers you enter, and forecasts are estimates, not predictions.</p>
      <h2>Readiness score</h2>
      <p>The BUILD360 readiness score is a proprietary planning rubric. It is not a statistically validated probability of success.</p>
    </LegalPage>
  );
}
