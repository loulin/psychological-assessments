#!/usr/bin/env ts-node
import * as fs from 'fs';
import * as path from 'path';

function loadEnv(): Record<string, string> {
  const envPath = path.join(process.cwd(), '.env');
  if (!fs.existsSync(envPath)) {
    return {};
  }

  const envContent = fs.readFileSync(envPath, 'utf-8');
  const env: Record<string, string> = {};

  for (const line of envContent.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    const [key, ...valueParts] = trimmed.split('=');
    if (key && valueParts.length > 0) {
      env[key.trim()] = valueParts.join('=').trim();
    }
  }

  return env;
}

interface MenuButton {
  type?: 'click' | 'view' | 'scancode_push' | 'scancode_waitmsg' | 'pic_sysphoto' | 'pic_photo_or_album' | 'pic_weixin' | 'location_select' | 'media_id' | 'article_id' | 'article_view_limited';
  name: string;
  key?: string;
  url?: string;
  media_id?: string;
  article_id?: string;
  appid?: string;
  pagepath?: string;
  sub_button?: MenuButton[];
}

interface WeChatMenu {
  button: MenuButton[];
}

interface WeChatConfig {
  appId: string;
  appSecret: string;
}

class WeChatMenuManager {
  private config: WeChatConfig;
  private accessToken: string | null = null;

  constructor() {
    const env = loadEnv();

    this.config = {
      appId: process.env.WECHAT_APP_ID || env.WECHAT_APP_ID || '',
      appSecret: process.env.WECHAT_APP_SECRET || env.WECHAT_APP_SECRET || ''
    };

    if (!this.config.appId || !this.config.appSecret) {
      throw new Error('Missing WECHAT_APP_ID or WECHAT_APP_SECRET in .env file');
    }
  }

  private async getAccessToken(): Promise<string> {
    if (this.accessToken) {
      return this.accessToken;
    }

    const url = `https://api.weixin.qq.com/cgi-bin/token?grant_type=client_credential&appid=${this.config.appId}&secret=${this.config.appSecret}`;

    try {
      const response = await fetch(url);
      const data = await response.json();

      if (data.errcode) {
        throw new Error(`Failed to get access token: ${data.errmsg} (${data.errcode})`);
      }

      this.accessToken = data.access_token;
      if (!this.accessToken) {
        throw new Error('No access token returned from WeChat API');
      }
      return this.accessToken;
    } catch (error) {
      throw new Error(`Error fetching access token: ${error}`);
    }
  }

  async getCurrentMenu(): Promise<any> {
    const accessToken = await this.getAccessToken();
    const url = `https://api.weixin.qq.com/cgi-bin/menu/get?access_token=${accessToken}`;

    try {
      const response = await fetch(url);
      const data = await response.json();

      if (data.errcode && data.errcode !== 46003) { // 46003 means no menu exists
        throw new Error(`Failed to get menu: ${data.errmsg} (${data.errcode})`);
      }

      return data;
    } catch (error) {
      throw new Error(`Error fetching current menu: ${error}`);
    }
  }

  async setMenu(menu: WeChatMenu): Promise<any> {
    const accessToken = await this.getAccessToken();
    const url = `https://api.weixin.qq.com/cgi-bin/menu/create?access_token=${accessToken}`;

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json; charset=utf-8'
        },
        body: JSON.stringify(menu)
      });

      const data = await response.json();

      if (data.errcode !== 0) {
        throw new Error(`Failed to set menu: ${data.errmsg} (${data.errcode})`);
      }

      return data;
    } catch (error) {
      throw new Error(`Error setting menu: ${error}`);
    }
  }

  async deleteMenu(): Promise<any> {
    const accessToken = await this.getAccessToken();
    const url = `https://api.weixin.qq.com/cgi-bin/menu/delete?access_token=${accessToken}`;

    try {
      const response = await fetch(url);
      const data = await response.json();

      if (data.errcode !== 0) {
        throw new Error(`Failed to delete menu: ${data.errmsg} (${data.errcode})`);
      }

      return data;
    } catch (error) {
      throw new Error(`Error deleting menu: ${error}`);
    }
  }
}

function loadMenuConfig(configPath: string): WeChatMenu {
  const fullPath = path.resolve(configPath);

  if (!fs.existsSync(fullPath)) {
    throw new Error(`Menu config file not found: ${fullPath}`);
  }

  const configContent = fs.readFileSync(fullPath, 'utf-8');

  try {
    return JSON.parse(configContent);
  } catch (error) {
    throw new Error(`Failed to parse menu config JSON: ${error}`);
  }
}

function saveMenuConfig(menu: any, configPath: string): void {
  const fullPath = path.resolve(configPath);
  const configContent = JSON.stringify(menu, null, 2);

  fs.writeFileSync(fullPath, configContent, 'utf-8');
  console.log(`Menu configuration saved to: ${fullPath}`);
}

async function main() {
  const args = process.argv.slice(2);
  const command = args[0];

  if (!command || command === 'help' || command === '--help' || command === '-h') {
    console.log(`
WeChat Official Account Menu Management Tool

Usage:
  npm run wechat-menu <command> [options]

Commands:
  get                     Get current menu configuration
  set <config-file>       Set menu from JSON configuration file
  delete                  Delete current menu
  help                    Show this help message

Examples:
  npm run wechat-menu get
  npm run wechat-menu set ./scripts/wechat-menu-config.json
  npm run wechat-menu delete

Environment Variables (from .env):
  WECHAT_APP_ID          WeChat Official Account App ID
  WECHAT_APP_SECRET      WeChat Official Account App Secret
    `);
    return;
  }

  const manager = new WeChatMenuManager();

  try {
    switch (command) {
      case 'get': {
        console.log('Fetching current menu...');
        const currentMenu = await manager.getCurrentMenu();

        if (currentMenu.errcode === 46003) {
          console.log('No menu is currently set for this Official Account.');
        } else {
          console.log('Current menu configuration:');
          console.log(JSON.stringify(currentMenu, null, 2));

          // Save to file for reference
          const outputPath = path.join(__dirname, 'wechat-menu-current.json');
          saveMenuConfig(currentMenu, outputPath);
        }
        break;
      }

      case 'set': {
        const configPath = args[1];
        if (!configPath) {
          console.error('Error: Please provide a menu configuration file path');
          console.log('Usage: npm run wechat-menu set <config-file>');
          process.exit(1);
        }

        console.log(`Loading menu configuration from: ${configPath}`);
        const menuConfig = loadMenuConfig(configPath);

        console.log('Setting menu...');
        const result = await manager.setMenu(menuConfig);

        console.log('Menu set successfully!');
        console.log('Result:', result);
        break;
      }

      case 'delete': {
        console.log('Deleting current menu...');
        const result = await manager.deleteMenu();

        console.log('Menu deleted successfully!');
        console.log('Result:', result);
        break;
      }

      default:
        console.error(`Unknown command: ${command}`);
        console.log('Use "help" to see available commands');
        process.exit(1);
    }
  } catch (error) {
    console.error('Error:', (error as Error).message);
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}