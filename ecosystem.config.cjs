module.exports = {
  apps: [
    {
      name: "prime-section-hub-prod",
      script: "node_modules/@react-router/serve/dist/cli.js",
      args: "./build/server/index.js",
      node_args: "-r dotenv/config",
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: "1G",
      env_production: {
        NODE_ENV: "production",
        PORT: 6025,
      },
      env_staging: {
        NODE_ENV: "staging",
        PORT: 3001,
      },
      error_file: "./logs/pm2-error.log",
      out_file: "./logs/pm2-out.log",
      log_date_format: "YYYY-MM-DD HH:mm:ss Z",
      merge_logs: true,
    },
  ],
};
