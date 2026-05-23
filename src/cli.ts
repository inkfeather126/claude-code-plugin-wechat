#!/usr/bin/env bun
/**
 * CLI for WeChat Channel
 */

import {
  doQRLogin,
  loadCredentials,
  loadAllowlist,
  addAllowed,
  removeAllowed,
  discoverSenders,
} from "./channel.js";
import fs from "node:fs";
import path from "node:path";

function printAllowlist(list: string[]): void {
  if (list.length === 0) {
    console.log(
      "⚠️ 白名单为空（deny-by-default：当前会拒绝所有消息）。用 `discover` 找到你的 id 后再 `allow`。",
    );
    return;
  }
  console.log(`当前白名单 (${list.length}):`);
  for (const id of list) console.log(`  - ${id}`);
}

const CREDENTIALS_DIR = path.join(
  process.env.HOME || "~",
  ".claude",
  "channels",
  "wechat",
);
const CREDENTIALS_FILE = path.join(CREDENTIALS_DIR, "account.json");

const args = process.argv.slice(2);
const command = args[0];

async function main() {
  switch (command) {
    case "login": {
      const account = await doQRLogin("https://ilinkai.weixin.qq.com");
      if (!account) {
        console.error("❌ 登录失败");
        process.exit(1);
      }
      console.log(`✅ 登录成功！账号 ID: ${account.accountId}`);
      console.log(`📁 凭据已保存到: ${CREDENTIALS_FILE}`);
      break;
    }

    case "logout": {
      try {
        fs.unlinkSync(CREDENTIALS_FILE);
        console.log("✅ 已登出并清除凭据");
      } catch {
        console.log("ℹ️ 未找到登录凭据");
      }
      // Also clear sync buf
      const syncBufFile = path.join(CREDENTIALS_DIR, "sync_buf.txt");
      try {
        fs.unlinkSync(syncBufFile);
      } catch {
        // ignore
      }
      break;
    }

    case "status": {
      const account = loadCredentials();
      if (!account) {
        console.log("❌ 未登录");
        console.log(`   运行 'wechat-channel login' 来登录`);
        process.exit(1);
      }
      console.log(`✅ 已登录`);
      console.log(`   账号 ID: ${account.accountId}`);
      console.log(`   Base URL: ${account.baseUrl}`);
      console.log(`   用户 ID: ${account.userId || "未知"}`);
      console.log(`   保存时间: ${account.savedAt}`);
      break;
    }

    case "allow": {
      const id = args[1];
      if (!id) {
        console.error("用法: wechat-channel allow <sender_id>");
        process.exit(1);
      }
      const list = addAllowed(id);
      console.log(`✅ 已放行: ${id}`);
      printAllowlist(list);
      console.log("提示: 若 Channel 正在运行，需重启后生效。");
      break;
    }

    case "deny": {
      const id = args[1];
      if (!id) {
        console.error("用法: wechat-channel deny <sender_id>");
        process.exit(1);
      }
      const list = removeAllowed(id);
      console.log(`✅ 已移除: ${id}`);
      printAllowlist(list);
      console.log("提示: 若 Channel 正在运行，需重启后生效。");
      break;
    }

    case "allowlist":
      printAllowlist(loadAllowlist());
      break;

    case "discover":
      await discoverSenders();
      break;

    case "start":
    case "": {
      // Start the MCP channel server (main function from channel.ts)
      const { main } = await import("./channel.js");
      await main();
      break;
    }

    default:
      console.log(`
WeChat Channel for Claude Code

使用方法:
  wechat-channel login        - 使用二维码登录微信
  wechat-channel logout       - 登出并清除凭据
  wechat-channel status       - 显示当前登录状态
  wechat-channel discover     - 找出你的 sender_id（给 bot 发消息查看）
  wechat-channel allow <id>   - 把发件人加入白名单
  wechat-channel deny <id>    - 从白名单移除发件人
  wechat-channel allowlist    - 查看当前白名单
  wechat-channel start        - 启动 MCP 通道服务器（默认）

配置文件位置: ${CREDENTIALS_FILE}

启动方式:
  1. 先登录: wechat-channel login
  2. 找到并放行你的 id: wechat-channel discover  →  wechat-channel allow <id>
  3. 启动 Claude Code:
     claude --dangerously-load-development-channels=server:wechat
      `);
  }
}

main().catch((error) => {
  console.error(`Error: ${error}`);
  process.exit(1);
});
