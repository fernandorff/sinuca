// Changes numbers in the text of the files, one value at a time, so that the diff is only the lines that changed. No disk.
import { changesOf, parseFile, type Data, type FileName } from './data.ts';

export type Edit = { file: FileName; field: string; value: number | string };
export type Texts = Record<FileName, string>;

// what a field holds now: "cushionReturn", "powers.bombSpeed". Lists of seats are a rule of the mode and not a number to tune
export function valueAt(data: Data, file: FileName, field: string): number | string {
  let x: unknown = data[file];
  for (const key of field.split('.')) {
    if (typeof x !== 'object' || x === null || !Object.hasOwn(x, key)) throw new Error(`${file}.json, ${field}: campo desconhecido`);
    x = (x as Record<string, unknown>)[key];
  }
  if (typeof x !== 'number' && typeof x !== 'string') throw new Error(`${file}.json, ${field}: não é um número que se ajusta`);
  return x;
}

function replaceValue(text: string, field: string, value: number | string): string {
  let from = 0;
  for (const key of field.split('.')) {
    const found = new RegExp(`"${key}"\\s*:\\s*`, 'g');
    found.lastIndex = from;
    if (!found.exec(text)) throw new Error(`${field}: não achei no texto do arquivo`);
    from = found.lastIndex;
  }
  return text.slice(0, from) + JSON.stringify(value) + text.slice(from).replace(/^[^\s,}]+/, '');
}

// all of them or none: throws with the field that is wrong
export function edit(texts: Texts, data: Data, edits: Edit[]): { texts: Texts; data: Data } {
  const out = { texts: { ...texts }, data: { ...data } };
  for (const { file, field, value } of edits) {
    if (!Object.hasOwn(data, file)) throw new Error(`${file}: não é um dos arquivos`);
    if (valueAt(out.data, file, field) === value) throw new Error(`${file}.json, ${field}: já é ${JSON.stringify(value)}`);
    const text = replaceValue(out.texts[file], field, value);
    let parsed: Data[FileName];
    try {
      parsed = parseFile(file, text);
    } catch (e) {
      throw new Error(`${file}.json, ${(e as Error).message}`);
    }
    const next = { ...out.data, [file]: parsed };
    // the text was changed by hand of code, so it is read back: that field and no other
    const moved = changesOf(out.data, next);
    if (moved.length !== 1 || moved[0].field !== field || moved[0].after !== value) throw new Error(`${file}.json, ${field}: a troca não saiu como pedida`);
    out.texts[file] = text;
    out.data = next;
  }
  return out;
}
