#!/bin/bash

echo '0 0,12 * * * root /usr/bin/certbot renew --quiet --renew-hook "nginx -s reload"' | sudo tee /etc/cron.d/certbot-renew
sudo chmod 644 /etc/cron.d/certbot-renew
sudo crontab /etc/cron.d/certbot-renew
