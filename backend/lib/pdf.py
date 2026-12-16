"""Professional budget PDF with reportlab."""

from io import BytesIO
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from lib.common import eur, fmt_date

DARK = colors.HexColor("#102D2A")
PRIMARY = colors.HexColor("#16866A")
LIGHT = colors.HexColor("#DDF2E9")
GRAY = colors.HexColor("#F3F5F5")
MUTED = colors.HexColor("#4B615E")

S = {
    "h1": ParagraphStyle("h1", fontName="Helvetica-Bold", fontSize=20, textColor=DARK, leading=24),
    "h2": ParagraphStyle("h2", fontName="Helvetica-Bold", fontSize=11, textColor=PRIMARY, leading=14, spaceBefore=8),
    "b": ParagraphStyle("b", fontName="Helvetica", fontSize=9.5, textColor=DARK, leading=13),
    "m": ParagraphStyle("m", fontName="Helvetica", fontSize=8.5, textColor=MUTED, leading=11),
    "r": ParagraphStyle("r", fontName="Helvetica", fontSize=9.5, textColor=DARK, leading=13, alignment=2),
    "bold": ParagraphStyle("bold", fontName="Helvetica-Bold", fontSize=9.5, textColor=DARK, leading=13),
}


def P(text: str, style: str = "b") -> Paragraph:
    return Paragraph(escape(str(text or "")).replace("\n", "<br/>"), S[style])


STATUS_LABEL = {"borrador": "Borrador", "enviado": "Enviado", "aceptado": "Aceptado",
                "rechazado": "Rechazado", "caducado": "Caducado"}


