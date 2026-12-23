"""Генератор ATS-совместимого одноколоночного PDF-резюме на базе fpdf2."""
from __future__ import annotations

import io
import os
import re
from pathlib import Path
from typing import Any

from fpdf import FPDF
from pypdf import PdfReader

from job_filter.models.resume_profile import PdfExportOptions, ResumeProfile
from job_filter.services.resume_profile_service import format_date_label

# Кандидаты системных Unicode-шрифтов (macOS, Windows, Linux)
_FONT_CANDIDATES: list[tuple[str, str, str]] = [
    # macOS Arial
    (
        "/System/Library/Fonts/Supplemental/Arial.ttf",
        "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
        "/System/Library/Fonts/Supplemental/Arial Italic.ttf",
    ),
    (
        "/Library/Fonts/Arial.ttf",
        "/Library/Fonts/Arial Bold.ttf",
        "/Library/Fonts/Arial Italic.ttf",
    ),
    # Windows Arial
    (
        r"C:\Windows\Fonts\arial.ttf",
        r"C:\Windows\Fonts\arialbd.ttf",
        r"C:\Windows\Fonts\ariali.ttf",
    ),
    # Linux DejaVu Sans
    (
        "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Oblique.ttf",
    ),
    # Linux Liberation Sans
    (
        "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Italic.ttf",
    ),
]


def _find_unicode_font_set() -> tuple[str, str, str] | None:
    for reg, bold, ital in _FONT_CANDIDATES:
        if os.path.isfile(reg):
            return (
                reg,
                bold if os.path.isfile(bold) else reg,
                ital if os.path.isfile(ital) else reg,
            )
    return None


def _sanitize_latin1(text: str) -> str:
    replacements = {
        "\u2022": "-",
        "\u2014": "-",
        "\u2013": "-",
        "\u00b7": "|",
        "\u2018": "'",
        "\u2019": "'",
        "\u201c": '"',
        "\u201d": '"',
        "\u00a0": " ",
    }
    for src, dst in replacements.items():
        text = text.replace(src, dst)
    return text.encode("latin-1", errors="replace").decode("latin-1")


def _normalize_url(raw: str, prefix: str = "https://") -> str:
    s = raw.strip()
    if not s:
        return ""
    if s.startswith(("http://", "https://", "mailto:")):
        return s
    if s.startswith("@"):
        return f"https://t.me/{s[1:]}"
    return f"{prefix}{s}"


def _strip_emoji(text: str) -> str:
    # Remove emoji prefixes from category titles like "🤖 AI & Agentic Systems"
    return re.sub(r"^[^\w\sA-Za-zА-Яа-я]+\s*", "", text).strip()


class _AtsResumePDF(FPDF):
    def __init__(self, use_unicode: bool, font_family: str):
        super().__init__(orientation="P", unit="mm", format="A4")
        self.use_unicode = use_unicode
        self.font_family_name = font_family
        self.set_margins(15, 14, 15)
        self.set_auto_page_break(auto=True, margin=14)

    def safe(self, text: str) -> str:
        s = (text or "").replace("\r\n", "\n").replace("\r", "\n")
        return s if self.use_unicode else _sanitize_latin1(s)

    def section_heading(self, title: str) -> None:
        if self.get_y() > 265:
            self.add_page()
        self.ln(3.5)
        self.set_font(self.font_family_name, "B", 11)
        self.set_text_color(30, 41, 59)  # slate-800
        self.cell(0, 6, self.safe(title.upper()), new_x="LMARGIN", new_y="NEXT")
        y = self.get_y()
        self.set_draw_color(203, 213, 225)  # slate-300
        self.set_line_width(0.35)
        self.line(self.l_margin, y, self.w - self.r_margin, y)
        self.ln(2.5)


