import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent.parent))

from collectors.rss.fetcher import parse_feed, get_source

print("Imports OK")

sample = """<?xml version='1.0'?><rss version='2.0'><channel>
  <title>Test</title>
  <item><title>Tanzania inflation rises</title><link>https://example.com/1</link>
    <description>Inflation rises in Tanzania</description>
    <pubDate>Fri, 13 Jun 2026 10:00:00 +0000</pubDate></item>
  <item><title>IMF warns on shilling</title><link>https://example.com/2</link>
    <description>IMF warns on TZS depreciation</description>
    <pubDate>Fri, 13 Jun 2026 09:00:00 +0000</pubDate></item>
</channel></rss>"""

entries = parse_feed(sample)
print(f"Parsed {len(entries)} entries:")
for e in entries:
    print(f"  - {e['title']}")

print()
print("Source detection:")
for u in [
    "https://feeds.bbci.co.uk/news/business/rss.xml",
    "https://news.google.com/rss/search?q=site:reuters.com+economy",
    "https://news.google.com/rss/search?q=site:imf.org+Tanzania",
]:
    print(f"  {get_source(u)}: {u[:50]}")
