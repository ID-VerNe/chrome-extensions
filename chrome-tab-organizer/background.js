/**
 * @fileoverview background.js - Chrome 扩展程序的 Service Worker 主文件。
 * 负责监听浏览器事件并协调各服务模块执行核心逻辑。
 */

import Logger from './utils/logger.js';
import { configManager } from './utils/config.js';
import { windowManager } from './services/window_manager.js';
import { startupClassifier } from './hooks/startup_classifier.js';

const logger = new Logger('Background');

/**
 * Service Worker 初始化 Promise。
 * 事件监听器必须在模块顶层同步注册；处理器内部等待该 Promise 完成后再访问配置与窗口映射。
 * 初始为 resolved，避免监听器注册与赋值之间出现空档。
 * @type {Promise<void>}
 */
let readyPromise = Promise.resolve();

/**
 * 初始化函数，在 Service Worker 启动时运行。
 * 加载配置与持久化的窗口映射。
 * @returns {Promise<void>}
 */
async function initialize() {
    logger.info('Service Worker 正在初始化...');
    await configManager.loadConfig();
    await windowManager.loadPersistedWindows();
    logger.info('Service Worker 初始化完成。');
}

/**
 * 注册所有必要的 Chrome API 事件监听器。
 * 必须在模块顶层同步调用，否则 Service Worker 冷启动时可能收不到触发事件。
 */
function registerEventListeners() {
    logger.info('注册事件监听器...');

    // 监听标签页移除事件
    chrome.tabs.onRemoved.addListener(async (tabId, removeInfo) => {
        await readyPromise;
        logger.debug(`捕获到 tabs.onRemoved 事件: Tab ID=${tabId}, Window ID=${removeInfo.windowId}`);
        // 检查标签页所在的窗口是否需要关闭
        if (!removeInfo.isWindowClosing) { // 只有当窗口不是整体关闭时才检查
            await windowManager.checkAndCloseEmptyWindow(removeInfo.windowId);
        }
    });

    // 监听窗口移除事件
    chrome.windows.onRemoved.addListener(async (windowId) => {
        await readyPromise;
        logger.debug(`捕获到 windows.onRemoved 事件: Window ID=${windowId}`);
        windowManager.unregisterWindow(windowId);
    });

    // 监听扩展程序安装或更新事件
    chrome.runtime.onInstalled.addListener((details) => {
        logger.info(`捕获到 runtime.onInstalled 事件: Reason=${details.reason}`);
        // 扩展程序安装或更新时，不再自动触发全量分类，等待用户点击
    });

    // 监听浏览器启动事件
    chrome.runtime.onStartup.addListener(() => {
        logger.info('捕获到 runtime.onStartup 事件。');
        // 浏览器启动时，不再自动触发全量分类，等待用户点击
    });

    // 监听来自 options 页面或其他脚本的触发消息
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
        logger.debug('收到消息:', message);
        if (message.action === 'runFullClassification') {
            readyPromise
                .then(() => startupClassifier.runStartupClassification())
                .catch((error) => logger.error(`执行全量分类失败: ${error.message}`));
            sendResponse({ status: 'started' });
            return false;
        }
        return false;
    });

    // 监听扩展程序图标点击事件，触发全量分类
    chrome.action.onClicked.addListener(async (tab) => {
        await readyPromise;
        logger.info('捕获到 action.onClicked 事件，正在执行全量分类...');
        const activeTabs = await chrome.tabs.query({ active: true, currentWindow: true });
        if (activeTabs && activeTabs.length > 0) {
            const originalTabId = activeTabs[0].id;
            logger.info(`原始激活标签页 ID: ${originalTabId}`);
            startupClassifier.runStartupClassification(originalTabId); // 将原始标签页 ID 传递给分类器
        } else {
            logger.warn('未找到当前激活的标签页。');
            startupClassifier.runStartupClassification(); // 如果没有找到，仍然执行分类
        }
    });
}

// 顶层同步注册监听器，再启动异步初始化
registerEventListeners();
readyPromise = initialize().catch((error) => {
    logger.error(`Service Worker 初始化失败: ${error.message}`);
});
