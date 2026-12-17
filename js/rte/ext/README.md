# Extensions

What an editor can do without. Each file builds one module for `editor.add()` and adds nothing by
itself; the file of the same name in the root adds it with its defaults:

```js
import './tables.js';                            // on, with the defaults
```

```js
import {editor} from './rte.js';                 // set up by the application
import {blockStyles} from './ext/blocks.js';

editor.add(blockStyles([{name: 'lead', label: 'Lead', selector: 'p.lead', tag: 'p'}]));
```

`ai.js` has no defaults to add, so its root entry only passes the factory on.

## Boundaries

- An extension imports from `../rte.js` and from this folder, never from `src/`. Whatever it needs
  from the kernel, `rte.js` exports. `src/` can then change freely, and become one file.
- `src/` never imports from here.
- `contextual.js`, `handles.js`, and `caret.js` are shared by extensions and are no modules.
- `ai-dialog.js` belongs to `ai.js`, which loads it when the command first runs.

`tests/boundaries.test.js` checks the first two. The contract of a module — commands, toolbar
controls, `setup()`, `attach()` — is in [`src/client/README.md`](../src/client/README.md).

## Block styles, classes, images, links

The optional `blocks.js` entry adds the block-style control. A host may name its
own with `--u2-rte-blocks: Absatz(p), Lead(p.lead), Notiz(p[data-note])`:
`declaredStyles()` turns each selector into a style whose tag is created and
whose conditions are written and cleared with it, so a block class needs no code.
Recognition takes the most specific match, which is why a plain tag and its
variants can be declared side by side.

The optional `classes.js` entry adds a content-class control. Its choices come
from the host's `--u2-rte-classes`, so its toolbar select is filled per surface
rather than at registration: a module control may declare `options` as a
function of the surface, and the client refills that select before the toolbar
is shown. The same declaration is what the sanitizer keeps and what
presentation cleanup leaves alone.

One set of classes is one mark and therefore one either-or choice. A field that
combines axes — a colour *and* an alignment — names them in
`--u2-rte-class-groups: color(Red Green), align(Left Center Right)`, and each set
becomes a section of the same menu: exclusive in itself, free of the others.

The control is a menu rather than a select for that reason: a select carries one
value, and the whole point is carrying one from each set. It is also why the
sections can come from CSS at all — a toolbar builds its controls once, when a
module is registered, so how many *controls* there are cannot depend on a host,
while what one control *contains* is read per surface like every other choice.

The names still have to be in `--u2-rte-classes`: what may exist and what is
offered are separate questions, and a class foreign content may carry needs no
control at all.

The optional `images.js` entry frames a selected image, with handles on its
trailing edges and its alt text in a field below it. Both come and go with the
selection and neither takes the focus by appearing, so naming an image is one
click away and nothing has to be opened. The name is written as it is typed, so
Enter has nothing to confirm: it hands the caret back to the text, after the
image.

The optional `link.js` entry adds a contextual link editor. Its `link` command
is an ordinary `valueMark`, so any other UI can drive the same create, change,
and remove path; the module supplies one form.

That form is where the caret is: it appears on its own when the caret enters a
link, anchored on the link rather than on the selection, and goes when the caret
leaves — the same rule the table and image handles follow. Appearing therefore
never takes the focus, because someone is typing. What is left for the toolbar
control is the one thing that is a decision: turning a selection into a link, and
at an existing link handing it the keyboard.

The form has no Apply and no Remove: what its fields say is what the link is, as
it is typed, and an emptied address says there is no link — the form stays on the
text, so the same words can be linked again.
Each edit runs the command marked as ongoing input, so history keeps a whole
address as one step rather than one per keystroke. Marking the link moves the
document selection into it and an engine follows that with focus, so the field
being typed into gets focus back with its caret intact — otherwise the second
character would land in the editor. What it edits is one link, decided when it
appeared — not wherever the caret has moved on to, or a pending edit would land
somewhere else the moment the caret did. Enter and Escape hand the caret back to
the text — after the link, not inside it, because whoever just made one wants to
keep writing without it. Neither dismisses the form: it goes because the caret
has left the link, and with every edit already applied one key has nothing left
to confirm and the other nothing to undo.

