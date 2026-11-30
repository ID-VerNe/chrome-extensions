import test from 'node:test';
import assert from 'node:assert/strict';

let removedTabIds = [];

globalThis.chrome = {
    windows: {
        create: async ({ tabId }) => ({
            id: 7,
            tabs: [
                { id: tabId, url: 'file:///C:/docs/a.html' },
                { id: 100, url: undefined }
            ]
        })
    },
    tabs: {
        remove: async (tabId) => {
            removedTabIds.push(tabId);
        }
    }
};

const { tabManager } = await import('../services/tab_manager.js');

test('createNewWindowWithTab 遇到 undefined url 的默认页不抛异常', async () => {
    removedTabIds = [];

    const windowId = await tabManager.createNewWindowWithTab(99);

    assert.equal(windowId, 7);
    assert.deepEqual(removedTabIds, []);
});

test('真正的 chrome://newtab/ 默认页仍会被关闭', async () => {
    globalThis.chrome.windows.create = async ({ tabId }) => ({
        id: 8,
        tabs: [
            { id: tabId, url: 'file:///C:/docs/a.html' },
            { id: 101, url: 'chrome://newtab/' }
        ]
    });
    removedTabIds = [];

    const windowId = await tabManager.createNewWindowWithTab(99);

    assert.equal(windowId, 8);
    assert.deepEqual(removedTabIds, [101]);
});
