# Operations

## Local dev

```bash
npm run dev:merchant
npm run dev:client -- list
```

## VPS notes

- Run the merchant under a process manager (pm2/systemd).
- Keep `.env` outside of git and restrict file permissions.
- Ensure Base Sepolia RPC access is allowed from the host.

### systemd example

```ini
[Unit]
Description=A2A x402 Merchant
After=network.target

[Service]
Type=simple
WorkingDirectory=/opt/a2a-x402-ebook
Environment=NODE_ENV=production
EnvironmentFile=/opt/a2a-x402-ebook/apps/merchant/.env
ExecStart=/usr/bin/npm run dev:merchant
Restart=on-failure

[Install]
WantedBy=multi-user.target
```

## Logs

Logs are printed to stdout via pino. Use journald or a log collector to persist logs.
