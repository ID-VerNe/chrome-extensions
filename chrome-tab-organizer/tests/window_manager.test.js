import test from 'node:test';
import assert from 'node:assert/strict';

let removedWindowIds = [];

globalThis.chrome = {
    storage: {
        session: {
            set: async () => {}
        }
    },
    tabs: {
        query: async () => [
            { id: 1, url: undefined },
            { id: 2, url: 'file:///C:/docs/a.html' },
            { id: 3, url: 'chrome://newtab/' }
        ]
    },
    windows: {
        remove: async (windowId) => {
            removedWindowIds.push(windowId);
        }
    }
};

const { windowManager } = await import('../services/window_manager.js');

test('checkAndCloseEmptyWindow 遇到 undefined url 不抛异常', async () => {
    windowManager.registerClassificationWindow(42, '文件');
    removedWindowIds = [];

    const result = await windowManager.checkAndCloseEmptyWindow(42);

    assert.equal(result, false);
    assert.deepEqual(removedWindowIds, []);
});
