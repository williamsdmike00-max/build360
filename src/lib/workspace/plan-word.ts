import { sections } from "@/lib/workspace/plan";

const encoder = new TextEncoder();

// DOCX uses ZIP. These three small OOXML parts need only the uncompressed
// storage method, ASCII paths, CRC-32 and a central directory.
function zip(parts: Record<string, string>) {
  const files: BlobPart[] = [];
  const directory: BlobPart[] = [];
  let offset = 0;
  let size = 0;
  const count = Object.keys(parts).length;
  for (const [path, xml] of Object.entries(parts)) {
    const name = encoder.encode(path);
    const data = encoder.encode(xml);
    let crc = -1;
    for (const byte of data) {
      crc ^= byte;
      for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(12, 33, true); // DOS date 1980-01-01
    local.setUint32(14, ~crc, true);
    local.setUint32(18, data.length, true);
    local.setUint32(22, data.length, true);
    local.setUint16(26, name.length, true);
    files.push(local, name, data);

    const entry = new DataView(new ArrayBuffer(46));
    entry.setUint32(0, 0x02014b50, true);
    entry.setUint16(4, 20, true);
    new Uint8Array(entry.buffer, 6, 26).set(new Uint8Array(local.buffer, 4));
    entry.setUint32(42, offset, true);
    directory.push(entry, name);
    offset += local.byteLength + name.length + data.length;
    size += entry.byteLength + name.length;
  }
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, count, true);
  end.setUint16(10, count, true);
  end.setUint32(12, size, true);
  end.setUint32(16, offset, true);
  return new Blob([...files, ...directory, end], {
    type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  });
}

function paragraph(value: string, size?: number) {
  const text = Array.from(value).filter((char) => char === "\t" || (char >= " " && char !== "\ufffe" && char !== "\uffff"))
    .join("").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  const heading = size ? `<w:pPr><w:keepNext/><w:spacing w:before="240"/></w:pPr>` : "";
  const style = size ? `<w:rPr><w:b/><w:sz w:val="${size}"/></w:rPr>` : "";
  return `<w:p>${heading}<w:r>${style}<w:t xml:space="preserve">${text}</w:t></w:r></w:p>`;
}

export function wordDocument(name: string, plan: Record<string, string>) {
  const content = sections.flatMap((title) => {
    const text = plan[title]?.trim() ? plan[title] : "Awaiting content";
    return [paragraph(title, 30), ...text.split(/\r\n?|\n/).map((line) => paragraph(line))];
  });
  return zip({
    "[Content_Types].xml": `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
      <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
      <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
    </Types>`,
    "_rels/.rels": `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
      <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
    </Relationships>`,
    "word/document.xml": `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
      <w:body>${paragraph(name + " · Business plan", 40)}${content.join("")}</w:body>
    </w:document>`,
  });
}
