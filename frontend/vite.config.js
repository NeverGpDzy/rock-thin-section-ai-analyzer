import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig({
    plugins: [react()],
    resolve: {
        alias: {
            "@": "/src",
        },
    },
    build: {
        rollupOptions: {
            output: {
                manualChunks: {
                    react: ["react", "react-dom", "react-router-dom"],
                    antd: ["antd", "@ant-design/icons"],
                    query: ["@tanstack/react-query"],
                    utils: ["axios", "zustand"],
                },
            },
        },
    },
});
