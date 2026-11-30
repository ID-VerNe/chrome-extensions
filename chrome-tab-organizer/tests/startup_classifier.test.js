import test from 'node:test';
import assert from 'node:assert/strict';

import { isClassifiableUrl, startupClassifier } from '../hooks/startup_classifier.js';
import { tabManager } from '../services/tab_manager.js';
import { windowManager } from '../services/window_manager.js';
import { configManager } from '../utils/config.js';

test('isClassifiableUrl 放行 http/https/file，过滤内部页', () => {
    assert.equal(isClassifiableUrl('http://example.com/'), true);
    assert.equal(isClassifiableUrl('https://example.com/'), true);
    assert.equal(isClassifiableUrl('file:///C:/docs/a.html'), true);
    assert.equal(isClassifiableUrl('chrome://settings/'), false);
    assert.equal(isClassifiableUrl('chrome-extension://abc/options.html'), false);
    assert.equal(isClassifiableUrl('about:blank'), false);
    assert.equal(isClassifiableUrl(undefined), false);
    assert.equal(isClassifiableUrl(''), false);
});

test('全量分类把 file 标签页归入自定义分组，内部页保持不动', async () => {
    const tabs = [
        { id: 1, windowId: 10, url: 'https://example.com/' },
        { id: 2, windowId: 10, url: 'file:///C:/docs/a.html' },
        { id: 3, windowId: 10, url: 'file:///C:/docs/b.html' },
        { id: 4, windowId: 10, url: 'chrome://settings/' }
    ];

    configManager.loadConfig = async () => ({
        classificationType: 'hostname',
        customGroups: [{ pattern: 'file:///*', groupName: '文件' }],
        blacklist: []
    });

    const windowByGroup = new Map();
    const createdForTabs = [];
    const moves = [];
    let nextWindowId = 100;

    tabManager.getAllTabs = async () => tabs.map(tab => ({ ...tab }));
    tabManager.createNewWindowWithTab = async (tabId) => {
        createdForTabs.push(tabId);
        const windowId = nextWindowId++;
        return windowId;
    };
    tabManager.moveTabToWindow = async (tabId, windowId) => {
        moves.push({ tabId, windowId });
        return tabs.find(tab => tab.id === tabId);
    };
    tabManager.activateTab = async () => {};

    windowManager.getWindowIdForIdentifier = (identifier) => windowByGroup.get(identifier);
    windowManager.registerClassificationWindow = (windowId, identifier) => {
        windowByGroup.set(identifier, windowId);
    };
    windowManager.checkAndCloseEmptyWindow = async () => false;

    await startupClassifier.runStartupClassification();

    const fileWindowId = windowByGroup.get('文件');
    assert.ok(Number.isInteger(fileWindowId), 'file 分组应创建窗口');
    assert.equal(createdForTabs.includes(2), true, '首个 file 标签页应创建窗口');
    assert.deepEqual(moves, [{ tabId: 3, windowId: fileWindowId }]);
    assert.equal(createdForTabs.includes(4), false, 'chrome:// 标签页不应参与分类');
    assert.equal(moves.some(move => move.tabId === 4), false);
    assert.equal(createdForTabs.includes(1), true, 'HTTP 标签页仍按 hostname 分窗');
});
