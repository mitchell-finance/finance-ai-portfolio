// Rebuild the static shells and synchronise the two overview prompts.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { cases, brief } from "../assets/catalogue.mjs";
import { exercises } from "../assets/exercises.mjs";
const root = "https://mitchell-finance.github.io/finance-ai-portfolio/";
for (const c of cases.filter((c) => c.group !== 5)) {
  const file = "demos/" + c.id + "/";
  const link = root + file;
  const doc = file + "README.md";
  let text = readFileSync(doc, "utf8");
  // Preserve hand-authored interactions, controls and styles. Only create missing pages.
  if (!existsSync(file+"index.html") && (exercises[c.id] || c.id === "invoice-desk")) {
    const src = exercises[c.id] ? "../../assets/exercise.mjs" : "app.mjs";
    writeFileSync(
      file + "index.html",
      `<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${c.topic} · Mitchell Finance</title>
<link rel="icon" href="../../assets/mark.svg">
<link rel="stylesheet" href="../../assets/portfolio.css">
<link rel="stylesheet" href="../../assets/desk.css">
<script type="module" src="../../assets/contact.mjs"></script>
<script type="module" src="${src}"></script>
</head>
<body data-demo="${c.id}">
<header><a class="identity" href="../../">Mitchell Finance</a>
<span id="topic">${c.topic}</span><a class="home" href="../../#find-a-worked-example">All examples</a></header>
<main>
<small>Fictional exercise · ${c.minutes} min</small>
<h1>${c.title}</h1>
<p id="intro">${c.description}</p>
<details id="ai"><summary>Review with AI</summary></details>
<section id="workspace" aria-label="Interactive exercise"></section>
</main>
<footer><a href="https://github.com/mitchell-finance/finance-ai-portfolio/blob/main/${doc}">Full workings and tests ↗</a> · <a href="https://mitchellfinance.co.uk/">Mitchell Finance website ↗</a></footer>
</body>
</html>\n`,
    );
  }
  if (!text.includes(link))
    text = text.replace(
      /^(# .+)$/m,
      "$1\n\n[Try the interactive exercise](" + link + ")",
    );
  text = text.replaceAll(
    "https://github.com/mitchell-finance/finance-ai-portfolio/#find-a-worked-example",
    root + "#find-a-worked-example",
  );
  writeFileSync(doc, text);
}
let readme = readFileSync("README.md", "utf8").replaceAll("\r\n", "\n");
let n = 0;
readme = readme.replace(/`{3}text\n[\s\S]*?\n`{3}/g, (m) =>
  n < 2 ? "```text\n" + brief(n++ === 1) + "\n```" : m,
);
writeFileSync("README.md", readme);
