import xml.etree.ElementTree as ET
import requests
from datetime import datetime

HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
                  "(KHTML, like Gecko) Chrome/120 Safari/537.36"
}

NS_ATOM  = "http://www.w3.org/2005/Atom"
NS_MEDIA = "http://search.yahoo.com/mrss/"


def fetch_feed(url: str) -> tuple[str | None, str | None]:
    """Returns (content, error). Exactly one of the two is None."""
    try:
        r = requests.get(url, headers=HEADERS, timeout=15)
        print(f"Fetching {url[:60]}... {r.status_code}")
        if r.status_code == 200:
            return r.text, None
        return None, f"HTTP {r.status_code}"
    except Exception as e:
        print(f"Error fetching feed: {e}")
        return None, type(e).__name__


def parse_feed(content: str) -> list[dict]:
    """Parse RSS 2.0 or Atom; returns list of entry dicts."""
    entries = []
    try:
        content = content.strip().lstrip("﻿")
        root = ET.fromstring(content.encode("utf-8"))
    except ET.ParseError as e:
        print(f"XML parse error: {e}")
        return entries

    # RSS 2.0
    for item in root.findall(".//item"):
        title = (item.findtext("title") or "").strip()
        link  = (item.findtext("link")  or "").strip()
        if title:
            entries.append({
                "title":     title,
                "link":      link,
                "summary":   (item.findtext("description") or "").strip(),
                "published": (item.findtext("pubDate")     or "N/A").strip(),
            })

    # Atom
    if not entries:
        for item in root.findall(f"{{{NS_ATOM}}}entry"):
            title   = (item.findtext(f"{{{NS_ATOM}}}title") or "").strip()
            link_el = item.find(f"{{{NS_ATOM}}}link")
            link    = (link_el.get("href", "") if link_el is not None else "").strip()
            summary = (
                item.findtext(f"{{{NS_ATOM}}}summary") or
                item.findtext(f"{{{NS_ATOM}}}content") or ""
            ).strip()
            published = (
                item.findtext(f"{{{NS_ATOM}}}published") or
                item.findtext(f"{{{NS_ATOM}}}updated")   or "N/A"
            ).strip()
            if title:
                entries.append({"title": title, "link": link,
                                "summary": summary, "published": published})
    return entries


def get_source(rss_url: str) -> str:
    if "bbc"                 in rss_url: return "BBC News"
    if "nytimes"             in rss_url: return "New York Times"
    if "reuters"             in rss_url: return "Reuters"
    if "worldbank"           in rss_url: return "World Bank"
    if "imf.org"             in rss_url: return "IMF"
    if "afdb.org"            in rss_url: return "African Development Bank"
    if "thecitizen"          in rss_url: return "The Citizen Tanzania"
    if "dailynews.co.tz"     in rss_url: return "Daily News Tanzania"
    if "ippmedia"            in rss_url: return "IPP Media Tanzania"
    if "theeastafrican"      in rss_url: return "The East African"
    if "businessdailyafrica" in rss_url: return "Business Daily Africa"
    if "nation.africa"       in rss_url: return "Nation Africa"
    if "bloomberg"           in rss_url: return "Bloomberg"
    if "ft.com"              in rss_url: return "Financial Times"
    if "mining.com"          in rss_url: return "Mining.com"
    if "centralbank.go.ke"   in rss_url: return "Central Bank of Kenya"
    if "aljazeera"           in rss_url: return "Al Jazeera"
    if "reliefweb"           in rss_url: return "ReliefWeb"
    if "allafrica"           in rss_url: return "AllAfrica"
    # Google News topical searches — label by topic
    if "bot.go.tz" in rss_url and "news.google.com" in rss_url: return "Bank of Tanzania"
    if "gold+price" in rss_url and "news.google.com" in rss_url: return "Commodities Monitor"
    if "Dar+es+Salaam+Stock+Exchange" in rss_url and "news.google.com" in rss_url: return "Tanzania News Monitor"
    if "Tanzania" in rss_url and "news.google.com" in rss_url: return "Tanzania News Monitor"
    if ("East+Africa" in rss_url or "EAC" in rss_url) and "news.google.com" in rss_url: return "EAC Monitor"
    if ("Kenya+%22central" in rss_url or "Uganda+%22central" in rss_url) and "news.google.com" in rss_url: return "EAC Central Banks"
    return rss_url.split("/")[2]
