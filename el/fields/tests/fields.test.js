import { test, truthy, equal, near, fixture, until, frame, user } from '../../../u2/tests/harness.js';
import { accessible, accessibleName } from '../../../u2/tests/a11y.js';
import U2Fields from '../fields.js';
customElements.define('u2-fields', U2Fields);

const pairs = el => [...el.container.querySelectorAll(':scope > label')].map(label => {
    const [labelSlot, inputSlot] = label.querySelectorAll('slot');
    return [labelSlot.assignedNodes().map(n => n.textContent.trim()).join('') || labelSlot.textContent, inputSlot.assignedNodes()[0]?.getAttribute('name')];
});

test('the content before a field is its label', () => {
    const el = fixture('<u2-fields>Name <input name=name> E-Mail <input name=email type=email></u2-fields>');
    equal(pairs(el), [['Name', 'name'], ['E-Mail', 'email']]);
});

test('elements before a field are its label too', () => {
    const el = fixture('<u2-fields><b>Bold</b> label <select name=s><option>x</select></u2-fields>');
    equal(pairs(el), [['Boldlabel', 's']]);
});

test('without content the label comes from aria-label, title, name', () => {
    const el = fixture('<u2-fields><input name=a aria-label="Aria"><input name=b title="Title"><input name=c></u2-fields>');
    equal(pairs(el), [['Aria', 'a'], ['Title', 'b'], ['c', 'c']]);
});

test('a click on the label focuses its field', async () => {
    const el = fixture(`<u2-fields>
        Bezeichnung <input name=feld>
    </u2-fields>`);
    equal(accessibleName(el.querySelector(':scope > input')), 'Bezeichnung');
    equal(el.values, {feld: ''});
    if (user.available) await user.click(el.container.querySelector('slot'));
    else el.container.querySelector('label').click();
    truthy(document.activeElement === el.querySelector('input'), 'the input is focused');
});

test('clicking a label toggles a checkbox exactly once', async () => {
    const el = fixture('<u2-fields>Accept <input type=checkbox></u2-fields>');
    const input = el.querySelector('input');
    if (user.available) await user.click(el.container.querySelector('slot'));
    else el.container.querySelector('label').click();
    truthy(input.checked);
    input.click();
    truthy(!input.checked);
});

test('native and explicit names take priority over generated names', () => {
    const el = fixture('<u2-fields>Visible<input aria-label=Author><label for=field>Native</label><input id=field></u2-fields>');
    const [first, second] = el.querySelectorAll('input');
    equal(accessibleName(first), 'Author');
    equal(accessibleName(second), 'Native');
    truthy(!second.hasAttribute('aria-label'));
});

test('generated names follow the label and are removed when the input leaves', async () => {
    const el = fixture('<u2-fields>First <input name=field></u2-fields>');
    const input = el.firstElementChild;
    el.firstChild.data = 'Second ';
    await until(() => accessibleName(input) === 'Second');
    input.remove();
    await until(() => !input.hasAttribute('aria-label'));
});

test('nested label text activates the field, links and cancelled clicks do not', () => {
    const el = fixture('<u2-fields><b><em>Accept</em></b> <a href=#>terms</a><input type=checkbox></u2-fields>');
    const input = el.querySelector('input');
    const text = el.querySelector('em');
    el.addEventListener('click', e => e.preventDefault(), {once: true});
    el.querySelector('a').click();
    truthy(!input.checked);
    text.addEventListener('click', e => e.preventDefault(), {once: true});
    text.click();
    truthy(!input.checked);
    text.click();
    truthy(input.checked);
});

test('disabled controls and native labels are not activated twice', () => {
    const el = fixture('<u2-fields>Off<input type=checkbox disabled><label for=accept>Accept</label><input id=accept type=checkbox></u2-fields>');
    const [off, accept] = el.querySelectorAll('input');
    el.container.firstElementChild.click();
    truthy(!off.checked);
    el.querySelector('label').click();
    truthy(accept.checked);
});

test('author changes to generated names survive updates and removal', async () => {
    const el = fixture('<u2-fields>First <input></u2-fields>');
    const input = el.firstElementChild;
    input.setAttribute('aria-label', 'Author');
    el.firstChild.data = 'Changed';
    await Promise.resolve();
    input.remove();
    await Promise.resolve();
    equal(input.getAttribute('aria-label'), 'Author');
});

test('custom form elements count as fields (form or name)', () => {
    const el = fixture('<u2-fields>Rating <x-field name=stars></x-field></u2-fields>');
    equal(pairs(el), [['Rating', 'stars']]);
});

