"""Builds the document fixtures for the local import qualification (O3.7). Standard library only.

    python generate_fixtures.py <output-dir> [--large]

Small files are deterministic and small enough to keep in the repository. `--large` also writes ~10 MiB files
(not kept in the repository) for memory and responsiveness checks.
"""
import os
import random
import struct
import sys
import zipfile
import zlib

W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"'
R = 'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"'
A = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"'
P = 'xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"'


def write_zip(path, parts, stored=()):
    with zipfile.ZipFile(path, 'w', zipfile.ZIP_DEFLATED) as z:
        for name, data in parts:
            info = zipfile.ZipInfo(name, (2026, 11, 13, 0, 0, 0))
            info.compress_type = zipfile.ZIP_STORED if name in stored else zipfile.ZIP_DEFLATED
            z.writestr(info, data)


def para(text, style=None, bold_word=None, num=False):
    ppr = ''
    if style:
        ppr += f'<w:pStyle w:val="{style}"/>'
    if num:
        ppr += '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr>'
    ppr = f'<w:pPr>{ppr}</w:pPr>' if ppr else ''
    if bold_word and bold_word in text:
        before, after = text.split(bold_word, 1)
        runs = f'<w:r><w:t xml:space="preserve">{before}</w:t></w:r><w:r><w:rPr><w:b/></w:rPr><w:t>{bold_word}</w:t></w:r><w:r><w:t xml:space="preserve">{after}</w:t></w:r>'
    else:
        runs = f'<w:r><w:t xml:space="preserve">{text}</w:t></w:r>'
    return f'<w:p>{ppr}{runs}</w:p>'


def cell(text):
    return f'<w:tc><w:p><w:r><w:t>{text}</w:t></w:r></w:p></w:tc>'


def docx_parts(extra_paragraphs=''):
    table = '<w:tbl><w:tblPr/><w:tblGrid><w:gridCol/><w:gridCol/></w:tblGrid>' + ''.join(
        f'<w:tr>{cell(a)}{cell(b)}</w:tr>' for a, b in [('Organelle', 'Function'), ('Mitochondria', 'Makes ATP'), ('Nucleus', 'Stores DNA')]
    ) + '</w:tbl>'
    body = (
        para('Cell Biology', 'Heading1')
        + para('Organelles', 'Heading2')
        + para('The mitochondria produce most of the cell energy.', bold_word='mitochondria')
        + para('Mitochondria', num=True) + para('Nucleus', num=True) + para('Ribosomes', num=True)
        + table
        + para('Summary', 'Heading2')
        + para('Cells are the basic unit of life.')
        + extra_paragraphs
    )
    document = f'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document {W} {R}><w:body>{body}<w:sectPr/></w:body></w:document>'
    styles = f'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles {W}><w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:pPr><w:outlineLvl w:val="0"/></w:pPr></w:style><w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:pPr><w:outlineLvl w:val="1"/></w:pPr></w:style></w:styles>'
    numbering = f'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:numbering {W}><w:abstractNum w:abstractNumId="0"><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="-"/></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>'
    types = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/></Types>'
    rels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'
    docrels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/></Relationships>'
    return [('[Content_Types].xml', types), ('_rels/.rels', rels), ('word/document.xml', document), ('word/_rels/document.xml.rels', docrels), ('word/styles.xml', styles), ('word/numbering.xml', numbering)]


def slide(title, bullets):
    shapes = f'<p:sp><p:nvSpPr><p:cNvPr id="2" name="Title"/><p:cNvSpPr/><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr><p:spPr/><p:txBody><a:bodyPr/><a:p><a:r><a:t>{title}</a:t></a:r></a:p></p:txBody></p:sp>'
    body = ''.join(f'<a:p><a:r><a:t>{b}</a:t></a:r></a:p>' for b in bullets)
    shapes += f'<p:sp><p:nvSpPr><p:cNvPr id="3" name="Body"/><p:cNvSpPr/><p:nvPr><p:ph idx="1"/></p:nvPr></p:nvSpPr><p:spPr/><p:txBody><a:bodyPr/>{body}</p:txBody></p:sp>'
    return f'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:sld {A} {R} {P}><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>{shapes}</p:spTree></p:cSld></p:sld>'


