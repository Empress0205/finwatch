from reportlab.lib import colors
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import cm
from reportlab.platypus import (
            SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle,
            HRFlowable, PageBreak,
        )
GOLD = "#C6973F"
DARK = "#0F172A"
SEVERITY_COLORS = {
    "critical": "#DC2626",
    "high":     "#EA580C",
    "medium":   "#D97706",
    "low":      "#16A34A",
    "info":     "#6B7280",
}


def generate_pdf(report_data: dict, filepath: str):
    try:
        

        gold  = HexColor(GOLD)
        dark  = HexColor(DARK)
        white = colors.white
        light = HexColor("#F8FAFC")

        doc = SimpleDocTemplate(
            filepath, pagesize=A4,
            leftMargin=2*cm, rightMargin=2*cm,
            topMargin=2*cm, bottomMargin=2*cm,
            title=report_data["title"],
        )
        styles = getSampleStyleSheet()

        def style(name, **kw):
            return ParagraphStyle(name, parent=styles["Normal"], **kw)

        S = {
            "section":     style("sec", fontSize=13, textColor=gold,    fontName="Helvetica-Bold", spaceBefore=14, spaceAfter=6),
            "body":        style("bd",  fontSize=9.5, textColor=HexColor("#1E293B"), leading=14, spaceAfter=6),
            "alert_title": style("at",  fontSize=9.5, textColor=dark,   fontName="Helvetica-Bold", spaceAfter=2),
            "alert_meta":  style("am",  fontSize=8.5, textColor=HexColor("#64748B"), spaceAfter=4),
            "alert_body":  style("ab",  fontSize=9,   textColor=HexColor("#334155"), leading=13),
            "numbered":    style("nb",  fontSize=9.5, textColor=HexColor("#1E293B"), leading=15, spaceAfter=5),
        }

        stats = report_data["stats"]
        story = []

        # Cover
        cover_data = [
            ["BANK OF TANZANIA"],
            [report_data["title"]],
            [f"Period Covered: {report_data['date_covered']}"],
            [f"Generated: {report_data['generated_at']}  ·  RESTRICTED"],
            [f"Articles Monitored: {report_data['article_count']}"],
        ]
        cover_table = Table(cover_data, colWidths=[17*cm])
        cover_table.setStyle(TableStyle([
            ("BACKGROUND",    (0,0), (-1,-1), dark),
            ("TEXTCOLOR",     (0,0), (0,0),   gold),
            ("FONTNAME",      (0,0), (0,0),   "Helvetica-Bold"),
            ("FONTSIZE",      (0,0), (0,0),   18),
            ("TEXTCOLOR",     (0,1), (0,1),   white),
            ("FONTNAME",      (0,1), (0,1),   "Helvetica-Bold"),
            ("FONTSIZE",      (0,1), (0,1),   13),
            ("TEXTCOLOR",     (0,2), (-1,-1), HexColor("#94A3B8")),
            ("FONTSIZE",      (0,2), (-1,-1), 9),
            ("TOPPADDING",    (0,0), (-1,-1), 10),
            ("BOTTOMPADDING", (0,0), (-1,-1), 10),
            ("LEFTPADDING",   (0,0), (-1,-1), 18),
        ]))
        story.append(cover_table)
        story.append(Spacer(1, 0.5*cm))

        # Risk dashboard
        story.append(Paragraph("RISK ALERT DASHBOARD", S["section"]))
        story.append(HRFlowable(width="100%", thickness=1, color=gold))
        story.append(Spacer(1, 0.2*cm))
        sc = stats["severity_counts"]
        dash_table = Table([
            ["Severity", "Count", "Severity", "Count"],
            ["Critical", str(sc["critical"]), "Low",  str(sc["low"])],
            ["High",     str(sc["high"]),     "Info", str(sc["info"])],
            ["Medium",   str(sc["medium"]),   "",     ""],
        ], colWidths=[4.5*cm, 2*cm, 4.5*cm, 2*cm])
        dash_table.setStyle(TableStyle([
            ("BACKGROUND",    (0,0), (-1,0),  dark),
            ("TEXTCOLOR",     (0,0), (-1,0),  gold),
            ("FONTNAME",      (0,0), (-1,0),  "Helvetica-Bold"),
            ("FONTSIZE",      (0,0), (-1,-1), 9),
            ("BACKGROUND",    (0,1), (-1,-1), light),
            ("ROWBACKGROUNDS",(0,1), (-1,-1), [light, HexColor("#EFF6FF")]),
            ("GRID",          (0,0), (-1,-1), 0.5, HexColor("#CBD5E1")),
            ("ALIGN",         (1,0), (1,-1),  "CENTER"),
            ("ALIGN",         (3,0), (3,-1),  "CENTER"),
            ("TOPPADDING",    (0,0), (-1,-1), 5),
            ("BOTTOMPADDING", (0,0), (-1,-1), 5),
            ("LEFTPADDING",   (0,0), (-1,-1), 8),
        ]))
        story.append(dash_table)
        story.append(Spacer(1, 0.3*cm))

        if stats["top_categories"]:
            cat_table = Table(
                [["Top Risk Categories", "Article Count"]] +
                [[c["name"], str(c["count"])] for c in stats["top_categories"]],
                colWidths=[10*cm, 7*cm],
            )
            cat_table.setStyle(TableStyle([
                ("BACKGROUND",    (0,0), (-1,0),  dark),
                ("TEXTCOLOR",     (0,0), (-1,0),  gold),
                ("FONTNAME",      (0,0), (-1,0),  "Helvetica-Bold"),
                ("FONTSIZE",      (0,0), (-1,-1), 9),
                ("BACKGROUND",    (0,1), (-1,-1), light),
                ("GRID",          (0,0), (-1,-1), 0.5, HexColor("#CBD5E1")),
                ("TOPPADDING",    (0,0), (-1,-1), 5),
                ("BOTTOMPADDING", (0,0), (-1,-1), 5),
                ("LEFTPADDING",   (0,0), (-1,-1), 8),
            ]))
            story.append(cat_table)

        # Executive Summary
        story.append(Spacer(1, 0.4*cm))
        story.append(Paragraph("EXECUTIVE SUMMARY", S["section"]))
        story.append(HRFlowable(width="100%", thickness=1, color=gold))
        story.append(Spacer(1, 0.2*cm))
        story.append(Paragraph(report_data["executive_summary"], S["body"]))

        # Critical & High Alerts
        critical_high = [a for a in report_data["articles"]
                         if a.get("severity_level") in ("critical", "high")]
        if critical_high:
            story.append(Spacer(1, 0.4*cm))
            story.append(Paragraph("CRITICAL & HIGH ALERTS", S["section"]))
            story.append(HRFlowable(width="100%", thickness=1, color=gold))
            story.append(Spacer(1, 0.2*cm))
            for a in critical_high[:15]:
                badge = (f'<font color="{SEVERITY_COLORS.get(a["severity_level"], "#6B7280")}">'
                         f'[{a["severity_level"].upper()}]</font>')
                story.append(Paragraph(f'{badge} {a["title"]}', S["alert_title"]))
                meta = (f'{a.get("source","?")} · {a.get("risk_category","?")} · '
                        f'Tanzania Relevance: {a.get("tanzania_relevance",0)}%')
                if a.get("transmission_channel"):
                    meta += f' · {a["transmission_channel"]}'
                story.append(Paragraph(meta, S["alert_meta"]))
                if a.get("summary"):
                    story.append(Paragraph(a["summary"][:400], S["alert_body"]))
                story.append(Spacer(1, 0.2*cm))

        # Tanzania-Specific Intelligence
        tz_specific = [a for a in report_data["articles"]
                       if (a.get("tanzania_relevance") or 0) >= 70
                       and a.get("severity_level") not in ("critical", "high")]
        if tz_specific:
            story.append(PageBreak())
            story.append(Paragraph("TANZANIA-SPECIFIC INTELLIGENCE", S["section"]))
            story.append(HRFlowable(width="100%", thickness=1, color=gold))
            story.append(Spacer(1, 0.2*cm))
            for a in tz_specific[:10]:
                story.append(Paragraph(a["title"], S["alert_title"]))
                story.append(Paragraph(
                    f'{a.get("source","?")} · {a.get("risk_category","?")} · Relevance: {a.get("tanzania_relevance",0)}%',
                    S["alert_meta"],
                ))
                if a.get("summary"):
                    story.append(Paragraph(a["summary"][:300], S["alert_body"]))
                story.append(Spacer(1, 0.15*cm))

        # Recommendations
        story.append(Spacer(1, 0.3*cm))
        story.append(Paragraph("RECOMMENDATIONS FOR BOT LEADERSHIP", S["section"]))
        story.append(HRFlowable(width="100%", thickness=1, color=gold))
        story.append(Spacer(1, 0.2*cm))
        for line in report_data["recommendations"].split("\n"):
            if line.strip():
                story.append(Paragraph(line.strip(), S["numbered"]))

        # Predictions
        story.append(Spacer(1, 0.3*cm))
        story.append(Paragraph("SHORT-TERM PREDICTIONS & OUTLOOK (7-30 DAYS)", S["section"]))
        story.append(HRFlowable(width="100%", thickness=1, color=gold))
        story.append(Spacer(1, 0.2*cm))
        for line in report_data["predictions"].split("\n"):
            if line.strip():
                story.append(Paragraph(line.strip(), S["numbered"]))

        # Footer
        story.append(Spacer(1, 0.5*cm))
        story.append(HRFlowable(width="100%", thickness=0.5, color=HexColor("#CBD5E1")))
        story.append(Spacer(1, 0.2*cm))
        story.append(Paragraph(
            f"Sources active: {', '.join(stats['sources'][:6])}  ·  "
            f"Avg confidence score: {stats['avg_confidence']}%  ·  "
            f"Report generated: {report_data['generated_at']} EAT  ·  "
            "BANK OF TANZANIA — RESTRICTED",
            style("ft", fontSize=7.5, textColor=HexColor("#94A3B8")),
        ))

        gold_hex = HexColor(GOLD)
        slate    = HexColor("#94A3B8")

        def _draw_footer(canvas, doc):
            canvas.saveState()
            canvas.setFont("Helvetica", 7.5)
            canvas.setFillColor(slate)
            page_num = canvas.getPageNumber()
            canvas.drawString(2*cm, 1.2*cm, "BANK OF TANZANIA — RESTRICTED")
            canvas.setFillColor(gold_hex)
            canvas.drawRightString(A4[0] - 2*cm, 1.2*cm, f"Page {page_num}")
            canvas.restoreState()

        doc.build(story, onFirstPage=_draw_footer, onLaterPages=_draw_footer)
        print(f"  PDF saved: {filepath}")

    except ImportError:
        print("  reportlab not installed — skipping PDF generation")
    except Exception as e:
        print(f"  PDF generation failed: {e}")