test('values: like a form would read them', () => {
    const el = fixture(`<u2-fields>
        <input name=text value=t><input type=checkbox name=box checked><input type=radio name=r value=a><input type=radio name=r value=b checked>
        <select name=m multiple><option selected>x<option>y<option selected>z</select><input name=off value=1 disabled></u2-fields>`);
    equal(el.values, { text: 't', box: true, r: 'b', m: ['x', 'z'] });
});

test('fields added later are paired', async () => {
    const el = fixture('<u2-fields>A <input name=a></u2-fields>');
    el.insertAdjacentHTML('beforeend', 'B <input name=b>');
    await until(() => pairs(el).length === 2);
    equal(pairs(el)[1], ['B', 'b']);
});

test('appending a field keeps existing rows, focus and selection', async () => {
    const el = fixture('<u2-fields>A <input name=a value=abc></u2-fields>');
    const row = el.container.firstElementChild;
    const input = el.firstElementChild;
    input.focus();
    input.setSelectionRange(1, 2);
    el.insertAdjacentHTML('beforeend', 'B <input name=b>');
    await until(() => pairs(el).length === 2);
    truthy(el.container.firstElementChild === row);
    truthy(document.activeElement === input);
    equal([input.selectionStart, input.selectionEnd], [1, 2]);
});

test('switching label sources leaves no stale text or slot assignments', async () => {
    const el = fixture('<u2-fields><input name=a title=First></u2-fields>');
    el.prepend('Visible');
    await until(() => pairs(el)[0][0] === 'Visible');
    equal(el.container.querySelector('slot').textContent, '');
    el.firstChild.remove();
    await until(() => pairs(el)[0][0] === 'First');
    el.replaceChildren(document.createElement('input'));
    await until(() => pairs(el)[0][0] === '');
    el.replaceChildren();
    await until(() => !el.container.childElementCount);
});

test('comments and whitespace are ignored, explicit labels and empty attributes keep their priority', () => {
    const el = fixture(`<u2-fields>
        <!-- comment --> <input type=email>
        <label>Visible</label> <input name=b aria-label=Other>
        <input name=c title="" type=text>
    </u2-fields>`);
    equal(pairs(el), [['email', null], ['Visible', 'b'], ['', 'c']]);
    equal([...el.container.querySelectorAll('slot')].map(slot => slot.part.value),
        ['label', 'input', 'label', 'input', 'label', 'input']);
});

test('reordering and removing fields preserves the actual controls and their state', async () => {
    const el = fixture('<u2-fields><input name=a><input name=b></u2-fields>');
    const [a, b] = el.children;
    a.value = 'edited';
    el.prepend(b);
    await until(() => pairs(el)[0][1] === 'b');
    truthy(el.container.firstElementChild.lastElementChild.assignedElements()[0] === b);
    b.remove();
    await until(() => pairs(el).length === 1);
    equal(pairs(el), [['a', 'a']]);
    truthy(el.firstElementChild === a);
    equal(el.values, {a: 'edited'});
});

test('values keeps the last duplicate, unchecked boxes, files and nested controls', () => {
    const el = fixture(`<u2-fields>
        <input name=a value=first><input name=a value=last>
        <input name=box type=checkbox><input name=choice type=radio>
        <input name=file type=file><div><input name=nested value=x></div>
    </u2-fields>`);
    const {file, ...values} = el.values;
    truthy(file === el.querySelector('[type=file]').files);
    equal(values, {a: 'last', box: false, nested: 'x'});
});

test('author-provided label references survive pairing', () => {
    const el = fixture('<u2-fields><span id=caption>Name</span><input aria-labelledby=caption></u2-fields>');
    equal(el.querySelector('input').getAttribute('aria-labelledby'), 'caption');
});

test('explicit element references survive rebuilding the rows', () => {
    const el = fixture('<u2-fields><span>Name</span><input></u2-fields>');
    const input = el.lastElementChild;
    if (!('ariaLabelledByElements' in input)) return;
    input.ariaLabelledByElements = [el.firstElementChild];
    el.processChildren();
    truthy(input.ariaLabelledByElements?.[0] === el.firstElementChild);
});

test('instances share their grid styles after responsive CSS loads', async () => {
    const a = fixture('<u2-fields>Name <input></u2-fields>');
    const b = fixture('<u2-fields>Email <input></u2-fields>');
    const sheets = el => el.shadowRoot.adoptedStyleSheets;
    await until(() => sheets(a).length === 2 && sheets(b).length === 2);
    truthy(sheets(a).at(-1) === sheets(b).at(-1));
    equal(getComputedStyle(a.container).display, 'grid');
    equal(getComputedStyle(b.container).display, 'grid');
});

