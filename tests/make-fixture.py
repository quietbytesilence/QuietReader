import zipfile
from pathlib import Path
out=Path(__file__).with_name("sample.epub")
paragraphs="".join(f"<p>Parágrafo {i}. O silêncio da biblioteca convidava o leitor a permanecer. As palavras passavam lentamente, como pequenas janelas abertas para outros mundos. Era possível perceber a mudança do tempo quando a luz da tarde se deslocava sobre a mesa.</p>" for i in range(1,72))
files={
"META-INF/container.xml":'''<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>''',
"OEBPS/content.opf":'''<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">qr-test</dc:identifier><dc:title>Um silêncio de papel</dc:title><dc:creator>QuietReader</dc:creator><dc:language>pt-BR</dc:language><meta property="dcterms:modified">2026-12-18T00:00:00Z</meta></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/><item id="c1" href="ch1.xhtml" media-type="application/xhtml+xml"/><item id="c2" href="ch2.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="c1"/><itemref idref="c2"/></spine></package>''',
"OEBPS/nav.xhtml":'''<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><head><title>Sumário</title></head><body><nav epub:type="toc"><ol><li><a href="ch1.xhtml">O começo</a></li><li><a href="ch2.xhtml#janela">A janela</a></li></ol></nav></body></html>''',
"OEBPS/ch1.xhtml":f'''<html xmlns="http://www.w3.org/1999/xhtml" lang="pt-BR"><head><title>O começo</title></head><body><h1>O começo</h1>{paragraphs}<p><a href="ch2.xhtml#janela">Próxima seção</a></p></body></html>''',
"OEBPS/ch2.xhtml":'''<html xmlns="http://www.w3.org/1999/xhtml" lang="pt-BR"><head><title>A janela</title></head><body><h1 id="janela">A janela</h1><p>Palavra rara: constelação. O tempo parecia passar devagar.</p><p>Fim do livro de teste.</p></body></html>'''
}
with zipfile.ZipFile(out,"w") as z:
 z.writestr("mimetype","application/epub+zip",compress_type=zipfile.ZIP_STORED)
 for n,s in files.items():z.writestr(n,s,compress_type=zipfile.ZIP_DEFLATED)
print(out)
