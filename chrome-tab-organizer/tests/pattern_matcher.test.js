import test from 'node:test';
import assert from 'node:assert/strict';

import { matchesPattern } from '../utils/pattern_matcher.js';

test('file:///* 能匹配 Windows 本地文件 URL', () => {
    assert.equal(matchesPattern('file:///C:/Users/demo/Documents/page.html', 'file:///*'), true);
    assert.equal(matchesPattern('file:///D:/work/demo/index.html', 'file:///*'), true);
});

test('HTTP/HTTPS 自定义分组模式保持原有行为', () => {
    assert.equal(matchesPattern('https://lobechat.example.site/chat', 'https://lobechat.example.site/*'), true);
    assert.equal(matchesPattern('https://lobechat.example.site.evil.com/', 'https://lobechat.example.site/*'), false);
    assert.equal(matchesPattern('http://example.com/a', '*://example.com/*'), true);
});

test('不相关协议不会被 file 规则误匹配', () => {
    assert.equal(matchesPattern('https://example.com/', 'file:///*'), false);
    assert.equal(matchesPattern('chrome://settings/', 'file:///*'), false);
});
