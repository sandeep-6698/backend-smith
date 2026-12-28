const SCALARS = ["String", "Number", "Boolean", "Date"];

const HELP = `Types: ${SCALARS.join(", ")}, A|B (enum), [Type], {a:Type b:Type}, [{a:Type}], ref(Model).`;

const fail = (field: string, reason: string): never => {
    throw new Error(`Invalid field "${field}": ${reason}. ${HELP}`);
};

/** Splits on whitespace that is not inside [] or {}, so unquoted nested fields still work. */
const tokenize = (input: string): string[] => {
    const tokens: string[] = [];
    let depth = 0;
    let current = "";
    for (const char of input) {
        if (char === "{" || char === "[") depth++;
        if (char === "}" || char === "]") depth--;
        if (/\s/.test(char) && depth === 0) {
            if (current) tokens.push(current);
            current = "";
        } else {
            current += char;
        }
    }
    if (depth !== 0) fail(current, "unbalanced brackets");
    if (current) tokens.push(current);
    return tokens;
};

const toScalar = (type: string) => SCALARS.find((s) => s.toLowerCase() === type.toLowerCase());

const isEnum = (value: string) => /^[\w-]+(\|[\w-]+)+$/.test(value);

const normalize = (field: string, nested = false): string => {
    const match = field.match(/^(\*?[A-Za-z_]\w*):(.+)$/);
    if (!match) {
        return fail(field, "expected name:Type, where the name has only letters, digits and _");
    }
    const [, name, value] = match;

    const scalar = toScalar(value);
    if (scalar) return `${name}:${scalar}`;
    if (isEnum(value)) return field;
    if (!nested && /^ref\(\w+\)$/.test(value)) return field;

    const array = value.match(/^\[([^{}[\]]+)\]$/);
    if (array) {
        const item = toScalar(array[1]);
        if (item) return `${name}:[${item}]`;
        if (isEnum(array[1])) return field;
    }

    const object = value.match(/^(\[?)\{([^{}[\]]+)\}(\]?)$/);
    if (!nested && object && Boolean(object[1]) === Boolean(object[3])) {
        const inner = tokenize(object[2]).map((child) => normalize(child, true));
        return `${name}:${object[1]}{${inner.join(" ")}}${object[3]}`;
    }

    return fail(field, "unknown or unsupported type");
};

export const formatFieldArgsHepler = (fields: string[]): string[] => {
    const input = fields.join(" ").replace(/\s*\|\s*/g, "|");
    return tokenize(input).map((field) => normalize(field));
};