def notes_slide(text):
    return f'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:notes {A} {R} {P}><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/><p:sp><p:nvSpPr><p:cNvPr id="2" name="Notes"/><p:cNvSpPr/><p:nvPr><p:ph type="body" idx="1"/></p:nvPr></p:nvSpPr><p:spPr/><p:txBody><a:bodyPr/><a:p><a:r><a:t>{text}</a:t></a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld></p:notes>'


def pptx_parts():
    slides = [('Cell Biology', ['Cells are the unit of life', 'Two main types']), ('Organelles', ['Mitochondria make ATP', 'Nucleus stores DNA']), ('Summary', ['Structure fits function'])]
    rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
    ids = ''.join(f'<p:sldId id="{256 + i}" r:id="rId{i + 1}"/>' for i in range(len(slides)))
    pres = f'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:presentation {A} {R} {P}><p:sldIdLst>{ids}</p:sldIdLst><p:sldSz cx="9144000" cy="6858000"/></p:presentation>'
    pres_rels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + ''.join(
        f'<Relationship Id="rId{i + 1}" Type="{rel}/slide" Target="slides/slide{i + 1}.xml"/>' for i in range(len(slides))) + '</Relationships>'
    overrides = '<Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>' + ''.join(
        f'<Override PartName="/ppt/slides/slide{i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>' for i in range(len(slides))
    ) + '<Override PartName="/ppt/notesSlides/notesSlide2.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.notesSlide+xml"/>'
    types = f'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>{overrides}</Types>'
    root_rels = f'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="{rel}/officeDocument" Target="ppt/presentation.xml"/></Relationships>'
    parts = [('[Content_Types].xml', types), ('_rels/.rels', root_rels), ('ppt/presentation.xml', pres), ('ppt/_rels/presentation.xml.rels', pres_rels)]
    for i, (title, bullets) in enumerate(slides):
        parts.append((f'ppt/slides/slide{i + 1}.xml', slide(title, bullets)))
        if i == 1:
            parts.append(('ppt/slides/_rels/slide2.xml.rels', f'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="{rel}/notesSlide" Target="../notesSlides/notesSlide2.xml"/></Relationships>'))
            parts.append(('ppt/notesSlides/notesSlide2.xml', notes_slide('Remind students that the mitochondria have their own DNA.')))
    return parts