Beside the address sits a way to open it in a new tab, shown only while the
address is one the browser can follow: an application scheme — a page id, a
record reference — is a link the editor understands and the browser does not. The address is a plain text field on
purpose: native url validation rejects relative paths, fragments, and
application schemes and would silently block the form, while which protocols are
acceptable is the sanitizer's decision.

What an address means is the application's decision, and `linkEditor()` takes
two hooks for it. `normalize(value, surface)` receives the finished value
once, when the form is done, and may complete a bare domain, map an address into
a scheme of its own, or derive `rel` and `target` from it; what it returns is
what gets written and shown. Not per keystroke, which would rewrite a half-typed
address under the caret — and not when the field is left either: marking the link
takes the focus away and hands it back on every keystroke, so leaving a field is
not an event this form can wait for. `suggest(text, surface)` is asked, possibly
asynchronously, what a *new* link should point at, given the text it is being put
on; its answer is used only while the form is still open on the same link and
the address is still empty. It is offered rather than applied — it stands in the
field, selected so one keystroke replaces it, and becomes the link when the form
is done. Applying it at once would mark the link, and marking moves the selection
into it and the focus after that, throwing whoever asked for a link back into the
text before they had seen the answer.

`complete(text, surface)` is asked what addresses go with what is being typed and
answers with entries `{value, label}` — or `{value, html}` for a row with markup,
which the form writes through `setHTML()`, so the platform sanitizes it; where an
engine does not ship that yet, the entry shows its address instead. The form
renders its own list rather than a native datalist, which cannot show markup: the
arrow keys move through it, Enter takes the current entry, Escape closes the list
before it closes the form, and a pointer does the same. One question is in flight
at a time, and a late answer to a word that has since changed is dropped.

## Highlight

`highlight.js` offers `<mark>` as one more inline mark: the command `highlight`, its key
Ctrl/Command+Shift+H, and the adapter `highlightHtml`.

## Contextual UI

Contextual UI goes with the editing session and comes back with it, and it draws
only while there is one. A selection is not a session: engines leave a selection
inside an editable nobody focused — clicking beside one does that — and the core
captures it before deciding that no session follows. Drawing on that capture
would put a link form or a set of handles on a caret the keyboard cannot reach,
which is what the toolbar already refuses. `follows()` owns that lifecycle for
every module that draws one: selection, content, and the
session's return, because coming back to the selection a module was already
showing for is no selection change and would otherwise leave its handles or its
form behind. A module that has more of its own to hear ends it with the same
signal, the way the table handles listen for typing.

## Image frame, table handles, source view

The optional `images.js` entry frames a selected image with three handles on its
trailing edges: the bottom-right corner keeps the proportion, the right edge
changes only the width and the bottom edge only the height. An image sits in a
text flow with its top and start edges held in place, so dragging the other side
is the only direction that grows it where the eye expects — a handle on a
leading edge would move the picture rather than resize it. A drag moves the
frame only and the size is written once when it is released, so a resize is one
undo step rather than a trail of them. Selecting the image that was clicked is
not its job: the input pipeline selects any atomic element a click lands on.
What is resizable is a selector, so any atomic element can be made sizeable.

The optional `tables.js` entry puts its actions on the table itself. Row handles
run down the table's left edge and column handles along its top, each lined up
with the cell the caret is in: add before, delete, add after. A handle whose
command cannot run is disabled rather than hidden, so the row of three keeps its
shape. Only `insertTable` is a toolbar control, because it applies where no
table is.

The layer is one per editor, lives in the browser top layer, and is repositioned
from selection, change, input, scroll, and resize — never from a timer.

The optional `source.js` entry adds a modal HTML source view. Its dialog wraps
its text area in `<u2-code>`: where that element is defined it takes the area
over and highlights it, and where it is not the area renders on its own.
Highlighting is therefore an enhancement, never a dependency — `sourceView()`
alone imports nothing, and the root entry passes a `highlight` loader that pulls
`u2/el/code` before the first open. Closing without applying restores the caret
the view was opened on.

