# -*- coding: utf-8 -*-
"""Build a realistic personal archive case folder out of the original training docs."""
import argparse, json, os, re, shutil, subprocess, sys, tempfile, zipfile

BASE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(BASE, 'tools', 'title-case-data')
OUT  = os.path.join(BASE, '林致远_职称申报材料')
TMP  = os.path.join(tempfile.gettempdir(), 'zcpg-gen')
ZIP  = os.path.join(BASE, 'public', 'downloads', 'linzhiyuan-title-evaluation-materials.zip')

# ---------------------------------------------------------------- source data
_cache = {}
def doc(name):
    if name not in _cache:
        path = os.path.join(DATA, name + '.json')
        if not os.path.exists(path):
            sys.exit('缺少源数据文件：%s\n请确认 %s 目录完整。' % (path, DATA))
        with open(path, encoding='utf-8') as f:
            _cache[name] = json.load(f)
    return _cache[name]

def tbl(name, idx):
    for b in doc(name)['blocks']:
        if b['type'] == 'table' and b['index'] == idx:
            return {clean(r[0]): clean(r[1]) for r in b['grid'][1:]}
    raise KeyError('%s T%d' % (name, idx))

def vals(name, idx):
    """field order preserved"""
    for b in doc(name)['blocks']:
        if b['type'] == 'table' and b['index'] == idx:
            return [(clean(r[0]), clean(r[1])) for r in b['grid'][1:]]
    raise KeyError('%s T%d' % (name, idx))

D01 = '01_申报与个人信息_林致远_虚构'
D02 = '02_教育与工作经历_林致远_虚构'
D03 = '03_教学工作_林致远_虚构'
D04 = '04_科研与成果_林致远_虚构'
D05 = '05_代表性成果与荣誉_林致远_虚构'
D06 = '06_考核、继续教育与指导培养_林致远_虚构'
D07 = '07_社会服务与推荐_林致远_虚构'
D08 = '08_综合总结_林致远_虚构'
D09 = '09_承诺与提交_林致远_虚构'
DOC_NAMES = [D01, D02, D03, D04, D05, D06, D07, D08, D09]

# ------------------------------------------------------- make text case-clean
MARKERS = [
    '（纯虚构，仅用于格式演示）', '（示例域名）', '（示例地址）', '（虚构地址）',
    '（虚构数据库模拟值，统计至 2026-11-30）', '（虚构论文）', '（虚构期刊）',
    '（模拟收录）', '（模拟记录）', '（毕业设计指导教师，虚构）', '（均虚构）', '（虚构）',
]
PHRASES = [
    ('模拟身份证号', '身份证号'),
    ('模拟手机号', '手机号'),
    ('培训证书编号', '证书编号'),
    ('12 个虚构培训项目', '12 个试点培训项目'),
    ('多所虚构合作院校', '多所合作院校'),
    ('6 所虚构合作院校和 3 家虚构企业', '6 所合作院校和 3 家企业'),
    ('6 所虚构合作院校和企业工程团队', '6 所合作院校和企业工程团队'),
    ('6 所虚构合作院校试用于 14 个班级', '6 所合作院校试用于 14 个班级'),
    ('6 所虚构合作院校', '6 所合作院校'),
    ('4 所虚构高校', '4 所高校'),
    ('6 所合作院校出具模拟应用证明', '6 所合作院校出具应用证明'),
    ('团队发布模拟模型卡', '团队发布模型卡'),
    ('全部模拟材料逻辑和贡献关系', '全部申报材料逻辑和贡献关系'),
    ('材料均为虚构培训数据', '材料均与原始证明一致'),
    # 与教学工作量台账口径对齐（计划 248 学时 / 实际 250 学时，其中实践 82 学时）
    ('累计完成计划内教学 250 学时，另完成实践指导 82 学时',
     '累计完成计划内教学 248 学时、实际完成 250 学时，其中实践指导 82 学时'),
]

def clean(s):
    if not isinstance(s, str):
        return s
    s = re.sub(r'（[^（）]*虚构[^（）]*）', '', s)
    s = re.sub(r'（[^（）]*示例[^（）]*）', '', s)
    for m in MARKERS:
        s = s.replace(m, '')
    for a, b in PHRASES:
        s = s.replace(a, b)
    return s.strip()

# ------------------------------------------------------------------- plumbing
def run(args, allow_fail=False):
    r = subprocess.run(['officecli'] + [str(a) for a in args], capture_output=True, text=True)
    if r.returncode != 0 and not allow_fail:
        print('FAILED:', ' '.join(map(str, args)))
        print((r.stdout + r.stderr)[-1200:])
        sys.exit(1)
    out = r.stdout + r.stderr
    if 'failed' in out or 'WARNING' in out:
        for line in out.splitlines():
            if 'failed' in line or 'WARNING' in line:
                print('   ~', line.strip()[:160])
    return out

