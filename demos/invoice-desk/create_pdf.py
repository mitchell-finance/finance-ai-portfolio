"""Create uncompressed, single-page fictional fixtures with a fixed text layout."""
from pathlib import Path

def fixture(ref, quantity, bank):
    lines = ["MILL YARD SUPPLIES   /   SAMPLE INVOICE", f"Invoice {ref}",
             "Supplier MY7", "Order PO-804", "Item BRACKET", f"Units {quantity}",
             "Unit GBP 45.00", f"Total GBP {45*quantity}.00", f"Bank {bank}",
             "Fictional records. VAT excluded from this exercise."]
    stream = "BT /F1 14 Tf 55 720 Td 32 TL\n" + "".join(f"({line}) Tj T*\n" for line in lines) + "ET\n"
    objects = ["<< /Type /Catalog /Pages 2 0 R >>",
               "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
               "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
               "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
               f"<< /Length {len(stream)} >>\nstream\n{stream}endstream"]
    pdf = "%PDF-1.4\n"
    offsets = []
    for i, obj in enumerate(objects, 1):
        offsets.append(len(pdf))
        pdf += f"{i} 0 obj\n{obj}\nendobj\n"
    start = len(pdf)
    pdf += "xref\n0 6\n0000000000 65535 f \n"
    pdf += "".join(f"{offset:010d} 00000 n \n" for offset in offsets)
    return (pdf + f"trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n{start}\n%%EOF\n").encode("ascii")

if __name__ == "__main__":
    for ref, units, bank in [("INV-71", 10, "A"), ("INV-72", 12, "A"),
                              ("INV-73", 10, "B"), ("INV-70", 10, "A")]:
        Path(__file__).with_name(ref + ".pdf").write_bytes(fixture(ref, units, bank))
