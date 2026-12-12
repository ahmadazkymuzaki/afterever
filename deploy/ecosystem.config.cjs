module.exports = {
  apps: [
    {
      name: "everafter",
      script: "node_modules/next/dist/bin/next",
      args: "start -p 3000 -H 127.0.0.1",
      cwd: "/var/www/everafter/current",
      // Single-instance fork mode is intentional for SQLite WAL write safety.
      instances: 1,
      exec_mode: "fork",
      autorestart: true,
      watch: false,
      max_memory_restart: "900M",
      env: {
        NODE_ENV: "production",
        PORT: 3000,
        TZ: "Asia/Jakarta",
      },
      out_file: "/var/log/everafter/out.log",
      error_file: "/var/log/everafter/error.log",
      merge_logs: true,
      time: true,
    },
  ],
};