def generate_ats_pdf(
    profile: ResumeProfile,
    options: PdfExportOptions | None = None,
    skills_matrix: dict[str, Any] | None = None,
) -> bytes:
    """Генерирует одноколоночный ATS-совместимый PDF с реальным текстовым слоем."""
    opts = options or profile.export_options
    font_set = _find_unicode_font_set()
    use_unicode = font_set is not None
    family = "AtsSans" if use_unicode else "helvetica"

    pdf = _AtsResumePDF(use_unicode=use_unicode, font_family=family)
    if font_set:
        reg, bold, ital = font_set
        pdf.add_font(family, "", reg)
        pdf.add_font(family, "B", bold)
        pdf.add_font(family, "I", ital)
        pdf.add_font(family, "BI", bold)

    pdf.set_title(
        pdf.safe(
            " - ".join(
                x for x in [profile.personal.full_name.strip(), profile.personal.position.strip()] if x
            )
            or "Resume"
        )
    )
    if profile.personal.full_name.strip():
        pdf.set_author(pdf.safe(profile.personal.full_name.strip()))

    pdf.add_page()
    content_w = pdf.w - pdf.l_margin - pdf.r_margin
    bullet_char = "•" if use_unicode else "-"
    sep_char = " · " if use_unicode else " | "

    # --- 1. HEADER ---
    p = profile.personal
    title_text = ", ".join(x for x in [p.full_name.strip(), p.position.strip()] if x)
    if title_text:
        pdf.set_font(family, "B", 15.5)
        pdf.set_text_color(15, 23, 42)  # slate-900
        pdf.multi_cell(content_w, 7, pdf.safe(title_text), align="C", new_x="LMARGIN", new_y="NEXT")
        pdf.ln(1)

    contact_line_1: list[str] = []
    loc = p.location.strip()
    if loc and p.relocation_note.strip():
        contact_line_1.append(f"{loc} ({p.relocation_note.strip()})")
    elif loc:
        contact_line_1.append(loc)
    if p.email.strip():
        contact_line_1.append(p.email.strip())
    if p.phone.strip():
        contact_line_1.append(p.phone.strip())
    if p.telegram.strip():
        tg = p.telegram.strip()
        contact_line_1.append(f"t.me/{tg[1:]}" if tg.startswith("@") else tg)

    contact_line_2: list[tuple[str, str]] = []
    for raw_link in (p.linkedin, p.github, p.portfolio):
        s = raw_link.strip()
        if s:
            display = re.sub(r"^https?://(www\.)?", "", s).rstrip("/")
            contact_line_2.append((display, _normalize_url(s)))

    pdf.set_font(family, "", 8.8)
    pdf.set_text_color(71, 85, 105)  # slate-600
    if contact_line_1:
        pdf.multi_cell(
            content_w,
            4.5,
            pdf.safe(sep_char.join(contact_line_1)),
            align="C",
            new_x="LMARGIN",
            new_y="NEXT",
        )
    if contact_line_2:
        # Render centered clickable links
        total_txt = sep_char.join(lbl for lbl, _ in contact_line_2)
        total_w = pdf.get_string_width(pdf.safe(total_txt))
        start_x = pdf.l_margin + max(0.0, (content_w - total_w) / 2.0)
        pdf.set_x(start_x)
        for idx, (lbl, href) in enumerate(contact_line_2):
            if idx > 0:
                pdf.set_text_color(100, 116, 139)
                sep_w = pdf.get_string_width(pdf.safe(sep_char))
                pdf.cell(sep_w, 4.5, pdf.safe(sep_char))
            pdf.set_text_color(37, 99, 235)  # blue-600
            lbl_safe = pdf.safe(lbl)
            pdf.cell(pdf.get_string_width(lbl_safe), 4.5, lbl_safe, link=href)
        pdf.ln(5)

    # --- 2. SUMMARY ---
    if opts.include_summary and (profile.summary.headline.strip() or profile.summary.text.strip()):
        pdf.section_heading("SUMMARY")
        if profile.summary.headline.strip():
            pdf.set_font(family, "B", 9.5)
            pdf.set_text_color(30, 41, 59)
            pdf.multi_cell(
                content_w, 4.8, pdf.safe(profile.summary.headline.strip()), new_x="LMARGIN", new_y="NEXT"
            )
            pdf.ln(1)
        if profile.summary.text.strip():
            pdf.set_font(family, "", 9.3)
            pdf.set_text_color(30, 41, 59)
            pdf.multi_cell(
                content_w, 4.6, pdf.safe(profile.summary.text.strip()), new_x="LMARGIN", new_y="NEXT"
            )

    # --- 3. EXPERIENCE ---
    if profile.experience:
        pdf.section_heading("EXPERIENCE")
        for idx, exp in enumerate(profile.experience):
            if idx > 0:
                pdf.ln(3.5)
            if pdf.get_y() > 260:
                pdf.add_page()

            start_lbl = format_date_label(exp.start_date)
            end_lbl = format_date_label(exp.end_date, is_current=exp.is_current)
            date_str = " - ".join(x for x in [start_lbl, end_lbl] if x)

            # Role (left) + Dates (right)
            pdf.set_font(family, "I", 9)
            date_w = pdf.get_string_width(pdf.safe(date_str)) + 2 if date_str else 0
            role_w = max(40.0, content_w - date_w)

            y_top = pdf.get_y()
            pdf.set_font(family, "B", 10.2)
            pdf.set_text_color(15, 23, 42)
            pdf.multi_cell(role_w, 5, pdf.safe(exp.role.strip() or "Role"), new_x="LMARGIN", new_y="NEXT")
            y_after_role = pdf.get_y()

            if date_str:
                pdf.set_xy(pdf.l_margin + role_w, y_top)
                pdf.set_font(family, "I", 9)
                pdf.set_text_color(71, 85, 105)
                pdf.cell(date_w, 5, pdf.safe(date_str), align="R")
                pdf.set_xy(pdf.l_margin, y_after_role)

            # Company + optional company description
            company_name = exp.company.strip()
            comp_desc = exp.company_description.strip() if opts.include_company_description else ""
            if company_name or comp_desc:
                if company_name and comp_desc:
                    pdf.set_font(family, "B", 9.3)
                    pdf.set_text_color(71, 85, 105)
                    comp_line = f"{company_name} - {comp_desc}"
                    pdf.set_font(family, "", 9.2)
                    pdf.multi_cell(content_w, 4.4, pdf.safe(comp_line), new_x="LMARGIN", new_y="NEXT")
                else:
                    pdf.set_font(family, "B", 9.3)
                    pdf.set_text_color(71, 85, 105)
                    pdf.multi_cell(
                        content_w, 4.5, pdf.safe(company_name or comp_desc), new_x="LMARGIN", new_y="NEXT"
                    )

            # Employment type & location
            meta_str = sep_char.join(x for x in [exp.employment_type.strip(), exp.location.strip()] if x)
            if meta_str:
                pdf.set_font(family, "I", 8.6)
                pdf.set_text_color(100, 116, 139)
                pdf.cell(content_w, 4.2, pdf.safe(meta_str), new_x="LMARGIN", new_y="NEXT")

            pdf.ln(0.8)

            # Optional intro text
            if exp.intro.strip():
                pdf.set_font(family, "", 9.2)
                pdf.set_text_color(30, 41, 59)
                pdf.multi_cell(content_w, 4.5, pdf.safe(exp.intro.strip()), new_x="LMARGIN", new_y="NEXT")
                pdf.ln(0.8)

            # Achievement bullets (clean standard bullet + hanging indent)
            pdf.set_font(family, "", 9.2)
            pdf.set_text_color(30, 41, 59)
            indent = 4.2
            for b in exp.bullets:
                b_clean = b.strip()
                if not b_clean:
                    continue
                if pdf.get_y() > 274:
                    pdf.add_page()
                y_b = pdf.get_y()
                pdf.set_xy(pdf.l_margin + 1.0, y_b)
                pdf.cell(indent - 1.0, 4.5, pdf.safe(bullet_char))
                pdf.set_xy(pdf.l_margin + indent, y_b)
                pdf.multi_cell(content_w - indent, 4.5, pdf.safe(b_clean), new_x="LMARGIN", new_y="NEXT")
                pdf.ln(0.5)

            # Per-role Tech Stack (key ATS feature!)
            if opts.include_experience_tech_stack and exp.tech_stack:
                clean_stack = [t.strip() for t in exp.tech_stack if t.strip()]
                if clean_stack:
                    pdf.ln(0.6)
                    pdf.set_font(family, "B", 8.7)
                    pdf.set_text_color(51, 65, 85)
                    stack_text = f"Tech Stack: {', '.join(clean_stack)}"
                    pdf.set_font(family, "", 8.7)
                    pdf.multi_cell(content_w, 4.3, pdf.safe(stack_text), new_x="LMARGIN", new_y="NEXT")

    # --- 4. PROJECTS ---
    if opts.include_projects and profile.projects:
        pdf.section_heading("PROJECTS")
        for idx, proj in enumerate(profile.projects):
            if idx > 0:
                pdf.ln(2)
            pdf.set_font(family, "B", 9.6)
            pdf.set_text_color(15, 23, 42)
            name_safe = pdf.safe(proj.name.strip())
            if proj.url.strip():
                pdf.cell(pdf.get_string_width(name_safe) + 2, 4.8, name_safe)
                pdf.set_font(family, "", 8.6)
                pdf.set_text_color(37, 99, 235)
                url_disp = re.sub(r"^https?://(www\.)?", "", proj.url.strip()).rstrip("/")
                pdf.cell(0, 4.8, pdf.safe(url_disp), link=_normalize_url(proj.url), new_x="LMARGIN", new_y="NEXT")
            else:
                pdf.cell(0, 4.8, name_safe, new_x="LMARGIN", new_y="NEXT")
            if proj.description.strip():
                pdf.set_font(family, "", 9.2)
                pdf.set_text_color(30, 41, 59)
                pdf.multi_cell(content_w, 4.5, pdf.safe(proj.description.strip()), new_x="LMARGIN", new_y="NEXT")
            if proj.tech_stack:
                clean_stack = [t.strip() for t in proj.tech_stack if t.strip()]
                if clean_stack:
                    pdf.set_font(family, "", 8.7)
                    pdf.set_text_color(71, 85, 105)
                    pdf.multi_cell(
                        content_w, 4.3, pdf.safe(f"Tech Stack: {', '.join(clean_stack)}"), new_x="LMARGIN", new_y="NEXT"
                    )

    # --- 5. SKILLS ---
    if opts.include_skills:
        rendered_grouped = False
        if opts.group_skills_by_category and skills_matrix:
            cats = sorted(
                skills_matrix.get("categories") or [],
                key=lambda c: (c.get("sort_order", 99), c.get("category_id", "")),
            )
            cat_skills: dict[str, list[str]] = {}
            for s in skills_matrix.get("skills") or []:
                cid = s.get("category_id", "")
                if cid in ("alien", "legacy"):
                    continue
                if float(s.get("weight_points", 0)) < 0:
                    continue
                cat_skills.setdefault(cid, []).append(str(s.get("name", "")).strip())
            non_empty_cats = [c for c in cats if cat_skills.get(c["category_id"])]
            if non_empty_cats:
                pdf.section_heading("SKILLS")
                for c in non_empty_cats:
                    c_title = _strip_emoji(str(c.get("title", c["category_id"])))
                    s_names = ", ".join(x for x in cat_skills[c["category_id"]] if x)
                    pdf.set_font(family, "", 9.2)
                    pdf.set_text_color(30, 41, 59)
                    pdf.multi_cell(
                        content_w,
                        4.6,
                        pdf.safe(f"{c_title}: {s_names}"),
                        new_x="LMARGIN",
                        new_y="NEXT",
                    )
                    pdf.ln(0.6)
                rendered_grouped = True

        if not rendered_grouped and profile.skills:
            clean_skills = [s.strip() for s in profile.skills if s.strip()]
            if clean_skills:
                pdf.section_heading("SKILLS")
                pdf.set_font(family, "", 9.2)
                pdf.set_text_color(30, 41, 59)
                pdf.multi_cell(
                    content_w, 4.7, pdf.safe(", ".join(clean_skills)), new_x="LMARGIN", new_y="NEXT"
                )

    # --- 6. LANGUAGES ---
    if opts.include_languages and profile.languages:
        valid_langs = [l for l in profile.languages if l.language.strip()]
        if valid_langs:
            pdf.section_heading("LANGUAGES")
            pdf.set_font(family, "", 9.2)
            pdf.set_text_color(30, 41, 59)
            for l in valid_langs:
                lvl = f" - {l.level.strip()}" if l.level.strip() else ""
                pdf.cell(content_w, 4.8, pdf.safe(f"{l.language.strip()}{lvl}"), new_x="LMARGIN", new_y="NEXT")

    # --- 7. EDUCATION ---
    if opts.include_education and profile.education:
        valid_edu = [e for e in profile.education if e.degree.strip() or e.institution.strip()]
        if valid_edu:
            pdf.section_heading("EDUCATION")
            for edu in valid_edu:
                years = " - ".join(x for x in [edu.start_year.strip(), edu.end_year.strip()] if x)
                pdf.set_font(family, "I", 9)
                years_w = pdf.get_string_width(pdf.safe(years)) + 2 if years else 0
                left_w = max(40.0, content_w - years_w)
                y_e = pdf.get_y()
                pdf.set_font(family, "B", 9.6)
                pdf.set_text_color(15, 23, 42)
                pdf.multi_cell(left_w, 4.8, pdf.safe(edu.degree.strip()), new_x="LMARGIN", new_y="NEXT")
                y_after = pdf.get_y()
                if years:
                    pdf.set_xy(pdf.l_margin + left_w, y_e)
                    pdf.set_font(family, "I", 9)
                    pdf.set_text_color(71, 85, 105)
                    pdf.cell(years_w, 4.8, pdf.safe(years), align="R")
                    pdf.set_xy(pdf.l_margin, y_after)
                inst_line = sep_char.join(x for x in [edu.institution.strip(), edu.location.strip()] if x)
                if inst_line:
                    pdf.set_font(family, "", 9.1)
                    pdf.set_text_color(71, 85, 105)
                    pdf.multi_cell(content_w, 4.5, pdf.safe(inst_line), new_x="LMARGIN", new_y="NEXT")
                pdf.ln(1)

    # --- 8. COURSES & CERTIFICATIONS ---
    if opts.include_certifications and profile.certifications:
        valid_certs = [c for c in profile.certifications if c.name.strip()]
        if valid_certs:
            pdf.section_heading("COURSES & CERTIFICATES")
            for cert in valid_certs:
                if pdf.get_y() > 274:
                    pdf.add_page()
                date_str = cert.date_range.strip()
                pdf.set_font(family, "I", 8.8)
                date_w = pdf.get_string_width(pdf.safe(date_str)) + 2 if date_str else 0
                left_w = max(40.0, content_w - date_w)
                y_c = pdf.get_y()
                pdf.set_font(family, "B", 9.2)
                if cert.url.strip():
                    pdf.set_text_color(37, 99, 235)
                    pdf.cell(left_w, 4.8, pdf.safe(cert.name.strip()), link=_normalize_url(cert.url))
                else:
                    pdf.set_text_color(30, 41, 59)
                    pdf.cell(left_w, 4.8, pdf.safe(cert.name.strip()))
                if date_str:
                    pdf.set_xy(pdf.l_margin + left_w, y_c)
                    pdf.set_font(family, "I", 8.8)
                    pdf.set_text_color(71, 85, 105)
                    pdf.cell(date_w, 4.8, pdf.safe(date_str), align="R")
                pdf.ln(5.0)

    out = pdf.output()
    return bytes(out)


def extract_ats_preview_text(pdf_bytes: bytes) -> str:
    """Извлекает сырой текст из сгенерированного PDF тем же способом, что и ATS-парсеры (pypdf)."""
    reader = PdfReader(io.BytesIO(pdf_bytes))
    pages = [(page.extract_text() or "").strip() for page in reader.pages]
    return "\n\n--- Page Break ---\n\n".join(p for p in pages if p)