def pdf(objects_extra=None, pages_text=None, image=None, encrypt=False, pad_stream=0):
    """Hand-built PDF. pages_text: list of pages, each a list of (size, bold, text) lines."""
    objs = {}
    page_ids = []
    next_id = 5
    image_id = None
    if image is not None:
        image_id = next_id
        next_id += 1
    objs[3] = b'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'
    objs[4] = b'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>'
    for lines in (pages_text or [[]]):
        content = b''
        y = 740
        for size, bold, text in lines:
            safe = text.replace('\\', '\\\\').replace('(', '\\(').replace(')', '\\)')
            content += f'BT /{"F2" if bold else "F1"} {size} Tf 72 {y} Td ({safe}) Tj ET\n'.encode('latin-1')
            y -= size + 10
        xobj = ''
        if image is not None and not lines:
            content += b'q 400 0 0 400 100 200 cm /Im1 Do Q\n'
            xobj = f'/XObject << /Im1 {image_id} 0 R >>'
        cid, pid = next_id, next_id + 1
        next_id += 2
        objs[cid] = b'<< /Length %d >>\nstream\n' % len(content) + content + b'endstream'
        objs[pid] = f'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents {cid} 0 R /Resources << /Font << /F1 3 0 R /F2 4 0 R >> {xobj} >> >>'.encode()
        page_ids.append(pid)
    if image is not None:
        w, h, raw = image
        objs[image_id] = f'<< /Type /XObject /Subtype /Image /Width {w} /Height {h} /ColorSpace /DeviceGray /BitsPerComponent 8 /Length {len(raw)} >>\nstream\n'.encode() + raw + b'\nendstream'
    if pad_stream:
        rnd = random.Random(7)
        raw = bytes(rnd.getrandbits(8) for _ in range(1024)) * (pad_stream // 1024)
        objs[next_id] = f'<< /Length {len(raw)} >>\nstream\n'.encode() + raw + b'\nendstream'
        next_id += 1
    kids = ' '.join(f'{i} 0 R' for i in page_ids)
    objs[2] = f'<< /Type /Pages /Kids [{kids}] /Count {len(page_ids)} >>'.encode()
    objs[1] = b'<< /Type /Catalog /Pages 2 0 R >>'
    if encrypt:
        objs[next_id] = b'<< /Filter /Standard /V 1 /R 2 /O <' + b'00' * 32 + b'> /U <' + b'11' * 32 + b'> /P -4 >>'
        enc_ref = next_id
        next_id += 1
    out = b'%PDF-1.4\n'
    offsets = {}
    for num in sorted(objs):
        offsets[num] = len(out)
        body = objs[num] if isinstance(objs[num], bytes) else objs[num].encode()
        out += f'{num} 0 obj\n'.encode() + body + b'\nendobj\n'
    xref = len(out)
    size = max(objs) + 1
    out += f'xref\n0 {size}\n'.encode() + b'0000000000 65535 f \n'
    for num in range(1, size):
        out += f'{offsets[num]:010d} 00000 n \n'.encode()
    trailer = f'trailer\n<< /Size {size} /Root 1 0 R' + (f' /Encrypt {enc_ref} 0 R /ID [<00112233445566778899aabbccddeeff> <00112233445566778899aabbccddeeff>]' if encrypt else '') + f' >>\nstartxref\n{xref}\n%%EOF\n'
    return out + trailer.encode()


LECTURE = [
    [(22, True, 'Cell Biology'), (12, False, 'The mitochondria produce most of the cell energy.'), (12, False, 'They have their own DNA.'),
     (16, True, 'Organelles'), (12, False, '- Mitochondria make ATP'), (12, False, '- Nucleus stores DNA'), (12, False, '- Ribosomes build proteins')],
    [(16, True, 'Summary'), (12, False, 'Cells are the basic unit of life.'), (12, False, 'Structure fits function.')],
]


def main():
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)

    def save(name, data):
        with open(os.path.join(out, name), 'wb') as f:
            f.write(data)

    write_zip(os.path.join(out, 'lecture.docx'), docx_parts())
    write_zip(os.path.join(out, 'slides.pptx'), pptx_parts())
    save('lecture.pdf', pdf(pages_text=LECTURE))
    gray = bytes((x * 7 + y * 3) % 256 for y in range(64) for x in range(64))
    save('scanned.pdf', pdf(pages_text=[[]], image=(64, 64, gray)))
    save('encrypted.pdf', pdf(pages_text=LECTURE, encrypt=True))
    whole = pdf(pages_text=LECTURE)
    save('corrupt.pdf', whole[: len(whole) // 2])
    docx_bytes = open(os.path.join(out, 'lecture.docx'), 'rb').read()
    save('corrupt.docx', docx_bytes[: len(docx_bytes) // 2])
    save('unsupported.bin', bytes(random.Random(3).getrandbits(8) for _ in range(2048)))
    save('notes.md', b'# Markdown note\n\nA plain **Markdown** file.\n')
    save('notes.txt', b'A plain text file.\nSecond line.\n')

    if '--large' in sys.argv:
        target = 10 * 1024 * 1024
        save('large-image-heavy.pdf', pdf(pages_text=LECTURE, pad_stream=target - 20 * 1024))
        rnd = random.Random(11)
        media = bytes(rnd.getrandbits(8) for _ in range(1024)) * ((target - 40 * 1024) // 1024)
        write_zip(os.path.join(out, 'large-media.docx'), docx_parts() + [('word/media/image1.png', media)], stored=('word/media/image1.png',))
        text = ''.join(para(f'Paragraph {i}: the mitochondria produce energy for the cell and the nucleus stores its DNA.') for i in range(40000))
        write_zip(os.path.join(out, 'large-text.docx'), docx_parts(text))


if __name__ == '__main__':
    main()
