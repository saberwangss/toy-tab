import path from 'path';
import { defineConfig } from 'wxt';
import tailwindcss from '@tailwindcss/vite';

// See https://wxt.dev/api/config.html
export default defineConfig({
  srcDir: 'src',
  publicDir: 'src/public',
  modules: ['@wxt-dev/module-react'],
  vite: () => ({
    plugins: [tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
  }),
  manifest: {
    // 固定扩展 ID：dev 构建与 zip 包在 Chrome 中加载后使用同一个扩展 ID。
    // 由 keys/toy-tab.pub.pem（RSA 公钥，对应私钥在 keys/toy-tab.key.pem）推导。
    key: 'MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAsprSgN25Sw0JBtLknEdjw+jN3phNK5/hy7EbDVEP25+m0AihNKuCjqHgojuHSOU3RYMssKM0JyplScaXfp3tug/qQ2cvChHT54i90jnKB1H3l4jbdA+QNBMO8fl+MaTjCbQ/Crk0Rn+K8119f/Z6VUYIzqKjuG7CHPOCZ0ve5DnAZUiUU8mZpLWQjtO7FP4r5S7Ra4rqpmwXJxzapHhPf7y/vVKPNK5qfc6tFNgs4swGzC+iOUB0ZStvLdl87ENVCAaoPo0/ueVPTUbcCv4MuXOA+mIKpoidvIyDNTQ/ZK0N53aNSTwQN4HOniNrwuph4WSqgy/osz2ZTVC+AiYofQIDAQAB',
    permissions: ['storage', 'tabs', 'contextMenus'],
    icons: {
      16: 'icon/16.png',
      32: 'icon/32.png',
      48: 'icon/48.png',
      96: 'icon/96.png',
      128: 'icon/128.png',
    },
    action: {
      default_icon: {
        16: 'icon/16.png',
        32: 'icon/32.png',
        48: 'icon/48.png',
        128: 'icon/128.png',
      },
    },
  },
});
