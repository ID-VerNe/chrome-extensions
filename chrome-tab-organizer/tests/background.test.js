import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('background.js 在顶层同步注册事件监听器，不再用 setTimeout 延迟', async () => {
    const source = await readFile(new URL('../background.js', import.meta.url), 'utf8');

    assert.equal(source.includes('setTimeout'), false);
    assert.match(source, /^registerEventListeners\(\);/m);
    assert.ok(source.includes('chrome.action.onClicked.addListener'));
    assert.ok(source.includes('chrome.runtime.onMessage.addListener'));
});
