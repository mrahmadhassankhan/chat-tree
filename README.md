# chat-tree

**A chat history that can branch.** Edit a message, regenerate an answer, fork from any point, compare two branches, and always get the plain message list for the branch you are on.

Every chat app with an "edit" button or a "2 / 3" answer switcher needs this, and so does any agent that tries several options. Until now everyone rebuilt it by hand on top of an array. `chat-tree` is that data structure: small, tested, serialisable, zero dependencies. Node 18+ and browsers.

```js
import { ChatTree } from 'chat-tree';

const t = new ChatTree({ system: 'Be brief.' });
t.user('Capital of France?'); t.assistant('Paris.');
const q = t.user('And Germany?'); t.assistant('Berlin.');

t.edit(q, 'And Italy?');          // a new branch; the old one is kept
t.assistant('Rome.');

console.log(t.render());
```

```
user: Capital of France?
└─ assistant: Paris.
   ├─ user: And Germany?
   │  └─ assistant: Berlin.
   └─ user: And Italy?
      └─ assistant: Rome.  *
```

`*` marks where you are. Send the current branch to any model:

```js
const reply = await openai.chat.completions.create({ model, messages: t.messages() });
t.assistant(reply.choices[0].message.content);
```

## API

| Method | What it does |
|---|---|
| `add(message, parent?)` / `user(text)` / `assistant(text)` | add a message under the head (or under `parent`); it becomes the head |
| `edit(id, textOrMessage)` | add a sibling with new content, keep the old branch, move the head to it |
| `regenerate(id)` | go back to the parent of an answer so the next `assistant()` is another answer |
| `checkout(id)` | continue the conversation from any message |
| `messages(id?, { withSystem })` | the messages from the root to `id` (default: head), ready for a model |
| `path(id?)`, `get(id)`, `children(id)`, `siblings(id)`, `roots()`, `leaves()` | walk the tree |
| `position(id)` | `{ index, total }` for the "2 / 3" switcher |
| `compare(a, b)` | the fork point and what is different after it |
| `remove(id)` | delete a message and everything after it |
| `keepOnly(id?)` | keep only the branch you chose |
| `render()` | text drawing of the tree |
| `toJSON()` / `ChatTree.fromJSON(json)` | save and load |
| `ChatTree.from(messages)` | start from a normal message array |

Message objects are yours: `{ role, content, tool_calls, ... }` are stored as they are.

## License

MIT
