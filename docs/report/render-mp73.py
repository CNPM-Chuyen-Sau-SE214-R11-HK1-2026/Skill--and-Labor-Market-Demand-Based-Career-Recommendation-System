from pathlib import Path
from docx import Document
from docx.shared import Cm, Pt
from docx.oxml import OxmlElement

folder = Path(__file__).parent
source = folder / "mp73-chuong4-backend.md"
output = folder / "mp73-chuong4-backend.docx"
lines = source.read_text(encoding="utf-8").splitlines()

doc = Document()
section = doc.sections[0]
section.top_margin = Cm(2.2)
section.bottom_margin = Cm(2.2)
section.left_margin = Cm(2.5)
section.right_margin = Cm(2.0)
normal = doc.styles["Normal"]
normal.font.name = "Times New Roman"
normal.font.size = Pt(12)
normal.paragraph_format.space_after = Pt(5)

def plain(value):
    return value.replace("**", "").replace("`", "")

i = 0
while i < len(lines):
    line = lines[i].strip()
    if not line:
        i += 1
        continue
    if line.startswith("# "):
        doc.add_heading(plain(line[2:]), 0)
    elif line.startswith("## "):
        doc.add_heading(plain(line[3:]), 1)
    elif line.startswith("| "):
        rows = []
        while i < len(lines) and lines[i].strip().startswith("|"):
            cells = [plain(x.strip()) for x in lines[i].strip().strip("|").split("|")]
            if not all(x.replace("-", "").replace(":", "") == "" for x in cells):
                rows.append(cells)
            i += 1
        table = doc.add_table(rows=0, cols=len(rows[0]))
        table.style = "Table Grid"
        table.autofit = True
        for row in rows:
            cells = table.add_row().cells
            for cell, value in zip(cells, row):
                cell.text = value
                for paragraph in cell.paragraphs:
                    for run in paragraph.runs:
                        run.font.name = "Times New Roman"
                        run.font.size = Pt(8.5)
        for row in table.rows:
            row._tr.get_or_add_trPr().append(OxmlElement("w:cantSplit"))
        table.rows[0]._tr.get_or_add_trPr().append(OxmlElement("w:tblHeader"))
        for cell in table.rows[0].cells:
            for paragraph in cell.paragraphs:
                for run in paragraph.runs:
                    run.bold = True
        continue
    else:
        doc.add_paragraph(plain(line.replace("  ", " ")))
    i += 1

doc.save(output)
print(output)
