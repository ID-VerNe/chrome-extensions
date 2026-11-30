import test from 'node:test';
import assert from 'node:assert/strict';

import { configManager } from '../utils/config.js';
import { classificationService } from '../services/classification_service.js';

const FILE_RULE_CONFIG = {
    classificationType: 'hostname',
    customGroups: [{ pattern: 'file:///*', groupName: '文件' }],
    blacklist: []
};

/**
 * 用给定配置计算标签页的分类标识符。
 * @param {string} url - 标签页 URL。
 * @param {object} config - 配置对象。
 * @returns {Promise<string|null>} 分类标识符。
 */
async function classify(url, config) {
    configManager.loadConfig = async () => config;
    return classificationService.getClassificationIdentifier({ id: 1, url });
}

test('file:// 命中自定义分组时返回分组名', async () => {
    assert.equal(await classify('file:///C:/docs/a.html', FILE_RULE_CONFIG), '文件');
});

test('file:// 未命中自定义分组时保持原窗口', async () => {
    const config = { ...FILE_RULE_CONFIG, customGroups: [] };
    assert.equal(await classify('file:///C:/docs/a.html', config), null);
});

test('file:// 命中黑名单时保持原窗口', async () => {
    const config = {
        ...FILE_RULE_CONFIG,
        customGroups: [],
        blacklist: ['file:///C:/private/*']
    };
    assert.equal(await classify('file:///C:/private/a.html', config), null);
});

test('HTTP/HTTPS 的自定义分组与 hostname 分类不回归', async () => {
    const customConfig = {
        ...FILE_RULE_CONFIG,
        customGroups: [{ pattern: 'https://example.com/*', groupName: 'Example' }]
    };
    assert.equal(await classify('https://example.com/a', customConfig), 'Example');

    const hostnameConfig = { ...FILE_RULE_CONFIG, customGroups: [] };
    assert.equal(await classify('https://example.org/a', hostnameConfig), 'example.org');
});

test('chrome://newtab/ 被跳过', async () => {
    assert.equal(await classify('chrome://newtab/', FILE_RULE_CONFIG), null);
});
