const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');
const ts = require('typescript');

const source = readFileSync(join(__dirname, '../src/features/admin/AdminCombobox.tsx'), 'utf8');
const javascript = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
}).outputText;

function setup() {
    const state = [];
    const queries = [];
    const picks = [];
    let cursor = 0;
    const exports = {};
    const jsx = (type, props) => ({ type, props });
    const react = {
        useId: () => 'picker',
        useRef: initial => state[cursor++] ?? (state[cursor - 1] = { current: initial }),
        useState: initial => {
            const i = cursor++;
            if (!(i in state)) state[i] = initial;
            return [state[i], value => { state[i] = value; }];
        },
        useEffect: () => {},
    };
    runInNewContext(javascript, {
        exports,
        require: name => name === 'react' ? react : name === 'react/jsx-runtime' ? { jsx, jsxs: jsx } : { default: {} },
        requestAnimationFrame: () => {},
    });
    const props = {
        label: 'Occupation', selectedId: '1', selectedLabel: 'Selected', query: '',
        items: [{ id: '2', label: 'Developer' }], loading: false, error: '',
        onQuery: value => queries.push(value), onSelect: value => picks.push(value.id),
    };
    function render() {
        cursor = 0;
        const root = exports.AdminCombobox(props);
        return { root: root.props, input: root.props.children[1].props };
    }
    const key = (key, isComposing = false) => ({ key, nativeEvent: { isComposing }, preventDefault() {} });
    return { render, key, queries, picks, props };
}

test('Chỉ tìm sau khi kết thúc ghép chữ và không chọn bằng Enter khi đang ghép', () => {
    const { render, key, queries, picks } = setup();
    render().input.onFocus();
    render().input.onKeyDown(key('ArrowDown'));
    render().input.onCompositionStart({ currentTarget: { value: '' } });
    render().input.onChange({ currentTarget: { value: 'Ky' } });
    render().input.onKeyDown(key('Enter', true));
    assert.deepEqual(queries, []);
    assert.deepEqual(picks, []);
    render().input.onCompositionEnd({ currentTarget: { value: 'Kỹ sư' } });
    assert.deepEqual(queries, ['Kỹ sư']);
});

test('Mũi tên và Enter chọn kết quả, Escape giữ giá trị đã chọn', () => {
    const { render, key, picks, props } = setup();
    render().input.onFocus();
    render().input.onKeyDown(key('ArrowDown'));
    assert.equal(render().input['aria-activedescendant'], 'picker-2');
    render().input.onKeyDown(key('Enter'));
    assert.deepEqual(picks, ['2']);
    assert.equal(render().input['aria-expanded'], false);
    render().input.onFocus();
    props.loading = true;
    render().input.onKeyDown(key('ArrowDown'));
    assert.equal(render().input['aria-activedescendant'], undefined);
    render().root.onKeyDown(key('Escape'));
    assert.equal(render().input.value, 'Selected');
});

test('Các nút phân trang và thử lại giữ focus để click không bị đóng popup trước khi xử lý', () => {
    const { render, props } = setup();
    render().input.onFocus();
    const popup = render().root.children[3];
    const pager = popup.props.children[2];
    assert.equal(typeof pager.props.children[0].props.onMouseDown, 'function');
    assert.equal(typeof pager.props.children[2].props.onMouseDown, 'function');
    props.error = 'Mất kết nối';
    const retry = render().root.children[3].props.children[2];
    assert.equal(typeof retry.props.onMouseDown, 'function');
});
