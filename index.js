// chat-tree: a conversation that can branch. Edit a message, regenerate a reply, fork from any point,
// compare branches, and always get the plain message list for the branch you are on. Zero dependencies.

export class ChatTree {
  /** @param {{system?: string}} [opts] */
  constructor({ system } = {}) { this.nodes = new Map(); this.head = null; this._n = 0; this.system = system ?? null; }

  /** Add a message as a child of `parent` (default: the current head). The new message becomes the head. Returns its id. */
  add(message, parent = this.head) {
    if (typeof message === 'string') throw new TypeError('add() needs a message object like { role, content }');
    if (parent != null && !this.nodes.has(parent)) throw new Error(`Unknown parent "${parent}"`);
    const id = 'n' + (++this._n);
    this.nodes.set(id, { id, parent: parent ?? null, children: [], message });
    if (parent != null) this.nodes.get(parent).children.push(id);
    this.head = id; return id;
  }
  user(content, parent) { return this.add({ role: 'user', content }, parent); }
  assistant(content, parent) { return this.add({ role: 'assistant', content }, parent); }

  /** Make `id` the current head (to continue the conversation from there). */
  checkout(id) { this._need(id); this.head = id; return this; }

  /** Replace a message: adds a sibling with the new content (the old one stays as another branch) and moves the head to it. */
  edit(id, message) {
    const n = this._need(id), m = typeof message === 'string' ? { ...n.message, content: message } : message;
    return this.add(m, n.parent);
  }
  /** Ask for another answer: adds a new empty sibling slot for an assistant message. Returns the parent id to continue from. */
  regenerate(id) { const n = this._need(id); this.head = n.parent; return n.parent; }

  /** Messages from the root to `id` (default: the head), ready to send to a model. */
  messages(id = this.head, { withSystem = true } = {}) {
    const out = [];
    for (let n = id == null ? null : this._need(id); n; n = n.parent == null ? null : this.nodes.get(n.parent)) out.push(n.message);
    out.reverse();
    return withSystem && this.system ? [{ role: 'system', content: this.system }, ...out] : out;
  }
  /** Ids from the root to `id`. */
  path(id = this.head) { const p = []; for (let n = id == null ? null : this._need(id); n; n = n.parent == null ? null : this.nodes.get(n.parent)) p.push(n.id); return p.reverse(); }
  get(id) { return this._need(id).message; }
  children(id) { return [...this._need(id).children]; }
  siblings(id) { const n = this._need(id); return n.parent == null ? [...this.roots()] : this.nodes.get(n.parent).children.slice(); }
  roots() { return [...this.nodes.values()].filter(n => n.parent == null).map(n => n.id); }
  /** Ids of the last message of every branch. */
  leaves() { return [...this.nodes.values()].filter(n => n.children.length === 0).map(n => n.id); }
  /** Position among siblings, e.g. { index: 1, total: 3 } for the "2 / 3" switcher in a chat UI. */
  position(id) { const s = this.siblings(id); return { index: s.indexOf(id), total: s.length }; }

  /** The latest common message of two branches, and what is different after it. */
  compare(a, b) {
    const pa = this.path(a), pb = this.path(b); let i = 0;
    while (i < pa.length && i < pb.length && pa[i] === pb[i]) i++;
    return { common: pa.slice(0, i), commonId: i ? pa[i - 1] : null, onlyA: pa.slice(i), onlyB: pb.slice(i) };
  }
  /** Delete a message and everything after it. The head moves to the parent if it was inside. */
  remove(id) {
    const n = this._need(id), gone = new Set(), walk = (x) => { gone.add(x); this.nodes.get(x).children.forEach(walk); }; walk(id);
    if (n.parent != null) { const p = this.nodes.get(n.parent); p.children = p.children.filter(c => c !== id); }
    for (const g of gone) this.nodes.delete(g);
    if (gone.has(this.head)) this.head = n.parent; return gone.size;
  }
  /** Drop everything except the path to `id` (e.g. after the user picks the answer they like). */
  keepOnly(id = this.head) {
    const keep = new Set(this.path(id)); for (const k of [...this.nodes.keys()]) if (!keep.has(k)) this.nodes.delete(k);
    for (const n of this.nodes.values()) n.children = n.children.filter(c => keep.has(c)); return this;
  }

  /** Text drawing of the whole tree; the head is marked with *. */
  render({ width = 60 } = {}) {
    const lines = [], line = (id) => { const n = this.nodes.get(id), t = String(typeof n.message.content === 'string' ? n.message.content : JSON.stringify(n.message.content)).replace(/\s+/g, ' ');
      return `${n.message.role}: ${t.length > width ? t.slice(0, width - 1) + '…' : t}${id === this.head ? '  *' : ''}`; };
    const walk = (id, prefix, last, root) => { lines.push(root ? line(id) : prefix + (last ? '└─ ' : '├─ ') + line(id));
      const ch = this.nodes.get(id).children, np = root ? '' : prefix + (last ? '   ' : '│  ');
      ch.forEach((c, i) => walk(c, np, i === ch.length - 1, false)); };
    this.roots().forEach(r => walk(r, '', true, true)); return lines.join('\n');
  }

  toJSON() { return { system: this.system, head: this.head, n: this._n, nodes: [...this.nodes.values()] }; }
  static fromJSON(j) {
    const t = new ChatTree({ system: j.system }); t.head = j.head; t._n = j.n;
    for (const n of j.nodes) t.nodes.set(n.id, { ...n, children: [...n.children] }); return t;
  }
  /** Build a tree from a plain message list (a single branch). */
  static from(messages, opts) { const t = new ChatTree(opts); for (const m of messages) if (m.role === 'system' && !t.system && !t.nodes.size) t.system = m.content; else t.add(m); return t; }
  _need(id) { const n = this.nodes.get(id); if (!n) throw new Error(`Unknown message "${id}"`); return n; }
  get size() { return this.nodes.size; }
}
