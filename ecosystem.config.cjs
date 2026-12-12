module.exports = {
  apps: [
    {
      name: "everafter-web",
      script: "node_modules/next/dist/bin/next",
      args: "start -p 3000 -H 127.0.0.1",
      instances: 1,
      exec_mode: "fork",
      autorestart: true,
      kill_timeout: 10000,
      max_memory_restart: "768M",
      env: {
        NODE_ENV: "production",
      },
    },
    {
      name: "everafter-wa-gateway",
      script: "node_modules/tsx/dist/cli.mjs",
      args: "src/worker/whatsapp-gateway-worker.ts",
      instances: 1,
      exec_mode: "fork",
      autorestart: true,
      kill_timeout: 10000,
      exp_backoff_restart_delay: 1000,
      max_memory_restart: "512M",
      env: {
        NODE_ENV: "production",
      },
    },
  ],
};