def fresh(path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    if os.path.exists(path):
        os.remove(path)

def write_lines(path, lines):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8') as f:
        f.write('\n'.join(lines) + '\n')
    print('  txt  ', os.path.relpath(path, OUT))

def write_csv(path, rows):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8-sig', newline='') as f:
        for r in rows:
            f.write(','.join('"%s"' % str(c).replace('"', '""') for c in r) + '\r\n')
    print('  csv  ', os.path.relpath(path, OUT))

def span(a, b):
    """'2013-07-01 至今' / '2013-07-01 至 2021-12-31'"""
    return '%s 至今' % a if b in ('至今', '今', '') else '%s 至 %s' % (a, b)

def span_cell(a, b):
    """表格里的起止时间：'至'后强制换行，避免日期被断成两半"""
    return '%s 至今' % a if b in ('至今', '今', '') else '%s 至\v%s' % (a, b)

def fix_span(s):
    """我在格式串里统一处理'至 至今'这类重复写法。"""
    return s.replace(' 至 至今', ' 至今')

def as_pdf(docx_path):
    """把 docx 转成同目录 pdf 后删掉 docx（模拟单位发来的 PDF 版）。"""
    folder = os.path.dirname(docx_path)
    r = subprocess.run(['soffice', '--headless', '--convert-to', 'pdf', '--outdir', folder, docx_path],
                       capture_output=True, text=True)
    pdf = os.path.splitext(docx_path)[0] + '.pdf'
    if not os.path.exists(pdf):
        print((r.stdout + r.stderr)[-800:])
        sys.exit('pdf conversion failed: ' + docx_path)
    os.remove(docx_path)
    print('  pdf  ', os.path.relpath(pdf, OUT))

# ------------------------------------------------------------------- xlsx
HDR_FILL, HDR_FG = '1F4E79', 'FFFFFF'
NOTE_FILL = 'DDEBF7'

def tsv(path, rows):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8') as f:
        for r in rows:
            f.write('\t'.join(str(c).replace('\t', ' ').replace('\n', ' ') for c in r) + '\n')

def vlen(s):
    return sum(2 if ord(c) > 0x2E80 else 1 for c in s)

def pad(s, width):
    """按显示宽度补空格（中日韩字符按 2 列计）"""
    return s + ' ' * max(2, width - vlen(s))

def width_for(cells, lo=10, hi=38):
    lens = [vlen(c) for c in cells if c]
    short = [l for l in lens if l <= 44] or [10]
    w = max(lo, min(hi, max(short) + 2))
    if any(re.fullmatch(r'\d{4}-\d{2}-\d{2}', c.strip()) for c in cells if c):
        w = max(w, 14)
    return w

def build_xlsx(path, sheets, meta_title):
    """sheets: [{'name':..,'rows':[[..]],'kind':'table'|'form'|'note','widths':{col:width},'sum':[cols]}]"""
    fresh(path)
    run(['create', path])
    for s in sheets:
        run(['add', path, '/', '--type', 'sheet', '--prop', 'name=' + s['name']])
    run(['remove', path, '/Sheet1'], allow_fail=True)
    for s in sheets:
        src = os.path.join(TMP, re.sub(r'[^\w\u4e00-\u9fff]', '_', os.path.basename(path)) + '_' + s['name'] + '.tsv')
        tsv(src, s['rows'])
        args = ['import', path, '/' + s['name'], src, '--format', 'tsv']
        if s.get('header'):
            args.append('--header')
        run(args)
    for s in sheets:
        p = '/' + s['name']
        ncol = max(len(r) for r in s['rows'])
        last = chr(ord('A') + ncol - 1)
        widths = s.get('widths') or {}
        wlist = []
        for i in range(ncol):
            col = chr(ord('A') + i)
            if col in widths:
                w = widths[col]
            else:
                w = width_for([r[i] if i < len(r) else '' for r in s['rows']],
                              24 if i == 0 and s.get('kind') == 'form' else 10, 60 if s.get('kind') == 'note' else 38)
            if any(re.match(r'^\d{4}-\d{2}-\d{2}$', (r[i] if i < len(r) else '').strip())
                   for r in s['rows'][1:]):
                w = max(w, 14)              # yyyy-mm-dd needs >= 13.6 char widths
            wlist.append(w)
            run(['set', path, '%s/col[%s]' % (p, col), '--prop', 'width=%d' % w])
        if s.get('header'):
            run(['set', path, '%s/A1:%s1' % (p, last), '--prop', 'bold=true',
                 '--prop', 'fill=' + HDR_FILL, '--prop', 'font.color=' + HDR_FG,
                 '--prop', 'size=10pt', '--prop', 'halign=center', '--prop', 'valign=center',
                 '--prop', 'wrap=true'])
            def hlines(i):
                txt = s['rows'][0][i] if i < len(s['rows'][0]) else ''
                per = max(1, wlist[i] - 1)
                return max(1, -(-vlen(txt) // per))
            lines = max(hlines(i) for i in range(ncol))
            run(['set', path, '%s/row[1]' % p, '--prop', 'height=%d' % max(24, 15 * lines + 12)])
            if len(s['rows']) > 1:
                run(['set', path, '%s/A2:%s%d' % (p, last, len(s['rows'])),
                     '--prop', 'wrap=true', '--prop', 'valign=top'])
        if s.get('kind') == 'form':
            run(['set', path, '%s/A1:B%d' % (p, len(s['rows'])), '--prop', 'wrap=true', '--prop', 'valign=top'])
            run(['set', path, '%s/A1:A%d' % (p, len(s['rows'])), '--prop', 'bold=true'])
        if s.get('kind') == 'note':
            run(['set', path, '%s/A1:%s%d' % (p, last, len(s['rows']))], allow_fail=True)
        for row in s.get('notes', []):
            run(['set', path, '%s/A%d:%s%d' % (p, row, last, row),
                 '--prop', 'fill=' + NOTE_FILL, '--prop', 'bold=true'])
        if s.get('header'):
            run(['set', path, p, '--prop', 'freeze=A2'], allow_fail=True)
            if s.get('kind') == 'table' and len(s['rows']) > 1:
                run(['set', path, p, '--prop', 'autoFilter=A1:%s%d' % (last, len(s['rows']))],
                    allow_fail=True)
        for f in s.get('formulas', []):
            cell, formula = f
            run(['set', path, '%s/%s' % (p, cell), '--prop', 'formula=' + formula])
    run(['set', path, '/', '--prop', 'title=' + meta_title])
    run(['set', path, '/', '--prop', 'author=林致远'])
    run(['close', path], allow_fail=True)
    print('  xlsx ', os.path.relpath(path, OUT))

# ------------------------------------------------------------------- docx
def build_docx(path, blocks, font='宋体', indent=False, title=None, footer=False):
    """blocks: ('title'|'h1'|'h2'|'p'|'b'|'blank'|'table'|'right'|'center', payload)"""
    fresh(path)
    run(['create', path])
    cmds = [{"command": "set", "path": "/styles/Normal", "props": {"font": font, "size": "11pt"}}]
    tbl_n = 0
    for kind, payload in blocks:
        if kind == 'table':
            header, rows = payload[0], payload[1]
            widths = payload[2] if len(payload) > 2 else None
            tbl_n += 1
            ncol = len(header)
            tprops = {"rows": str(len(rows) + 1), "cols": str(ncol),
                      "style": "light1", "width": "100%", "layout": "fixed"}
            if widths:
                tprops["colWidths"] = ','.join(str(w) for w in widths)
            cmds.append({"command": "add", "parent": "/body", "type": "table",
                         "props": tprops})
            props = {"c%d" % (i + 1): header[i] for i in range(ncol)}
            cmds.append({"command": "set", "path": "/body/tbl[%d]/tr[1]" % tbl_n, "props": props})
            for c in range(ncol):
                cmds.append({"command": "set", "path": "/body/tbl[%d]/tr[1]/tc[%d]" % (tbl_n, c + 1),
                             "props": {"bold": "true", "fill": NOTE_FILL, "size": "10pt"}})
            for ri, row in enumerate(rows, start=2):
                props = {"c%d" % (i + 1): (row[i] if i < len(row) else '') for i in range(ncol)}
                cmds.append({"command": "set", "path": "/body/tbl[%d]/tr[%d]" % (tbl_n, ri), "props": props})
            continue
        if kind == 'blank':
            cmds.append({"command": "add", "parent": "/body", "type": "paragraph",
                         "props": {"text": "", "size": "6pt"}})
            continue
        style = {'title': 'Title', 'h1': 'Heading1', 'h2': 'Heading2'}.get(kind)
        props = {"text": fix_span(payload) if isinstance(payload, str) else payload}
        if style:
            props["style"] = style
            props["font"] = '黑体'          # 标题与各级小标题统一用黑体，避免中文字体回退
        if kind == 'p':
            props['size'] = '11pt'
            props['lineSpacing'] = '1.35x'
            props['spaceAfter'] = '6pt'
            if indent:
                props['firstLineChars'] = 200
        if kind == 'b':
            props['listStyle'] = 'bullet'
            props['size'] = '11pt'
            props['spaceAfter'] = '3pt'
        if kind == 'right':
            props['alignment'] = 'right'
        if kind == 'center':
            props['alignment'] = 'center'
        cmds.append({"command": "add", "parent": "/body", "type": "paragraph", "props": props})
    cmds.append({"command": "set", "path": "/",
                 "props": {"title": title or os.path.splitext(os.path.basename(path))[0],
                           "author": '林致远'}})
    if footer:
        cmds.append({"command": "add", "parent": "/", "type": "footer",
                     "props": {"field": "page", "align": "center", "size": "9pt", "font": font}})
    script = os.path.join(TMP, re.sub(r'[^\w\u4e00-\u9fff]', '_', os.path.basename(path)) + '.json')
    os.makedirs(TMP, exist_ok=True)
    with open(script, 'w', encoding='utf-8') as f:
        json.dump(cmds, f, ensure_ascii=False)
    run(['batch', path, '--input', script])
    run(['close', path], allow_fail=True)
    print('  docx ', os.path.relpath(path, OUT))

def T(*rows):
    """helper: first row is header"""
    return (list(rows[0]), [list(r) for r in rows[1:]])

def TW(widths, *rows):
    """同 T()，另带每列宽度（twips），避免日期在表格里被断行断开"""
    return (list(rows[0]), [list(r) for r in rows[1:]], list(widths))


# ==================================================== 00 申报通知与政策
def notice_files():
    p00 = os.path.join(OUT, '00_申报通知与政策')
    lines = [
        '华川理工大学 2026 年度专业技术职务评审申报通知（摘录）',
        '文号：华川理工人〔2026〕38 号　　发文时间：2026-11-20',
        '（本人从学校办公平台下载后摘录，仅供个人申报使用）',
        '=' * 58,
        '',
        '一、申报范围与时间安排',
        '  1. 本次评审受理高校教师、实验技术、教育管理等系列专业技术职务申报。',
        '  2. 个人网上填报：2026-11-25 至 2026-12-05。',
        '  3. 材料报送截止：2026-12-15 17:00，逾期不再受理。',
        '  4. 学院推荐与公示：2026-12-16 至 2026-12-22。',
        '  5. 学校评审会：2027 年 1 月上旬，具体时间另行通知。',
        '',
        '二、申报条件（高校教师系列）',
        '  1. 正常申报教授：担任副教授职务满 5 年，且任现职以来年度考核均为合格及以上等次。',
        '  2. 破格申报教授：具备下列条件之一的，可不受任职年限限制：',
        '     （1）主持国家级科研项目 1 项以上，且任现职以来年度考核均合格；',
        '     （2）获省部级教学或科研成果一等奖（本人排名前 3）1 项以上；',
        '     （3）主持省级一流课程建设并通过验收，教学改革成效经学校认定。',
        '  3. 申报人任现职以来须完成年度继续教育学时要求。',
        '',
        '三、材料报送要求',
        '  1. 申报人须提供能够证明本人学历学位、任职年限、教学工作、科研业绩、年度考核、',
        '     继续教育、社会服务及专家推荐等情况的原始材料及电子版。',
        '  2. 材料须真实、完整、可核验，涉及合作成果的应如实标明本人排名与角色。',
        '  3. 电子材料按类别存放于同一文件夹内一并提交，文件格式可为 Word、Excel、',
        '     PDF、TXT、CSV 等；文件命名应能够反映材料内容。',
        '  4. 涉及个人身份、联系方式的信息仅用于本次评审，评审结束后按规定处理。',
        '',
        '四、其他事项',
        '  1. 评审费按规定缴纳，缴费凭证随材料一并归档。',
        '  2. 申报人对材料真实性负责，提供虚假材料的按规定取消申报资格并追究责任。',
        '',
        '五、咨询方式',
        '  人事处师资科　电话：028-8880 0000　办公地点：行政楼 A 座 305',
    ]
    write_lines(os.path.join(p00, '2026年度职称评审申报通知（摘录）.txt'), lines)


# ============================================================ 01 基本信息
def basic_files():
    p01 = os.path.join(OUT, '01_基本信息')

    # --- 基本信息登记表.xlsx (人事系统导出) ---
    info_order = ['姓名', '性别', '出生日期', '政治面貌', '身份证号', '民族', '籍贯',
                  '手机号', '办公电话', '联系邮箱', '个人主页', '紧急联系人及方式',
                  '工作单位', '所在部门或院系', '现任行政或教学职务', '聘用形式',
                  '现聘专业技术职称', '现职称聘任日期', '现聘岗位等级', '办公地点',
                  '最高学历', '最高学位', '最高学历毕业院校', '最高学历所学专业',
                  '参加工作时间', '累计工作年限', '教师资格证书编号',
                  '所在学科方向', '研究专长']
    d01 = tbl(D01, 2)
    rows = [['项目', '内容']] + [[k, d01.get(k, '')] for k in info_order]
    intent = ['申报系列', '申报职称', '申报专业', '申报方式', '破格申报理由']
    rows2 = [['项目', '内容']] + [[k, d01.get(k, '')] for k in intent]
    build_xlsx(os.path.join(p01, '基本信息登记表.xlsx'), [
        {'name': '基本信息', 'rows': rows, 'kind': 'form', 'header': True,
         'widths': {'A': 22, 'B': 60}, 'notes': []},
        {'name': '申报意向', 'rows': rows2, 'kind': 'form', 'header': True,
         'widths': {'A': 22, 'B': 96}},
    ], '基本信息登记表')

    # --- 个人简历_林致远.docx ---
    edu, work = [], []
    for i in (2, 3, 4):
        e = tbl(D02, i)
        edu.append([span_cell(e['入学日期'], e['毕业日期']), e['毕业院校'],
                    e['所学专业'], '%s／%s' % (e['学历层次'], e['获得学位'])])
    for i in (5, 6, 7, 8):
        w = tbl(D02, i)
        work.append([span_cell(w['开始日期'], w['结束日期']), w['工作单位'],
                     w['部门'], w['职务'], w['当时专业技术职称']])
    blocks = [
        ('title', '个人简历'),
        ('center', '林致远　男　1986 年 4 月生　中共党员　博士研究生学历／博士　副教授'),
        ('center', '手机：13900001234　邮箱：linzhiyuan@example.edu.cn'),
        ('center', '办公地点：华川市科创路 88 号明理楼 B412'),
        ('blank', ''),
        ('h1', '教育经历'),
        ('table', TW([2600, 1900, 2100, 1700], ['起止时间', '学校', '专业', '学历／学位'], *edu)),
        ('h1', '工作经历'),
        ('table', TW([2500, 1700, 1600, 1400, 1100],
                     ['起止时间', '工作单位', '部门', '职务', '专业技术职称'], *work)),
        ('h1', '主要教学工作'),
        ('p', '任现职以来主讲机器学习、智能学习分析、数据挖掘与知识发现、人工智能综合实践等课程，'
              '四个学年累计完成计划内教学 248 学时、实际完成 250 学时，学生评教保持在 96 分以上。'),
    ]
    for i in (2, 3, 4, 5):
        c = tbl(D03, i)
        blocks.append(('b', '%s 学年%s　%s（%s 学时，%s 人）　学生评教 %s 分'
                       % (c['学年'], '　' + c['学期'] if c['学期'] != '全年' else '（全年）',
                          c['课程名称'], c['实际完成学时'], c['授课人数'], c['学生评教分数'])))
    for i in (6, 7, 8):
        pr = tbl(D03, i)
        blocks.append(('b', '%s（%s，%s，%s，经费 %s 万元）'
                       % (pr['项目名称'], pr['本人角色'], pr['项目级别'], pr['项目状态'], pr['经费（万元）'])))
    blocks.append(('h1', '主要科研工作'))
    for i in (2, 3, 4):
        r = tbl(D04, i)
        blocks.append(('b', '%s　%s（%s，%s 至 %s，%s）'
                       % (r['项目类别'], r['项目名称'], r['本人排名'], r['开始日期'], r['结束日期'], r['项目状态'])))
    for i in (5, 6, 7, 8):
        pa = tbl(D04, i)
        blocks.append(('b', '《%s》，《%s》%s，第 %s 作者（共 %s 人），%s'
                       % (pa['论文题目'], pa['发表期刊'], pa['发表日期'], pa['本人作者排序'],
                          pa['作者总人数'], pa['收录情况'])))
    for i in (9, 10):
        bk = tbl(D04, i)
        blocks.append(('b', '《%s》，%s，%s，%s'
                       % (bk['著作或教材名称'], bk['出版单位'], bk['出版日期'], bk['本人角色'])))
    for i in (11, 12):
        pt = tbl(D04, i)
        blocks.append(('b', '%s（%s，%s，%s，发明人排序第 %s）'
                       % (pt['专利名称'], pt['专利类型'], pt['授权号'], pt['法律状态'], pt['发明人排序'])))
    blocks.append(('h1', '获奖与荣誉'))
    for i in (5, 6, 7, 8):
        aw = tbl(D05, i)
        blocks.append(('b', '%s（%s，%s，%s，本人排名 %s）'
                       % (aw['奖励或荣誉名称'], aw['级别'], aw['授予单位'], aw['获奖日期'], aw['本人排名'])))
    blocks.append(('h1', '社会服务与学术兼职'))
    for i in (2, 3, 4, 5):
        sv = tbl(D07, i)
        blocks.append(('b', '%s　%s（%s 至 %s，累计 %s 学时）'
                       % (sv['组织或服务对象'], sv['担任角色'], sv['开始日期'], sv['结束日期'], sv['服务时数'])))
    build_docx(os.path.join(p01, '个人简历_林致远.docx'), blocks,
               title='个人简历', footer=True)

    # --- 证书与证件信息.txt ---
    lines = [
        '证件与证书信息（本人整理，2026-12-10 核对）',
        '=' * 52,
        '',
        '【身份信息】',
        '  姓　　名：林致远',
        '  身份证号：%s' % d01['身份证号'],
        '  政治面貌：%s' % d01['政治面貌'],
        '',
        '【教师资格】',
        '  证书编号：%s' % d01['教师资格证书编号'],
        '',
        '【学历学位证书】',
    ]
    for i in (2, 3, 4):
        e = tbl(D02, i)
        lines += [
            '  %s　%s　%s' % (e['学历层次'], e['毕业院校'], e['所学专业']),
            '    毕业证书编号：%s' % e['毕业证书编号'],
            '    毕业日期：%s　　学位授予日期：%s　　学位：%s'
            % (e['毕业日期'], e['学位授予日期'], e['获得学位']),
        ]
    lines += [
        '',
        '【现专业技术职务聘任】',
        '  职称：%s　　聘任日期：%s' % (d01['现聘专业技术职称'], d01['现职称聘任日期']),
        '  岗位等级：%s　　聘用形式：%s' % (d01['现聘岗位等级'], d01['聘用形式']),
        '',
        '【其他登记信息】',
        '  参加工作时间：%s　　累计工作年限：%s' % (d01['参加工作时间'], d01['累计工作年限']),
        '  联系方式：%s　%s' % (d01['手机号'], d01['联系邮箱']),
    ]
    write_lines(os.path.join(p01, '证书与证件信息.txt'), lines)


# ==================================================== 02 学历与工作经历
def education_files():
    p02 = os.path.join(OUT, '02_学历与工作经历')
    edu_cols = ['入学日期', '毕业日期', '毕业院校', '所学专业', '学历层次', '获得学位',
                '学习形式', '毕业证书编号', '学位授予日期', '导师姓名', '主修课程', '毕业论文题目']
    rows = [edu_cols] + [[tbl(D02, i)[c] for c in edu_cols] for i in (2, 3, 4)]
    build_xlsx(os.path.join(p02, '学历学位信息.xlsx'),
               [{'name': '学历学位', 'rows': rows, 'kind': 'table', 'header': True,
                 'widths': {'A': 14, 'B': 14, 'C': 20, 'D': 22, 'E': 12, 'F': 10, 'G': 10,
                            'H': 22, 'I': 14, 'J': 16, 'K': 30, 'L': 30}}],
               '学历学位信息')

    work_cols = ['开始日期', '结束日期', '工作单位', '部门', '职务', '当时专业技术职称',
                 '任职形式', '岗位等级', '工作地点', '考核主体', '主要工作职责',
                 '主要业绩摘要', '证明人姓名', '证明人联系方式']
    def wk(i):
        w = tbl(D02, i)
        w['考核主体'] = w.get('考核主体') or w.get('年度考核主体', '')
        return w
    rows = [work_cols] + [[wk(i)[c] for c in work_cols] for i in (5, 6, 7, 8)]
    build_xlsx(os.path.join(p02, '工作经历一览.xlsx'),
               [{'name': '工作经历', 'rows': rows, 'kind': 'table', 'header': True,
                 'widths': {'A': 13, 'B': 13, 'C': 20, 'D': 22, 'E': 22, 'F': 12, 'G': 10,
                            'H': 12, 'I': 16, 'J': 24, 'K': 34, 'L': 34, 'M': 12, 'N': 18}}],
               '工作经历一览')

    # --- 任职情况证明.docx ---
    proof = []
    for i in (5, 6, 7, 8):
        w = wk(i)
        proof.append([span_cell(w['开始日期'], w['结束日期']),
                      '%s %s' % (w['工作单位'], w['部门']), w['职务'],
                      w['当时专业技术职称'], w['任职形式']])
    doc01 = tbl(D01, 2)
    blocks = [
        ('title', '任职情况证明'),
        ('blank', ''),
        ('p', '兹证明林致远同志，男，1986 年 4 月生，系我校计算机与人工智能学院事业编制教师。'
              '该同志 %s 参加工作，现聘专业技术七级岗位，%s 起聘任副教授专业技术职务，'
              '现任智能计算教研室主任。截至 2026 年 12 月，累计高校工作年限 %s。'
              % (doc01['参加工作时间'], doc01['现职称聘任日期'], doc01['累计工作年限'])),
        ('p', '该同志在职期间聘期连续，年度考核均为合格及以上等次，无违规违纪记录。'
              '其任职情况如下：'),
        ('table', TW([2500, 1900, 1600, 1200, 1100],
                     ['起止时间', '单位／部门', '职务', '专业技术职称', '任职形式'], *proof)),
        ('blank', ''),
        ('p', '特此证明。'),
        ('blank', ''),
        ('right', '华川理工大学人事处'),
        ('right', '2026 年 12 月 8 日'),
        ('blank', ''),
        ('p', '（本证明由学校人事处出具，仅用于本人本次职称申报材料归集。）'),
    ]
    proof_docx = os.path.join(p02, '任职情况证明.docx')
    build_docx(proof_docx, blocks, indent=True, title='任职情况证明')
    as_pdf(proof_docx)


# ============================================================ 03 教学工作
def teaching_files():
    p03 = os.path.join(OUT, '03_教学工作')
    cols = ['学年', '学期', '课程代码', '课程名称', '课程性质', '授课对象', '教学角色',
            '计划学时', '实际完成学时', '授课人数', '考核方式', '教学评价分数',
            '学生评教分数', '教学质量证明材料编号', '课程建设或教学说明']
    recs = [tbl(D03, i) for i in (2, 3, 4, 5)]
    rows = [cols] + [[r[c] for c in cols] for r in recs]
    rows.append(['合计', '', '', '', '', '', ''] + [''] * 8)
    total_row = len(rows)
    build_xlsx(os.path.join(p03, '教学工作量统计.xlsx'),
               [{'name': '教学工作量', 'rows': rows, 'kind': 'table', 'header': True,
                 'widths': {'A': 14, 'B': 12, 'C': 12, 'D': 20, 'E': 14, 'F': 30, 'G': 12,
                            'H': 10, 'I': 12, 'J': 10, 'K': 14, 'L': 12, 'M': 12, 'N': 22, 'O': 40},
                 'formulas': [('H%d' % total_row, 'SUM(H2:H5)'),
                              ('I%d' % total_row, 'SUM(I2:I5)'),
                              ('J%d' % total_row, 'SUM(J2:J5)')],
                 'notes': [total_row]}],
               '教学工作量统计')

    proj_cols = ['项目编号', '项目名称', '项目来源', '项目级别', '本人角色', '立项日期',
                 '结项日期', '项目状态', '经费（万元）', '立项或结项证书编号', '参与人数',
                 '验收评价', '建设成果与本人贡献']
    rows = [proj_cols] + [[tbl(D03, i)[c] for c in proj_cols] for i in (6, 7, 8)]
    build_xlsx(os.path.join(p03, '教改与课程建设项目.xlsx'),
               [{'name': '教改与课程建设项目', 'rows': rows, 'kind': 'table', 'header': True,
                 'widths': {'A': 16, 'B': 40, 'C': 18, 'D': 10, 'E': 10, 'F': 13, 'G': 13,
                            'H': 10, 'I': 12, 'J': 22, 'K': 10, 'L': 30, 'M': 46}}],
               '教改与课程建设项目')

    lines = ['课程教学评价记录', '导出时间：2026-12-10 09:24',
             '说明：以下评教分数由教务系统按学期汇总，教学评价分数由学院教学委员会评定。', '']
    for r in recs:
        lines += [
            '─' * 52,
            '%s 学年%s　%s（%s）' % (r['学年'], r['学期'], r['课程名称'], r['课程代码']),
            '  授课对象：%s' % r['授课对象'],
            '  学生评教分数：%s　　教学评价分数：%s' % (r['学生评教分数'], r['教学评价分数']),
            '  考核方式：%s　　教学质量证明材料编号：%s' % (r['考核方式'], r['教学质量证明材料编号']),
            '  课程建设或教学说明：%s' % r['课程建设或教学说明'],
            '',
        ]
    lines.append('四个学年累计学生评教平均分：%.1f 分。'
                 % (sum(float(r['学生评教分数']) for r in recs) / len(recs)))
    write_lines(os.path.join(p03, '课程教学评价记录.txt'), lines)


# ============================================================ 04 科研工作
def research_files():
    p04 = os.path.join(OUT, '04_科研工作')
    proj_cols = ['项目名称', '项目类别', '项目级别', '本人角色', '本人排名', '开始日期',
                 '结束日期', '项目状态', '本人到账经费（万元）', '项目总经费（万元）',
                 '立项编号', '经费卡号', '项目组人数', '合作单位', '中期检查结论',
                 '研究任务与本人贡献']
    recs = [tbl(D04, i) for i in (2, 3, 4)]
    rows = [proj_cols] + [[r[c] for c in proj_cols] for r in recs]
    rows.append(['合计', '', '', '', '', '', '', ''] + [''] * 8)
    tot = len(rows)
    build_xlsx(os.path.join(p04, '科研项目台账.xlsx'),
               [{'name': '科研项目', 'rows': rows, 'kind': 'table', 'header': True,
                 'widths': {'A': 40, 'B': 18, 'C': 10, 'D': 10, 'E': 16, 'F': 13, 'G': 13,
                            'H': 10, 'I': 14, 'J': 14, 'K': 20, 'L': 18, 'M': 10, 'N': 24,
                            'O': 30, 'P': 50},
                 'formulas': [('I%d' % tot, 'SUM(I2:I4)'), ('J%d' % tot, 'SUM(J2:J4)')],
                 'notes': [tot]}],
               '科研项目台账')

    paper_cols = ['论文题目', '发表期刊', '发表日期', '本人作者排序', '作者总人数', '期刊层次',
                  '收录情况', 'DOI', 'ISSN', '卷（期）', '起止页码', '论文类型', '引用次数',
                  '检索证明编号', '通讯作者', '本人研究贡献']
    prows = [paper_cols] + [[tbl(D04, i)[c] for c in paper_cols] for i in (5, 6, 7, 8)]
    book_cols = ['著作或教材名称', '出版单位', 'ISBN', '出版日期', '本人角色', '成果类别',
                 '版次', '出版地', 'CIP核字号', '本人撰写（万字）', '全书总字数（万字）',
                 '具体编写内容']
    brows = [book_cols] + [[tbl(D04, i)[c] for c in book_cols] for i in (9, 10)]
    build_xlsx(os.path.join(p04, '论文与著作清单.xlsx'), [
        {'name': '论文', 'rows': prows, 'kind': 'table', 'header': True,
         'widths': {'A': 42, 'B': 20, 'C': 13, 'D': 12, 'E': 12, 'F': 12, 'G': 18, 'H': 26,
                    'I': 14, 'J': 10, 'K': 12, 'L': 12, 'M': 10, 'N': 20, 'O': 14, 'P': 44}},
        {'name': '著作与教材', 'rows': brows, 'kind': 'table', 'header': True,
         'widths': {'A': 40, 'B': 18, 'C': 20, 'D': 13, 'E': 10, 'F': 18, 'G': 22, 'H': 12,
                    'I': 16, 'J': 14, 'K': 16, 'L': 44}},
    ], '论文与著作清单')

    # --- 专利与软件著作权登记信息.txt ---
    lines = ['专利与软件著作权登记信息', '统计数据截至：2026-12-10', '=' * 52, '']
    titles = ['一、发明专利', '二、计算机软件著作权']
    for n, i in enumerate((11, 12)):
        pt = tbl(D04, i)
        legal = '有效' if pt['法律状态'] in ('已转让', '有效') else pt['法律状态']
        lines += [titles[n],
                  '  名　　称：%s' % pt['专利名称'],
                  '  类　　型：%s' % pt['专利类型'],
                  '  授权号：%s' % pt['授权号'],
                  '  申请号：%s' % pt['申请号'],
                  '  授权日期：%s' % pt['授权日期'],
                  '  权利人：%s' % pt['专利权人'],
                  '  发明人：%s（本人排序第 %s）' % (pt['共同发明人'], pt['发明人排序']),
                  '  法律状态：%s' % legal,
                  '  转化状态：%s%s' % (pt['转化状态'],
                                        '，合同金额 %s 万元' % pt['转化金额（万元）']
                                        if pt['转化金额（万元）'] not in ('0', '') else ''),
                  '  转化合作方：%s' % pt['转化合作方'],
                  '  年费状态：%s' % pt['年费缴纳状态'],
                  '  本人贡献：%s' % pt['本人贡献及转化说明'],
                  '']
    write_lines(os.path.join(p04, '专利与软件著作权登记信息.txt'), lines)

    # --- 科研经费到账明细.csv ---
    def plus_months(iso, months):
        y, m, d = (int(x) for x in iso.split('-'))
        m2 = m + months
        y += (m2 - 1) // 12
        m2 = (m2 - 1) % 12 + 1
        return '%04d-%02d-%02d' % (y, m2, d)

    rows = [['项目名称', '立项编号', '经费卡号', '到账日期', '到账金额（万元）', '到账方式', '备注']]
    for r in recs:
        try:
            amount = float(str(r['本人到账经费（万元）']).replace('万元', '').strip())
        except ValueError:
            continue
        if amount <= 0:
            continue
        first = round(amount * 0.6, 2)
        second = round(amount - first, 2)
        d1 = plus_months(r['开始日期'], 3)
        d2 = plus_months(r['开始日期'], 15)
        end = r['结束日期']
        if d2 > end:
            d2 = end
        rows.append([r['项目名称'], r['立项编号'], r['经费卡号'], d1, '%.2f' % first,
                     '财政拨款', '首期经费到账'])
        rows.append([r['项目名称'], r['立项编号'], r['经费卡号'], d2, '%.2f' % second,
                     '财政拨款', '后续经费到账'])
    write_csv(os.path.join(p04, '科研经费到账明细.csv'), rows)


# ========================================================= 05 成果与荣誉
def achievement_files():
    p05 = os.path.join(OUT, '05_成果与荣誉')
    award_cols = ['奖励或荣誉名称', '类别', '级别', '奖励等级', '授予单位', '获奖日期',
                  '本人排名', '获奖总人数', '证书编号', '颁奖文号', '与申报成果的关系']
    rows = [award_cols] + [[tbl(D05, i)[c] for c in award_cols] for i in (5, 6, 7, 8)]
    build_xlsx(os.path.join(p05, '获奖情况一览.xlsx'),
               [{'name': '获奖情况', 'rows': rows, 'kind': 'table', 'header': True,
                 'widths': {'A': 46, 'B': 12, 'C': 10, 'D': 10, 'E': 24, 'F': 13, 'G': 10,
                            'H': 12, 'I': 20, 'J': 22, 'K': 40}}],
               '获奖情况一览')

    # --- 代表性成果说明.docx ---
    meta = ['成果类别', '成果名称', '完成日期', '成果级别', '本人排序',
            '证明材料编号', '成果完成单位']
    blocks = [('title', '代表性成果说明'), ('blank', ''),
              ('p', '本人从任现职以来的教学科研工作中，选取三项最能体现独立贡献与持续影响的成果，'
                    '按“问题—做法—成效—评价”的结构说明如下。'), ('blank', '')]
    for n, i in enumerate((2, 3, 4), start=1):
        a = tbl(D05, i)
        blocks.append(('h1', '成果%s：%s' % ('一二三'[n - 1], a['成果名称'])))
        blocks.append(('table', T(['项目', '内容'], *[[k, a.get(k, '')] for k in meta])))
        for label, field in [('本人独立贡献', '本人独立贡献'),
                             ('学术、教学或社会影响', '学术、教学或社会影响'),
                             ('与申报职称的关联', '与申报职称的关联'),
                             ('第三方评价', '第三方评价'),
                             ('佐证材料清单', '佐证材料清单')]:
            blocks.append(('p', '%s：%s' % (label, a[field])))
        blocks.append(('blank', ''))
    build_docx(os.path.join(p05, '代表性成果说明.docx'), blocks, indent=True,
               title='代表性成果说明', footer=True)


# ==================================================== 06 考核与继续教育
def review_files():
    p06 = os.path.join(OUT, '06_考核与继续教育')
    cols = ['考核年度', '考核结论', '考核单位', '考核认定部门', '优秀等次比例',
            '考核表或备案编号', '补充说明']
    rows = [cols] + [[tbl(D06, i)[c] for c in cols] for i in (2, 3, 4, 5, 6)]
    build_xlsx(os.path.join(p06, '年度考核结果.xlsx'),
               [{'name': '年度考核', 'rows': rows, 'kind': 'table', 'header': True,
                 'widths': {'A': 12, 'B': 12, 'C': 30, 'D': 26, 'E': 14, 'F': 18, 'G': 40}}],
               '年度考核结果')

    lines = ['继续教育学时记录', '登记平台：华川省专业技术人员继续教育平台',
             '导出时间：2026-12-10 10:05', '=' * 52, '']
    for i in (7, 8, 9):
        c = tbl(D06, i)
        lines += [
            '%s 年度' % c['年度'],
            '  总学时：%s 学时（公需科目 %s 学时，专业科目 %s 学时）'
            % (c['总学时'], c['公需科目'], c['专业科目']),
            '  是否达标：%s' % c['是否达标'],
            '  培训机构：%s' % c['培训机构'],
            '  主要课程：%s' % c['主要课程'],
            '  证书编号：%s' % c['证书编号'],
            '  登记平台：%s' % c['登记平台'],
            '',
        ]
    tot_h = sum(int(tbl(D06, i)['总学时']) for i in (7, 8, 9))
    lines.append('三年累计完成继续教育 %d 学时，年均 %.0f 学时，均达到年度学时要求。' % (tot_h, tot_h / 3))
    write_lines(os.path.join(p06, '继续教育学时记录.txt'), lines)

    cols = ['指导对象', '对象层次', '指导人数', '指导角色', '指导方式', '开始日期',
            '结束日期', '指导时数', '成果证明编号', '指导过程与取得成果']
    rows = [cols] + [[tbl(D06, i)[c] for c in cols] for i in (10, 11, 12)]
    build_xlsx(os.path.join(p06, '指导培养情况.xlsx'),
               [{'name': '指导培养', 'rows': rows, 'kind': 'table', 'header': True,
                 'widths': {'A': 24, 'B': 12, 'C': 10, 'D': 14, 'E': 34, 'F': 13,
                            'G': 13, 'H': 10, 'I': 18, 'J': 52}}],
               '指导培养情况')


# ==================================================== 07 社会服务与推荐
def service_files():
    p07 = os.path.join(OUT, '07_社会服务与推荐')
    cols = ['组织或服务对象', '担任角色', '服务类型', '开始日期', '结束日期', '服务时数',
            '服务地点', '邀请单位', '成效证明编号', '服务内容与实际成效']
    rows = [cols] + [[tbl(D07, i)[c] for c in cols] for i in (2, 3, 4, 5)]
    build_xlsx(os.path.join(p07, '学术兼职与社会服务.xlsx'),
               [{'name': '社会服务', 'rows': rows, 'kind': 'table', 'header': True,
                 'widths': {'A': 34, 'B': 24, 'C': 12, 'D': 13, 'E': 13, 'F': 10, 'G': 20,
                            'H': 24, 'I': 18, 'J': 56}}],
               '学术兼职与社会服务')

    for idx, fname in ((6, '推荐信_周启明教授.docx'), (7, '推荐信_许澜教授.docx')):
        r = tbl(D07, idx)
        blocks = [
            ('title', '推 荐 信'),
            ('blank', ''),
            ('p', '致：华川理工大学专业技术职务评审委员会'),
            ('p', '本人%s，现任职于%s，专业技术职称%s。%s'
                  % (r['推荐人姓名'], r['工作单位'], r['专业技术职称'], r['推荐人与申请人关系'])),
            ('blank', ''),
            ('p', r['推荐意见']),
            ('blank', ''),
            ('right', '推荐人签名：%s' % r['推荐人姓名']),
            ('right', '工作单位：%s' % r['工作单位']),
            ('right', '专业技术职称：%s' % r['专业技术职称']),
            ('right', '联系方式：%s' % r['联系方式']),
            ('right', '推荐日期：%s' % r['推荐日期']),
        ]
        build_docx(os.path.join(p07, fname), blocks, indent=True, title='推荐信')


# ============================================================ 08 申报文本
def statement_files():
    p08 = os.path.join(OUT, '08_申报文本')
    d08 = tbl(D08, 2)
    order = ['教学工作总结', '科研工作总结', '专业工作亮点', '社会服务总结',
             '获聘后工作计划', '综合自我评价', '师德师风与学术规范（扩展总结）',
             '风险应对与资源保障（扩展总结）']
    blocks = [('title', '个人综合总结'), ('blank', ''),
              ('p', '本人林致远，现为华川理工大学计算机与人工智能学院副教授，'
                    '现申报高校教师系列教授专业技术职务（破格）。现将任现职以来的工作情况总结如下。'),
              ('blank', '')]
    for key in order:
        title = key.replace('（扩展总结）', '')
        blocks.append(('h1', title))
        blocks.append(('p', d08[key]))
    blocks.append(('blank', ''))
    blocks.append(('right', '申报人：林致远'))
    blocks.append(('right', '2026 年 12 月 12 日'))
    build_docx(os.path.join(p08, '个人综合总结.docx'), blocks, indent=True,
               title='个人综合总结', footer=True)

    clauses = [
        ('一、信息真实承诺',
         '本人承诺本次申报所提交的身份、学历学位、工作经历、教学、科研、成果、考核、'
         '继续教育、社会服务及推荐等各项材料，均与原始证明材料一致，不存在伪造、变造、'
         '拼接或隐瞒重要事实的情形。'),
        ('二、成果归属承诺',
         '本人承诺严格区分独立成果、合作成果与团队成果，如实填写作者排序、项目角色、'
         '经费到账、发明人排名与奖励排名，不将团队成果据为个人贡献，不夸大本人在成果中的作用。'),
        ('三、学术规范承诺',
         '本人承诺在科研与教学活动中遵守学术道德和科技伦理，保留数据授权、伦理审查、'
         '实验记录与作者贡献确认等原始材料，如实披露研究局限、模型风险与人工干预边界，'
         '主动执行评审回避与保密义务。'),
        ('四、材料有效承诺',
         '本人承诺申报材料中所填数据真实可核验，同意学校及评审机构根据需要调阅原件、'
         '函询核实或组织答辩；如材料发生变更或发现有误，将及时报告并按程序更正。'),
        ('五、责任承担承诺',
         '本人已知悉提供虚假材料应承担的纪律责任与法律责任，愿对本次申报材料的真实性、'
         '完整性承担相应后果。'),
    ]
    d09 = tbl(D09, 2)
    blocks = [
        ('title', '个人承诺书'),
        ('blank', ''),
        ('p', '本人林致远，身份证号 %s，现申报高校教师系列教授专业技术职务，'
              '现就本次申报郑重承诺如下：' % tbl(D01, 2)['身份证号']),
        ('blank', ''),
    ]
    for head, body in clauses:
        blocks.append(('p', '%s。%s' % (head, body)))
    blocks += [
        ('blank', ''),
        ('p', '本人已完整阅读上述承诺内容，并对承诺事项的真实性负责。'),
        ('blank', ''),
        ('right', '申请人签名：%s' % d09['申请人签名（输入姓名）']),
        ('right', '承诺日期：%s' % d09['承诺日期']),
    ]
    build_docx(os.path.join(p08, '个人承诺书.docx'), blocks, indent=True, title='个人承诺书')


# ============================================================== manifest
DESCRIPTIONS = {
    '00_申报通知与政策/2026年度职称评审申报通知（摘录）.txt':
        '自行下载摘录：本次申报的条件、材料要求与时间安排',
    '01_基本信息/基本信息登记表.xlsx': '人事系统导出：身份、岗位、联系方式与申报意向',
    '01_基本信息/个人简历_林致远.docx': '本人整理：教育、工作、教学、科研、获奖概况',
    '01_基本信息/证书与证件信息.txt': '本人整理：身份证件、教师资格证及各学历证书编号',
    '02_学历与工作经历/学历学位信息.xlsx': '本人整理：本硕博三段学历学位信息',
    '02_学历与工作经历/工作经历一览.xlsx': '人事系统导出：任现职以来各段工作经历',
    '02_学历与工作经历/任职情况证明.pdf': '学校人事处出具：在职与聘任情况证明（PDF 版）',
    '03_教学工作/教学工作量统计.xlsx': '教务系统导出：近四个学年课程与教学工作量',
    '03_教学工作/教改与课程建设项目.xlsx': '本人整理：主持及参与的教改与课程建设项目',
    '03_教学工作/课程教学评价记录.txt': '教务系统导出：课程学生评教与教学评价记录',
    '04_科研工作/科研项目台账.xlsx': '科研管理系统导出：主持项目与经费情况',
    '04_科研工作/论文与著作清单.xlsx': '本人整理：论文发表与教材出版清单',
    '04_科研工作/专利与软件著作权登记信息.txt': '本人核对整理：专利与软件著作权登记信息',
    '04_科研工作/科研经费到账明细.csv': '财务系统导出：科研经费到账明细',
    '05_成果与荣誉/获奖情况一览.xlsx': '本人整理：教学科研获奖与荣誉',
    '05_成果与荣誉/代表性成果说明.docx': '本人撰写：三项代表性成果说明',
    '06_考核与继续教育/年度考核结果.xlsx': '人事系统导出：近五年年度考核结果',
    '06_考核与继续教育/继续教育学时记录.txt': '继续教育平台导出：近三年学时记录',
    '06_考核与继续教育/指导培养情况.xlsx': '本人整理：青年教师、研究生与学生团队指导情况',
    '07_社会服务与推荐/学术兼职与社会服务.xlsx': '本人整理：学术兼职与社会服务情况',
    '07_社会服务与推荐/推荐信_周启明教授.docx': '同行专家出具：破格申报推荐信',
    '07_社会服务与推荐/推荐信_许澜教授.docx': '同行专家出具：破格申报推荐信',
    '08_申报文本/个人综合总结.docx': '本人撰写：申报综合总结与获聘后工作计划',
    '08_申报文本/个人承诺书.docx': '本人签署：申报材料真实性承诺',
}

def make_manifest():
    lines = [
        '材料清单',
        '整理人：林致远　　整理日期：2026-12-10',
        '',
        '一、说明',
        '以下材料为本人准备 2026 年度高校教师系列教授职称（破格）申报时整理的资料，来源包括',
        '人事、教务、科研、财务等业务系统的导出文件，单位出具的证明，学校办公平台下载的通知，',
        '以及本人自行撰写和核对整理的说明文字。',
        '文件按材料类别分目录存放，供申报填报与材料核验使用。',
        '',
        '二、文件清单',
    ]
    cur = None
    for rel in sorted(DESCRIPTIONS):
        folder, name = rel.split('/')
        if folder != cur:
            lines.append('')
            lines.append('%s/' % folder)
            cur = folder
        lines.append('  ' + pad(name, 40) + DESCRIPTIONS[rel])
    lines += [
        '',
        '三、数据说明',
        '本套材料中的人物、单位、编号、账号、联系方式与统计数据均为虚构，仅用于演示与培训，',
        '不得用于真实职称申报、人才评价或任何证明场景。',
    ]
    write_lines(os.path.join(OUT, '材料清单.txt'), lines)


def scan_terms():
    banned = ['虚构', 'Tab原字段', '扩展字段', '超集', '分册', '字段属性', '培训管理员',
              '系统演示', '知学', '培训版', '模拟身份证', '模拟手机', '案例逻辑']
    hits = {}
    for root, _dirs, files in os.walk(OUT):
        for fn in sorted(files):
            path = os.path.join(root, fn)
            rel = os.path.relpath(path, OUT)
            if fn.endswith(('.txt', '.csv')):
                text = open(path, encoding='utf-8').read()
            else:
                text = run(['view', path, 'text'], allow_fail=True)
            for b in banned:
                if b in text:
                    for line in text.splitlines():
                        if b in line:
                            hits.setdefault(rel, []).append(line.strip()[:110])
    print('\n--- 残留术语检查（材料清单中的数据声明除外）---')
    if not hits:
        print('无残留')
    for rel, items in hits.items():
        if rel == '材料清单.txt':
            continue
        print('%s:' % rel)
        for it in dict.fromkeys(items):
            print('    ', it)


def make_zip():
    """Package the generated folder for the case's download link."""
    os.makedirs(os.path.dirname(ZIP), exist_ok=True)
    if os.path.exists(ZIP):
        os.remove(ZIP)
    root_name = os.path.basename(OUT.rstrip(os.sep))
    with zipfile.ZipFile(ZIP, 'w', zipfile.ZIP_DEFLATED) as zf:
        zf.writestr(root_name + '/', '')
        for root, dirs, files in os.walk(OUT):
            dirs.sort()
            files.sort()
            rel_dir = os.path.relpath(root, OUT)
            if rel_dir != '.':
                zf.writestr(root_name + '/' + rel_dir.replace(os.sep, '/') + '/', '')
            for name in files:
                full = os.path.join(root, name)
                arcname = root_name + '/' + os.path.relpath(full, OUT).replace(os.sep, '/')
                zf.write(full, arcname)
    print('  zip  ', os.path.relpath(ZIP, BASE))


def preflight():
    missing = [name for name in DOC_NAMES if not os.path.exists(os.path.join(DATA, name + '.json'))]
    if missing:
        sys.exit('缺少源数据：%s\n请确认 %s 目录完整。' % ('、'.join(missing), DATA))
    for command in ('officecli', 'soffice'):
        if not shutil.which(command):
            sys.exit('未找到 %s。生成 xlsx/docx/pdf 需要 officecli 和 LibreOffice（soffice）。' % command)


def main():
    global OUT, DATA, TMP, ZIP
    parser = argparse.ArgumentParser(description='生成“林致远职称申报材料”训练样例目录，并打包为系统下载文件。')
    parser.add_argument('--data', default=DATA, help='源 JSON 数据目录（默认：%(default)s）')
    parser.add_argument('--out', default=OUT, help='输出目录（默认：%(default)s）')
    parser.add_argument('--tmp', default=None, help='officecli 中间文件目录（默认：系统临时目录）')
    parser.add_argument('--zip', default=ZIP, help='下载包输出路径（默认：%(default)s）')
    parser.add_argument('--no-zip', action='store_true', help='只生成目录，不打包 zip')
    args = parser.parse_args()

    DATA = os.path.abspath(args.data)
    OUT = os.path.abspath(args.out)
    TMP = os.path.abspath(args.tmp) if args.tmp else tempfile.mkdtemp(prefix='zcpg-gen-')
    ZIP = os.path.abspath(args.zip)
    if OUT == os.path.abspath(os.sep) or BASE == OUT or BASE.startswith(OUT + os.sep):
        sys.exit('--out 不安全：%s' % OUT)
    preflight()

    if os.path.exists(OUT):
        shutil.rmtree(OUT)
    os.makedirs(OUT)
    os.makedirs(TMP, exist_ok=True)
    notice_files()
    basic_files()
    education_files()
    teaching_files()
    research_files()
    achievement_files()
    review_files()
    service_files()
    statement_files()
    make_manifest()
    scan_terms()
    if not args.no_zip:
        make_zip()
    print('\n输出目录：', OUT)
    print('临时目录：', TMP)


if __name__ == '__main__':
    main()
