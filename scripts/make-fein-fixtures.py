"""Generates fictitious FEIN PDFs for the e2e tests (e2e/files/fein-*.pdf).

Every lender and figure is invented: each document says so in its first line.
Run: python3 scripts/make-fein-fixtures.py
"""
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "e2e" / "files"
NOTICE = "DOCUMENTO DE PRUEBA - ENTIDAD Y DATOS INVENTADOS"

CASES = {
    # Fixed rate, simple wording, two bonuses.
    "fein-sample": [[
        "FICHA EUROPEA DE INFORMACIÓN NORMALIZADA (FEIN)", NOTICE,
        "Prestamista: Banco Ficticio.",
        "Precio de compraventa: 300.000,00 euros.",
        "Importe del préstamo: 240.000,00 euros.",
        "Duración del préstamo: 360 meses.",
        "Tipo de interés fijo.",
        "TIN: 2,45 %. TAE: 2,71 %.",
        "Comisión de apertura: 0,50 %.",
        "Bonificación por domiciliar la nómina: 0,30 %.",
        "Bonificación por contratar seguro de vida: 0,25 %.",
    ]],
    # Variable rate with the official template wording, commission in euros and six linked products with costs.
    "fein-variable-productos": [[
        "FICHA EUROPEA DE INFORMACIÓN NORMALIZADA (FEIN)", NOTICE,
        "1. Prestamista. Entidad prestamista: Caja Inventada.",
        "3. Principales características del préstamo.",
        "Importe y moneda del préstamo que se concede: 180.000,00 euros.",
        "Duración del préstamo: 25 años.",
        "Valor estimado del inmueble: 225.000,00 euros.",
        "4. Tipo de interés y otros costes.",
        "Clase de tipo de interés aplicable: variable.",
        "Euríbor a 12 meses vigente: 2,45 %. Diferencial: 0,79 %.",
        "TAE variable: 3,38 %.",
        "Comisión de apertura: 1.800,00 euros.",
    ], [
        "5. Bonificaciones por productos vinculados.",
        "Domiciliación de la nómina: bonificación de 0,20 %.",
        "Seguro de hogar con la entidad: bonificación de 0,15 %, prima anual de 280,00 euros.",
        "Seguro de vida con la entidad: bonificación de 0,25 %, prima anual de 410,00 euros.",
        "Tarjeta de crédito con uso mínimo: bonificación de 0,05 %.",
        "Plan de pensiones: bonificación de 0,10 %, aportación anual de 600,00 euros.",
        "Alarma: bonificación de 0,05 %, cuota anual de 180,00 euros.",
    ]],
    # Mixed rate; life insurance paid upfront that cuts the rate only for its first years.
    "fein-mixta-prima-unica": [[
        "FICHA EUROPEA DE INFORMACIÓN NORMALIZADA (FEIN)", NOTICE,
        "Prestamista: Banco de Pruebas.",
        "Precio de adquisición: 320.000,00 euros.",
        "Importe del préstamo: 256.000,00 euros.",
        "Plazo: 30 años.",
        "Tipo de interés mixto: durante los 10 primeros años TIN 2,10 %;",
        "después Euríbor a 12 meses más un diferencial de 0,65 %. Euríbor vigente 2,45 %.",
        "TAE variable: 2,92 %.",
        "Sin comisión de apertura: 0,00 %.",
        "Seguro de vida de prima única: bonificación de 0,30 % durante 6 años, prima única de 3.200,00 euros.",
        "Domiciliación de la nómina: bonificación de 0,25 %.",
    ]],
    # Scanned document: no text layer at all.
    "fein-escaneada": None,
}


def pdf(pages: list[list[str]] | None) -> bytes:
    objs: list[bytes] = [b"<< /Type /Catalog /Pages 2 0 R >>"]
    page_ids, contents = [], []
    for lines in pages or [[]]:
        if lines:
            body = "\n".join("(%s) '" % l.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)") for l in lines)
            stream = ("BT /F1 10 Tf 40 800 Td 15 TL\n%s\nET" % body).encode("cp1252")
        else:  # a grey box standing in for a scanned image
            stream = b"0.8 g 40 300 515 500 re f"
        contents.append(stream)
    n = len(contents)
    font_id = 3 + 2 * n
    kids = " ".join(f"{3 + 2 * i} 0 R" for i in range(n))
    objs.append(f"<< /Type /Pages /Kids [{kids}] /Count {n} >>".encode())
    for i, stream in enumerate(contents):
        page_id, content_id = 3 + 2 * i, 4 + 2 * i
        objs.append(f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents {content_id} 0 R /Resources << /Font << /F1 {font_id} 0 R >> >> >>".encode())
        objs.append(b"<< /Length %d >>\nstream\n" % len(stream) + stream + b"\nendstream")
    objs.append(b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>")
    out, offsets = b"%PDF-1.4\n", []
    for i, o in enumerate(objs, 1):
        offsets.append(len(out))
        out += b"%d 0 obj\n" % i + o + b"\nendobj\n"
    xref = len(out)
    out += b"xref\n0 %d\n0000000000 65535 f \n" % (len(objs) + 1) + b"".join(b"%010d 00000 n \n" % o for o in offsets)
    out += b"trailer\n<< /Size %d /Root 1 0 R >>\nstartxref\n%d\n%%%%EOF\n" % (len(objs) + 1, xref)
    return out


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    for name, pages in CASES.items():
        (OUT / f"{name}.pdf").write_bytes(pdf(pages))
        print(f"{name}.pdf")
