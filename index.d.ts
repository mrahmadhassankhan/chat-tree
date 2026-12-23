export interface Message { role: string; content: any; [k: string]: any }
export class ChatTree {
  constructor(opts?: { system?: string });
  head: string | null; system: string | null; readonly size: number;
  add(message: Message, parent?: string | null): string;
  user(content: string, parent?: string | null): string;
  assistant(content: string, parent?: string | null): string;
  checkout(id: string): this;
  edit(id: string, message: string | Message): string;
  regenerate(id: string): string | null;
  messages(id?: string | null, opts?: { withSystem?: boolean }): Message[];
  path(id?: string | null): string[];
  get(id: string): Message;
  children(id: string): string[];
  siblings(id: string): string[];
  roots(): string[];
  leaves(): string[];
  position(id: string): { index: number; total: number };
  compare(a: string, b: string): { common: string[]; commonId: string | null; onlyA: string[]; onlyB: string[] };
  remove(id: string): number;
  keepOnly(id?: string): this;
  render(opts?: { width?: number }): string;
  toJSON(): unknown;
  static fromJSON(json: any): ChatTree;
  static from(messages: Message[], opts?: { system?: string }): ChatTree;
}
