import { defineConfig } from 'vite'
import { resolve } from 'path';

export default defineConfig({
  server: {
    host: true,      
    port: 5175,      
    https: false    
  },
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        task1: resolve(__dirname, 'task1.html'),
        task2: resolve(__dirname, 'task2.html'),
        task3: resolve(__dirname, 'task3.html'),
        task4: resolve(__dirname, 'task4.html'),
      },
    },
  },
})