test('checkboxes and radios center beside their labels and stack below them on narrow screens', async () => {
    const el = fixture(`<u2-fields style="display:block;width:600px">
        Checkbox <input type=checkbox> Radio <input type=radio>
        Text <input style="width:200px">
    </u2-fields>`);
    const choices = [...el.children].slice(0, 2);
    for (const input of choices) {
        input.style.cssText = 'appearance:none; flex:none; width:1.3em; height:1.3em; margin:0';
        input.assignedSlot.style.paddingBlock = '.5rem';
    }
    const label = input => input.assignedSlot.previousElementSibling.getBoundingClientRect();
    const center = rect => rect.top + rect.height / 2;
    const check = () => {
        for (const input of choices) {
            near(center(input.getBoundingClientRect()), center(label(input)), input.type);
        }
    };
    check();
    el.style.width = '120px';
    await until(() => el.container.matches(':state(forceTop)'));
    for (const input of choices) near(input.assignedSlot.getBoundingClientRect().top, label(input).bottom);
    el.style.width = '600px';
    await until(() => !el.container.matches(':state(forceTop)'));
    check();
});

test('inserted choices, type changes and removal update the reused row', async () => {
    const el = fixture('<u2-fields>Text <input name=text></u2-fields>');
    el.insertAdjacentHTML('afterbegin', 'Accept <input type=checkbox name=accept>');
    const choice = el.firstElementChild;
    const alignment = () => getComputedStyle(el.container.querySelector('slot')).alignSelf;
    await until(() => alignment() === 'center');
    equal(accessibleName(choice), 'Accept');
    el.container.firstElementChild.click();
    equal(el.values, {accept: true, text: ''});
    choice.type = 'text';
    await until(() => alignment() !== 'center');
    choice.type = 'radio';
    await until(() => alignment() === 'center');
    choice.previousSibling.remove();
    choice.remove();
    await until(() => alignment() !== 'center');
    equal(pairs(el), [['Text', 'text']]);
});

// Slotted content can change the required width without resizing the container.
test.todo('adding and removing a wide field switches layout at a fixed width', async () => {
    const el = fixture('<u2-fields style="display:block;width:300px">A <input type=checkbox></u2-fields>');
    const stacked = () => el.container.matches(':state(forceTop)');
    await frame();
    await frame();
    truthy(!stacked());
    el.insertAdjacentHTML('beforeend', 'Extra field <input style="width:280px">');
    await until(stacked, 'labels move to the top');
    el.lastChild.previousSibling.remove();
    el.lastChild.remove();
    await until(() => !stacked(), 'labels move back beside the fields', 300);
});

test.todo('changing label text switches layout at a fixed width', async () => {
    const el = fixture('<u2-fields style="display:block;width:300px">A <input style="width:220px"></u2-fields>');
    const stacked = () => el.container.matches(':state(forceTop)');
    await frame();
    await frame();
    el.firstChild.data = 'A much longer label';
    await until(stacked, 'long label stacks', 300);
    el.firstChild.data = 'A';
    await until(() => !stacked(), 'short label fits again', 300);
});

test('fallback labels follow changing attributes without overwriting author labels', async () => {
    const el = fixture('<u2-fields><input name=first></u2-fields>');
    const input = el.firstElementChild;
    input.name = 'second';
    await until(() => accessibleName(input) === 'second', 'name updated');
    input.title = 'Help';
    await until(() => pairs(el)[0][0] === 'Help', 'title updated');
    input.setAttribute('aria-label', 'Author');
    await until(() => pairs(el)[0][0] === 'Author', 'explicit label updated');
    input.removeAttribute('aria-label');
    await until(() => accessibleName(input) === 'Help', 'title restored');
});

test.todo('a shorter label fits after the stacked container has shrunk', async () => {
    const el = fixture('<u2-fields style="display:block;width:500px">A <input type=checkbox></u2-fields>');
    el.firstChild.data = 'Long label '.repeat(12);
    await until(() => el.container.matches(':state(forceTop)'));
    el.style.width = '180px';
    await frame();
    await frame();
    el.firstChild.data = 'B';
    await until(() => !el.container.matches(':state(forceTop)'), 'short label fits', 300);
});

test('narrow: labels go on top (u2-responsive state forceTop)', async () => {
    const el = fixture('<u2-fields style="display:block;width:120px">A very long label text <input name=a style="width:200px"></u2-fields>');
    await until(() => el.container.matches(':state(forceTop)'), 'forceTop when it overflows');
});

test('accessible: every field has its label', () => {
    accessible(fixture('<u2-fields>Name <input name=name> E-Mail <input name=email type=email> <select name=s><option>a</select></u2-fields>'));
});
