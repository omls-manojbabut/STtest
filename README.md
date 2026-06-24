# TrackDesk deployment

This repository contains a Create React App frontend in `td.frontend` and a Node/Express backend in `td.backend`. Pushes to `main` deploy each application independently when files in its folder change. You can also run either workflow manually from GitHub Actions.

## 1. Prepare both Ubuntu VMs

Run the following on each VM (Ubuntu 22.04/24.04 is recommended):

```bash
sudo apt update
sudo apt install -y git curl
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
```

Clone the repository as the same Linux user configured in the GitHub secrets. The workflows expect it at `$HOME/STtest`:

```bash
git clone <YOUR_REPOSITORY_URL> "$HOME/STtest"
cd "$HOME/STtest"
git checkout main
```

For a private repository, configure a read-only GitHub deploy key on each VM so `git pull` works non-interactively. Add the public key to the repository under **Settings > Deploy keys**, and configure GitHub's SSH host key in the VM user's `~/.ssh/known_hosts`.

The deployment user also needs passwordless permission for the exact frontend operations used by the workflow. Configure this narrowly with `sudo visudo` according to your organization's policy (the workflow uses `mkdir`, `rsync`, `nginx -t`, and `systemctl reload nginx`).

## 2. Frontend VM and Nginx

Install Nginx and rsync:

```bash
sudo apt install -y nginx rsync
sudo mkdir -p /var/www/safetrack
sudo chown -R www-data:www-data /var/www/safetrack
```

Create `/etc/nginx/sites-available/safetrack-frontend`:

```nginx
server {
    listen 80;
    server_name app.example.com;

    root /var/www/safetrack;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }
}
```

Enable and verify it:

```bash
sudo ln -s /etc/nginx/sites-available/safetrack-frontend /etc/nginx/sites-enabled/safetrack-frontend
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl enable --now nginx
sudo systemctl reload nginx
```

The frontend workflow pulls `main`, runs `npm ci --legacy-peer-deps` and `npm run build`, detects CRA's `build/` or Vite's `dist/`, synchronizes it to `/var/www/safetrack`, validates Nginx, and reloads it. The current project is CRA and produces `build/`.

## 3. Backend VM, PM2, and Nginx

Install PM2 and Nginx:

```bash
sudo npm install -g pm2
sudo apt install -y nginx
cp "$HOME/STtest/td.backend/.env.example" "$HOME/STtest/td.backend/.env"
nano "$HOME/STtest/td.backend/.env"
chmod 600 "$HOME/STtest/td.backend/.env"
```

Put real backend values only in the VM's `.env`; it is ignored by Git. Create `/etc/nginx/sites-available/safetrack-backend`:

```nginx
server {
    listen 80;
    server_name api.example.com;

    location / {
        proxy_pass http://127.0.0.1:5000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

Enable it:

```bash
sudo ln -s /etc/nginx/sites-available/safetrack-backend /etc/nginx/sites-enabled/safetrack-backend
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl enable --now nginx
sudo systemctl reload nginx
```

The backend workflow pulls `main`, installs locked production dependencies with `npm ci --omit=dev`, and restarts `safetrack-backend`. On its first deployment it creates that PM2 process with `npm run start:prod`, then saves the PM2 process list.

After the first deployment, configure PM2 to return after reboot. Run the command printed by `pm2 startup`, then save again:

```bash
pm2 startup
pm2 save
pm2 status
pm2 logs safetrack-backend
```

## 4. GitHub secrets

Add these under **Settings > Secrets and variables > Actions**:

| Secret | Purpose |
| --- | --- |
| `FRONTEND_VM_HOST` | Frontend VM public IP or DNS name |
| `FRONTEND_VM_USER` | Frontend VM SSH user |
| `FRONTEND_VM_SSH_KEY` | Complete private SSH key for that user |
| `BACKEND_VM_HOST` | Backend VM public IP or DNS name |
| `BACKEND_VM_USER` | Backend VM SSH user |
| `BACKEND_VM_SSH_KEY` | Complete private SSH key for that user |
| `REACT_APP_SERVER_API` | Public backend origin, for example `https://api.example.com` |
| `REACT_APP_AZURE_CLIENT_ID` | Existing frontend Entra application/client ID |
| `REACT_APP_AZURE_TENANT_ID` | Existing Entra tenant ID |
| `REACT_APP_WEB_APP_URL` | Public frontend URL used as the authentication redirect URI |

Backend application secrets are stored only in `td.backend/.env` on the backend VM; they are not passed through GitHub Actions.

## 5. Test deployment

1. In GitHub Actions, manually run **Deploy backend to Azure VM**, then **Deploy frontend to Azure VM**.
2. On the backend VM, check `pm2 status`, `pm2 logs safetrack-backend --lines 100`, and `curl -i http://127.0.0.1:5000/` (or an existing API route).
3. From your computer, run `curl -I https://api.example.com` and open the frontend URL. Confirm a deep frontend route loads directly to verify the SPA fallback.
4. Push a frontend-only change and confirm only the frontend workflow runs; repeat with a backend-only change.

Use Azure Network Security Groups to expose only SSH (22), HTTP (80), and HTTPS (443) as needed. For production TLS, install Certbot (`sudo apt install certbot python3-certbot-nginx`) and run `sudo certbot --nginx -d app.example.com` or the backend hostname.