## Visible line breaks

The optional root `breaks.js` entry is the first lifecycle extension:

```js
import './breaks.js';
```

```css
[contenteditable] {
    --u2-rte-show-breaks: true;
    --u2-rte-toolbar: bold breaks;
}
```

The CSS property chooses the initial view state when a surface connects.
Leaving `breaks` out of the toolbar list gives an always-on display with no
toggle. The `showBreaks` command runs outside an editing transaction, so it
emits a command event but no content-change event and never enters history.

The extension does not insert markers beside `<br>` nodes. One extension-owned
top-layer overlay contains presentation-only marks and is allocated only while
at least one surface shows them. A single root scroll listener, resize listener,
and `ResizeObserver` schedule all visible surfaces together; input and editor
changes schedule their own surface. Removing the extension restores its host
attributes, overlay, styles, observers, and listeners. Document and ShadowRoot
cores keep all of those resources in their own root. Nested editable surfaces
own their own `<br>` markers, so an outer surface never duplicates them.

## Optional Unstyle

The optional root `unstyle.js` entry adds a selection-only `unstyle` action:

```js
import './unstyle.js';
```

```css
[contenteditable] { --u2-rte-toolbar: bold unstyle; }
```

Each click applies the first remaining presentation level. The button disables
when the selection has nothing covered by the policy. `unstyles(levels,
options)` creates a replacement module with application levels, command/control
names, label, and text. The underlying policy also cleans safely parsed
external fragments; the toolbar contains no paste-specific logic.

## Optional assistant

`aiView(options)` adds a prompt over the whole field, shown beside the original
with the answer in an editable pane. Applying writes it back through the source
path, so a model's output is external input like any other and meets the
sanitizer. Which model answers is application policy, so `request` is mandatory
and has no default:

```js
import {editor} from './rte.js';
import {aiView} from './ai.js';

editor.add(aiView({
    request: ({prompt, html}) => ask(prompt, html),   // returns html
    prompts: ['Shorten', 'Continue', 'Fix spelling'], // optional suggestions
    diff: (original, edited) => mark(original, edited), // optional third pane
}));
```

`request({prompt, html})` receives the field's serialized content and returns
its replacement, as a promise or directly. `surface` comes along rather than a
digest of it: `surface.config` says what the field allows — with `null` where
nothing is restricted — because an answer using anything else is cleaned away on
the way back in, and `surface.element` is where an application reads whatever
else its own fields carry; a rejection is shown as an alert
(`js/dialog`) and leaves the panes and the field untouched. `prompts` fills a datalist beside the
input. Without `diff` the dialog shows two panes — comparing two HTML strings is
a library question, not an editor one, so none is pulled in. Answers that arrive
after the next prompt, or after the dialog closed, are dropped.

`rte.js` does not install it, and `ai.js` exports only the factory: an assistant
without a configured request would be a button that cannot work.

## Handles

`Handles` is a set of buttons placed around something, with an optional frame
drawn behind them. It owns no editor concept: a caller says where each handle
goes and what pressing one means, so anything with a rectangle can use it —
inside this engine or outside it.

```js
const handles = new Handles(chrome.root, {
    name: 'tables',
    handles: [{name: 'rowAfter', label: 'Row below', text: '+'}],
    action: name => …,
    press: name => …,
});
handles.show().place('rowAfter', x, y).disable('rowAfter', false);
```

Given a shadow root it places itself inside it and registers its stylesheet
there. Given a document it makes an encapsulated root of its own, so it works
just as well outside an editor.

Both its listeners are on the containing root rather than the host: an event
that is not composed never leaves the shadow tree it happened in. Pressing a
handle prevents its default, because pointing at editor chrome must never move
the selection it acts on.

The glyph inside a handle is centred with `text-box: trim-both cap alphabetic`,
which trims the font's leading so a bare `+` or `×` sits on its optical centre
rather than its metric one. Where that is unsupported the flex centring alone
still applies.
