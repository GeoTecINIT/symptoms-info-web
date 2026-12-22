declare module "bib2json" {
    interface Entry {
        EntryKey: string;
        EntryType: string;
        Fields: Record<string, string>;
    }

    /** `errors` holds one [line, column, offset, message] per problem. */
    function parse(bibtex: string): { entries: Entry[]; errors: [number, number, number, string][] };

    export = parse;
}
