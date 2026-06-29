from docx import Document
from docx.shared import Pt, RGBColor, Cm
from docx.enum.text import WD_ALIGN_PARAGRAPH

GOLD = "#C6973F"
SEVERITY_COLORS = {
    "critical": "#DC2626", "high": "#EA580C",
    "medium": "#D97706",   "low": "#16A34A", "info": "#6B7280",
}


def _hex_to_rgb(h: str) -> tuple:
    h = h.lstrip("#")
    return tuple(int(h[i:i+2], 16) for i in (0, 2, 4))


def generate_docx(report_data: dict, filepath: str):
    try:
        gold_rgb = _hex_to_rgb(GOLD)
        doc = Document()

        for section in doc.sections:
            section.left_margin   = Cm(2.5)
            section.right_margin  = Cm(2.5)
            section.top_margin    = Cm(2)
            section.bottom_margin = Cm(2)

        def add_heading(text: str, level: int = 1):
            p   = doc.add_heading(text, level=level)
            run = p.runs[0] if p.runs else p.add_run(text)
            run.font.color.rgb = RGBColor(*gold_rgb)
            run.font.bold = True
            return p

        def add_body(text: str):
            p = doc.add_paragraph(text)
            p.style.font.size = Pt(10)
            return p

        # Cover
        title_p = doc.add_paragraph()
        title_p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        run = title_p.add_run("BANK OF TANZANIA")
        run.font.size = Pt(20)
        run.font.bold = True
        run.font.color.rgb = RGBColor(*gold_rgb)

        sub_p = doc.add_paragraph()
        sub_p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        sub_run = sub_p.add_run(report_data["title"])
        sub_run.font.size = Pt(14)
        sub_run.font.bold = True

        meta_p = doc.add_paragraph()
        meta_p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        meta_p.add_run(
            f"Period: {report_data['date_covered']}  |  "
            f"Generated: {report_data['generated_at']}  |  RESTRICTED"
        ).font.size = Pt(9)
        doc.add_paragraph()

        # Risk Dashboard
        add_heading("RISK ALERT DASHBOARD", level=1)
        stats = report_data["stats"]
        sc    = stats["severity_counts"]
        tbl   = doc.add_table(rows=4, cols=4)
        tbl.style = "Table Grid"
        for i, h in enumerate(["Severity", "Count", "Severity", "Count"]):
            cell = tbl.rows[0].cells[i]
            cell.text = h
            cell.paragraphs[0].runs[0].font.bold = True
        for ri, rd in enumerate([
            ("Critical", sc["critical"], "Low",  sc["low"]),
            ("High",     sc["high"],     "Info", sc["info"]),
            ("Medium",   sc["medium"],   "",     ""),
        ], start=1):
            for ci, val in enumerate(rd):
                tbl.rows[ri].cells[ci].text = str(val)
        doc.add_paragraph()

        # Executive Summary
        add_heading("EXECUTIVE SUMMARY", level=1)
        add_body(report_data["executive_summary"])

        # Critical & High Alerts
        critical_high = [a for a in report_data["articles"]
                         if a.get("severity_level") in ("critical", "high")]
        if critical_high:
            add_heading("CRITICAL & HIGH ALERTS", level=1)
            for a in critical_high[:15]:
                p   = doc.add_paragraph()
                run = p.add_run(f"[{a['severity_level'].upper()}] {a['title']}")
                run.font.bold = True
                run.font.size = Pt(10)
                meta = doc.add_paragraph(
                    f"{a.get('source','?')} · {a.get('risk_category','?')} · "
                    f"TZ Relevance: {a.get('tanzania_relevance',0)}%"
                    + (f" · {a['transmission_channel']}" if a.get("transmission_channel") else "")
                )
                meta.runs[0].font.size = Pt(8.5)
                if a.get("summary"):
                    add_body(a["summary"][:400])

        # Tanzania Intelligence
        tz_specific = [a for a in report_data["articles"]
                       if (a.get("tanzania_relevance") or 0) >= 70
                       and a.get("severity_level") not in ("critical", "high")]
        if tz_specific:
            add_heading("TANZANIA-SPECIFIC INTELLIGENCE", level=1)
            for a in tz_specific[:10]:
                p = doc.add_paragraph()
                p.add_run(a["title"]).font.bold = True
                doc.add_paragraph(
                    f"{a.get('source','?')} · {a.get('risk_category','?')} · "
                    f"Relevance: {a.get('tanzania_relevance',0)}%"
                ).runs[0].font.size = Pt(8.5)
                if a.get("summary"):
                    add_body(a["summary"][:300])

        # Recommendations
        add_heading("RECOMMENDATIONS FOR BOT LEADERSHIP", level=1)
        for line in report_data["recommendations"].split("\n"):
            if line.strip():
                add_body(line.strip())

        # Predictions
        add_heading("SHORT-TERM PREDICTIONS & OUTLOOK (7-30 DAYS)", level=1)
        for line in report_data["predictions"].split("\n"):
            if line.strip():
                add_body(line.strip())

        # Footer
        doc.add_paragraph()
        footer = doc.add_paragraph(
            f"Sources: {', '.join(stats['sources'][:6])}  ·  "
            f"Avg confidence: {stats['avg_confidence']}%  ·  "
            f"Generated: {report_data['generated_at']} EAT  ·  "
            "BANK OF TANZANIA — RESTRICTED"
        )
        footer.runs[0].font.size = Pt(8)

        doc.save(filepath)
        print(f"  DOCX saved: {filepath}")

    except ImportError:
        print("  python-docx not installed — skipping DOCX generation")
    except Exception as e:
        print(f"  DOCX generation failed: {e}")
