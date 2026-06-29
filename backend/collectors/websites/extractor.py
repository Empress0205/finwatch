import requests
from bs4 import BeautifulSoup
from newspaper import Article

HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
                  "(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "en-US,en;q=0.9",
    "Accept-Encoding": "gzip, deflate, br",
    "Connection": "keep-alive",
}


def resolve_google_news_link(link: str) -> str:
    if "news.google.com" not in link:
        return link
    try:
        r = requests.get(link, headers=HEADERS, timeout=10, allow_redirects=True)
        return r.url
    except Exception as e:
        print("Failed to resolve Google News link:", e)
        return link


def extract_with_beautifulsoup(url: str) -> str | None:
    try:
        r = requests.get(url, headers=HEADERS, timeout=15)
        if r.status_code != 200:
            print(f"HTTP {r.status_code} for:", url)
            return None
        soup = BeautifulSoup(r.text, "html.parser")
        for tag in soup(["script", "style", "nav", "footer", "header",
                          "aside", "figure", "noscript"]):
            tag.decompose()
        selectors = [
            {"data-component": "text-block"}, {"class": "article-body"},
            {"class": "ArticleBody"},         {"class": "story-body"},
            {"class": "post-content"},        {"itemprop": "articleBody"},
        ]
        for selector in selectors:
            blocks = soup.find_all(attrs=selector)
            if blocks:
                text = " ".join(b.get_text(separator=" ", strip=True) for b in blocks)
                if len(text.strip()) >= 200:
                    return text.strip()
        paragraphs = soup.find_all("p")
        text = " ".join(p.get_text(separator=" ", strip=True) for p in paragraphs)
        return text.strip() if len(text.strip()) >= 200 else None
    except Exception as e:
        print("BeautifulSoup extraction failed:", url, e)
        return None


def extract_with_jina(url: str) -> str | None:
    try:
        r = requests.get(
            f"https://r.jina.ai/{url}",
            headers={"Accept": "text/plain", "X-No-Cache": "true"},
            timeout=20,
        )
        if r.status_code != 200:
            print(f"Jina returned HTTP {r.status_code} for:", url)
            return None
        text = r.text.strip()
        if len(text) >= 200:
            return text
        print("Jina returned too little text for:", url)
        return None
    except Exception as e:
        print("Jina extraction failed:", url, e)
        return None


def extract_article_text(url: str) -> str | None:
    try:
        article = Article(url)
        article.download()
        article.parse()
        if article.text and len(article.text.strip()) >= 200:
            return article.text.strip()
        print("newspaper3k got too little text, trying Jina:", url)
    except Exception as e:
        print("newspaper3k failed, trying Jina:", url, e)

    text = extract_with_jina(url)
    if text:
        print("  Jina extraction succeeded")
        return text

    text = extract_with_beautifulsoup(url)
    if text:
        return text

    print("All extractors failed:", url)
    return None
