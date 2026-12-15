
from pathlib import Path
import json
import re
import zipfile
import posixpath
import xml.etree.ElementTree as ET

from openpyxl import load_workbook

ROOT = Path(__file__).resolve().parent
IMAGE_DIR = ROOT / "assets" / "images"
DATA_DIR = ROOT / "data"
OUTPUT_JSON = DATA_DIR / "artworks.json"

NS = {
    "xdr": "http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing",
    "a": "http://schemas.openxmlformats.org/drawingml/2006/main",
}


def main():
    excel_files = [
        p for p in ROOT.glob("*.xlsx")
        if not p.name.startswith("~$")
    ]

    if len(excel_files) != 1:
        print("ОШИБКА: в папке должен быть один Excel-файл .xlsx.")
        input("Enter для выхода...")
        return

    excel_path = excel_files[0]
    print("Файл:", excel_path.name)

    workbook = load_workbook(excel_path, data_only=True)

    worksheet = next(
        (ws for ws in workbook.worksheets
         if ws.title == "Произведения 1–302"),
        workbook.worksheets[0]
    )

    print("Лист:", worksheet.title)

    IMAGE_DIR.mkdir(parents=True, exist_ok=True)
    DATA_DIR.mkdir(parents=True, exist_ok=True)

    # Читаем привязки фотографий непосредственно из Excel
    images_by_row = {}

    with zipfile.ZipFile(excel_path) as archive:
        drawing_files = [
            name for name in archive.namelist()
            if re.fullmatch(r"xl/drawings/drawing\d+\.xml", name)
        ]

        for drawing_path in drawing_files:
            rels_path = (
                posixpath.dirname(drawing_path)
                + "/_rels/"
                + posixpath.basename(drawing_path)
                + ".rels"
            )

            if rels_path not in archive.namelist():
                continue

            rels_root = ET.fromstring(archive.read(rels_path))

            relationships = {
                rel.attrib["Id"]: posixpath.normpath(
                    posixpath.join(
                        posixpath.dirname(drawing_path),
                        rel.attrib["Target"].lstrip("/")
                    )
                )
                for rel in rels_root
            }

            drawing_root = ET.fromstring(archive.read(drawing_path))

            for anchor in drawing_root:
                row_element = anchor.find("xdr:from/xdr:row", NS)

                if row_element is None:
                    continue

                excel_row = int(row_element.text) + 1

                blip = anchor.find(".//a:blip", NS)

                if blip is None:
                    continue

                rel_id = blip.attrib.get(
                    "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}embed"
                )

                image_file = relationships.get(rel_id)

                if image_file:
                    images_by_row.setdefault(excel_row, []).append(image_file)

        artworks = []
        saved_images = 0

        for row_index, row in enumerate(
            worksheet.iter_rows(values_only=True), start=1
        ):
            values = [
                str(value).strip()
                for value in row
                if value is not None and str(value).strip()
            ]

            if len(values) < 2:
                continue

            number = values[0]

            if not re.search(r"\d", number):
                continue

            info = "\n".join(values[1:])
            image_path = None

            row_images = images_by_row.get(row_index, [])

            if row_images:
                source_path = row_images[0]

                if source_path in archive.namelist():
                    extension = Path(source_path).suffix or ".jpg"
                    safe_number = re.sub(
                        r"[^0-9A-Za-zА-Яа-я_-]", "_", number
                    )

                    filename = f"{safe_number}_row{row_index}{extension}"
                    destination = IMAGE_DIR / filename

                    destination.write_bytes(archive.read(source_path))

                    image_path = f"assets/images/{filename}"
                    saved_images += 1

            artworks.append({
                "number": number,
                "info": info,
                "image": image_path
            })

    OUTPUT_JSON.write_text(
        json.dumps(artworks, ensure_ascii=False, indent=2),
        encoding="utf-8"
    )

    print("\nГОТОВО!")
    print("Произведений:", len(artworks))
    print("Привязок фотографий:", len(images_by_row))
    print("Сохранено фотографий:", saved_images)
    print("JSON:", OUTPUT_JSON)
    print("Фото:", IMAGE_DIR)

    if len(artworks) != 302 or saved_images != len(artworks):
        print("\nВНИМАНИЕ: есть расхождения, проверим их отдельно.")
    else:
        print("\nВсе 302 произведения и фотографии импортированы!")

    input("\nНажми Enter для выхода...")


if __name__ == "__main__":
    main()