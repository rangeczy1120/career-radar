#!/usr/bin/env python3
# F-05 Word 渲染验收（v3）：逐页检查渲染结果，UTF-8 报告
# - 空白页检测
# - 行内重叠检测（忽略标点字符的侧边距假阳性）
# - 章节顺序（按文档流内出现位置）
import json
import os
import re
import pymupdf

OUT = r'C:\Users\31536\Desktop\f05-word-layout'
HEADINGS = ['教育背景', '实习经历', '项目经历', '比赛经历', '学工／校园活动', '技能与证书', '其他信息']
PUNCT = set('·•●▪▸◆：:；;，,。.、|｜（）()《》')


def visual_lines(page):
    ws = page.get_text('words')
    lines = []
    for w in ws:
        placed = False
        for line in lines:
            if line[0][1] <= w[1] <= line[0][3] or w[1] <= line[0][3] <= w[3]:
                line.append(w)
                placed = True
                break
        if not placed:
            lines.append([w])
    return [sorted(line, key=lambda w: w[0]) for line in lines]


def check_pdf(name):
    doc = pymupdf.open(os.path.join(OUT, name))
    pages, problems = [], []
    for pno, page in enumerate(doc):
        ws = page.get_text('words')
        lines = visual_lines(page)
        overlaps = []
        for line in lines:
            for i in range(len(line) - 1):
                a, b = line[i], line[i + 1]
                if a[4] in PUNCT or b[4] in PUNCT:
                    continue
                if b[0] < a[2] - 1.5 and (b[0] - a[0]) > 2:
                    overlaps.append((a[4], b[4]))
        pages.append({'page': pno + 1, 'words': len(ws), 'overlaps': overlaps[:4]})
        if not ws:
            problems.append(f'{name} p{pno+1}: 空白页')
        if overlaps:
            problems.append(f'{name} p{pno+1}: 行内重叠 {overlaps[:4]}')
    if name.startswith('export'):
        all_text = ' '.join(w[4] for pg in doc for w in pg.get_text('words'))
        positions = []
        for h in HEADINGS:
            for m in re.finditer(re.escape(h), all_text):
                positions.append((m.start(), h))
        found = [h for _, h in sorted(positions)]
        ranks = [HEADINGS.index(h) for h in found]
        if ranks != sorted(ranks) or len(set(found)) != len(found):
            problems.append(f'{name}: 章节顺序 {found}')
        if '一、' in all_text or '二、' in all_text or '三、' in all_text:
            problems.append(f'{name}: 编号前缀残留')
    doc.close()
    return pages, problems


report, all_problems = [], []
for name in sorted(os.listdir(OUT)):
    if not name.endswith('.pdf') or not (name.startswith('original') or name.startswith('export')):
        continue
    pages, problems = check_pdf(name)
    report.append((name, pages))
    all_problems += problems

with open(os.path.join(OUT, 'render-report.json'), 'w', encoding='utf-8') as f:
    json.dump([(n, p) for n, p in report], f, ensure_ascii=False, indent=1)
with open(os.path.join(OUT, 'render-problems.txt'), 'w', encoding='utf-8') as f:
    f.write('\n'.join(all_problems) if all_problems else 'NONE')
print('problems:', len(all_problems))
for p in all_problems:
    print(p)
