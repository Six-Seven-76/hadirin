export interface ParsedImportRow {
  tempId: string;
  name: string;
  issue: 'blank' | 'duplicate_in_file' | 'duplicate_existing' | null;
}

/**
 * Strips UTF-8 BOM if present.
 */
export function stripUtf8Bom(text: string): string {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

/**
 * Parses a single CSV line handling quoted fields and escaped quotes.
 */
function splitCsvLine(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

function detectDelimiter(headerLine: string): string {
  const commaCount = (headerLine.match(/,/g) ?? []).length;
  const semicolonCount = (headerLine.match(/;/g) ?? []).length;
  return semicolonCount > commaCount ? ';' : ',';
}

/**
 * Parses CSV content (UTF-8 / UTF-8 BOM) recognizing the "Nama Siswa" column.
 * Preserves original roster order and validates blank / duplicate rows.
 */
export function parseStudentCsv(
  rawText: string,
  existingNames: string[] = []
): { rows: ParsedImportRow[]; detectedHeader: boolean; error: string | null } {
  const cleaned = stripUtf8Bom(rawText).replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = cleaned.split('\n');

  // Trim trailing completely empty lines caused by final newline, keep internal blanks for detection
  while (lines.length > 0 && lines[lines.length - 1].trim() === '') {
    lines.pop();
  }

  if (lines.length === 0) {
    return {
      rows: [],
      detectedHeader: false,
      error: 'File CSV kosong. Pastikan terdapat kolom "Nama Siswa" dan daftar nama.',
    };
  }

  const firstLine = lines[0];
  const delimiter = detectDelimiter(firstLine);
  const firstCells = splitCsvLine(firstLine, delimiter);

  const normalizedHeaders = firstCells.map((h) => h.trim().toLowerCase());
  let nameColIndex = normalizedHeaders.findIndex(
    (h) => h === 'nama siswa' || h === 'nama_siswa' || h === 'nama lengkap' || h === 'nama'
  );

  let startRow = 1;
  let detectedHeader = true;

  if (nameColIndex === -1) {
    // Check if there's an explicit header like "No" + "Nama Siswa" didn't match, or headerless single-column list
    if (firstCells.length === 1 && firstCells[0].trim().length > 0) {
      nameColIndex = 0;
      startRow = 0;
      detectedHeader = false;
    } else {
      return {
        rows: [],
        detectedHeader: false,
        error: 'Kolom "Nama Siswa" tidak ditemukan pada baris header CSV.',
      };
    }
  }

  const rawNames: string[] = [];
  for (let i = startRow; i < lines.length; i++) {
    const line = lines[i];
    if (line.trim() === '') {
      rawNames.push('');
      continue;
    }
    const cells = splitCsvLine(line, delimiter);
    rawNames.push((cells[nameColIndex] ?? '').trim());
  }

  return {
    rows: evaluateImportNames(rawNames, existingNames),
    detectedHeader,
    error: null,
  };
}

/**
 * Parses multi-line pasted text into import preview rows.
 */
export function parsePastedStudentNames(
  rawText: string,
  existingNames: string[] = []
): ParsedImportRow[] {
  const lines = stripUtf8Bom(rawText)
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n');

  while (lines.length > 0 && lines[lines.length - 1].trim() === '') {
    lines.pop();
  }

  const cleaned = lines.map((line) => {
    const trimmed = line.trim();
    // Strip optional leading numbering like "1. Budi" or "1) Budi"
    const stripped = trimmed.replace(/^\d+[.)]\s+/, '').trim();
    return stripped;
  });

  // Skip header if user pasted "Nama Siswa" as first line
  if (cleaned.length > 0 && cleaned[0].toLowerCase() === 'nama siswa') {
    cleaned.shift();
  }

  return evaluateImportNames(cleaned, existingNames);
}

/**
 * Evaluates a list of candidate names for blank entries and duplicates.
 */
export function evaluateImportNames(
  names: string[],
  existingNames: string[] = []
): ParsedImportRow[] {
  const existingSet = new Set(existingNames.map((n) => n.trim().toLowerCase()).filter(Boolean));
  const seenInFile = new Set<string>();

  return names.map((raw, idx) => {
    const trimmed = raw.trim();
    const key = trimmed.toLowerCase();

    let issue: ParsedImportRow['issue'] = null;
    if (!trimmed) {
      issue = 'blank';
    } else if (existingSet.has(key)) {
      issue = 'duplicate_existing';
    } else if (seenInFile.has(key)) {
      issue = 'duplicate_in_file';
    }

    if (trimmed) {
      seenInFile.add(key);
    }

    return {
      tempId: `import_${idx}_${Math.random().toString(36).slice(2, 7)}`,
      name: raw,
      issue,
    };
  });
}

export function revalidateImportRows(
  rows: ParsedImportRow[],
  existingNames: string[] = []
): ParsedImportRow[] {
  const evaluated = evaluateImportNames(
    rows.map((r) => r.name),
    existingNames
  );
  return rows.map((row, idx) => ({
    ...row,
    issue: evaluated[idx].issue,
  }));
}
