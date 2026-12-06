import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    port: 5174,
    host: true,
    proxy: {
      '/api-lznk': {
        target: 'https://webservice.zakatkedah.com.my/webzakatkedah/WebService.asmx',
        changeOrigin: true,
        secure: false,
        rewrite: (path) => path.replace(/^\/api-lznk/, ''),
      },
    },
  },
});
