"""koharu.mjs export が書いた JSON を、Googleスプレッドシートに取り込みやすい xlsx にする。

使い方: python3 to_xlsx.py drafts.json drafts.xlsx
"""
import json
import sys

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.worksheet.datavalidation import DataValidation

WIDTHS = {"本文": 60, "チェック詳細": 30, "カード": 30, "テーマ": 22, "確認メモ": 30}


def main(src: str, dst: str) -> None:
    with open(src, encoding="utf-8") as f:
        data = json.load(f)
    cols, rows = data["columns"], data["rows"]

    wb = Workbook()
    ws = wb.active
    ws.title = "下書き"
    ws.append(cols)
    for r in rows:
        ws.append([r.get(c, "") for c in cols])

    header_fill = PatternFill("solid", fgColor="F3E8EE")
    for cell in ws[1]:
        cell.font = Font(bold=True)
        cell.fill = header_fill
    for i, c in enumerate(cols, start=1):
        letter = ws.cell(row=1, column=i).column_letter
        ws.column_dimensions[letter].width = WIDTHS.get(c, 12)
    for row in ws.iter_rows(min_row=2):
        for cell in row:
            cell.alignment = Alignment(wrap_text=True, vertical="top")
    ws.freeze_panes = "A2"

    # 確認ステータスはプルダウン（人が確認してから投稿する運用）
    status_col = ws.cell(row=1, column=cols.index("確認ステータス") + 1).column_letter
    dv = DataValidation(type="list", formula1='"未確認,OK,要修正,投稿済み"', allow_blank=False)
    ws.add_data_validation(dv)
    dv.add(f"{status_col}2:{status_col}{len(rows) + 1}")

    wb.save(dst)
    print(f"→ {dst}")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
