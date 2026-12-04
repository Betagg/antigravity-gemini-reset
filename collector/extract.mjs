// Runs in the page. Only visible post DOM is read; no private X endpoints are used.
export function extractVisiblePosts() {
  const posts = [];
  for (const article of document.querySelectorAll("article[data-testid='tweet']")) {
    const user = article.querySelector("[data-testid='User-Name']");
    const authorAnchor = user && [...user.querySelectorAll("a[href]")].find((a) => /^\/[a-zA-Z0-9_]+$/.test(a.getAttribute("href")));
    const author = authorAnchor?.getAttribute("href")?.slice(1).toLowerCase();
    if (author !== "_mohansolo") continue;
    const dateLink = [...article.querySelectorAll("a[href*='/status/']")].find((a) => a.querySelector("time") && !a.closest("[data-testid='quoteTweet']"));
    const match = dateLink?.getAttribute("href")?.match(/^\/_mohansolo\/status\/(\d+)$/i);
    const textNode = [...article.querySelectorAll("[data-testid='tweetText']")].find((node) => !node.closest("[data-testid='quoteTweet']") && !node.closest("div[role='link']"));
    const announcedAt = dateLink?.querySelector("time")?.getAttribute("datetime");
    if (!match || !announcedAt || !textNode?.innerText) continue;
    posts.push({ id: match[1], author, announcedAt, sourceUrl: `https://x.com/_mohansolo/status/${match[1]}`, text: textNode.innerText });
  }
  return posts;
}