def budget_pdf(b: dict, user: dict, client: dict | None) -> bytes:
    buf = BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4, leftMargin=16 * mm, rightMargin=16 * mm,
                            topMargin=14 * mm, bottomMargin=16 * mm,
                            title=f"Presupuesto {b['number']}", author=user.get("business_name") or user["name"])
    W = A4[0] - 32 * mm
    story = []

    biz = user.get("business_name") or user["name"]
    biz_lines = [user.get("nif") and f"NIF/CIF: {user['nif']}", user.get("address"),
                 " ".join(x for x in [user.get("postal_code"), user.get("city")] if x),
                 user.get("phone") and f"Tel.: {user['phone']}", user.get("email")]
    head = Table([[
        [Paragraph(f'<font color="#FFFFFF" size="16"><b>{escape(biz)}</b></font>', S["b"]),
         Spacer(1, 3),
         Paragraph('<font color="#DDF2E9" size="8.5">' + "<br/>".join(escape(x) for x in biz_lines if x) + "</font>", S["b"])],
        [Paragraph('<font color="#DDF2E9" size="8.5">PRESUPUESTO</font>', S["r"]),
         Paragraph(f'<font color="#FFFFFF" size="15"><b>{escape(b["number"])}</b></font>', S["r"]),
         Spacer(1, 3),
         Paragraph(f'<font color="#DDF2E9" size="8.5">Fecha: {fmt_date(b["issue_date"])}<br/>'
                   f'Válido hasta: {fmt_date(b["valid_until"])}</font>', S["r"])],
    ]], colWidths=[W * 0.6, W * 0.4])
    head.setStyle(TableStyle([("BACKGROUND", (0, 0), (-1, -1), DARK), ("VALIGN", (0, 0), (-1, -1), "TOP"),
                              ("LEFTPADDING", (0, 0), (-1, -1), 12), ("RIGHTPADDING", (0, 0), (-1, -1), 12),
                              ("TOPPADDING", (0, 0), (-1, -1), 12), ("BOTTOMPADDING", (0, 0), (-1, -1), 12)]))
    story += [head, Spacer(1, 10)]

    c = client or {"name": b.get("client_name", "")}
    cl = [c.get("nif") and f"NIF/CIF: {c['nif']}", c.get("address"), c.get("phone") and f"Tel.: {c['phone']}", c.get("email")]
    cbox = Table([[[P("CLIENTE", "m"), P(c.get("name", ""), "bold")] + [P(x) for x in cl if x],
                   [P("CONCEPTO", "m"), P(b["title"], "bold"), P(b.get("description", ""))]]],
                 colWidths=[W * 0.42, W * 0.58])
    cbox.setStyle(TableStyle([("BACKGROUND", (0, 0), (-1, -1), GRAY), ("VALIGN", (0, 0), (-1, -1), "TOP"),
                              ("LEFTPADDING", (0, 0), (-1, -1), 10), ("TOPPADDING", (0, 0), (-1, -1), 8),
                              ("BOTTOMPADDING", (0, 0), (-1, -1), 8), ("LINEAFTER", (0, 0), (0, 0), 0.5, colors.white)]))
    story += [cbox, Spacer(1, 12)]

    rows = [[P("Descripción", "bold"), P("Cant.", "bold"), P("Ud.", "bold"), P("Precio", "bold"), P("Importe", "bold")]]
    for m in b.get("materials", []):
        rows.append([P(m["description"]), P(f"{m['quantity']:g}".replace(".", ",")), P(m.get("unit", "ud")),
                     P(eur(m["unit_price"]), "r"), P(eur(m["quantity"] * m["unit_price"]), "r")])
    if b.get("labor_hours"):
        rows.append([P("Mano de obra"), P(f"{b['labor_hours']:g}".replace(".", ",")), P("h"),
                     P(eur(b["labor_rate"]), "r"), P(eur(b["labor_hours"] * b["labor_rate"]), "r")])
    for a in b.get("additional_costs", []):
        rows.append([P(a["description"]), P("1"), P("ud"), P(eur(a["amount"]), "r"), P(eur(a["amount"]), "r")])
    if len(rows) == 1:
        rows.append([P("Sin partidas"), P(""), P(""), P(""), P("")])
    t = Table(rows, colWidths=[W * 0.46, W * 0.1, W * 0.08, W * 0.17, W * 0.19], repeatRows=1)
    t.setStyle(TableStyle([("BACKGROUND", (0, 0), (-1, 0), LIGHT), ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                           ("LINEBELOW", (0, 1), (-1, -1), 0.4, colors.HexColor("#E2E8E6")),
                           ("TOPPADDING", (0, 0), (-1, -1), 6), ("BOTTOMPADDING", (0, 0), (-1, -1), 6)]))
    story += [t, Spacer(1, 10)]

    tt = b["totals"]
    trows = [["Subtotal", eur(tt["subtotal"])]]
    if tt["discount_amount"]:
        trows.append([f"Descuento ({b['discount_percent']:g}%)".replace(".", ","), "-" + eur(tt["discount_amount"])])
    trows += [["Base imponible", eur(tt["taxable_base"])],
              [f"IVA ({b['vat_percent']:g}%)".replace(".", ","), eur(tt["vat_amount"])],
              ["TOTAL", eur(tt["total"])]]
    n = len(trows) - 1
    cells = [[P(k), P(v, "r")] for k, v in trows[:n]]
    cells.append([Paragraph('<font color="#FFFFFF"><b>TOTAL</b></font>', S["b"]),
                  Paragraph(f'<font color="#FFFFFF" size="12"><b>{eur(tt["total"])}</b></font>', S["r"])])
    tot = Table(cells, colWidths=[W * 0.22, W * 0.2], hAlign="RIGHT")
    tot.setStyle(TableStyle([("BACKGROUND", (0, n), (-1, n), PRIMARY),
                             ("TOPPADDING", (0, 0), (-1, -1), 5), ("BOTTOMPADDING", (0, 0), (-1, -1), 5)]))
    story += [tot, Spacer(1, 14)]

    if b.get("notes"):
        story += [P("Observaciones", "h2"), P(b["notes"]), Spacer(1, 8)]
    cond = (f"Presupuesto válido hasta el {fmt_date(b['valid_until'])}. Precios en euros. "
            "Cualquier trabajo no incluido se presupuestará aparte.")
    if user.get("iban"):
        cond += f" Forma de pago: transferencia a {user['iban']}."
    story += [P("Condiciones", "h2"), P(cond, "m"), Spacer(1, 18),
              P("Conforme del cliente (firma y fecha): ______________________________", "m"),
              Spacer(1, 10),
              P("Sus datos se tratan conforme al RGPD (UE) 2016/679 únicamente para la gestión de este presupuesto.", "m")]
    doc.build(story)
    return buf.getvalue()
