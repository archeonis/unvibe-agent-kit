/** Parse JSON while refusing ambiguous duplicate decoded object keys. */
export function parseStrictJson(text:string, reviver?: (this:object,key:string,value:unknown,context?:{source:string})=>unknown):unknown {
  const parsed:unknown=JSON.parse(text,reviver);
  const objects:(Set<string>|null)[]=[];
  for (const token of text.matchAll(/"(?:[^"\\]|\\[\s\S])*"(\s*:)?|[{}\[\]]/gu)) {
    switch (token[0]) {
      case "{": objects.push(new Set()); break;
      case "[": objects.push(null); break;
      case "}": case "]": objects.pop(); break;
      default: if (token[1]) {
        const key=JSON.parse(token[0].slice(0,-token[1].length)) as string;
        const keys=objects.at(-1);
        if (!keys || keys.has(key)) throw new TypeError("JSON includes duplicate object keys");
        keys.add(key);
      }
    }
  }
  return parsed;
}
